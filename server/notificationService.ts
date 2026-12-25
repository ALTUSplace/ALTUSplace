import { and, eq, inArray } from "drizzle-orm";
import { auditLogs, notifications, users } from "../drizzle/schema";
import { getDb } from "./db";
import { normalizeWhatsAppNumber } from "./whatsappNumber";

export { normalizeWhatsAppNumber };

export type NotificationType =
  | "booking_new"
  | "booking_accepted"
  | "booking_rejected"
  | "listing_approved"
  | "listing_rejected"
  | "lease_expiring"
  | "voucher_issued"
  | "system";

type EmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /**
   * Where a reply should go. A support ticket carries the visitor's own address
   * here, so the person reading the alert can answer it with one click instead of
   * opening the admin screen to find out who wrote.
   */
  replyTo?: string;
};

type NotificationInput = {
  userId: number;
  type: NotificationType;
  title: string;
  message: string;
  href?: string;
  entityType?: string;
  entityId?: number;
  dedupeKey?: string;
  email?: EmailInput;
};

export type EmailDeliveryResult =
  | { status: "sent" }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const isValidEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const GMAIL_SMTP_HOST = "smtp.gmail.com";
const GMAIL_SMTP_DEFAULT_PORT = 465;

type ResendSender = { provider: "resend"; apiKey: string; from: string };
type SmtpSender = {
  provider: "smtp";
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
};
type EmailSender = ResendSender | SmtpSender | { provider: null; reason: string };

function gmailSender(user: string, password: string): SmtpSender {
  const configured = Number(process.env.GMAIL_SMTP_PORT?.trim());
  const port = Number.isInteger(configured) && configured > 0 ? configured : GMAIL_SMTP_DEFAULT_PORT;
  return { provider: "smtp", host: GMAIL_SMTP_HOST, port, user, password, from: user };
}

/**
 * Which account sends this message.
 *
 * Resend is the real sender and stays first. The project's own Gmail account is
 * the interim sender over SMTP with an app password, used only while Resend has
 * no key or no from-address: same templates, same result shape, and the same
 * audit row when it fails. `EMAIL_PROVIDER` pins one of them when the automatic
 * order is not what is wanted.
 *
 * Gmail's SMTP host and port are fixed here rather than read from four more
 * variables: the account is the only sender this fallback serves, and the port
 * is the one thing that has to change when a platform blocks 465.
 */
function resolveEmailSender(): EmailSender {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const resendFrom = process.env.RESEND_FROM_EMAIL?.trim() ?? "";
  const gmailUser = process.env.GMAIL_SMTP_USER?.trim() ?? "";
  // Google shows the app password in four groups of four, and the copy that
  // comes off that page keeps the spaces. SMTP AUTH with them is refused as a
  // bad password (535), which looks exactly like a wrong secret. The spaces are
  // display, not part of the value.
  const gmailPassword = (process.env.GMAIL_SMTP_APP_PASSWORD ?? "").replace(/\s+/g, "");
  const resendReady = Boolean(apiKey && resendFrom);
  const gmailReady = Boolean(gmailUser && gmailPassword);
  const pinned = process.env.EMAIL_PROVIDER?.trim().toLowerCase();

  if (pinned === "resend") {
    return resendReady
      ? { provider: "resend", apiKey, from: resendFrom }
      : { provider: null, reason: "email_provider_not_configured" };
  }
  if (pinned === "smtp") {
    return gmailReady
      ? gmailSender(gmailUser, gmailPassword)
      : { provider: null, reason: "email_provider_not_configured" };
  }
  if (resendReady) return { provider: "resend", apiKey, from: resendFrom };
  if (gmailReady) return gmailSender(gmailUser, gmailPassword);
  return { provider: null, reason: "email_provider_not_configured" };
}

async function sendViaResend(sender: ResendSender, input: EmailInput): Promise<EmailDeliveryResult> {
  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${sender.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: sender.from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.replyTo && isValidEmail(input.replyTo) ? { reply_to: input.replyTo.trim() } : {}),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(`[Email] Provider rejected message (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`);
      // The provider's own sentence is the only thing that says why (a
      // unverified domain, a bad sender, a rate limit). Keep it.
      const reason = `provider_${response.status}${detail ? `: ${detail.slice(0, 240)}` : ""}`;
      return { status: "failed", reason };
    }

    return { status: "sent" };
  } catch (error) {
    console.warn("[Email] Provider request failed:", error instanceof Error ? error.message : String(error));
    return { status: "failed", reason: "provider_network_error" };
  }
}

