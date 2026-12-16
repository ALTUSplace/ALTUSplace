import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { eq, sql } from "drizzle-orm";
import type { Express, Request, Response } from "express";
import { z } from "zod";
import { users } from "../../drizzle/schema";
import { getDb, withTransaction } from "../db";
import { getSessionCookieOptions } from "./cookies";
import { logger } from "./logger";
import { sdk } from "./sdk";
import { sanitizeUserContent } from "./security";
import { alertAdmins, sendTransactionalEmail } from "../notificationService";
import { normalizeWhatsAppNumber } from "../whatsappNumber";
import { normalizeWaNumber } from "../../shared/whatsapp";

/** Mirror of the client-side agency-name bounds (AgencyOnboarding.tsx). */
export const PARTNER_NAME_MIN = 2;
export const PARTNER_NAME_MAX = 80;
const PARTNER_PASSWORD_MIN = 8;
const SCRYPT_KEYLEN = 64;

const emailSchema = z.string().trim().toLowerCase().email().max(320);
const passwordSchema = z.string().min(PARTNER_PASSWORD_MIN).max(256);
const nameSchema = z.string().trim().min(PARTNER_NAME_MIN).max(PARTNER_NAME_MAX);
const citySchema = z.string().trim().min(1).max(120);

/**
 * Deterministic int32 from the normalized email: serializes concurrent
 * registrations of the SAME email through the same Postgres advisory lock, so
 * two racing requests can never both claim one address. Collisions between
 * different addresses only cause harmless serialization.
 */
function emailLockKey(email: string): number {
  return createHash("sha256").update(email).digest().readInt32BE(0);
}

export function partnerOpenId(email: string): string {
  return createHash("sha256").update(email).digest("hex");
}

function sanitizeName(value: string): string {
  return sanitizeUserContent(value, 120);
}

/** Mint the same standard session cookie the OAuth / direct login flows use. */
async function issuePartnerSession(req: Request, res: Response, openId: string, name: string): Promise<void> {
  const sessionToken = await sdk.createSessionToken(openId, {
    name,
    expiresInMs: ONE_YEAR_MS,
  });
  res.cookie(COOKIE_NAME, sessionToken, {
    ...getSessionCookieOptions(req),
    maxAge: ONE_YEAR_MS,
  });
}

function fail(res: Response, status: number, message: string, reason: string): void {
  res.status(status).json({ error: message, reason });
}

/** Public origin of the request, so the confirmation link points back at the site the user is on. */
function appOrigin(req: Request): string {
  const forwardedProto = (req.headers["x-forwarded-proto"] as string | undefined)?.split(",")[0]?.trim();
  const proto = forwardedProto || req.protocol || "https";
  const host = (req.headers["x-forwarded-host"] as string | undefined) || req.headers.host || "altusplace.vercel.app";
  return `${proto}://${host}`;
}

function hashVerificationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Issue a fresh confirmation link and email it. Only the SHA-256 hash of the
 * token is stored, so a database leak cannot be turned into working links.
 * Returns whether the provider accepted the message: the caller has to be honest
 * with the agency when it did not.
 */
export async function sendPartnerVerificationEmail(userId: number, email: string, origin: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const token = randomBytes(32).toString("hex");
  await db
    .update(users)
    .set({ emailVerificationTokenHash: hashVerificationToken(token), emailVerificationSentAt: new Date() })
    .where(eq(users.id, userId));
  const link = `${origin}/verify-email?token=${token}`;
  const subject = "أكد بريدك الإلكتروني / Confirmez votre adresse e-mail";
  const text = `أكد بريدك الإلكتروني باش تقدر تنشر إعلاناتك:\n${link}\n\nConfirmez votre adresse e-mail pour publier vos annonces :\n${link}`;
  const html = `<p>أكد بريدك الإلكتروني باش تقدر تنشر إعلاناتك:</p><p><a href="${link}">${link}</a></p><p>Confirmez votre adresse e-mail pour publier vos annonces :</p><p><a href="${link}">${link}</a></p>`;
  const delivery = await sendTransactionalEmail({ to: email, subject, text, html });
  return delivery.status === "sent";
}

/**
 * Self-service partner (agency) authentication, separate from the external
 * OAuth portal AND from the platform-owner direct login. On success both
 * endpoints mint the standard `app_session_id` cookie, so the SPA's existing
 * tRPC session handling (`auth.me`) recognises the new account instantly.
 *
 *  POST /api/auth/partner/register -> create a 'partner' account + session
 *  POST /api/auth/partner/login    -> verify credentials + session
 *
 * Both endpoints inherit the authStrictLimiter (5/min/IP) and CSRF origin
 * guard from registerSecurity() because they live under /api/auth/.
 */