async function sendViaSmtp(sender: SmtpSender, input: EmailInput): Promise<EmailDeliveryResult> {
  // Imported here rather than at the top of the file on purpose. The server
  // bundle keeps node_modules external, so a top-level import of a package that
  // failed to install would throw at cold start and take every route with it,
  // not just this one.
  let createTransport: typeof import("nodemailer").createTransport | undefined;
  try {
    const imported = (await import("nodemailer")) as unknown as {
      default?: { createTransport: typeof import("nodemailer").createTransport };
      createTransport?: typeof import("nodemailer").createTransport;
    };
    createTransport = imported.default?.createTransport ?? imported.createTransport;
  } catch (error) {
    console.warn("[Email] SMTP transport is not installed:", error instanceof Error ? error.message : String(error));
    return { status: "failed", reason: "smtp_transport_unavailable" };
  }
  if (!createTransport) return { status: "failed", reason: "smtp_transport_unavailable" };

  try {
    const transporter = createTransport({
      host: sender.host,
      port: sender.port,
      secure: sender.port === 465,
      auth: { user: sender.user, pass: sender.password },
      // One message per request: a pooled connection would outlive the invocation
      // that opened it and be closed by the platform anyway.
      pool: false,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    await transporter.sendMail({
      from: sender.from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      ...(input.replyTo && isValidEmail(input.replyTo) ? { replyTo: input.replyTo.trim() } : {}),
    });

    return { status: "sent" };
  } catch (error) {
    // Gmail's own words are the only thing that says why (a revoked app password,
    // a daily limit, a blocked port). Keep them, like the Resend path does.
    const code = typeof (error as { code?: unknown }).code === "string" ? (error as { code: string }).code : "";
    const response = typeof (error as { response?: unknown }).response === "string" ? (error as { response: string }).response : "";
    const detail = [code, response].filter(Boolean).join(": ");
    console.warn(`[Email] Gmail SMTP refused the message${detail ? `: ${detail.slice(0, 300)}` : ""}`);
    return { status: "failed", reason: `smtp_${detail ? detail.slice(0, 240) : "send_error"}` };
  }
}

export async function sendTransactionalEmail(input: EmailInput): Promise<EmailDeliveryResult> {
  const sender = resolveEmailSender();
  if (!sender.provider) {
    return { status: "skipped", reason: sender.reason };
  }
  if (!isValidEmail(input.to) || !isValidEmail(sender.from)) {
    return { status: "failed", reason: "invalid_email_configuration" };
  }

  return sender.provider === "resend" ? sendViaResend(sender, input) : sendViaSmtp(sender, input);
}

export type NotificationDelivery = {
  notificationId: number | null;
  /** What happened to the email, so the caller can tell the person who sent it. */
  email: { status: "sent" | "failed" | "skipped" | "not_sent"; reason?: string };
};

/**
 * Create the notification, send its email, and report what happened to both.
 *
 * `notifyUser` returns only the id because most callers only need the in-app
 * row. The booking lifecycle needs more than that: when the provider refuses an
 * email, the row says `failed` and the screen said "sent", which is a lie the
 * person who pressed the button could not see. This is the same work with the
 * delivery outcome handed back.
 */
export async function notifyUserDetailed(input: NotificationInput): Promise<NotificationDelivery> {
  const db = await getDb();
  if (!db) {
    console.warn("[Notification] Database unavailable; notification was not persisted");
    return { notificationId: null, email: { status: "skipped", reason: "database_unavailable" } };
  }

  if (input.dedupeKey) {
    const [existing] = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.userId, input.userId), eq(notifications.dedupeKey, input.dedupeKey)))
      .limit(1);
    if (existing) return { notificationId: existing.id, email: { status: "skipped", reason: "duplicate" } };
  }

  const [inserted] = await db.insert(notifications).values({
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.message,
    href: input.href,
    entityType: input.entityType,
    entityId: input.entityId,
    dedupeKey: input.dedupeKey,
    emailStatus: input.email ? "not_sent" : "skipped",
  }).returning({ insertId: notifications.id });

  const notificationId = Number(inserted.insertId);
  if (!input.email) return { notificationId, email: { status: "skipped" } };

  const delivery = await sendTransactionalEmail(input.email);
  if (delivery.status === "sent") {
    await db.update(notifications)
      .set({ emailStatus: "sent", emailSentAt: new Date() })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, input.userId)));
  } else {
    await db.update(notifications)
      .set({ emailStatus: delivery.status })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, input.userId)));
    // A failed send used to leave nothing behind but a console warning: the row
    // said `failed` and nobody looked. The reason goes where an admin reads
    // things, so the next outage is visible the same day.
    // actorId 0 is the system: no person performed this action.
    await db.insert(auditLogs).values({
      actorId: 0,
      action: "notification.email_failed",
      entityType: "notification",
      entityId: notificationId,
      notes: delivery.reason,
    }).catch((error: unknown) => {
      console.warn("[Notification] Could not record the email failure:", error instanceof Error ? error.message : String(error));
    });
  }

  return {
    notificationId,
    email: { status: delivery.status, ...(delivery.status === "failed" ? { reason: delivery.reason } : {}) },
  };
}

/** The id-only form, for callers that do not show the delivery to anyone. */
export async function notifyUser(input: NotificationInput): Promise<number | null> {
  return (await notifyUserDetailed(input)).notificationId;
}