export function registerPartnerAuthRoutes(app: Express) {
  app.post("/api/auth/partner/register", async (req: Request, res: Response) => {
    const body = (req as unknown as { body?: unknown }).body;
    const parsed = typeof body === "object" && body !== null
      ? z.object({
          agencyName: nameSchema,
          city: citySchema,
          phone: z.string().trim().min(1).max(32),
          email: emailSchema,
          password: passwordSchema,
          whatsappNumber: z.string().trim().max(32).optional(),
        }).safeParse(body)
      : { success: false as const, error: null };

    if (!parsed.success) {
      const firstField = parsed.error ? Object.values(parsed.error.flatten().fieldErrors).flat()[0] : undefined;
      fail(res, 400, firstField ?? "بيانات غير صالحة. تحقق من الحقول ثم أعد المحاولة.", "invalid_input");
      return;
    }

    const { agencyName, city, phone, email, password, whatsappNumber } = parsed.data;
    const normalizedPhone = normalizeWhatsAppNumber(phone);
    if (!normalizedPhone) {
      fail(res, 400, "رقم الهاتف غير صالح - أدخل الرقم بالصيغة الدولية.", "invalid_input");
      return;
    }
    let normalizedWhatsAppNumber: string | null = null;
    if (whatsappNumber) {
      normalizedWhatsAppNumber = normalizeWaNumber(whatsappNumber);
      if (!normalizedWhatsAppNumber) {
        fail(res, 400, "رقم الواتساب غير صالح - أدخل 06XXXXXXXX أو +2126XXXXXXXX.", "invalid_input");
        return;
      }
    }

    const storedName = sanitizeName(agencyName);
    const storedCity = sanitizeUserContent(city, 120);
    const salt = randomBytes(16).toString("hex");
    const passwordHash = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
    let registeredUserId: number | null = null;

    try {
      let persisted = false;
      await withTransaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(${emailLockKey(email)})`);
        const existing = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        const alreadyOpenId = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.openId, partnerOpenId(email)))
          .limit(1);
        if (existing[0] || alreadyOpenId[0]) return;
        const [inserted] = await tx.insert(users).values({
          openId: partnerOpenId(email),
          name: storedName,
          email,
          agencyName: storedName,
          agencyCity: storedCity,
          agencyPhone: normalizedPhone,
          whatsappNumber: normalizedWhatsAppNumber,
          loginMethod: "partner",
          passwordHash,
          passwordSalt: salt,
          role: "partner",
          accountStatus: "active",
          lastSignedIn: new Date(),
        }).returning({ id: users.id });
        registeredUserId = Number(inserted?.id ?? 0) || null;
        persisted = true;
      });
      if (!persisted) {
        fail(res, 409, "هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول أو استخدم بريداً آخر.", "email_taken");
        return;
      }
    } catch (error) {
      logger.error("[PartnerAuth] registration failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      fail(res, 500, "تعذر إتمام التسجيل. حاول مرة أخرى أو تواصل مع الدعم.", "server_error");
      return;
    }

    await issuePartnerSession(req, res, partnerOpenId(email), storedName);
    // The account is usable immediately (it can sign in and prepare its page), but
    // nothing it publishes goes public until this address is confirmed. A failed
    // send is reported to the caller rather than swallowed: an agency that never
    // got the mail must not be left guessing why publishing is blocked.
    let verificationEmailSent = false;
    if (registeredUserId) {
      try {
        verificationEmailSent = await sendPartnerVerificationEmail(registeredUserId, email, appOrigin(req));
      } catch (error) {
        logger.error("[PartnerAuth] verification email failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    // Notify the admin inbox + operator accounts (never blocks registration).
    await alertAdmins({
      type: "system",
      title: "شريك جديد سجّل في المنصة / Nouveau partenaire inscrit",
      message: `سجّل حساب شريك جديد: «${storedName}» — ${storedCity} — ${email} — ${normalizedPhone}.`,
      href: "/admin",
      entityType: "user",
      entityId: registeredUserId ?? undefined,
      dedupeKey: `partner-registered:${email}`,
    });
    logger.warn("[PartnerAuth] new partner registered");
    res.json({
      success: true,
      role: "partner",
      redirectTo: "/agency-dashboard",
      emailVerified: false,
      verificationEmailSent,
    });
  });

  app.post("/api/auth/partner/login", async (req: Request, res: Response) => {
    const body = (req as unknown as { body?: unknown }).body;
    const parsed = typeof body === "object" && body !== null
      ? z.object({
          email: emailSchema,
          password: passwordSchema,
        }).safeParse(body)
      : { success: false as const, error: null };

    if (!parsed.success) {
      fail(res, 400, "بريد إلكتروني أو كلمة مرور غير صالحة.", "invalid_input");
      return;
    }

    const { email, password } = parsed.data;

    try {
      const db = await getDb();
      if (!db) throw new Error("Database unavailable");
      const rows = await db
        .select({
          openId: users.openId,
          name: users.name,
          role: users.role,
          accountStatus: users.accountStatus,
          passwordHash: users.passwordHash,
          passwordSalt: users.passwordSalt,
          emailVerifiedAt: users.emailVerifiedAt,
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      const row = rows[0];
      if (!row || !row.passwordHash || !row.passwordSalt) {
        logger.warn("[PartnerAuth] login attempt for unknown partner", { email });
        fail(res, 401, "بيانات الدخول غير صحيحة.", "invalid_credentials");
        return;
      }
      const computed = scryptSync(password, row.passwordSalt, SCRYPT_KEYLEN);
      const stored = Buffer.from(row.passwordHash, "hex");
      const valid = computed.length === stored.length && timingSafeEqual(computed, stored);
      if (!valid) {
        logger.warn("[PartnerAuth] login password mismatch", { email });
        fail(res, 401, "بيانات الدخول غير صحيحة.", "invalid_credentials");
        return;
      }
      if (row.accountStatus && row.accountStatus !== "active") {
        fail(res, 403, "هذا الحساب غير نشط.", "account_suspended");
        return;
      }
      if (row.role !== "partner") {
        fail(res, 403, "هذا البريد غير مسجل كحساب شريك. استخدم تسجيل الدخول العادي.", "not_partner");
        return;
      }
      await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.openId, row.openId));
      await issuePartnerSession(req, res, row.openId, row.name ?? "");
      res.json({
        success: true,
        role: "partner",
        redirectTo: "/agency-dashboard",
        emailVerified: Boolean(row.emailVerifiedAt),
      });
    } catch (error) {
      logger.error("[PartnerAuth] login failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      fail(res, 500, "تعذر تسجيل الدخول. حاول مرة أخرى.", "server_error");
    }
  });

  /**
   * Confirm an address from the emailed link. The token is single-use: on success
   * the stored hash is cleared, so a replayed link reports that it is spent
   * instead of silently succeeding.
   */
  app.post("/api/auth/partner/verify-email", async (req: Request, res: Response) => {
    const parsed = z.object({ token: z.string().trim().min(32).max(200) }).safeParse(
      (req as unknown as { body?: unknown }).body ?? {},
    );
    if (!parsed.success) {
      fail(res, 400, "رابط التأكيد غير صالح.", "invalid_input");
      return;
    }
    try {
      const db = await getDb();
      if (!db) throw new Error("Database unavailable");
      const rows = await db
        .select({ id: users.id, emailVerifiedAt: users.emailVerifiedAt })
        .from(users)
        .where(eq(users.emailVerificationTokenHash, hashVerificationToken(parsed.data.token)))
        .limit(1);
      const row = rows[0];
      if (!row) {
        fail(res, 400, "هذا الرابط غير صالح أو مستعمل من قبل. اطلب رابطاً جديداً من لوحة الوكالة.", "invalid_token");
        return;
      }
      await db
        .update(users)
        .set({ emailVerifiedAt: row.emailVerifiedAt ?? new Date(), emailVerificationTokenHash: null })
        .where(eq(users.id, row.id));
      res.json({ success: true, emailVerified: true });
    } catch (error) {
      logger.error("[PartnerAuth] verify-email failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      fail(res, 500, "تعذر تأكيد البريد الآن. حاول مرة أخرى.", "server_error");
    }
  });

  /**
   * Send a new confirmation link to the signed-in partner. One request a minute,
   * so a stuck agency can retry without turning the endpoint into a mail cannon.
   */
  app.post("/api/auth/partner/resend-verification", async (req: Request, res: Response) => {
    try {
      const db = await getDb();
      if (!db) throw new Error("Database unavailable");
      const user = await sdk.authenticateRequest(req);
      const rows = await db
        .select({ id: users.id, email: users.email, emailVerifiedAt: users.emailVerifiedAt, sentAt: users.emailVerificationSentAt })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);
      const row = rows[0];
      if (!row || !row.email) {
        fail(res, 400, "لا يوجد بريد على هذا الحساب.", "no_email");
        return;
      }
      if (row.emailVerifiedAt) {
        res.json({ success: true, alreadyVerified: true });
        return;
      }
      if (row.sentAt && Date.now() - row.sentAt.getTime() < 60_000) {
        fail(res, 429, "بعثنا رابطاً قبل قليل. عاود المحاولة بعد دقيقة.", "rate_limited");
        return;
      }
      const sent = await sendPartnerVerificationEmail(row.id, row.email, appOrigin(req));
      if (!sent) {
        fail(res, 503, "ما قدرناش نبعثو البريد الآن. عاود المحاولة من بعد.", "email_provider_unavailable");
        return;
      }
      res.json({ success: true });
    } catch (error) {
      logger.error("[PartnerAuth] resend-verification failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      fail(res, 500, "تعذر إرسال رابط التأكيد الآن. حاول مرة أخرى.", "server_error");
    }
  });
}