export async function safeNotifyUserDetailed(input: NotificationInput): Promise<NotificationDelivery> {
  try {
    return await notifyUserDetailed(input);
  } catch (error) {
    console.error("[Notification] Failed to create notification:", error);
    return { notificationId: null, email: { status: "failed", reason: "notification_failed" } };
  }
}

export async function safeNotifyUser(input: NotificationInput): Promise<number | null> {
  try {
    return await notifyUser(input);
  } catch (error) {
    console.error("[Notification] Failed to create notification:", error);
    return null;
  }
}

/**
 * Admin inbox that receives partner/listing alerts. Defaults to the platform's
 * operations address; override with ADMIN_ALERT_EMAIL.
 */
export function adminAlertEmail(): string {
  return process.env.ADMIN_ALERT_EMAIL?.trim() || "contact.altusplace@gmail.com";
}

export type AdminAlertInput = {
  title: string;
  message: string;
  href?: string;
  /** Reply-To for the email, when the alert is about a person who expects an answer. */
  replyTo?: string;
  type?: NotificationType;
  entityType?: string;
  entityId?: number;
  dedupeKey?: string;
};

/**
 * Lightweight admin alert: emits ONE transactional email (Resend) to the admin
 * inbox and persists an in-app notification for every operator account.
 * Never throws — alerts must never block the business flow (mirrors the
 * audit-logging contract).
 */
export async function alertAdmins(input: AdminAlertInput): Promise<void> {
  try {
    await sendTransactionalEmail({
      to: adminAlertEmail(),
      subject: input.title,
      ...buildEmailContent(input.title, input.message, input.href),
      replyTo: input.replyTo,
    });

    const db = await getDb();
    if (!db) return;
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.role, ["admin", "SUPER_ADMIN"]))
      .limit(50);
    for (const admin of admins) {
      await safeNotifyUser({
        userId: admin.id,
        type: input.type ?? "system",
        title: input.title,
        message: input.message,
        href: input.href,
        entityType: input.entityType,
        entityId: input.entityId,
        dedupeKey: input.dedupeKey ? `admin:${input.dedupeKey}` : undefined,
      });
    }
  } catch (error) {
    console.error("[AdminAlert] failed:", error instanceof Error ? error.message : String(error));
  }
}

export type WhatsAppDeliveryResult =
  | { status: "sent"; messageId?: string }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

/**
 * Sends an instant WhatsApp Business Cloud API text message to a Moroccan
 * number. Skips cleanly when the provider is not configured so the booking
 * flow is never blocked.
 */
export async function sendWhatsAppText(to: string | null | undefined, body: string): Promise<WhatsAppDeliveryResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const normalized = to ? normalizeWhatsAppNumber(to) : null;
  if (!token || !phoneNumberId) {
    return { status: "skipped", reason: "whatsapp_provider_not_configured" };
  }
  if (!normalized) {
    return { status: "skipped", reason: "invalid_recipient_number" };
  }
  try {
    const version = process.env.WHATSAPP_API_VERSION || "v20.0";
    const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: normalized,
        type: "text",
        text: { body },
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      if (response.status === 401) {
        console.error(
          `[WhatsApp] auth rejected (HTTP 401): WHATSAPP_ACCESS_TOKEN is present but Graph refused it — it is expired, revoked, or stale. Replace it with a fresh token from Meta (App > WhatsApp > API Setup).`,
        );
        return { status: "failed", reason: "provider_401_invalid_whatsapp_token" };
      }
      console.warn(`[WhatsApp] Provider rejected message (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`);
      return { status: "failed", reason: `provider_${response.status}` };
    }
    const json = (await response.json().catch(() => null)) as { messages?: Array<{ id?: string }> } | null;
    return { status: "sent", messageId: json?.messages?.[0]?.id };
  } catch (error) {
    console.warn("[WhatsApp] Provider request failed:", error instanceof Error ? error.message : String(error));
    return { status: "failed", reason: "provider_network_error" };
  }
}

export function buildEmailContent(title: string, message: string, actionUrl?: string) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message).replaceAll("\n", "<br />");
  const safeActionUrl = actionUrl && /^https:\/\//.test(actionUrl) ? actionUrl : undefined;
  const action = safeActionUrl
    ? `<p><a href="${safeActionUrl}" style="background:#E57C23;color:#fff;padding:10px 16px;text-decoration:none;border-radius:8px;display:inline-block">فتح المنصة / Ouvrir la plateforme</a></p>`
    : "";

  return {
    html: `<div dir="auto" style="font-family:Arial,sans-serif;line-height:1.7;color:#0B3C5D"><h2>${safeTitle}</h2><p>${safeMessage}</p>${action}<hr /><small>ALTUSplace Morocco</small></div>`,
    text: `${title}\n\n${message}${safeActionUrl ? `\n\n${safeActionUrl}` : ""}\n\nALTUSplace Morocco`,
  };
}
