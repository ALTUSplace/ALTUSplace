import { COOKIE_NAME } from "@shared/const";
import { computeWeightedOverall } from "@shared/rating";
import { normalizeWaNumber, whatsappNumberSchema } from "@shared/whatsapp";
import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { TRPCError } from "@trpc/server";
import { parse as parseCookie } from "cookie";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, ownerProcedure, partnerProcedure, protectedProcedure, publicProcedure, router, spamGuard, superAdminProcedure } from "./_core/trpc";
import { getDb, withTransaction } from "./db";
import { PLATFORM_SETTINGS_PUBLIC_COLUMNS, defaultPlatformSettings, sanitizePlatformSettingsSnapshot } from "./platformSettingsPolicy";
import { evaluateBecomeAgencyAccess, isElevatedRole } from "./becomeAgencyPolicy";
import { PUBLIC_LISTING_STATUSES, describeListingStatus, hoursBetween, isReviewApprovedStatus, medianHours } from "./constants/listingStatuses";
import { logger } from "./_core/logger";
import { claimOnce } from "./_core/idempotency";
import { listings, listingAnalyticsEvents, listingComments, bookings, reviews, users, favorites, commercialLeaseContracts, notifications, platformSettings, commissionTiers, escrowEntries, payoutRequests, disputes, disputeAttachments, supportTickets, payments, invoices, kycSubmissions, bookingVouchers, bookingMessages, auditLogs, refundRequests, transactions, partnerApplications, translations } from "../drizzle/schema";
import { eq, and, lte, gte, lt, gt, asc, desc, count, isNull, isNotNull, inArray, ne, or, not, ilike, sql, getTableColumns, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { fetchListingRatingBreakdown, fetchListingReviewSummary, normalizeSummary } from "./reviewStats";
import { safeNotifyUser, buildEmailContent, sendWhatsAppText, normalizeWhatsAppNumber, alertAdmins } from "./notificationService";
import { generateCarRentalContractPdf } from "./carRentalPdf";
import { z } from "zod";
import { storageGet, storagePut, storageRemove } from "./storage";
import { rcApprovalState, rcDocumentShapeProblem, sha256Hex } from "./verification/rcDocument";
import { INLINE_VERIFICATION_BUDGET_MS } from "./verification/listingVerifier";
import { autoPublishDisabledByEnv, autoPublishEnabled, loadAgencyProfile, verifyAndApply } from "./verification/applyDecision";
import { AGENCY_MESSAGES, type VerificationCode } from "../shared/listingVerification";
import { generateServerCommercialLeasePdf } from "./commercialLeasePdf";
import { createHeartbeatJob } from "./_core/heartbeat";
import { calculateInvoiceTotals, createInvoiceNumber } from "./billing";
import { buildVoucherOwnerMessage, buildVoucherRenterMessage, createMapsSearchUrl, createVoucherCode } from "../shared/voucher";
import { escapeIcal, parseIcalEvents, validateIcalImportUrl } from "../shared/ical";
import { syncListingIcal } from "./ical";
import { CANCELLATION_POLICY_VERSION, CANCELLATION_POLICY_TEXT, CANCELLATION_POLICY_FINGERPRINT } from "../shared/cancellationPolicySnapshot";
import { invalidateListingMediaCache } from "./_core/storageProxy";
import { createImageVerificationProof, ORIGINAL_IMAGE_REJECTION_MESSAGE, verifyImageVerificationProof, verifyOriginalListingImage } from "./imageVerification";
import { applyListingWatermark } from "./imageWatermark";
import { isRangeAvailable, overlaps, parseBlockedRanges, parseDateRange } from "./availability";
import { getTranslatedListing, getTranslationStats, invalidateTranslationCache, isTranslationAvailable, SUPPORTED_LANGUAGES, translateWithAws } from "./_core/translation";
import { ENV } from "./_core/env";
import { partnerOpenId } from "./_core/partnerAuth";
import { getKycStatusPayload } from "./verification/eligibility";
import { assertKycEligibleToBook } from "./verification/eligibility";
import { maskDocumentNumber, normalizeBookingCategory } from "./verification/requirements";
import { listingOwnerFlags } from "./listingOwnerFlags";
import { ADDONS_CATALOG, calculateAddOnsTotal, CAR_ADDON_IDS, isAddOnId, PROPERTY_ADDON_IDS } from "./addons";
import { createEscrowEntry, freezeEscrowEntry, getGlobalCommission, getTierCommission, mediateEscrowEntry, releaseEscrowEntry, resolveEffectiveCommission, upsertGlobalCommission, upsertTierCommission, VENDOR_TIERS } from "./escrow";
import { createProviderCharge, gatewaySupportsCurrency, type GatewayCode } from "./payments/providers";
import { convertFromMAD, resolveExchangeRates } from "./payments/exchangeRates";
import { isPayzoneConfigured, buildPayzoneRedirect, createPayzoneOrderRef } from "./payments/payzone";
import { isPaytabsConfigured, createPaytabsTransaction, createPaytabsOrderId } from "./payments/paytabs";
import { cashVoucherExpiry } from "./payments/cashVoucher";
import { insertGatewayTransaction, reserveCashVoucherReference } from "./payments/transactionLedger";
import type { GatewayRedirect } from "./payments/types";

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Strips private fields from listing rows before they are exposed through
 * public procedures:
 *   - icalImportUrl / icalExportToken — private calendar sync secrets;
 *   - whatsappPhone (M-7) — the owner's PRIVATE booking-alert number. It is
 *     never part of a public listing payload; listings.getById re-attaches it
 *     only for the listing's own owner or an admin.
 * The owner-only listing queries keep the full row.
 */
function toPublicListing<T extends object>(row: T): T {
  if (!row) return row;
  const safe = { ...row } as Record<string, unknown>;
  delete safe.icalImportUrl;
  delete safe.icalExportToken;
  delete safe.whatsappPhone;
  return safe as T;
}

/**
 * Adds the derived review fields every listing row needs before it reaches a
 * dashboard: the two facts `status` conflates (review + availability), whether
 * the public catalog shows the row, and — while it waits — how long it has been
 * waiting.
 *
 * `reviewSubmittedAt` is null on rows created before migration 0026, so the
 * fallback is `createdAt`: the wait is then measured from the only timestamp
 * that row has, which is what the agency experienced anyway.
 */
function withReviewState<T extends { status: string; reviewSubmittedAt?: Date | null; createdAt?: Date | null }>(row: T, now: Date = new Date()) {
  const review = describeListingStatus(row.status);
  return {
    ...row,
    review,
    waitingHours: review.review === "pending" ? hoursBetween(row.reviewSubmittedAt ?? row.createdAt ?? null, now) : null,
  };
}

/** How far back the measured review time looks. */
const REVIEW_SAMPLE_WINDOW_DAYS = 90;

/**
 * The measured review time, for both the owner's queue and the agency's own
 * dashboard.
 *
 * `medianReviewHours` is null until the platform has decided at least one
 * listing. That is deliberate: a hard-coded "24 hours" would be a service
 * promise nobody made, and a 0 would read as "instant". The screens say "no
 * average yet" instead.
 */
async function computeReviewInfo(db: Awaited<ReturnType<typeof getDb>>, ownerId?: number) {
  if (!db) {
    return { windowDays: REVIEW_SAMPLE_WINDOW_DAYS, sampleSize: 0, medianReviewHours: null as number | null, pendingCount: 0, oldestWaitingHours: null as number | null };
  }
  const since = new Date(Date.now() - REVIEW_SAMPLE_WINDOW_DAYS * 86_400_000);
  const now = new Date();
  const ownerScope = ownerId === undefined ? undefined : eq(listings.ownerId, ownerId);

  const decided = await db.select({ reviewedAt: listings.reviewedAt, reviewSubmittedAt: listings.reviewSubmittedAt, createdAt: listings.createdAt })
    .from(listings)
    .where(and(isNotNull(listings.reviewedAt), gte(listings.reviewedAt, since), ownerScope));
  const durations = decided
    .map((row) => hoursBetween(row.reviewSubmittedAt ?? row.createdAt, row.reviewedAt))
    .filter((value): value is number => value !== null);

  const pending = await db.select({ reviewSubmittedAt: listings.reviewSubmittedAt, createdAt: listings.createdAt })
    .from(listings)
    .where(and(eq(listings.status, "Pending"), ownerScope));
  const waits = pending
    .map((row) => hoursBetween(row.reviewSubmittedAt ?? row.createdAt, now))
    .filter((value): value is number => value !== null);

  return {
    windowDays: REVIEW_SAMPLE_WINDOW_DAYS,
    sampleSize: durations.length,
    medianReviewHours: medianHours(durations),
    pendingCount: pending.length,
    oldestWaitingHours: waits.length ? Math.max(...waits) : null,
  };
}

/**
 * Hard server-side cap on how many listing rows a public catalogue query may
 * materialize. Both `listings.list` and `listings.search` paginate in memory, so
 * without a DB-level limit an unauthenticated caller could force the process to
 * load the entire table. 500 sits comfortably above the 200-row client page cap.
 */
const MAX_LISTING_ROWS = 500;

async function writeAuditLog(input: {
  actorId: number;
  action: string;
  entityType: string;
  entityId?: number;
  beforeData?: unknown;
  afterData?: unknown;
  /**
   * Human-readable reason for a moderation decision. It gets its own column
   * rather than living inside `afterData`, so the audit feed can render it
   * without parsing JSON and it survives a change to the payload shape.
   */
  notes?: string | null;
}) {
  const db = await getDb();
  if (!db) return;
  await db.insert(auditLogs).values({
    actorId: input.actorId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    beforeData: input.beforeData === undefined ? null : JSON.stringify(input.beforeData),
    afterData: input.afterData === undefined ? null : JSON.stringify(input.afterData),
    // `?? null` stores SQL NULL; `notes` must never be the string "undefined".
    notes: input.notes ?? null,
  });
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(({ ctx }) => {
      const user = ctx.user;
      if (!user) return null;
      return {
        id: user.id,
        openId: user.openId,
        name: user.name,
        email: user.email,
        whatsappPhone: user.whatsappPhone,
        whatsappNumber: user.whatsappNumber,
        commercialRegister: user.commercialRegister,
        agencyName: user.agencyName,
        agencyLogoUrl: user.agencyLogoUrl,
        agencyPhone: user.agencyPhone,
        agencyEmail: user.agencyEmail,
        agencyAddress: user.agencyAddress,
        agencyWebsite: user.agencyWebsite,
        loginMethod: user.loginMethod,
        role: user.role,
        accountStatus: user.accountStatus,
      };
    }),
    updateProfile: protectedProcedure
      .input(z.object({
        whatsappPhone: z.string().trim().max(32).refine((value) => !value || normalizeWhatsAppNumber(value) !== null, "رقم واتساب غير صالح - أدخل الرقم بالصيغة الدولية.").optional().nullable(),
        commercialRegister: z.string().trim().max(120).optional().nullable(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const normalize = (value?: string | null) => value?.trim() || null;
        await db.update(users).set({
          whatsappPhone: normalizeWhatsAppNumber(input.whatsappPhone ?? "") ?? null,
          commercialRegister: normalize(input.commercialRegister),
        }).where(eq(users.id, ctx.user!.id));
        return { success: true as const };
      }),
    becomeAgency: protectedProcedure
      .input(z.object({
        agencyName: z.string().trim().min(2).max(80),
        commercialRegister: z.string().trim().max(120).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        // H1: self-service privilege elevation (user → owner/agency) must
        // require an admin-approved partner application. An already-elevated
        // role short-circuits to the original CONFLICT guard and needs no
        // lookup. See server/becomeAgencyPolicy.ts for the full rationale.
        const alreadyElevated = isElevatedRole(ctx.user!.role);
        let hasApprovedApplication = false;
        if (!alreadyElevated) {
          // `partner_applications` has no userId — the join key is the
          // normalized email (both writers trim + lowercase on input).
          const email = ctx.user!.email?.trim().toLowerCase() || null;
          if (email) {
            const approved = await db
              .select({ id: partnerApplications.id })
              .from(partnerApplications)
              .where(and(
                eq(partnerApplications.email, email),
                eq(partnerApplications.status, "approved"),
              ))
              .limit(1);
            hasApprovedApplication = approved.length > 0;
          }
        }
        const access = evaluateBecomeAgencyAccess({
          role: ctx.user!.role,
          hasApprovedApplication,
        });
        if (!access.allowed) {
          throw new TRPCError({ code: access.code, message: access.message });
        }
        const beforeRole = ctx.user!.role;
        try {
          await db.update(users).set({
            role: 'owner',
            agencyName: input.agencyName,
            commercialRegister: input.commercialRegister?.trim() || null,
          }).where(eq(users.id, ctx.user!.id));
        } catch (error) {
          console.error("[becomeAgency] Failed to promote user", { userId: ctx.user!.id, error });
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "تعذر إتمام التسجيل. حاول مرة أخرى أو تواصل مع الدعم." });
        }
        try {
          await writeAuditLog({
            actorId: ctx.user!.id,
            action: "auth.become_agency",
            entityType: "user",
            entityId: ctx.user!.id,
            beforeData: { role: beforeRole },
            afterData: { role: 'owner', agencyName: input.agencyName },
          });
        } catch (error) {
          // Audit logging must never roll back a successful registration.
          console.warn("[becomeAgency] Audit log failed", { userId: ctx.user!.id, error });
        }
        return { success: true as const, role: 'owner' as const };
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  agency: router({
    /**
     * Public agency page. The business face, the published offers, and only the
     * trust numbers that can be computed from real rows: completed bookings
     * (confirmed, end date in the past) and customer reviews. Both are 0 until
     * the first booking completes, and the page renders an honest empty state
     * rather than a placeholder score.
     */
    publicProfile: publicProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return null;
        const ownerRows = await db
          .select({
            id: users.id,
            agencyName: users.agencyName,
            name: users.name,
            city: users.agencyCity,
            logoUrl: users.agencyLogoUrl,
            address: users.agencyAddress,
            website: users.agencyWebsite,
            hours: users.agencyHours,
          })
          .from(users)
          .where(eq(users.id, input.id))
          .limit(1);
        const owner = ownerRows[0];
        if (!owner) return null;

        const rows = await db
          .select({ listing: listings })
          .from(listings)
          .where(and(eq(listings.ownerId, owner.id), inArray(listings.status, PUBLIC_LISTING_STATUSES)))
          .orderBy(desc(listings.createdAt))
          .limit(MAX_LISTING_ROWS);

        const completedRows = await db
          .select({ count: sql<number>`count(*)::int4` })
          .from(bookings)
          .innerJoin(listings, eq(bookings.listingId, listings.id))
          .where(and(
            eq(listings.ownerId, owner.id),
            eq(bookings.status, "Confirmed"),
            lt(bookings.endDate, new Date()),
          ));

        const reviewRows = await db
          .select({
            average: sql<number>`coalesce(round(avg(${reviews.rating})::numeric, 1)::float8, 0)`,
            count: sql<number>`count(*)::int4`,
          })
          .from(reviews)
          .innerJoin(listings, eq(reviews.listingId, listings.id))
          .where(eq(listings.ownerId, owner.id));

        return {
          agency: owner,
          listings: rows.map(({ listing }) => toPublicListing({ ...listing })),
          stats: {
            publishedListings: rows.length,
            completedBookings: Number(completedRows[0]?.count ?? 0),
            reviewCount: Number(reviewRows[0]?.count ?? 0),
            averageRating: Number(reviewRows[0]?.average ?? 0),
          },
        };
      }),

    settings: partnerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
      const rows = await db.select({
        agencyName: users.agencyName,
        agencyLogoUrl: users.agencyLogoUrl,
        agencyPhone: users.agencyPhone,
        agencyEmail: users.agencyEmail,
        agencyAddress: users.agencyAddress,
        agencyWebsite: users.agencyWebsite,
        agencyLatitude: users.agencyLatitude,
        agencyLongitude: users.agencyLongitude,
        agencyHours: users.agencyHours,
        commercialRegister: users.commercialRegister,
        whatsappPhone: users.whatsappPhone,
        whatsappNumber: users.whatsappNumber,
        // The registre de commerce. The columns are read to run the verifier's
        // own `rcApprovalState` over them — approval is bound to the file's
        // sha256, so "approved" and "replaced since approval" are different
        // facts and a boolean cannot carry them. The key and the hashes are
        // stripped below: the key is private and a hash is a reusable
        // fingerprint of a private document.
        rcUploadedAt: users.rcDocumentUploadedAt,
        rcMimeType: users.rcDocumentMimeType,
        rcSize: users.rcDocumentSize,
        rcVerifiedAt: users.rcVerifiedAt,
        rcDocumentKey: users.rcDocumentKey,
        rcDocumentSha256: users.rcDocumentSha256,
        rcApprovedSha256: users.rcApprovedSha256,
      }).from(users).where(eq(users.id, ctx.user!.id)).limit(1);
      const row = rows[0];
      if (!row) return null;
      const rcState = rcApprovalState({
        document:
          row.rcDocumentKey && row.rcDocumentSha256 && row.rcMimeType
            ? { key: row.rcDocumentKey, mimeType: row.rcMimeType, byteSize: row.rcSize ?? 0, sha256: row.rcDocumentSha256 }
            : null,
        approvedAt: row.rcVerifiedAt,
        approvedSha256: row.rcApprovedSha256,
      });
      const { rcDocumentKey: _key, rcDocumentSha256: _sha, rcApprovedSha256: _approvedSha, ...safe } = row;
      return { ...safe, rcState };
    }),
    statusSummary: partnerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      // One return shape, whether or not the database answered: the client reads
      // `listings` and the counts, and a second "empty" literal would let the two
      // drift apart.
      const owned = db
        ? await db.select({
          id: listings.id, title: listings.title, city: listings.city, category: listings.category, status: listings.status,
          reviewSubmittedAt: listings.reviewSubmittedAt, reviewedAt: listings.reviewedAt, reviewNotes: listings.reviewNotes, createdAt: listings.createdAt,
        })
          .from(listings).where(eq(listings.ownerId, ctx.user!.id)).orderBy(desc(listings.createdAt))
        : [];
      const now = new Date();
      const rows = owned.map((listing) => withReviewState(listing, now));
      // Counts come from the same descriptor the badges render, so a listing can
      // never be counted as "published" on one line and shown as "pending" on
      // the next. `published` means "a visitor can see it"; an approved car that
      // is booked or in maintenance is counted under `unavailable` instead.
      return {
        total: rows.length,
        counts: {
          pending: rows.filter((listing) => listing.review.review === "pending").length,
          published: rows.filter((listing) => listing.review.publiclyVisible).length,
          rejected: rows.filter((listing) => listing.review.review === "rejected").length,
          unavailable: rows.filter((listing) => listing.review.review === "approved" && !listing.review.publiclyVisible).length,
        },
        reviewInfo: await computeReviewInfo(db, ctx.user!.id),
        listings: rows,
      };
    }),
    updateSettings: partnerProcedure
      .input(z.object({
        agencyName: z.string().trim().max(180).optional().nullable(),
        agencyPhone: z.string().trim().max(32).optional().nullable(),
        agencyEmail: z.string().trim().email().max(320).optional().nullable(),
        agencyAddress: z.string().trim().max(255).optional().nullable(),
        agencyWebsite: z.string().trim().url().max(255).optional().nullable(),
        agencyLatitude: z.string().trim().regex(/^-?\d{1,2}(?:\.\d{1,8})?$/).max(32).optional().nullable(),
        agencyLongitude: z.string().trim().regex(/^-?\d{1,3}(?:\.\d{1,8})?$/).max(32).optional().nullable(),
        agencyHours: z.string().trim().max(2000).optional().nullable(),
        commercialRegister: z.string().trim().max(120).optional().nullable(),
        whatsappPhone: z.string().trim().max(32).refine((value) => !value || normalizeWhatsAppNumber(value) !== null, "رقم واتساب غير صالح - أدخل الرقم بالصيغة الدولية.").optional().nullable(),
        whatsappNumber: whatsappNumberSchema,
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const normalize = (value?: string | null) => value?.trim() || null;
        await db.update(users).set({
          agencyName: normalize(input.agencyName),
          agencyPhone: normalize(input.agencyPhone),
          agencyEmail: normalize(input.agencyEmail),
          agencyAddress: normalize(input.agencyAddress),
          agencyWebsite: normalize(input.agencyWebsite),
          agencyLatitude: normalize(input.agencyLatitude),
          agencyLongitude: normalize(input.agencyLongitude),
          agencyHours: normalize(input.agencyHours),
          commercialRegister: normalize(input.commercialRegister),
          whatsappPhone: normalizeWhatsAppNumber(input.whatsappPhone ?? "") ?? null,
          whatsappNumber: input.whatsappNumber ? normalizeWaNumber(input.whatsappNumber) : null,
        }).where(eq(users.id, ctx.user!.id));
        await writeAuditLog({ actorId: ctx.user!.id, action: "agency.settings.updated", entityType: "user", entityId: ctx.user!.id, afterData: { agencyName: normalize(input.agencyName), agencyPhone: normalize(input.agencyPhone), agencyEmail: normalize(input.agencyEmail), whatsappPhone: normalizeWhatsAppNumber(input.whatsappPhone ?? "") ?? null, whatsappNumber: normalizeWaNumber(input.whatsappNumber ?? "") ?? null } });
        return { success: true as const };
      }),
    listings: partnerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const owned = await db.select().from(listings).where(eq(listings.ownerId, ctx.user!.id)).orderBy(desc(listings.createdAt));
      if (!owned.length) return [];
      const events = await db.select({ listingId: listingAnalyticsEvents.listingId, eventType: listingAnalyticsEvents.eventType, total: count() })
        .from(listingAnalyticsEvents)
        .where(inArray(listingAnalyticsEvents.listingId, owned.map((listing) => listing.id)))
        .groupBy(listingAnalyticsEvents.listingId, listingAnalyticsEvents.eventType);
      const counts = new Map<number, { views: number; whatsappClicks: number; contactClicks: number }>();
      for (const event of events) {
        const current = counts.get(event.listingId) ?? { views: 0, whatsappClicks: 0, contactClicks: 0 };
        if (event.eventType === "view") current.views = Number(event.total);
        if (event.eventType === "whatsapp_click") current.whatsappClicks = Number(event.total);
        if (event.eventType === "contact_click") current.contactClicks = Number(event.total);
        counts.set(event.listingId, current);
      }
      return owned.map((listing) => ({ ...listing, analytics: counts.get(listing.id) ?? { views: 0, whatsappClicks: 0, contactClicks: 0 } }));
    }),
    overview: partnerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return { totalListings: 0, availableListings: 0, unavailableListings: 0, activeBookings: 0, views: 0, whatsappClicks: 0, contactClicks: 0, grossRevenue: 0, netRevenue: 0 };
      const owned = await db.select({ id: listings.id, status: listings.status }).from(listings).where(eq(listings.ownerId, ctx.user!.id));
      const listingIds = owned.map((listing) => listing.id);
      if (!listingIds.length) return { totalListings: 0, availableListings: 0, unavailableListings: 0, activeBookings: 0, views: 0, whatsappClicks: 0, contactClicks: 0, grossRevenue: 0, netRevenue: 0 };
      const [eventRows, bookingRows] = await Promise.all([
        db.select({ eventType: listingAnalyticsEvents.eventType, total: count() }).from(listingAnalyticsEvents).where(inArray(listingAnalyticsEvents.listingId, listingIds)).groupBy(listingAnalyticsEvents.eventType),
        db.select({ status: bookings.status, totalPrice: bookings.totalPrice, netProfit: bookings.netProfit }).from(bookings).where(inArray(bookings.listingId, listingIds)),
      ]);
      const eventTotals = { views: 0, whatsappClicks: 0, contactClicks: 0 };
      for (const row of eventRows) {
        if (row.eventType === "view") eventTotals.views = Number(row.total);
        if (row.eventType === "whatsapp_click") eventTotals.whatsappClicks = Number(row.total);
        if (row.eventType === "contact_click") eventTotals.contactClicks = Number(row.total);
      }
      return {
        totalListings: owned.length,
        availableListings: owned.filter((listing) => listing.status === "Published" || listing.status === "Available").length,
        unavailableListings: owned.filter((listing) => listing.status === "Rented" || listing.status === "Rejected").length,
        activeBookings: bookingRows.filter((booking) => booking.status === "Pending" || booking.status === "Confirmed").length,
        ...eventTotals,
        grossRevenue: bookingRows.filter((booking) => booking.status === "Confirmed").reduce((sum, booking) => sum + Number(booking.totalPrice), 0),
        netRevenue: bookingRows.filter((booking) => booking.status === "Confirmed").reduce((sum, booking) => sum + Number(booking.netProfit), 0),
      };
    }),
    analyticsTimeline: partnerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const owned = await db.select({ id: listings.id }).from(listings).where(eq(listings.ownerId, ctx.user!.id));
      const listingIds = owned.map((listing) => listing.id);
      if (!listingIds.length) return [];
      const since = new Date();
      since.setUTCHours(0, 0, 0, 0);
      since.setUTCDate(since.getUTCDate() - 29);
      const rows = await db.select({
        day: sql<string>`DATE(${listingAnalyticsEvents.createdAt})`,
        eventType: listingAnalyticsEvents.eventType,
        total: count(),
      }).from(listingAnalyticsEvents)
        .where(and(inArray(listingAnalyticsEvents.listingId, listingIds), gte(listingAnalyticsEvents.createdAt, since)))
        .groupBy(sql`DATE(${listingAnalyticsEvents.createdAt})`, listingAnalyticsEvents.eventType)
        .orderBy(sql`DATE(${listingAnalyticsEvents.createdAt})`);
      return rows.map((row) => ({ day: String(row.day), eventType: row.eventType, total: Number(row.total) }));
    }),
    exportAnalyticsCsv: partnerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
      const owned = await db.select({
        id: listings.id,
        title: listings.title,
        category: listings.category,
        status: listings.status,
        createdAt: listings.createdAt,
      }).from(listings).where(eq(listings.ownerId, ctx.user!.id)).orderBy(desc(listings.createdAt));
      const eventRows = owned.length
        ? await db.select({ listingId: listingAnalyticsEvents.listingId, eventType: listingAnalyticsEvents.eventType, total: count() })
          .from(listingAnalyticsEvents)
          .where(inArray(listingAnalyticsEvents.listingId, owned.map((listing) => listing.id)))
          .groupBy(listingAnalyticsEvents.listingId, listingAnalyticsEvents.eventType)
        : [];
      const counts = new Map<number, { views: number; whatsappClicks: number; contactClicks: number }>();
      for (const event of eventRows) {
        const current = counts.get(event.listingId) ?? { views: 0, whatsappClicks: 0, contactClicks: 0 };
        if (event.eventType === "view") current.views = Number(event.total);
        if (event.eventType === "whatsapp_click") current.whatsappClicks = Number(event.total);
        if (event.eventType === "contact_click") current.contactClicks = Number(event.total);
        counts.set(event.listingId, current);
      }
      const csvField = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      const header = ["listing_id", "title", "category", "status", "views", "whatsapp_clicks", "contact_clicks", "total_contact_clicks", "created_at"];
      const rows = owned.map((listing) => {
        const analytics = counts.get(listing.id) ?? { views: 0, whatsappClicks: 0, contactClicks: 0 };
        return [listing.id, listing.title, listing.category, listing.status, analytics.views, analytics.whatsappClicks, analytics.contactClicks, analytics.whatsappClicks + analytics.contactClicks, listing.createdAt?.toISOString?.() ?? ""].map(csvField).join(",");
      });
      const date = new Date().toISOString().slice(0, 10);
      return { filename: `altusplace-agency-analytics-${date}.csv`, csv: `\uFEFF${header.map(csvField).join(",")}\n${rows.join("\n")}` };
    }),
    recentActivity: partnerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const listingIds = (await db.select({ id: listings.id }).from(listings).where(eq(listings.ownerId, ctx.user!.id))).map((row) => row.id);
      if (listingIds.length === 0) return [];
      const bookingRows = await db.select({ id: bookings.id }).from(bookings).where(inArray(bookings.listingId, listingIds));
      const bookingIds = bookingRows.map((row) => row.id).filter((id) => id !== null) as number[];
      const conds: SQL[] = [eq(auditLogs.actorId, ctx.user!.id)];
      if (listingIds.length > 0) {
        conds.push(and(inArray(auditLogs.entityType, ["listing", "user"]), inArray(auditLogs.entityId, [...listingIds, ctx.user!.id]))!);
      }
      if (bookingIds.length > 0) {
        conds.push(and(eq(auditLogs.entityType, "booking"), inArray(auditLogs.entityId, bookingIds))!);
      }
      return db.select({
        id: auditLogs.id,
        actorId: auditLogs.actorId,
        actorName: users.name,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        beforeData: auditLogs.beforeData,
        afterData: auditLogs.afterData,
        // The agency owner is the person who most needs to read the rejection
        // reason, so this feed carries it too.
        notes: auditLogs.notes,
        createdAt: auditLogs.createdAt,
      }).from(auditLogs).leftJoin(users, eq(auditLogs.actorId, users.id))
        .where(or(...conds))
        .orderBy(desc(auditLogs.createdAt))
        .limit(100);
    }),

    /**
     * The registre de commerce, uploaded by the agency itself.
     *
     * The bytes go to a private prefix that only this account and an admin can
     * read (see storageProxy), the sha256 is stored next to the key, and any
     * existing approval is cleared: a new file is a new claim, and Kamal's
     * approval was for the old bytes. Nothing here reads the document.
     */
    uploadRcDocument: partnerProcedure
      .input(
        z.object({
          fileName: z.string().trim().min(1).max(160),
          mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
          contentBase64: z.string().min(1).max(21_000_000),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const normalizedName =
          input.fileName.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-120) || "registre-commerce";
        const bytes = Buffer.from(input.contentBase64, "base64");
        const sha256 = sha256Hex(bytes);
        const shapeProblem = rcDocumentShapeProblem({
          key: `users/${ctx.user!.id}/agency-documents/${normalizedName}`,
          mimeType: input.mimeType,
          byteSize: bytes.length,
          sha256,
        });
        if (shapeProblem) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "الملف لا يصلح كوثيقة سجل تجاري: يجب أن يكون PDF أو صورة واضحة بين 20 كيلوبايت و15 ميجابايت.",
          });
        }

        const uploaded = await storagePut(
          `users/${ctx.user!.id}/agency-documents/${Date.now()}-${normalizedName}`,
          bytes,
          input.mimeType,
        );
        const previousKey = (await db
          .select({ key: users.rcDocumentKey })
          .from(users)
          .where(eq(users.id, ctx.user!.id))
          .limit(1))[0]?.key ?? null;

        await db
          .update(users)
          .set({
            rcDocumentKey: uploaded.key,
            rcDocumentUploadedAt: new Date(),
            rcDocumentMimeType: input.mimeType,
            rcDocumentSize: bytes.length,
            rcDocumentSha256: sha256,
            rcVerifiedAt: null,
            rcVerifiedBy: null,
            rcApprovedSha256: null,
          })
          .where(eq(users.id, ctx.user!.id));

        // The replaced file is removed rather than left behind: keeping an old
        // RC in the bucket serves no purpose once it has been superseded.
        if (previousKey && previousKey !== uploaded.key) {
          try {
            await storageRemove(previousKey);
          } catch (error) {
            console.error("[agency] could not delete the replaced RC document", error);
          }
        }

        await writeAuditLog({
          actorId: ctx.user!.id,
          action: "agency.rc_uploaded",
          entityType: "user",
          entityId: ctx.user!.id,
          afterData: { mimeType: input.mimeType, byteSize: bytes.length },
          notes: "وثيقة سجل تجاري مرفوعة، بانتظار الاعتماد.",
        });
        await alertAdmins({
          type: "system",
          title: "سجل تجاري جديد للمراجعة / Registre de commerce à valider",
          message: `رفعت ${ctx.user!.agencyName ?? ctx.user!.name ?? "وكالة"} وثيقة سجل تجاري. اعتمدها مرة واحدة لتصبح إعلاناتها تُنشر آلياً.`,
          href: "/admin",
          entityType: "user",
          entityId: ctx.user!.id,
          dedupeKey: `agency-rc-uploaded:${ctx.user!.id}:${sha256.slice(0, 12)}`,
        });

        return { key: uploaded.key, sha256 };
      }),

    /**
     * "An agency can ask for its documents to be removed and that must actually
     * delete them, not just hide them." The bytes are deleted first; the columns
     * are cleared only once that succeeded, so a failed delete leaves the key on
     * the row and can be retried instead of orphaning the object.
     */
    deleteMyDocuments: partnerProcedure.mutation(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Database unavailable");
      const [row] = await db
        .select({ key: users.rcDocumentKey })
        .from(users)
        .where(eq(users.id, ctx.user!.id))
        .limit(1);
      const key = row?.key ?? null;

      if (key) {
        try {
          await storageRemove(key);
        } catch (error) {
          console.error("[agency] RC deletion failed", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "تعذر حذف الوثيقة. لم يُحذف شيء، أعد المحاولة.",
          });
        }
      }

      await db
        .update(users)
        .set({
          rcDocumentKey: null,
          rcDocumentUploadedAt: null,
          rcDocumentMimeType: null,
          rcDocumentSize: null,
          rcDocumentSha256: null,
          rcApprovedSha256: null,
          rcVerifiedAt: null,
          rcVerifiedBy: null,
        })
        .where(eq(users.id, ctx.user!.id));

      await writeAuditLog({
        actorId: ctx.user!.id,
        action: "agency.documents_deleted",
        entityType: "user",
        entityId: ctx.user!.id,
        afterData: { rcDocumentDeleted: Boolean(key) },
        notes: "حذف الوكالة لوثيقة السجل التجاري بناءً على طلبها.",
      });

      return { success: true as const, deleted: Boolean(key) };
    }),
  }),

  notifications: router({
    list: protectedProcedure
      .input(z.object({ unreadOnly: z.boolean().optional().default(false) }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) return [];
        const filters = [eq(notifications.userId, ctx.user!.id)];
        if (input.unreadOnly) filters.push(isNull(notifications.readAt));
        return db.select().from(notifications)
          .where(and(...filters))
          .orderBy(desc(notifications.createdAt))
          .limit(50);
      }),

    unreadCount: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return 0;
      const result = await db.select({ value: count() }).from(notifications)
        .where(and(eq(notifications.userId, ctx.user!.id), isNull(notifications.readAt)));
      return Number(result[0]?.value ?? 0);
    }),

    markRead: protectedProcedure
      .input(z.object({ notificationId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        await db.update(notifications)
          .set({ readAt: new Date() })
          .where(and(eq(notifications.id, input.notificationId), eq(notifications.userId, ctx.user!.id)));
        return { success: true };
      }),

    markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Database unavailable");
      await db.update(notifications)
        .set({ readAt: new Date() })
        .where(and(eq(notifications.userId, ctx.user!.id), isNull(notifications.readAt)));
      return { success: true };
    }),
  }),

  messages: router({
    listByBooking: protectedProcedure
      .input(z.object({ bookingId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) return [];
        const bookingRows = await db.select({ renterId: bookings.renterId, ownerId: listings.ownerId })
          .from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id))
          .where(eq(bookings.id, input.bookingId)).limit(1);
        const booking = bookingRows[0];
        if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "الحجز غير موجود." });
        const canRead = ctx.user!.role === "admin" || ctx.user!.id === booking.renterId || ctx.user!.id === booking.ownerId;
        if (!canRead) throw new TRPCError({ code: "FORBIDDEN", message: "لا يمكنك الوصول إلى رسائل هذا الحجز." });
        return db.select({ id: bookingMessages.id, bookingId: bookingMessages.bookingId, senderId: bookingMessages.senderId, recipientId: bookingMessages.recipientId, body: bookingMessages.body, readAt: bookingMessages.readAt, createdAt: bookingMessages.createdAt, senderName: users.name })
          .from(bookingMessages).leftJoin(users, eq(bookingMessages.senderId, users.id))
          .where(eq(bookingMessages.bookingId, input.bookingId)).orderBy(bookingMessages.createdAt);
      }),
    send: protectedProcedure
      .input(z.object({ bookingId: z.number().int().positive(), body: z.string().trim().min(1).max(2000) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const bookingRows = await db.select({ renterId: bookings.renterId, ownerId: listings.ownerId, listingTitle: listings.title })
          .from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id))
          .where(eq(bookings.id, input.bookingId)).limit(1);
        const booking = bookingRows[0];
        if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "الحجز غير موجود." });
        const participants = [booking.renterId, booking.ownerId];
        if (!participants.includes(ctx.user!.id)) throw new TRPCError({ code: "FORBIDDEN", message: "المراسلة متاحة فقط لأطراف الحجز." });
        const recipientId = ctx.user!.id === booking.renterId ? booking.ownerId : booking.renterId;
        const [inserted] = await db.insert(bookingMessages).values({ bookingId: input.bookingId, senderId: ctx.user!.id, recipientId, body: input.body }).returning({ insertId: bookingMessages.id });
        const messageId = Number(inserted.insertId);
        await safeNotifyUser({ userId: recipientId, type: "system", title: "رسالة جديدة حول الحجز / Nouveau message", message: input.body.slice(0, 180), href: `/my-bookings?booking=${input.bookingId}`, entityType: "booking_message", entityId: messageId });
        return { success: true as const, messageId };
      }),
    markRead: protectedProcedure
      .input(z.object({ messageId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        await db.update(bookingMessages).set({ readAt: new Date() }).where(and(eq(bookingMessages.id, input.messageId), eq(bookingMessages.recipientId, ctx.user!.id)));
        return { success: true as const };
      }),
  }),

  refunds: router({
    listMine: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(refundRequests).where(eq(refundRequests.requestedBy, ctx.user!.id)).orderBy(desc(refundRequests.createdAt)).limit(100);
    }),
    request: protectedProcedure
      .input(z.object({ bookingId: z.number().int().positive(), amount: z.number().int().positive(), reason: z.string().trim().min(5).max(2000) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const bookingRows = await db.select({ renterId: bookings.renterId, totalPrice: bookings.totalPrice, status: bookings.status, ownerId: listings.ownerId })
          .from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id)).where(eq(bookings.id, input.bookingId)).limit(1);
        const booking = bookingRows[0];
        if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "الحجز غير موجود." });
        if (ctx.user!.id !== booking.renterId && ctx.user!.id !== booking.ownerId && ctx.user!.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "لا يمكنك طلب استرداد لهذا الحجز." });
        if (input.amount > booking.totalPrice) throw new TRPCError({ code: "BAD_REQUEST", message: "مبلغ الاسترداد لا يمكن أن يتجاوز قيمة الحجز." });
        const pending = await db.select({ id: refundRequests.id }).from(refundRequests).where(and(eq(refundRequests.bookingId, input.bookingId), eq(refundRequests.status, "Pending"))).limit(1);
        if (pending.length) throw new TRPCError({ code: "CONFLICT", message: "يوجد طلب استرداد قيد المراجعة لهذا الحجز." });
        const [inserted] = await db.insert(refundRequests).values({ bookingId: input.bookingId, requestedBy: ctx.user!.id, amount: input.amount, reason: input.reason }).returning({ insertId: refundRequests.id });
        const refundId = Number(inserted.insertId);
        await writeAuditLog({ actorId: ctx.user!.id, action: "refund.requested", entityType: "refund_request", entityId: refundId, afterData: { bookingId: input.bookingId, amount: input.amount, reason: input.reason } });
        return { success: true as const, refundId };
      }),
  }),

  storage: router({
    uploadAgencyLogo: partnerProcedure
      .input(z.object({
        fileName: z.string().trim().min(1).max(160),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        contentBase64: z.string().min(1).max(8_500_000),
      }))
      .mutation(async ({ ctx, input }) => {
        const normalizedName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-120) || "agency-logo";
        const imageBuffer = Buffer.from(input.contentBase64, "base64");
        if (imageBuffer.length === 0 || imageBuffer.length > 3 * 1024 * 1024) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "حجم الشعار يجب ألا يتجاوز 3 ميجابايت." });
        }
        const uploaded = await storagePut(`users/${ctx.user!.id}/agency/${Date.now()}-${normalizedName}`, imageBuffer, input.mimeType);
        await getDb().then(async db => {
          if (db) await db.update(users).set({ agencyLogoUrl: uploaded.url }).where(eq(users.id, ctx.user!.id));
        });
        return { ...uploaded, fileName: normalizedName, mimeType: input.mimeType };
      }),
    uploadImage: partnerProcedure
      .input(z.object({
        fileName: z.string().trim().min(1).max(160),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        contentBase64: z.string().min(1).max(8_500_000),
      }))
      .mutation(async ({ ctx, input }) => {
        const normalizedName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-120) || "listing-image";
        const imageBuffer = Buffer.from(input.contentBase64, "base64");
        if (imageBuffer.length === 0 || imageBuffer.length > 6 * 1024 * 1024) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "حجم الصورة يجب أن يكون بين 1 بايت و6 ميجابايت." });
        }
        const verification = await verifyOriginalListingImage({ base64: input.contentBase64, mimeType: input.mimeType });
        if (!verification.accepted) {
          const notificationTitle = "تم رفض صورة الإعلان / Image refusée";
          const notificationMessage = `${ORIGINAL_IMAGE_REJECTION_MESSAGE}\n\nالأسباب: ${verification.reasons.join("، ") || "لم تستوفِ الصورة معايير الأصالة."}`;
          await safeNotifyUser({
            userId: ctx.user!.id,
            type: "listing_rejected",
            title: notificationTitle,
            message: notificationMessage,
            href: "/host",
            entityType: "listing_image_verification",
            dedupeKey: `listing-image-rejected:${ctx.user!.id}:${normalizedName}:${verification.confidence}`,
            email: ctx.user!.email ? { to: ctx.user!.email, subject: notificationTitle, ...buildEmailContent(notificationTitle, notificationMessage, "/host") } : undefined,
          });
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: ORIGINAL_IMAGE_REJECTION_MESSAGE,
            cause: { confidence: verification.confidence, reasons: verification.reasons },
          });
        }
        // Watermark after the originality check above — verifyOriginalListingImage
        // rejects images that already carry a watermark. The proof is still signed
        // over the untouched original so it remains a provenance anchor.
        const watermarked = await applyListingWatermark(imageBuffer, input.mimeType);
        const uploaded = await storagePut(`users/${ctx.user!.id}/listings/${Date.now()}-${normalizedName}`, watermarked.data, watermarked.contentType);
        const verificationProof = createImageVerificationProof({ ownerId: ctx.user!.id, url: uploaded.url, bytes: imageBuffer });
        return { ...uploaded, fileName: normalizedName, mimeType: input.mimeType, verification: { confidence: verification.confidence }, verificationProof };
      }),
  }),

  kyc: router({
    listMine: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db.select({
        id: kycSubmissions.id,
        applicantRole: kycSubmissions.applicantRole,
        documentType: kycSubmissions.documentType,
        originalFileName: kycSubmissions.originalFileName,
        mimeType: kycSubmissions.mimeType,
        status: kycSubmissions.status,
        rejectionReason: kycSubmissions.rejectionReason,
        submittedAt: kycSubmissions.submittedAt,
        reviewedAt: kycSubmissions.reviewedAt,
      }).from(kycSubmissions).where(eq(kycSubmissions.userId, ctx.user!.id)).orderBy(desc(kycSubmissions.submittedAt));
    }),
    status: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) {
        return {
          status: "unverified" as const,
          kycVerifiedAt: null,
          requiredDocuments: { car: ["driving_license"], property: ["national_id", "cni", "passport"] },
          approvedDocumentTypes: [] as string[],
          pendingCount: 0,
          lastRejectionReason: null,
        };
      }
      return getKycStatusPayload({ db, userId: ctx.user!.id });
    }),
    submit: protectedProcedure
      .input(z.object({
        applicantRole: z.enum(["renter", "owner", "company"]),
        documentType: z.enum(["commercial_register", "cni", "driving_license", "passport", "national_id"]),
        fileName: z.string().trim().min(1).max(255),
        mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"]),
        contentBase64: z.string().min(1).max(12_000_000),
        documentNumber: z.string().trim().min(4).max(32).optional(),
        expiryDate: z.string().optional(),
        categoryContext: z.enum(["car", "property"]).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const existing = await db.select({ id: kycSubmissions.id }).from(kycSubmissions)
          .where(and(eq(kycSubmissions.userId, ctx.user!.id), eq(kycSubmissions.status, "Pending"))).limit(1);
        if (existing.length) throw new TRPCError({ code: "CONFLICT", message: "لديك طلب تحقق قيد المراجعة بالفعل." });
        const bytes = Buffer.from(input.contentBase64, "base64");
        if (!bytes.length || bytes.length > 8 * 1024 * 1024) throw new TRPCError({ code: "BAD_REQUEST", message: "حجم المستند يجب ألا يتجاوز 8 ميجابايت." });
        const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-180) || "identity-document";
        const stored = await storagePut(`users/${ctx.user!.id}/kyc/${Date.now()}-${safeName}`, bytes, input.mimeType);
        const [created] = await db.insert(kycSubmissions).values({
          userId: ctx.user!.id,
          applicantRole: input.applicantRole,
          documentType: input.documentType,
          documentKey: stored.key,
          originalFileName: input.fileName,
          mimeType: input.mimeType,
          status: "Pending",
          ...(input.documentNumber ? { documentNumberMasked: maskDocumentNumber(input.documentNumber) } : {}),
          ...(input.expiryDate ? { expiryDate: new Date(input.expiryDate) } : {}),
          ...(input.categoryContext ? { categoryContext: input.categoryContext } : {}),
        }).returning({ id: kycSubmissions.id });
        await db.update(users).set({ kycVerificationStatus: "pending" }).where(eq(users.id, ctx.user!.id));
        return { id: created.id, status: "Pending" as const };
      }),
    adminList: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(kycSubmissions).orderBy(desc(kycSubmissions.submittedAt)).limit(100);
    }),
    review: adminProcedure
      .input(z.object({
        id: z.number().int().positive(),
        status: z.enum(["Approved", "Rejected"]),
        rejectionReason: z.string().trim().min(1).max(500).optional(),
      }).refine((value) => value.status !== "Rejected" || Boolean(value.rejectionReason), {
        message: "سبب الرفض مطلوب عند رفض طلب التحقق.",
        path: ["rejectionReason"],
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const [submission] = await db.select({ userId: kycSubmissions.userId, status: kycSubmissions.status }).from(kycSubmissions).where(eq(kycSubmissions.id, input.id)).limit(1);
        // Without this guard a missing id updated zero rows and still reported success.
        if (!submission) throw new TRPCError({ code: "NOT_FOUND", message: "طلب التحقق غير موجود." });
        const rejectionReason = input.status === "Rejected" && input.rejectionReason ? input.rejectionReason : null;
        await db.update(kycSubmissions).set({ status: input.status, rejectionReason, reviewedAt: new Date() }).where(eq(kycSubmissions.id, input.id));
        const userStatus = input.status === "Approved" ? "verified" : "rejected";
        await db.update(users).set({ kycVerificationStatus: userStatus, ...(input.status === "Approved" ? { kycVerifiedAt: new Date() } : {}) }).where(eq(users.id, submission.userId));
        await writeAuditLog({
          actorId: ctx.user.id,
          action: `kyc.${input.status === "Approved" ? "approved" : "rejected"}`,
          entityType: "kyc_submission",
          entityId: input.id,
          beforeData: { status: submission.status },
          afterData: { status: input.status, userId: submission.userId, kycVerificationStatus: userStatus },
          notes: rejectionReason,
        });
        return { success: true } as const;
      }),
    getByUserId: protectedProcedure
      .input(z.object({ userId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        // L-2: KYC status is personal data — a user may only read their OWN
        // row. Admins keep the cross-user read used by the review queue, so
        // the procedure is safe wherever it is mounted.
        if (ctx.user!.id !== input.userId && !["admin", "SUPER_ADMIN"].includes(ctx.user!.role)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "لا يمكنك الاطلاع على حالة التحقق الخاصة بمستخدم آخر." });
        }
        const db = await getDb();
        if (!db) return null;
        const [userRow] = await db.select({ kycVerificationStatus: users.kycVerificationStatus, kycVerifiedAt: users.kycVerifiedAt }).from(users).where(eq(users.id, input.userId)).limit(1);
        return userRow ?? null;
      }),
  }),
  admin: router({
    auditLogs: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: auditLogs.id, actorId: auditLogs.actorId, actorName: users.name, action: auditLogs.action, entityType: auditLogs.entityType, entityId: auditLogs.entityId, beforeData: auditLogs.beforeData, afterData: auditLogs.afterData, notes: auditLogs.notes, createdAt: auditLogs.createdAt })
        .from(auditLogs).leftJoin(users, eq(auditLogs.actorId, users.id)).orderBy(desc(auditLogs.createdAt)).limit(200);
    }),
    refundRequests: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: refundRequests.id, bookingId: refundRequests.bookingId, requestedBy: refundRequests.requestedBy, requesterName: users.name, amount: refundRequests.amount, reason: refundRequests.reason, status: refundRequests.status, adminNote: refundRequests.adminNote, reviewedBy: refundRequests.reviewedBy, createdAt: refundRequests.createdAt, reviewedAt: refundRequests.reviewedAt })
        .from(refundRequests).leftJoin(users, eq(refundRequests.requestedBy, users.id)).orderBy(desc(refundRequests.createdAt)).limit(200);
    }),
    reviewRefund: adminProcedure
      .input(z.object({ refundId: z.number().int().positive(), status: z.enum(["Approved", "Rejected", "Paid"]), adminNote: z.string().trim().max(2000).optional() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const current = await db.select().from(refundRequests).where(eq(refundRequests.id, input.refundId)).limit(1);
        if (!current[0]) throw new TRPCError({ code: "NOT_FOUND", message: "طلب الاسترداد غير موجود." });
        await db.update(refundRequests).set({ status: input.status, adminNote: input.adminNote || null, reviewedBy: ctx.user!.id, reviewedAt: new Date() }).where(eq(refundRequests.id, input.refundId));
        await writeAuditLog({ actorId: ctx.user!.id, action: "refund.reviewed", entityType: "refund_request", entityId: input.refundId, beforeData: current[0], afterData: { ...current[0], status: input.status, adminNote: input.adminNote || null } });
        await safeNotifyUser({ userId: current[0].requestedBy, type: "system", title: "تحديث طلب الاسترداد / Mise à jour du remboursement", message: `تم تحديث طلب الاسترداد #${input.refundId} إلى حالة ${input.status}.`, href: "/my-bookings", entityType: "refund_request", entityId: input.refundId });
        return { success: true as const };
      }),
    partnerApplications: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(partnerApplications).orderBy(desc(partnerApplications.createdAt)).limit(100);
    }),
    reviewPartnerApplication: adminProcedure
      .input(z.object({ id: z.number().int().positive(), decision: z.enum(["approved", "rejected"]), adminNote: z.string().trim().max(2000).optional() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const [application] = await db.select().from(partnerApplications).where(eq(partnerApplications.id, input.id)).limit(1);
        if (!application) throw new TRPCError({ code: "NOT_FOUND", message: "الطلب غير موجود." });
        if (application.status !== "pending") throw new TRPCError({ code: "BAD_REQUEST", message: "تمت مراجعة هذا الطلب بالفعل." });

        if (input.decision === "approved") {
          const emailTaken = await db.select({ id: users.id }).from(users)
            .where(eq(users.email, application.email)).limit(1);
          const openIdTaken = await db.select({ id: users.id }).from(users)
            .where(eq(users.openId, partnerOpenId(application.email))).limit(1);
          if (emailTaken[0] || openIdTaken[0]) {
            throw new TRPCError({ code: "CONFLICT", message: "هذا البريد الإلكتروني مسجل بالفعل كحساب — لا يمكن إنشاء حساب الشريك تلقائياً." });
          }
          // Vehicles declared on the application payload become live car
          // listings (category "car", status Published) as soon as the partner
          // is approved — they surface on /search?type=car and in the admin
          // listing manager immediately. The whole approval is atomic: if any
          // insert fails, the partner account and its listings roll back.
          const submittedVehicles = Array.isArray(application.vehicles) ? application.vehicles : [];
          const rawFleet = application.type === "car_rental" ? submittedVehicles : [];
          // Normalize instead of silently filtering: a vehicle that fails
          // validation aborts the approval with a clear error instead of
          // silently producing zero listings (the bug seen when payloads carry
          // no vehicles at all — formerly a silent no-op).
          const fleetVehicles = rawFleet.map((vehicle): { name: string; pricePerDay: number; year: number | null; seats: number | null; fuelType: string | undefined; transmission: string | undefined } => {
            if (!vehicle || typeof vehicle.name !== "string" || !vehicle.name.trim()) {
              throw new TRPCError({ code: "BAD_REQUEST", message: "بيانات مركبة غير مكتملة في الطلب (الاسم مطلوب) — لا يمكن اعتماد الطلب." });
            }
            if (!Number.isInteger(vehicle.pricePerDay) || vehicle.pricePerDay <= 0) {
              throw new TRPCError({ code: "BAD_REQUEST", message: `السعر اليومي لمركبة «${vehicle.name.trim().slice(0, 80)}» غير صالح — لا يمكن اعتماد الطلب.` });
            }
            return {
              name: vehicle.name.trim().slice(0, 120),
              pricePerDay: vehicle.pricePerDay,
              year: typeof vehicle.year === "number" && Number.isInteger(vehicle.year) && vehicle.year >= 1900 && vehicle.year <= 2100 ? vehicle.year : null,
              seats: typeof vehicle.seats === "number" && Number.isInteger(vehicle.seats) && vehicle.seats > 0 ? vehicle.seats : null,
              fuelType: typeof vehicle.fuelType === "string" && vehicle.fuelType.trim() ? vehicle.fuelType.trim().slice(0, 32) : undefined,
              transmission: typeof vehicle.transmission === "string" && vehicle.transmission.trim() ? vehicle.transmission.trim().slice(0, 32) : undefined,
            };
          });
          let partnerUserId: number | null = null;
          const createdListingIds: number[] = [];
          await withTransaction(async (tx) => {
            const [createdUser] = await tx.insert(users).values({
              openId: partnerOpenId(application.email),
              name: application.agencyName,
              email: application.email,
              agencyName: application.agencyName,
              agencyCity: application.city,
              agencyPhone: application.phone,
              agencyEmail: application.email,
              agencyLogoUrl: application.logoUrl ?? undefined,
              agencyWebsite: application.website ?? undefined,
              loginMethod: "partner",
              passwordHash: application.passwordHash ?? undefined,
              passwordSalt: application.passwordSalt ?? undefined,
              role: "partner",
              accountStatus: "active",
              lastSignedIn: new Date(),
            }).returning({ id: users.id });
            partnerUserId = Number(createdUser?.id ?? 0) || null;
            if (!partnerUserId) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "تعذر إنشاء حساب الشريك — حاول مرة أخرى." });
            for (const vehicle of fleetVehicles) {
              try {
                const [insertedListing] = await tx.insert(listings).values({
                  ownerId: partnerUserId,
                  title: vehicle.name,
                  description: `سيارة من أسطول «${application.agencyName}» — منشورة تلقائياً بعد اعتماد طلب الشراكة.`,
                  category: "car",
                  pricePerDay: vehicle.pricePerDay,
                  city: application.city,
                  seats: vehicle.seats,
                  year: vehicle.year,
                  fuelType: vehicle.fuelType,
                  transmission: vehicle.transmission,
                  status: "Published",
                }).returning({ id: listings.id });
                createdListingIds.push(Number(insertedListing?.id ?? 0));
              } catch (insertError) {
                logger.error("[PartnerApproval] listing insert failed — transaction will roll back", {
                  applicationId: input.id,
                  partnerUserId,
                  agencyName: application.agencyName,
                  vehicle: { ...vehicle, name: vehicle.name.slice(0, 120) },
                  error: insertError instanceof Error ? insertError.message : String(insertError),
                });
                throw insertError;
              }
            }
            await tx.update(partnerApplications).set({ status: "approved", adminNote: input.adminNote || null, reviewedAt: new Date() }).where(eq(partnerApplications.id, input.id));
          });
          logger.info("[PartnerApproval] application approved", { applicationId: input.id, partnerUserId, vehiclesCreated: createdListingIds.length, listingIds: createdListingIds, agencyName: application.agencyName, type: application.type });
          if (application.type === "car_rental" && fleetVehicles.length === 0) {
            logger.warn("[PartnerApproval] car_rental application approved with zero vehicles — no listings created (payload had no usable vehicles)", {
              applicationId: input.id,
              email: application.email,
              agencyName: application.agencyName,
              fleetSize: application.fleetSize ?? null,
              payloadVehicleCount: submittedVehicles.length,
            });
          }
          await writeAuditLog({ actorId: ctx.user.id, action: "partner_application.approved", entityType: "partner_application", entityId: input.id, beforeData: { status: application.status }, afterData: { status: "approved", adminNote: input.adminNote || null, vehiclesCreated: createdListingIds.length, listingIds: createdListingIds } });
          await alertAdmins({ type: "system", title: "تمت الموافقة على طلب شريك / Partenaire approuvé", message: `تم إنشاء حساب الشريك «${application.agencyName}» (${application.email})${createdListingIds.length ? ` مع نشر ${createdListingIds.length} سيارة` : " — لم تُسجل أي مركبات في الطلب، لذلك لم تُنشر سيارات تلقائياً"}. يمكنه الآن تسجيل الدخول من فضاء الشركاء.`, href: "/admin", entityType: "partner_application", entityId: input.id, dedupeKey: `partner-application-approved:${input.id}` });
          return { success: true as const, partnerUserId, vehiclesCreated: createdListingIds.length, listingIds: createdListingIds };
        } else {
          await db.update(partnerApplications).set({ status: "rejected", adminNote: input.adminNote || null, reviewedAt: new Date() }).where(eq(partnerApplications.id, input.id));
          await writeAuditLog({ actorId: ctx.user.id, action: "partner_application.rejected", entityType: "partner_application", entityId: input.id, beforeData: { status: application.status }, afterData: { status: "rejected", adminNote: input.adminNote || null } });
          await alertAdmins({ type: "system", title: "رُفض طلب شريك", message: `تم رفض طلب «${application.agencyName}» (${application.email}).`, href: "/admin", entityType: "partner_application", entityId: input.id, dedupeKey: `partner-application-rejected:${input.id}` });
        }
        return { success: true as const };
      }),
    partners: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db.select({
        id: users.id, name: users.name, email: users.email, role: users.role,
        accountStatus: users.accountStatus, kycVerificationStatus: users.kycVerificationStatus,
        agencyName: users.agencyName, agencyCity: users.agencyCity, agencyPhone: users.agencyPhone,
        loginMethod: users.loginMethod, createdAt: users.createdAt, lastSignedIn: users.lastSignedIn,
      }).from(users).where(or(eq(users.role, 'partner'), eq(users.role, 'owner'))).orderBy(desc(users.createdAt)).limit(200);
      if (!rows.length) return [];
      const ids = rows.map((row) => row.id);
      const listingCounts = await db.select({ ownerId: listings.ownerId, n: count() }).from(listings).where(inArray(listings.ownerId, ids)).groupBy(listings.ownerId);
      const bookingCounts = await db.select({ ownerId: listings.ownerId, n: count() }).from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id)).where(inArray(listings.ownerId, ids)).groupBy(listings.ownerId);
      const listingsByOwner = new Map<number, number>(listingCounts.map((row) => [row.ownerId, row.n] as const));
      const bookingsByOwner = new Map<number, number>(bookingCounts.map((row) => [row.ownerId, row.n] as const));
      return rows.map((row) => ({ ...row, listingCount: listingsByOwner.get(row.id) ?? 0, bookingCount: bookingsByOwner.get(row.id) ?? 0 }));
    }),
    deletePartner: adminProcedure
      .input(z.object({ partnerUserId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
        if (input.partnerUserId === ctx.user.id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'لا يمكنك حذف حسابك الإداري بنفسك.' });
        const [partner] = await db.select().from(users).where(eq(users.id, input.partnerUserId)).limit(1);
        if (!partner) throw new TRPCError({ code: 'NOT_FOUND', message: 'حساب الوكالة غير موجود.' });
        if (partner.role !== 'partner' && partner.role !== 'owner') throw new TRPCError({ code: 'BAD_REQUEST', message: 'الحساب ليس وكالة شريكة — لا يمكن حذفه بهذه العملية.' });

        const summary = await withTransaction(async (tx) => {
          const partnerListings = await tx.select({ id: listings.id }).from(listings).where(eq(listings.ownerId, input.partnerUserId));
          const listingIds = partnerListings.map((row: { id: number }) => row.id);
          const bookingRows = await tx.select({ id: bookings.id }).from(bookings)
            .where(or(
              inArray(bookings.listingId, listingIds.length ? listingIds : [-1]),
              inArray(bookings.secondaryListingId, listingIds.length ? listingIds : [-1]),
            ));
          const bookingIds = bookingRows.map((row: { id: number }) => row.id);
          const disputeRows = bookingIds.length
            ? await tx.select({ id: disputes.id }).from(disputes).where(inArray(disputes.bookingId, bookingIds))
            : [];
          const disputeIds = disputeRows.map((row: { id: number }) => row.id);

          // Booking children — child-first so no orphaned rows survive.
          if (disputeIds.length) await tx.delete(disputeAttachments).where(inArray(disputeAttachments.disputeId, disputeIds));
          const paymentsRemoved = bookingIds.length ? (await tx.delete(payments).where(inArray(payments.bookingId, bookingIds)).returning({ id: payments.id })).length : 0;
          const transactionsRemoved = bookingIds.length ? (await tx.delete(transactions).where(inArray(transactions.bookingId, bookingIds)).returning({ id: transactions.id })).length : 0;
          const messagesRemoved = bookingIds.length ? (await tx.delete(bookingMessages).where(inArray(bookingMessages.bookingId, bookingIds)).returning({ id: bookingMessages.id })).length : 0;
          const vouchersRemoved = bookingIds.length ? (await tx.delete(bookingVouchers).where(inArray(bookingVouchers.bookingId, bookingIds)).returning({ id: bookingVouchers.id })).length : 0;
          const escrowRemoved = bookingIds.length ? (await tx.delete(escrowEntries).where(inArray(escrowEntries.bookingId, bookingIds)).returning({ id: escrowEntries.id })).length : 0;
          const refundsRemoved = bookingIds.length ? (await tx.delete(refundRequests).where(inArray(refundRequests.bookingId, bookingIds)).returning({ id: refundRequests.id })).length : 0;
          const leasesRemoved = bookingIds.length ? (await tx.delete(commercialLeaseContracts).where(inArray(commercialLeaseContracts.bookingId, bookingIds)).returning({ id: commercialLeaseContracts.id })).length : 0;
          const invoicesRemoved = bookingIds.length ? (await tx.delete(invoices).where(inArray(invoices.bookingId, bookingIds)).returning({ id: invoices.id })).length : 0;
          const disputesRemoved = disputeIds.length ? (await tx.delete(disputes).where(inArray(disputes.id, disputeIds)).returning({ id: disputes.id })).length : 0;
          const reviewsRemoved = (await tx.delete(reviews).where(or(
            inArray(reviews.bookingId, bookingIds.length ? bookingIds : [-1]),
            inArray(reviews.listingId, listingIds.length ? listingIds : [-1]),
            eq(reviews.userId, input.partnerUserId),
          )).returning({ id: reviews.id })).length;
          const bookingsRemoved = (await tx.delete(bookings).where(or(
            inArray(bookings.listingId, listingIds.length ? listingIds : [-1]),
            inArray(bookings.secondaryListingId, listingIds.length ? listingIds : [-1]),
          )).returning({ id: bookings.id })).length;

          // Listing children.
          const analyticsRemoved = listingIds.length ? (await tx.delete(listingAnalyticsEvents).where(inArray(listingAnalyticsEvents.listingId, listingIds)).returning({ id: listingAnalyticsEvents.id })).length : 0;
          const commentsRemoved = (await tx.delete(listingComments).where(or(
            inArray(listingComments.listingId, listingIds.length ? listingIds : [-1]),
            eq(listingComments.authorId, input.partnerUserId),
          )).returning({ id: listingComments.id })).length;
          const translationsRemoved = listingIds.length ? (await tx.delete(translations).where(inArray(translations.listingId, listingIds))).length : 0;
          const listingsRemoved = listingIds.length ? (await tx.delete(listings).where(inArray(listings.id, listingIds)).returning({ id: listings.id })).length : 0;

          // Account-scoped rows.
          const kycRemoved = (await tx.delete(kycSubmissions).where(eq(kycSubmissions.userId, input.partnerUserId)).returning({ id: kycSubmissions.id })).length;
          const notificationsRemoved = (await tx.delete(notifications).where(eq(notifications.userId, input.partnerUserId)).returning({ id: notifications.id })).length;
          const ticketsRemoved = (await tx.delete(supportTickets).where(eq(supportTickets.userId, input.partnerUserId)).returning({ id: supportTickets.id })).length;
          const payoutsRemoved = (await tx.delete(payoutRequests).where(eq(payoutRequests.ownerId, input.partnerUserId)).returning({ id: payoutRequests.id })).length;
          const applicationsRemoved = (await tx.delete(partnerApplications).where(eq(partnerApplications.email, partner.email ?? '')).returning({ id: partnerApplications.id })).length;
          const accountRemoved = (await tx.delete(users).where(eq(users.id, input.partnerUserId)).returning({ id: users.id })).length;

          return {
            listingsRemoved, bookingsRemoved, paymentsRemoved, invoicesRemoved, transactionsRemoved,
            messagesRemoved, vouchersRemoved, escrowRemoved, refundsRemoved, leasesRemoved,
            disputesRemoved, reviewsRemoved, analyticsRemoved, commentsRemoved, translationsRemoved,
            kycRemoved, notificationsRemoved, ticketsRemoved, payoutsRemoved, applicationsRemoved, accountRemoved,
          };
        });

        logger.info('[Admin] partner deleted', { actorId: ctx.user.id, partnerUserId: input.partnerUserId, agencyName: partner.agencyName ?? partner.name ?? null, email: partner.email, ...summary });
        await writeAuditLog({
          actorId: ctx.user.id,
          action: 'partner.deleted',
          entityType: 'user',
          entityId: input.partnerUserId,
          beforeData: { role: partner.role, email: partner.email, agencyName: partner.agencyName, accountStatus: partner.accountStatus },
          afterData: { partnerUserId: input.partnerUserId, ...summary },
        });
        await alertAdmins({
          type: 'system',
          title: 'تم حذف وكالة شريكة / Partenaire supprimé',
          message: `تم حذف «${partner.agencyName ?? partner.name ?? partner.email}» (${partner.email}) نهائياً مع ${summary.listingsRemoved} إعلان و ${summary.bookingsRemoved} حجز وكل بياناتها المرتبطة.`,
          href: '/admin',
          entityType: 'user',
          entityId: input.partnerUserId,
          dedupeKey: `partner-deleted:${input.partnerUserId}`,
        });
        return { success: true as const, partnerUserId: input.partnerUserId, agencyName: partner.agencyName ?? partner.name ?? partner.email, ...summary };
      }),
    overview: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return { users: 0, owners: 0, renters: 0, activeAgencies: 0, listings: 0, pendingListings: 0, bookings: 0, grossRevenue: 0, platformFees: 0, userGrowth: 0, monthlyRevenue: [] };
      const [userRows, ownerRows, renterRows, activeAgencyRows, listingRows, pendingRows, bookingRows, revenueRows, recentUsers] = await Promise.all([
        db.select({ value: count() }).from(users),
        db.select({ value: count() }).from(users).where(eq(users.role, 'owner')),
        db.select({ value: count() }).from(users).where(eq(users.role, 'renter')),
        db.select({ value: count() }).from(users).where(and(eq(users.role, 'owner'), eq(users.accountStatus, 'active'))),
        db.select({ value: count() }).from(listings),
        db.select({ value: count() }).from(listings).where(eq(listings.status, 'Pending')),
        db.select({ value: count() }).from(bookings),
        db.select({ gross: bookings.totalPrice, fees: bookings.commissionFee, createdAt: bookings.createdAt }).from(bookings).where(eq(bookings.status, 'Confirmed')),
        db.select({ createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt)).limit(100),
      ]);
      const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const now = new Date();
      const months: Array<{ key: string; label: string; revenue: number }> = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({ key: monthKey(d), label: d.toLocaleDateString('fr-MA', { month: 'short' }), revenue: 0 });
      }
      for (const row of revenueRows) {
        if (!row.createdAt) continue;
        const bucket = months.find((month) => month.key === monthKey(new Date(row.createdAt)));
        if (bucket) bucket.revenue += row.gross;
      }
      return {
        users: Number(userRows[0]?.value ?? 0), owners: Number(ownerRows[0]?.value ?? 0), renters: Number(renterRows[0]?.value ?? 0), activeAgencies: Number(activeAgencyRows[0]?.value ?? 0),
        listings: Number(listingRows[0]?.value ?? 0), pendingListings: Number(pendingRows[0]?.value ?? 0), bookings: Number(bookingRows[0]?.value ?? 0),
        grossRevenue: revenueRows.reduce((sum, row) => sum + row.gross, 0), platformFees: revenueRows.reduce((sum, row) => sum + row.fees, 0),
        userGrowth: recentUsers.filter(user => user.createdAt && user.createdAt >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)).length,
        monthlyRevenue: months,
      };
    }),
    cleanupDemoData: adminProcedure.mutation(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new Error('Database unavailable');
      const demoOwnerRows = await db.select({ id: users.id }).from(users).where(eq(users.openId, 'demo-owner-altusplace')).limit(50);
      const ownerIds = demoOwnerRows.map((row) => row.id);
      const demoListingRows = await db.select({ id: listings.id }).from(listings)
        .where(or(inArray(listings.ownerId, ownerIds.length ? ownerIds : [-1]), ilike(listings.title, '%رينو كليو%')));
      const listingIds = demoListingRows.map((row) => row.id);
      if (listingIds.length === 0) {
        const ownerRemoved = ownerIds.length ? (await db.delete(users).where(inArray(users.id, ownerIds)).returning({ id: users.id })).length : 0;
        await writeAuditLog({ actorId: ctx.user.id, action: 'dev.cleanup_demo_data', entityType: 'listing', entityId: 0, beforeData: { listingIds: [] }, afterData: { ownerRemoved } });
        return { listingsRemoved: 0, bookingsRemoved: 0, paymentsRemoved: 0, invoicesRemoved: 0, ownerRemoved, message: 'No demo listings found' };
      }
      const demoBookingRows = await db.select({ id: bookings.id }).from(bookings)
        .where(or(inArray(bookings.listingId, listingIds), inArray(bookings.secondaryListingId, listingIds)));
      const bookingIds = demoBookingRows.map((row) => row.id);

      const paymentRows = bookingIds.length
        ? await db.delete(payments).where(inArray(payments.bookingId, bookingIds)).returning({ id: payments.id })
        : [];
      // Child-first deletion so no orphaned rows survive cleanup.
      if (bookingIds.length) {
        await db.delete(bookingMessages).where(inArray(bookingMessages.bookingId, bookingIds));
        await db.delete(bookingVouchers).where(inArray(bookingVouchers.bookingId, bookingIds));
        await db.delete(escrowEntries).where(inArray(escrowEntries.bookingId, bookingIds));
        await db.delete(refundRequests).where(inArray(refundRequests.bookingId, bookingIds));
        await db.delete(commercialLeaseContracts).where(inArray(commercialLeaseContracts.bookingId, bookingIds));
        await db.delete(reviews).where(or(inArray(reviews.bookingId, bookingIds), inArray(reviews.listingId, listingIds)));
      }
      const invoiceRows = bookingIds.length
        ? await db.delete(invoices).where(inArray(invoices.bookingId, bookingIds)).returning({ id: invoices.id })
        : [];
      await db.delete(listingComments).where(inArray(listingComments.listingId, listingIds));
      await db.delete(listingAnalyticsEvents).where(inArray(listingAnalyticsEvents.listingId, listingIds));
      const bookingRows = await db.delete(bookings)
        .where(or(inArray(bookings.listingId, listingIds), inArray(bookings.secondaryListingId, listingIds)))
        .returning({ id: bookings.id });
      const listingRows = await db.delete(listings).where(inArray(listings.id, listingIds)).returning({ id: listings.id });
      const ownerRemoved = ownerIds.length ? (await db.delete(users).where(inArray(users.id, ownerIds)).returning({ id: users.id })).length : 0;

      await writeAuditLog({
        actorId: ctx.user.id,
        action: 'dev.cleanup_demo_data',
        entityType: 'listing',
        entityId: listingIds[0],
        beforeData: { listingIds, bookingIds },
        afterData: { listingsRemoved: listingRows.length, bookingsRemoved: bookingRows.length, paymentsRemoved: paymentRows.length, invoicesRemoved: invoiceRows.length, ownerRemoved },
      });
      return {
        listingsRemoved: listingRows.length,
        bookingsRemoved: bookingRows.length,
        paymentsRemoved: paymentRows.length,
        invoicesRemoved: invoiceRows.length,
        ownerRemoved,
        message: 'Demo data cleaned',
      };
    }),
    users: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: users.id, name: users.name, email: users.email, role: users.role, vendorTier: users.vendorTier, accountStatus: users.accountStatus, kycVerificationStatus: users.kycVerificationStatus, agencyName: users.agencyName, commercialRegister: users.commercialRegister, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt)).limit(200);
    }),
    updateUserStatus: adminProcedure
      .input(z.object({ userId: z.number().int().positive(), status: z.enum(['active', 'suspended', 'banned']) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        if (input.userId === ctx.user.id && input.status !== 'active') throw new TRPCError({ code: 'BAD_REQUEST', message: 'لا يمكنك تعطيل حسابك الإداري.' });
        const [before] = await db.select({ accountStatus: users.accountStatus }).from(users).where(eq(users.id, input.userId)).limit(1);
        if (!before) throw new TRPCError({ code: 'NOT_FOUND', message: 'المستخدم غير موجود.' });
        await db.update(users).set({ accountStatus: input.status }).where(eq(users.id, input.userId));
        await writeAuditLog({ actorId: ctx.user.id, action: `user.${input.status}`, entityType: 'user', entityId: input.userId, beforeData: before, afterData: { accountStatus: input.status } });
        return { success: true as const };
      }),
    updateUserRole: adminProcedure
      .input(z.object({ userId: z.number().int().positive(), role: z.enum(['renter', 'owner', 'admin', 'partner', 'user', 'SUPER_ADMIN']) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        if (input.userId === ctx.user.id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'لا يمكنك تغيير دور حسابك الإداري بنفسك.' });
        const [before] = await db.select({ role: users.role }).from(users).where(eq(users.id, input.userId)).limit(1);
        if (!before) throw new TRPCError({ code: 'NOT_FOUND', message: 'المستخدم غير موجود.' });
        if (before.role === 'SUPER_ADMIN' && ctx.user.role !== 'SUPER_ADMIN') throw new TRPCError({ code: 'FORBIDDEN', message: 'حسابات الإدارة العليا محمية ولا يمكن تعديل دورها إلا من إدارة عليا.' });
        if (input.role === 'SUPER_ADMIN' && ctx.user.role !== 'SUPER_ADMIN') throw new TRPCError({ code: 'FORBIDDEN', message: 'ترقية حساب إلى إدارة عليا متاحة فقط لحسابات الإدارة العليا.' });
        await db.update(users).set({ role: input.role }).where(eq(users.id, input.userId));
        await writeAuditLog({ actorId: ctx.user.id, action: 'user.role_updated', entityType: 'user', entityId: input.userId, beforeData: before, afterData: { role: input.role } });
        return { success: true as const };
      }),
    bookings: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: bookings.id, listingId: bookings.listingId, status: bookings.status, totalPrice: bookings.totalPrice, commissionFee: bookings.commissionFee, startDate: bookings.startDate, endDate: bookings.endDate, createdAt: bookings.createdAt, listingTitle: listings.title, renterName: users.name, renterEmail: users.email })
        .from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id)).leftJoin(users, eq(bookings.renterId, users.id)).orderBy(desc(bookings.createdAt)).limit(200);
    }),
    cancelBooking: adminProcedure
      .input(z.object({ bookingId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const before = await db.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
        await db.update(bookings).set({ status: 'Cancelled' }).where(eq(bookings.id, input.bookingId));
        await writeAuditLog({ actorId: ctx.user!.id, action: "booking.cancelled", entityType: "booking", entityId: input.bookingId, beforeData: before[0], afterData: { ...before[0], status: "Cancelled" } });
        return { success: true };
      }),
    listings: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: listings.id, title: listings.title, description: listings.description, category: listings.category, status: listings.status, isFeatured: listings.isFeatured, pricePerDay: listings.pricePerDay, city: listings.city, imageUrl: listings.imageUrl, lat: listings.lat, lng: listings.lng, fuelType: listings.fuelType, transmission: listings.transmission, rooms: listings.rooms, officeType: listings.officeType, rentalPeriod: listings.rentalPeriod, amenities: listings.amenities, propertyType: listings.propertyType, pricePerMonth: listings.pricePerMonth, ownerId: listings.ownerId, ownerName: users.name, createdAt: listings.createdAt })
        .from(listings).leftJoin(users, eq(listings.ownerId, users.id)).orderBy(desc(listings.createdAt)).limit(200);
    }),
    // Single pending-work queue across the four tables an admin must act on.
    //
    // `counts` comes from count() over each full pending set and is never derived from
    // `items`. That is the whole point: AdminDashboard today computes its pending
    // badges client-side from lists the server already capped (.limit(200), then
    // .slice(0, 20) for KYC), so a pending row can be invisible with nothing on
    // screen saying so. Here a truncated page cannot under-report.
    //
    // Ordering is oldest-first, deliberately the opposite of every other list in this
    // file: a moderation queue sorted newest-first starves old submissions forever.
    // Each kind is fetched up to `limit` and the merge is then sliced back to
    // `limit`, so the cap is global rather than per-kind.
    moderationQueue: adminProcedure
      .input(z.object({
        kinds: z.array(z.enum(['listing', 'kyc', 'partner', 'refund'])).max(4).optional(),
        limit: z.number().int().min(1).max(100).default(25),
      }))
      .query(async ({ input }) => {
        const all = ['listing', 'kyc', 'partner', 'refund'] as const;
        const kinds = input.kinds?.length ? input.kinds : [...all];
        const wants = (kind: (typeof all)[number]) => kinds.includes(kind);
        const db = await getDb();
        // A bare [] would let the client read "database unreachable" as "queue empty".
        if (!db) return { counts: { listing: 0, kyc: 0, partner: 0, refund: 0 }, items: [] };

        const limit = input.limit;
        const [listingCount, kycCount, partnerCount, refundCount, listingRows, kycRows, partnerRows, refundRows] = await Promise.all([
          db.select({ value: count() }).from(listings).where(eq(listings.status, 'Pending')),
          db.select({ value: count() }).from(kycSubmissions).where(eq(kycSubmissions.status, 'Pending')),
          db.select({ value: count() }).from(partnerApplications).where(eq(partnerApplications.status, 'pending')),
          db.select({ value: count() }).from(refundRequests).where(eq(refundRequests.status, 'Pending')),
          db.select({ id: listings.id, title: listings.title, category: listings.category, city: listings.city, ownerId: listings.ownerId, ownerName: users.name, pricePerDay: listings.pricePerDay, imageUrl: listings.imageUrl, submittedAt: listings.createdAt })
            .from(listings).leftJoin(users, eq(listings.ownerId, users.id)).where(eq(listings.status, 'Pending')).orderBy(asc(listings.createdAt)).limit(limit),
          db.select({ id: kycSubmissions.id, userId: kycSubmissions.userId, userName: users.name, documentType: kycSubmissions.documentType, applicantRole: kycSubmissions.applicantRole, documentKey: kycSubmissions.documentKey, originalFileName: kycSubmissions.originalFileName, documentNumberMasked: kycSubmissions.documentNumberMasked, submittedAt: kycSubmissions.submittedAt })
            .from(kycSubmissions).leftJoin(users, eq(kycSubmissions.userId, users.id)).where(eq(kycSubmissions.status, 'Pending')).orderBy(asc(kycSubmissions.submittedAt)).limit(limit),
          db.select({ id: partnerApplications.id, agencyName: partnerApplications.agencyName, city: partnerApplications.city, contactPerson: partnerApplications.contactPerson, email: partnerApplications.email, phone: partnerApplications.phone, type: partnerApplications.type, description: partnerApplications.description, logoUrl: partnerApplications.logoUrl, galleryUrls: partnerApplications.galleryUrls, submittedAt: partnerApplications.createdAt })
            .from(partnerApplications).where(eq(partnerApplications.status, 'pending')).orderBy(asc(partnerApplications.createdAt)).limit(limit),
          db.select({ id: refundRequests.id, bookingId: refundRequests.bookingId, requesterName: users.name, amount: refundRequests.amount, reason: refundRequests.reason, submittedAt: refundRequests.createdAt })
            .from(refundRequests).leftJoin(users, eq(refundRequests.requestedBy, users.id)).where(eq(refundRequests.status, 'Pending')).orderBy(asc(refundRequests.createdAt)).limit(limit),
        ]);

        const merged = [
          ...(wants('listing') ? listingRows.map((row) => ({ kind: 'listing' as const, ...row })) : []),
          ...(wants('kyc') ? kycRows.map((row) => ({ kind: 'kyc' as const, ...row })) : []),
          ...(wants('partner') ? partnerRows.map((row) => ({ kind: 'partner' as const, ...row })) : []),
          ...(wants('refund') ? refundRows.map((row) => ({ kind: 'refund' as const, ...row })) : []),
        ];
        const items = merged
          .sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime())
          .slice(0, limit);

        return {
          counts: {
            listing: Number(listingCount[0]?.value ?? 0),
            kyc: Number(kycCount[0]?.value ?? 0),
            partner: Number(partnerCount[0]?.value ?? 0),
            refund: Number(refundCount[0]?.value ?? 0),
          },
          items,
        };
      }),
    // Owner-facing review screen for listing submissions. Everything an owner
    // needs to decide is in this one response: the photos (all of them, not just
    // the cover), the listing's own fields, and the agency's registration
    // details. It is admin-tier, which includes SUPER_ADMIN.
    //
    // Decisions are NOT here: they go through `moderateListing` below, so there
    // is one write path with one audit record and one notification.
    listingReview: router({
      queue: adminProcedure
        .input(z.object({ limit: z.number().int().min(1).max(50).default(20) }))
        .query(async ({ input }) => {
          const db = await getDb();
          if (!db) {
            return {
              available: false as const,
              counts: { pending: 0 },
              reviewInfo: { windowDays: REVIEW_SAMPLE_WINDOW_DAYS, sampleSize: 0, medianReviewHours: null as number | null, pendingCount: 0, oldestWaitingHours: null as number | null },
              items: [],
            };
          }
          const [pendingCount] = await db.select({ value: count() }).from(listings).where(eq(listings.status, 'Pending'));
          const rows = await db.select({
            id: listings.id,
            title: listings.title,
            description: listings.description,
            category: listings.category,
            city: listings.city,
            pricePerDay: listings.pricePerDay,
            pricePerMonth: listings.pricePerMonth,
            currency: listings.currency,
            imageUrl: listings.imageUrl,
            images: listings.images,
            status: listings.status,
            officeType: listings.officeType,
            rentalPeriod: listings.rentalPeriod,
            rooms: listings.rooms,
            propertyType: listings.propertyType,
            amenities: listings.amenities,
            fuelType: listings.fuelType,
            transmission: listings.transmission,
            depositAmount: listings.depositAmount,
            franchiseAmount: listings.franchiseAmount,
            mileagePolicy: listings.mileagePolicy,
            mileageKmPerDay: listings.mileageKmPerDay,
            fuelPolicy: listings.fuelPolicy,
            minDriverAge: listings.minDriverAge,
            minLicenceYears: listings.minLicenceYears,
            cancellationPolicy: listings.cancellationPolicy,
            confirmationMode: listings.confirmationMode,
            availability: listings.availability,
            createdAt: listings.createdAt,
            reviewSubmittedAt: listings.reviewSubmittedAt,
            // The verifier writes its reason here, so a held row reaches the
            // owner with the sentence that explains why it is here.
            reviewNotes: listings.reviewNotes,
            ownerId: listings.ownerId,
            ownerName: users.name,
            ownerEmail: users.email,
            ownerCreatedAt: users.createdAt,
            ownerAccountStatus: users.accountStatus,
            ownerKycStatus: users.kycVerificationStatus,
            agencyName: users.agencyName,
            agencyPhone: users.agencyPhone,
            agencyEmail: users.agencyEmail,
            agencyAddress: users.agencyAddress,
            agencyWebsite: users.agencyWebsite,
            agencyHours: users.agencyHours,
            commercialRegister: users.commercialRegister,
          })
            .from(listings)
            .leftJoin(users, eq(listings.ownerId, users.id))
            .where(eq(listings.status, 'Pending'))
            // Oldest first: a newest-first queue starves the submission that has
            // already been waiting longest.
            .orderBy(asc(listings.reviewSubmittedAt), asc(listings.createdAt))
            .limit(input.limit);
          const now = new Date();
          return {
            available: true as const,
            counts: { pending: Number(pendingCount?.value ?? 0) },
            reviewInfo: await computeReviewInfo(db),
            items: rows.map((row) => withReviewState(row, now)),
          };
        }),
    }),
    moderateListing: adminProcedure
      .input(z.object({ listingId: z.number().int().positive(), status: z.enum(['Published', 'Approved', 'Rejected']), isFeatured: z.boolean().optional(), reason: z.string().trim().min(1).max(500).optional() }).refine((value) => value.status !== 'Rejected' || Boolean(value.reason), { message: 'سبب الرفض مطلوب عند رفض الإعلان.', path: ['reason'] }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const [before] = await db.select({ status: listings.status, isFeatured: listings.isFeatured, title: listings.title, ownerId: listings.ownerId }).from(listings).where(eq(listings.id, input.listingId)).limit(1);
        if (!before) throw new TRPCError({ code: 'NOT_FOUND', message: 'الإعلان غير موجود.' });
        const reviewedAt = new Date();
        const rejected = input.status === 'Rejected';
        const reviewNotes = rejected ? (input.reason ?? null) : null;
        const statusChanged = before.status !== input.status;
        await db.update(listings).set({
          status: input.status,
          ...(input.isFeatured === undefined ? {} : { isFeatured: input.isFeatured }),
          // The decision itself, so the agency's dashboard can state the outcome
          // and the reason without reading the audit log. Written only when the
          // status actually moved: a feature toggle must not overwrite the date
          // of the decision, or the measured review time would drift.
          ...(statusChanged ? { reviewedAt, reviewNotes } : {}),
        }).where(eq(listings.id, input.listingId));
        // Photos are public only while a public listing references them (see
        // storageProxy.canReadListingMedia). Drop the cached key set so an
        // approval makes them visible on the next image request instead of
        // after the TTL, and an unpublish hides them immediately.
        invalidateListingMediaCache(before.ownerId);
        // The unpublish path reuses this mutation with status 'Rejected', so a reason is
        // mandatory here too: without one the audit trail recorded a moderation decision
        // that nobody could later justify.
        await writeAuditLog({ actorId: ctx.user.id, action: 'listing.moderated', entityType: 'listing', entityId: input.listingId, beforeData: before, afterData: { status: input.status, isFeatured: input.isFeatured ?? before.isFeatured }, notes: reviewNotes });
        // Tell the agency — but only when the decision changed. This mutation is
        // also used to toggle `isFeatured` and to re-save an unchanged status,
        // and a "your listing is published" message sent because someone ticked
        // a star would be its own small lie.
        const [owner] = statusChanged
          ? await db.select({ email: users.email }).from(users).where(eq(users.id, before.ownerId)).limit(1)
          : [{ email: null as string | null }];
        const notificationTitle = rejected ? 'تم رفض إعلانك / Annonce refusée' : 'تم نشر إعلانك / Annonce publiée';
        const notificationMessage = rejected
          ? `تم رفض الإعلان «${before.title}».\n\nالسبب: ${reviewNotes ?? ''}\n\nصحّح الإعلان وأعد إرساله من لوحة الوكالة.\n\nL'annonce «${before.title}» a été refusée.\nMotif : ${reviewNotes ?? ''}\nCorrigez l'annonce puis renvoyez-la depuis votre espace agence.`
          : `تمت الموافقة على الإعلان «${before.title}» وهو الآن ظاهر للزوار.\n\nL'annonce «${before.title}» est validée et visible pour les visiteurs.`;
        if (statusChanged) {
          await safeNotifyUser({
            userId: before.ownerId,
            type: rejected ? 'listing_rejected' : 'listing_approved',
            title: notificationTitle,
            message: notificationMessage,
            href: '/agency-dashboard',
            entityType: 'listing',
            entityId: input.listingId,
            dedupeKey: `listing-decision:${input.listingId}:${reviewedAt.getTime()}`,
            email: owner?.email ? { to: owner.email, subject: notificationTitle, ...buildEmailContent(notificationTitle, notificationMessage, '/agency-dashboard') } : undefined,
          });
        }
        return { success: true as const, status: input.status, review: describeListingStatus(input.status), reviewedAt, reviewNotes };
      }),
    /**
     * The kill switch, read back.
     *
     * `setAutoPublish` writes the row and returns the new value; nothing could
     * read it, so a switch would have had to assume "on". Both halves are
     * reported: the row, and whether `AUTO_PUBLISH_LISTINGS=off` is forcing it
     * off regardless. The value comes from the verifier's own helpers, so there
     * is exactly one reading of the rule.
     */
    verificationSettings: adminProcedure.query(async () => {
      const db = await getDb();
      const disabledByEnv = autoPublishDisabledByEnv();
      if (!db) {
        return { available: false as const, rowEnabled: true, effectiveEnabled: false, disabledByEnv };
      }
      // Two different questions, answered separately. `rowEnabled` is what the
      // owner set and what the switch must display; `effectiveEnabled` is what
      // the verifier will actually do, which the environment can force to false.
      // Showing only the effective value would make the switch appear to move on
      // its own the moment an operator set AUTO_PUBLISH_LISTINGS.
      const [row] = await db
        .select({ enabled: platformSettings.autoPublishEnabled })
        .from(platformSettings)
        .limit(1);
      return {
        available: true as const,
        // The column is NOT NULL DEFAULT true, so no row means "never changed".
        rowEnabled: row?.enabled ?? true,
        effectiveEnabled: await autoPublishEnabled(db),
        disabledByEnv,
      };
    }),
    /**
     * Agencies whose registre de commerce is waiting for a human.
     *
     * `approveAgencyRc` takes a userId, and nothing listed one, so the alert that
     * says "approve it once" led to a screen with nothing to click. Oldest first,
     * for the same reason the listing queue is oldest first.
     */
    pendingRcDocuments: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db.select({
        userId: users.id,
        agencyName: users.agencyName,
        ownerName: users.name,
        email: users.email,
        phone: users.agencyPhone,
        commercialRegister: users.commercialRegister,
        uploadedAt: users.rcDocumentUploadedAt,
        mimeType: users.rcDocumentMimeType,
        size: users.rcDocumentSize,
        verifiedAt: users.rcVerifiedAt,
        approved: sql<boolean>`(${users.rcVerifiedAt} is not null and ${users.rcApprovedSha256} is not null and ${users.rcApprovedSha256} = ${users.rcDocumentSha256})`,
      })
        .from(users)
        .where(isNotNull(users.rcDocumentKey))
        .orderBy(asc(users.rcDocumentUploadedAt))
        .limit(50);
      return rows;
    }),
    /**
     * RC approval, by hand, once per agency.
     *
     * This is the human half of the RC check that Kamal owns: the document never
     * leaves the server, so he reads it in the admin panel and approves it here.
     * The approval is bound to the file's sha256 — an agency that swaps the file
     * afterwards loses the approval and its submissions hold again.
     */
    approveAgencyRc: adminProcedure
      .input(z.object({ userId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const [agency] = await db
          .select({
            key: users.rcDocumentKey,
            sha256: users.rcDocumentSha256,
            agencyName: users.agencyName,
            name: users.name,
          })
          .from(users)
          .where(eq(users.id, input.userId))
          .limit(1);
        if (!agency?.key || !agency.sha256) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "لا توجد وثيقة سجل تجاري مرفوعة لهذه الوكالة." });
        }

        await db
          .update(users)
          .set({ rcVerifiedAt: new Date(), rcVerifiedBy: ctx.user.id, rcApprovedSha256: agency.sha256 })
          .where(eq(users.id, input.userId));

        await writeAuditLog({
          actorId: ctx.user.id,
          action: "agency.rc_approved",
          entityType: "user",
          entityId: input.userId,
          // Truncated on purpose: the log records which file was approved, not a
          // reusable fingerprint of a private document.
          afterData: { approvedSha256Prefix: agency.sha256.slice(0, 12) },
          notes: `اعتماد السجل التجاري لوكالة ${agency.agencyName ?? agency.name ?? input.userId}.`,
        });

        await safeNotifyUser({
          userId: input.userId,
          type: "system",
          title: "تم اعتماد سجلكم التجاري / Registre de commerce validé",
          message:
            "تم اعتماد وثيقة السجل التجاري. من الآن تُنشر إعلاناتكم تلقائياً بعد التحقق الآلي، إلا إذا احتاجت مراجعة.\n\n" +
            "Votre registre de commerce est validé. Vos annonces sont désormais publiées automatiquement après la vérification, sauf si elles nécessitent un examen.",
          href: "/host",
          entityType: "user",
          entityId: input.userId,
          dedupeKey: `agency-rc-approved:${input.userId}:${agency.sha256.slice(0, 12)}`,
        });

        return { success: true as const };
      }),

    /**
     * The other half: he looked at the document and it is not acceptable. The
     * reason is one of the codes the verifier already has agency copy for, so the
     * message the agency receives is the same quality as an automatic one.
     */
    rejectAgencyRc: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          code: z.enum(["rc_unreadable", "rc_name_mismatch", "rc_number_mismatch", "rc_expired"]),
          note: z.string().trim().max(500).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        await db
          .update(users)
          .set({ rcVerifiedAt: null, rcVerifiedBy: null, rcApprovedSha256: null })
          .where(eq(users.id, input.userId));

        const copy = AGENCY_MESSAGES[input.code as VerificationCode];
        await writeAuditLog({
          actorId: ctx.user.id,
          action: "agency.rc_rejected",
          entityType: "user",
          entityId: input.userId,
          afterData: { code: input.code },
          notes: input.note ?? copy.ar,
        });
        await safeNotifyUser({
          userId: input.userId,
          type: "system",
          title: "وثيقة السجل التجاري غير مقبولة / Registre de commerce non accepté",
          // The manual rejection is the one place the action is not the wait line:
          // a person has looked at the document and refused it, so the agency is
          // asked for a new one, in all three languages.
          message:
            `${copy.ar}\nارفع وثيقة جديدة من صفحة حساب الوكالة.\n\n` +
            `${copy.fr}\nTéléversez un nouveau document depuis le compte de l'agence.\n\n` +
            `${copy.en}\nUpload a new document from the agency account.`,
          href: "/host",
          entityType: "user",
          entityId: input.userId,
          dedupeKey: `agency-rc-rejected:${input.userId}:${input.code}`,
        });

        return { success: true as const };
      }),

    /**
     * The kill switch. One row, one click: off sends every submission to his
     * queue again, on lets a fully-verified submission publish. It never requires
     * a deploy, and `AUTO_PUBLISH_LISTINGS=off` in the environment overrides it to
     * off for an operator without database access.
     */
    setAutoPublish: adminProcedure
      .input(z.object({ enabled: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const [existing] = await db
          .select({ id: platformSettings.id, enabled: platformSettings.autoPublishEnabled })
          .from(platformSettings)
          .limit(1);

        if (existing) {
          await db
            .update(platformSettings)
            .set({ autoPublishEnabled: input.enabled, updatedBy: ctx.user.id, updatedAt: new Date() })
            .where(eq(platformSettings.id, existing.id));
        } else {
          await db.insert(platformSettings).values({ autoPublishEnabled: input.enabled, updatedBy: ctx.user.id });
        }

        await writeAuditLog({
          actorId: ctx.user.id,
          action: "platform.auto_publish_changed",
          entityType: "platform_settings",
          beforeData: { autoPublishEnabled: existing?.enabled ?? null },
          afterData: { autoPublishEnabled: input.enabled },
          notes: input.enabled ? "تشغيل النشر الآلي للإعلانات المتحققة." : "إيقاف النشر الآلي: كل الإعلانات ترجع لقائمة المراجعة.",
        });

        return { success: true as const, autoPublishEnabled: input.enabled };
      }),

    /** Re-run the verifier for one listing, from the admin queue. */
    verifyListingNow: adminProcedure
      .input(z.object({ listingId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const [listing] = await db
          .select({
            id: listings.id,
            ownerId: listings.ownerId,
            title: listings.title,
            description: listings.description,
            category: listings.category,
            city: listings.city,
            imageUrl: listings.imageUrl,
            images: listings.images,
          })
          .from(listings)
          .where(eq(listings.id, input.listingId))
          .limit(1);
        if (!listing) throw new TRPCError({ code: "NOT_FOUND", message: "الإعلان غير موجود." });
        const agency = await loadAgencyProfile(db, listing.ownerId);
        if (!agency) throw new TRPCError({ code: "NOT_FOUND", message: "حساب الوكالة غير موجود." });
        const applied = await verifyAndApply({ db, submission: listing, agency });
        await writeAuditLog({
          actorId: ctx.user.id,
          action: "listing.verification_rerun",
          entityType: "listing",
          entityId: listing.id,
          afterData: { decision: applied.outcome.decision },
        });
        return { success: true as const, decision: applied.outcome.decision, status: applied.status };
      }),

    updateListing: adminProcedure
      .input(z.object({
        listingId: z.number().int().positive(),
        title: z.string().trim().min(2).max(255).optional(),
        description: z.string().trim().max(10000).nullable().optional(),
        category: z.string().trim().min(2).max(64).optional(),
        pricePerDay: z.number().int().positive().optional(),
        imageUrl: z.string().trim().max(2000).nullable().optional(),
        city: z.string().trim().min(2).max(64).optional(),
        lat: z.number().min(-90).max(90).nullable().optional(),
        lng: z.number().min(-180).max(180).nullable().optional(),
        fuelType: z.string().trim().max(32).nullable().optional(),
        transmission: z.string().trim().max(32).nullable().optional(),
        rooms: z.number().int().min(0).max(100).nullable().optional(),
        officeType: z.string().trim().max(64).nullable().optional(),
        rentalPeriod: z.enum(['daily', 'monthly', 'yearly']).nullable().optional(),
        amenities: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
        isFeatured: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const { listingId, amenities, ...rest } = input;
        const [before] = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1);
        if (!before) throw new TRPCError({ code: 'NOT_FOUND', message: 'الإعلان غير موجود.' });
        const patch: Partial<typeof listings.$inferInsert> = {};
        for (const [key, value] of Object.entries(rest)) {
          if (value !== undefined) (patch as Record<string, unknown>)[key] = value === null ? null : value;
        }
        if (amenities !== undefined) patch.amenities = amenities.length ? amenities.join(',') : null;
        await db.update(listings).set(patch).where(eq(listings.id, listingId));
        invalidateListingMediaCache(before.ownerId);
        await writeAuditLog({ actorId: ctx.user.id, action: 'listing.updated', entityType: 'listing', entityId: listingId, beforeData: before, afterData: input });
        return { success: true as const };
      }),
    createListing: adminProcedure
      .input(z.object({
        title: z.string().trim().min(2).max(255),
        description: z.string().trim().max(10000).optional(),
        category: z.string().trim().min(2).max(64),
        pricePerDay: z.number().int().positive(),
        imageUrl: z.string().trim().max(2000).optional(),
        city: z.string().trim().min(2).max(64).optional(),
        lat: z.number().min(-90).max(90).nullable().optional(),
        lng: z.number().min(-180).max(180).nullable().optional(),
        fuelType: z.string().trim().max(32).nullable().optional(),
        transmission: z.string().trim().max(32).nullable().optional(),
        rooms: z.number().int().min(0).max(100).nullable().optional(),
        officeType: z.string().trim().max(64).nullable().optional(),
        rentalPeriod: z.enum(['daily', 'monthly', 'yearly']).nullable().optional(),
        amenities: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
        isFeatured: z.boolean().optional(),
        status: z.enum(['Published', 'Available', 'Approved', 'Pending']).optional(),
        ownerId: z.number().int().positive().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const { amenities, status, isFeatured, ownerId, ...rest } = input;
        const [inserted] = await db.insert(listings).values({
          ...rest,
          ownerId: ownerId ?? ctx.user.id,
          isFeatured: isFeatured ?? false,
          status: status ?? 'Published',
          amenities: amenities?.length ? amenities.join(',') : null,
        }).returning({ insertId: listings.id });
        const listingId = Number(inserted.insertId);
        await writeAuditLog({ actorId: ctx.user.id, action: 'listing.created', entityType: 'listing', entityId: listingId, afterData: input });
        await safeNotifyUser({
          userId: ownerId ?? ctx.user.id,
          type: 'listing_approved',
          title: 'تم نشر إعلانك / Annonce publiée',
          message: `تم نشر الإعلان «${input.title}» من طرف الإدارة.\n\nL'annonce «${input.title}» a été publiée par l'administration.`,
          href: '/host',
          entityType: 'listing',
          entityId: listingId,
          dedupeKey: `listing-admin-created:${ownerId ?? ctx.user.id}:${listingId}`,
        });
        return { success: true as const, listingId };
      }),
    deleteListing: adminProcedure
      .input(z.object({ listingId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const [before] = await db.select().from(listings).where(eq(listings.id, input.listingId)).limit(1);
        if (!before) throw new TRPCError({ code: 'NOT_FOUND', message: 'الإعلان غير موجود.' });
        await db.delete(listings).where(eq(listings.id, input.listingId));
        await writeAuditLog({ actorId: ctx.user.id, action: 'listing.deleted', entityType: 'listing', entityId: input.listingId, beforeData: before });
        return { success: true as const };
      }),
    // C1: was `db.select().from(platformSettings)` (SELECT *), which shipped
    // ownerPasswordHash / ownerPasswordSalt / sessionSecret to every admin
    // session. The projection below is an explicit allowlist — see
    // server/platformSettingsPolicy.ts.
    commissionSettings: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return defaultPlatformSettings();
      const rows = await db.select(PLATFORM_SETTINGS_PUBLIC_COLUMNS).from(platformSettings).limit(1);
      return sanitizePlatformSettingsSnapshot(rows[0]) ?? defaultPlatformSettings();
    }),
    updateCommission: adminProcedure
      .input(z.object({ commissionRateBasisPoints: z.number().int().min(0).max(0) })) // commission is off: only 0 is accepted
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const existing = await db.select({ id: platformSettings.id }).from(platformSettings).limit(1);
        if (existing[0]) {
          await db.update(platformSettings).set({ commissionRateBasisPoints: input.commissionRateBasisPoints, updatedBy: ctx.user.id }).where(eq(platformSettings.id, existing[0].id));
        } else {
          await db.insert(platformSettings).values({ commissionRateBasisPoints: input.commissionRateBasisPoints, updatedBy: ctx.user.id });
        }
        return { success: true, commissionRateBasisPoints: input.commissionRateBasisPoints };
      }),
    updatePlatformSettings: adminProcedure
      .input(z.object({ platformName: z.string().trim().min(2).max(180), contactEmail: z.string().trim().email().or(z.literal('')), contactPhone: z.string().trim().max(40), maintenanceMode: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const existing = await db.select(PLATFORM_SETTINGS_PUBLIC_COLUMNS).from(platformSettings).limit(1);
        if (existing[0]) await db.update(platformSettings).set({ ...input, updatedBy: ctx.user.id }).where(eq(platformSettings.id, existing[0].id));
        else await db.insert(platformSettings).values({ ...input, updatedBy: ctx.user.id });
        // C2: beforeData used to be the raw `SELECT *` row, which persisted
        // ownerPasswordHash / ownerPasswordSalt / sessionSecret into
        // audit_logs (9 of 52 rows). The snapshot now goes through the same
        // allowlist projection as admin.commissionSettings above.
        await writeAuditLog({ actorId: ctx.user.id, action: 'platform.settings.updated', entityType: 'platform_settings', beforeData: sanitizePlatformSettingsSnapshot(existing[0]), afterData: input });
        return { success: true as const };
      }),
    payouts: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: payoutRequests.id, ownerId: payoutRequests.ownerId, ownerName: users.name, ownerEmail: users.email, amount: payoutRequests.amount, method: payoutRequests.method, status: payoutRequests.status, reference: payoutRequests.reference, adminNote: payoutRequests.adminNote, createdAt: payoutRequests.createdAt, reviewedAt: payoutRequests.reviewedAt })
        .from(payoutRequests).leftJoin(users, eq(payoutRequests.ownerId, users.id)).orderBy(desc(payoutRequests.createdAt)).limit(200);
    }),
    reviewPayout: adminProcedure
      .input(z.object({ payoutId: z.number().int().positive(), status: z.enum(['Approved', 'Paid', 'Rejected']), adminNote: z.string().max(1000).optional(), reference: z.string().max(120).optional() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        await db.update(payoutRequests).set({ status: input.status, adminNote: input.adminNote, reference: input.reference, reviewedBy: ctx.user!.id, reviewedAt: new Date() }).where(eq(payoutRequests.id, input.payoutId));
        return { success: true };
      }),
    payments: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: payments.id, bookingId: payments.bookingId, payerId: payments.payerId, payerName: users.name, payerEmail: users.email, method: payments.method, status: payments.status, amount: payments.amount, currency: payments.currency, providerReference: payments.providerReference, simulated: payments.simulated, createdAt: payments.createdAt })
        .from(payments).leftJoin(users, eq(payments.payerId, users.id)).orderBy(desc(payments.createdAt)).limit(200);
    }),
    disputes: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: disputes.id, bookingId: disputes.bookingId, openedBy: disputes.openedBy, type: disputes.type, description: disputes.description, status: disputes.status, resolutionNote: disputes.resolutionNote, createdAt: disputes.createdAt, openerName: users.name })
        .from(disputes).leftJoin(users, eq(disputes.openedBy, users.id)).orderBy(desc(disputes.createdAt)).limit(200);
    }),
    supportTickets: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: supportTickets.id, userId: supportTickets.userId, subject: supportTickets.subject, category: supportTickets.category, description: supportTickets.description, status: supportTickets.status, lastResponse: supportTickets.lastResponse, respondedAt: supportTickets.respondedAt, createdAt: supportTickets.createdAt, userName: users.name, userEmail: users.email })
        .from(supportTickets).leftJoin(users, eq(supportTickets.userId, users.id)).orderBy(desc(supportTickets.createdAt)).limit(200);
    }),
    updateSupportTicket: adminProcedure
      .input(z.object({ ticketId: z.number().int().positive(), status: z.enum(["Open", "InProgress", "Resolved"]), response: z.string().max(2000).optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        await db.update(supportTickets).set({ status: input.status, ...(input.response ? { lastResponse: input.response, respondedAt: new Date() } : {}) }).where(eq(supportTickets.id, input.ticketId));
        return { success: true };
      }),
    resolveDispute: adminProcedure
      .input(z.object({ disputeId: z.number().int().positive(), status: z.enum(['UnderReview', 'Resolved', 'Rejected']), resolutionNote: z.string().min(2).max(2000) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        await db.update(disputes).set({ status: input.status, resolutionNote: input.resolutionNote, reviewedBy: ctx.user.id, updatedAt: new Date() }).where(eq(disputes.id, input.disputeId));
        return { success: true };
      }),
    super: router({
      financialOverview: superAdminProcedure.query(async () => {
        const db = await getDb();
        if (!db) return { grossBookingValue: 0, netPlatformRevenue: 0, activeEscrowBalance: 0, totalRefundedVolume: 0, confirmedBookings: 0, activeEscrowEntries: 0, propertyGbv: 0, carGbv: 0, propertyNet: 0, carNet: 0 };
        const [confirmedRows, escrowRows, refundRows] = await Promise.all([
          db.select({ totalPrice: bookings.totalPrice, commissionFee: bookings.commissionFee, category: listings.category })
            .from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id))
            .where(eq(bookings.status, 'Confirmed')),
          db.select({ totalPaid: escrowEntries.totalPaid, status: escrowEntries.status }).from(escrowEntries),
          db.select({ amount: refundRequests.amount }).from(refundRequests)
            .where(inArray(refundRequests.status, ['Approved', 'Paid'])),
        ]);
        const activeStatuses = ['held', 'releasable', 'frozen'];
        const activeEscrows = escrowRows.filter(row => activeStatuses.includes(row.status));
        const propertyRows = confirmedRows.filter(row => row.category === 'real_estate');
        const carRows = confirmedRows.filter(row => row.category && row.category !== 'real_estate');
        return {
          grossBookingValue: confirmedRows.reduce((sum, row) => sum + row.totalPrice, 0),
          netPlatformRevenue: confirmedRows.reduce((sum, row) => sum + row.commissionFee, 0),
          activeEscrowBalance: activeEscrows.reduce((sum, row) => sum + row.totalPaid, 0),
          totalRefundedVolume: refundRows.reduce((sum, row) => sum + row.amount, 0),
          confirmedBookings: confirmedRows.length,
          activeEscrowEntries: activeEscrows.length,
          propertyGbv: propertyRows.reduce((sum, row) => sum + row.totalPrice, 0),
          carGbv: carRows.reduce((sum, row) => sum + row.totalPrice, 0),
          propertyNet: propertyRows.reduce((sum, row) => sum + row.commissionFee, 0),
          carNet: carRows.reduce((sum, row) => sum + row.commissionFee, 0),
        };
      }),
      revenueSeries: superAdminProcedure.query(async () => {
        const db = await getDb();
        if (!db) return [];
        const [rows, refundRows] = await Promise.all([
          db.select({ totalPrice: bookings.totalPrice, commissionFee: bookings.commissionFee, createdAt: bookings.createdAt, category: listings.category })
            .from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id))
            .where(eq(bookings.status, 'Confirmed')),
          db.select({ amount: refundRequests.amount, createdAt: refundRequests.createdAt }).from(refundRequests)
            .where(inArray(refundRequests.status, ['Approved', 'Paid'])),
        ]);
        const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const now = new Date();
        const buckets: Array<{ key: string; label: string; gbv: number; net: number; refunds: number; propertyGbv: number; carGbv: number; propertyNet: number; carNet: number }> = [];
        for (let i = 11; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const key = monthKey(d);
          buckets.push({ key, label: key, gbv: 0, net: 0, refunds: 0, propertyGbv: 0, carGbv: 0, propertyNet: 0, carNet: 0 });
        }
        for (const row of rows) {
          if (!row.createdAt) continue;
          const bucket = buckets.find(b => b.key === monthKey(new Date(row.createdAt)));
          if (!bucket) continue;
          const isProperty = row.category === 'real_estate';
          bucket.gbv += row.totalPrice;
          bucket.net += row.commissionFee;
          if (isProperty) { bucket.propertyGbv += row.totalPrice; bucket.propertyNet += row.commissionFee; }
          else { bucket.carGbv += row.totalPrice; bucket.carNet += row.commissionFee; }
        }
        for (const row of refundRows) {
          if (!row.createdAt) continue;
          const bucket = buckets.find(b => b.key === monthKey(new Date(row.createdAt)));
          if (bucket) bucket.refunds += row.amount;
        }
        return buckets;
      }),
      escrowLedger: superAdminProcedure.query(async () => {
        const db = await getDb();
        if (!db) return [];
        const guest = alias(users, "guest");
        const vendor = alias(users, "vendor");
        return db.select({
          id: escrowEntries.id,
          bookingId: escrowEntries.bookingId,
          guestId: escrowEntries.guestId,
          guestName: guest.name,
          vendorId: escrowEntries.vendorId,
          vendorName: vendor.name,
          listingTitle: listings.title,
          listingCategory: escrowEntries.listingCategory,
          totalPaid: escrowEntries.totalPaid,
          platformCut: escrowEntries.platformCut,
          vendorPayoutShare: escrowEntries.vendorPayoutShare,
          releaseDate: escrowEntries.releaseDate,
          stripeTransferStatus: escrowEntries.stripeTransferStatus,
          stripeTransferId: escrowEntries.stripeTransferId,
          status: escrowEntries.status,
          mediationNote: escrowEntries.mediationNote,
          createdAt: escrowEntries.createdAt,
        }).from(escrowEntries)
          .innerJoin(bookings, eq(escrowEntries.bookingId, bookings.id))
          .leftJoin(guest, eq(escrowEntries.guestId, guest.id))
          .leftJoin(vendor, eq(escrowEntries.vendorId, vendor.id))
          .leftJoin(listings, eq(bookings.listingId, listings.id))
          .orderBy(desc(escrowEntries.createdAt))
          .limit(500);
      }),
      getCommission: superAdminProcedure.query(async () => {
        const db = await getDb();
        if (!db) return { global: { mode: 'percent' as const, percentBasisPoints: 1000, flatAmount: 0 }, tiers: [], tierDistribution: {} };
        const global = await getGlobalCommission(db);
        const tiers: Array<{ tier: string; mode: 'percent' | 'flat'; percentBasisPoints: number; flatAmount: number; active: boolean }> = [];
        for (const tier of VENDOR_TIERS) {
          const override = await getTierCommission(db, tier);
          tiers.push({ tier, ...(override ?? { mode: 'percent', percentBasisPoints: 1000, flatAmount: 0 }), active: Boolean(override) });
        }
        const distRows = await db.select({ tier: users.vendorTier, total: count() }).from(users).groupBy(users.vendorTier);
        return {
          global,
          tiers,
          tierDistribution: distRows.reduce<Record<string, number>>((acc, row) => { acc[row.tier] = Number(row.total); return acc; }, {}),
        };
      }),
      updateGlobalCommission: superAdminProcedure
        .input(z.object({ mode: z.enum(['percent', 'flat']), percentBasisPoints: z.number().int().min(0).max(10000).optional(), flatAmount: z.number().int().min(0).max(1000000000).optional() }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          const before = await getGlobalCommission(db);
          const updated = await upsertGlobalCommission(db, input, ctx.user!.id);
          await writeAuditLog({ actorId: ctx.user!.id, action: 'commission.global.updated', entityType: 'platform_settings', beforeData: before, afterData: updated });
          return { success: true as const, updated };
        }),
      updateTierCommission: superAdminProcedure
        .input(z.object({ tier: z.enum(VENDOR_TIERS), mode: z.enum(['percent', 'flat']), percentBasisPoints: z.number().int().min(0).max(10000).optional(), flatAmount: z.number().int().min(0).max(1000000000).optional() }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          const before = await getTierCommission(db, input.tier);
          const updated = await upsertTierCommission(db, input, ctx.user!.id);
          await writeAuditLog({ actorId: ctx.user!.id, action: `commission.tier.${input.tier}.updated`, entityType: 'commission_tier', beforeData: before, afterData: { tier: input.tier, ...updated } });
          return { success: true as const, updated };
        }),
      updateVendorTier: superAdminProcedure
        .input(z.object({ userId: z.number().int().positive(), tier: z.enum(VENDOR_TIERS) }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          const [vendor] = await db.select({ id: users.id, vendorTier: users.vendorTier }).from(users).where(eq(users.id, input.userId)).limit(1);
          if (!vendor) throw new TRPCError({ code: 'NOT_FOUND', message: 'المستخدم غير موجود.' });
          await db.update(users).set({ vendorTier: input.tier }).where(eq(users.id, input.userId));
          await writeAuditLog({ actorId: ctx.user!.id, action: 'commission.tier.assigned', entityType: 'user', entityId: input.userId, beforeData: { vendorTier: vendor.vendorTier }, afterData: { vendorTier: input.tier } });
          return { success: true as const, vendorTier: input.tier };
        }),
      forceHoldPayout: superAdminProcedure
        .input(z.object({ escrowId: z.number().int().positive(), reason: z.string().trim().max(500).optional() }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          const [entry] = await db.select({ id: escrowEntries.id, bookingId: escrowEntries.bookingId, vendorId: escrowEntries.vendorId, status: escrowEntries.status }).from(escrowEntries).where(eq(escrowEntries.id, input.escrowId)).limit(1);
          if (!entry) throw new TRPCError({ code: 'NOT_FOUND', message: 'السجل الإسكرو غير موجود.' });
          const outcome = await freezeEscrowEntry(db, input.escrowId);
          if (!outcome.frozen) throw new TRPCError({ code: 'BAD_REQUEST', message: outcome.message });
          await writeAuditLog({ actorId: ctx.user!.id, action: 'escrow.frozen', entityType: 'escrow', entityId: input.escrowId, beforeData: { status: entry.status }, afterData: { status: 'frozen', reason: input.reason ?? null } });
          await safeNotifyUser({ userId: entry.vendorId, type: "system", title: "تجميد دفع مؤقت / Paiement gelé", message: `تم تجميد دفع الحجز #${entry.bookingId} مؤقتاً. ${input.reason ?? ''}`, href: "/host", entityType: "escrow", entityId: input.escrowId });
          return { success: true as const, message: outcome.message };
        }),
      releaseEscrow: superAdminProcedure
        .input(z.object({ escrowId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          const [entry] = await db.select({ id: escrowEntries.id, status: escrowEntries.status }).from(escrowEntries).where(eq(escrowEntries.id, input.escrowId)).limit(1);
          if (!entry) throw new TRPCError({ code: 'NOT_FOUND', message: 'السجل الإسكرو غير موجود.' });
          const outcome = await releaseEscrowEntry(db, input.escrowId);
          if (!outcome.released) throw new TRPCError({ code: 'BAD_REQUEST', message: outcome.message });
          await writeAuditLog({ actorId: ctx.user!.id, action: 'escrow.released', entityType: 'escrow', entityId: input.escrowId, beforeData: { status: entry.status }, afterData: { status: 'releasable' } });
          return { success: true as const, message: outcome.message };
        }),
      mediateDispute: superAdminProcedure
        .input(z.object({ escrowId: z.number().int().positive(), resolution: z.enum(['release_to_vendor', 'refund_to_guest']), mediationNote: z.string().trim().min(2).max(2000) }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          const [entry] = await db.select({ id: escrowEntries.id, bookingId: escrowEntries.bookingId, vendorId: escrowEntries.vendorId, status: escrowEntries.status }).from(escrowEntries).where(eq(escrowEntries.id, input.escrowId)).limit(1);
          if (!entry) throw new TRPCError({ code: 'NOT_FOUND', message: 'السجل الإسكرو غير موجود.' });
          const outcome = await mediateEscrowEntry(db, input.escrowId, input.resolution, input.mediationNote);
          if (!outcome.mediated) throw new TRPCError({ code: 'BAD_REQUEST', message: outcome.message });
          await writeAuditLog({ actorId: ctx.user!.id, action: `escrow.mediated.${input.resolution}`, entityType: 'escrow', entityId: input.escrowId, beforeData: { status: entry.status }, afterData: { status: 'mediated', resolution: input.resolution, mediationNote: input.mediationNote } });
          await safeNotifyUser({ userId: entry.vendorId, type: "system", title: "نزاع محلول / Litige résolu", message: `تم حسم النزاع الخاص بالحجز #${entry.bookingId}: ${input.resolution === 'release_to_vendor' ? 'تسوية لصالح المزوّد' : 'تسوية لصالح الضيف'}.`, href: "/host", entityType: "escrow", entityId: input.escrowId });
          return { success: true as const, message: outcome.message };
        }),
      overviewKpis: superAdminProcedure.query(async () => {
        const db = await getDb();
        if (!db) return { totalUsers: 0, activeCars: 0, activeRealEstate: 0, pendingQueue: 0 };
        const [userRows, carRows, realEstateRows, pendingRows] = await Promise.all([
          db.select({ value: count() }).from(users),
          db.select({ value: count() }).from(listings).where(and(eq(listings.category, 'car'), inArray(listings.status, PUBLIC_LISTING_STATUSES))),
          db.select({ value: count() }).from(listings).where(and(eq(listings.category, 'real_estate'), inArray(listings.status, PUBLIC_LISTING_STATUSES))),
          db.select({ value: count() }).from(listings).where(eq(listings.status, 'Pending')),
        ]);
        return {
          totalUsers: Number(userRows[0]?.value ?? 0),
          activeCars: Number(carRows[0]?.value ?? 0),
          activeRealEstate: Number(realEstateRows[0]?.value ?? 0),
          pendingQueue: Number(pendingRows[0]?.value ?? 0),
        };
      }),
      moderationQueue: superAdminProcedure.query(async () => {
        const db = await getDb();
        if (!db) return [];
        return db.select({
          id: listings.id, title: listings.title, category: listings.category,
          status: listings.status, pricePerDay: listings.pricePerDay, pricePerMonth: listings.pricePerMonth,
          imageUrl: listings.imageUrl, city: listings.city, isFeatured: listings.isFeatured, createdAt: listings.createdAt,
          ownerId: listings.ownerId, ownerName: users.name, ownerEmail: users.email, ownerAgencyName: users.agencyName,
        }).from(listings).leftJoin(users, eq(listings.ownerId, users.id))
          .where(eq(listings.status, 'Pending')).orderBy(asc(listings.createdAt)).limit(100);
      }),
      moderate: superAdminProcedure
        .input(z.object({
          listingId: z.number().int().positive(),
          action: z.enum(['approve', 'reject']),
          reason: z.string().trim().max(500).optional(),
        }).refine((value) => value.action !== 'reject' || Boolean(value.reason), { message: 'سبب الرفض مطلوب: الوكالة تحتاج أن تعرف ما يجب تصحيحه.', path: ['reason'] }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          const [before] = await db.select({ id: listings.id, ownerId: listings.ownerId, title: listings.title, status: listings.status, category: listings.category }).from(listings).where(eq(listings.id, input.listingId)).limit(1);
          if (!before) throw new TRPCError({ code: 'NOT_FOUND', message: 'الإعلان غير موجود.' });
          if (before.status === 'Rejected' || before.status === 'Published') {
            throw new TRPCError({ code: 'CONFLICT', message: `الإعلان محسوم بالفعل (${before.status}).` });
          }
          const nextStatus = input.action === 'approve' ? 'Approved' : 'Rejected';
          const reviewedAt = new Date();
          const reviewNotes = input.action === 'reject' ? (input.reason ?? null) : null;
          await db.update(listings).set({ status: nextStatus, reviewedAt, reviewNotes }).where(eq(listings.id, input.listingId));
          await writeAuditLog({
            actorId: ctx.user!.id, action: `listing.${input.action === 'approve' ? 'approved' : 'rejected'}`,
            entityType: 'listing', entityId: input.listingId,
            beforeData: { status: before.status }, afterData: { status: nextStatus },
            // An approval has no reason. A rejection's reason belongs in its own
            // column, not inside the JSON payload.
            notes: reviewNotes,
          });
          const reasonLabel = reviewNotes ? ` — ${reviewNotes}` : '';
          await safeNotifyUser({
            userId: before.ownerId,
            type: input.action === 'approve' ? 'listing_approved' : 'listing_rejected',
            title: input.action === 'approve' ? 'تم نشر إعلانك / Annonce publiée' : 'تم رفض إعلانك / Annonce refusée',
            message: `${input.action === 'approve' ? 'تم نشر' : 'تم رفض'} الإعلان «${before.title}».${reasonLabel}`,
            // Both moderation screens land the agency on the dashboard that now
            // states the decision and, on a rejection, the reason to fix.
            href: '/agency-dashboard', entityType: 'listing', entityId: input.listingId,
          });
          return { success: true as const, status: nextStatus };
        }),
      users: superAdminProcedure
        .input(z.object({
          q: z.string().trim().max(120).optional(),
          role: z.enum(['renter', 'owner', 'admin', 'partner', 'user', 'SUPER_ADMIN']).nullable().optional(),
          status: z.enum(['active', 'suspended', 'banned']).nullable().optional(),
          limit: z.number().int().min(1).max(500).optional(),
        }))
        .query(async ({ input }) => {
          const db = await getDb();
          if (!db) return [];
          const conditions = [];
          if (input.q?.trim()) {
            const needle = `%${input.q.trim()}%`;
            conditions.push(or(ilike(users.name, needle), ilike(users.email, needle), ilike(users.agencyName, needle), ilike(users.commercialRegister, needle)));
          }
          if (input.role) conditions.push(eq(users.role, input.role));
          if (input.status) conditions.push(eq(users.accountStatus, input.status));
          const limit = input.limit ?? 500;
          return db.select({
            id: users.id, name: users.name, email: users.email, whatsappPhone: users.whatsappPhone,
            agencyPhone: users.agencyPhone, agencyEmail: users.agencyEmail, agencyName: users.agencyName,
            commercialRegister: users.commercialRegister, role: users.role, accountStatus: users.accountStatus,
            kycVerificationStatus: users.kycVerificationStatus, lastSignedIn: users.lastSignedIn, createdAt: users.createdAt,
          }).from(users)
            .where(conditions.length ? and(...conditions) : undefined)
            .orderBy(desc(users.createdAt)).limit(limit);
        }),
      setUserRole: superAdminProcedure
        .input(z.object({ userId: z.number().int().positive(), role: z.enum(['renter', 'owner', 'admin', 'partner', 'user', 'SUPER_ADMIN']) }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          if (input.userId === ctx.user.id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'لا يمكنك تغيير دور حسابك الإداري بنفسك.' });
          const [before] = await db.select({ role: users.role }).from(users).where(eq(users.id, input.userId)).limit(1);
          if (!before) throw new TRPCError({ code: 'NOT_FOUND', message: 'المستخدم غير موجود.' });
          await db.update(users).set({ role: input.role }).where(eq(users.id, input.userId));
          await writeAuditLog({ actorId: ctx.user.id, action: 'user.role_updated', entityType: 'user', entityId: input.userId, beforeData: before, afterData: { role: input.role } });
          return { success: true as const, role: input.role };
        }),
      setUserStatus: superAdminProcedure
        .input(z.object({ userId: z.number().int().positive(), status: z.enum(['active', 'suspended', 'banned']) }))
        .mutation(async ({ ctx, input }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'قاعدة البيانات غير متاحة.' });
          if (input.userId === ctx.user.id && input.status !== 'active') throw new TRPCError({ code: 'BAD_REQUEST', message: 'لا يمكنك تعطيل حسابك الإداري.' });
          const [before] = await db.select({ accountStatus: users.accountStatus }).from(users).where(eq(users.id, input.userId)).limit(1);
          if (!before) throw new TRPCError({ code: 'NOT_FOUND', message: 'المستخدم غير موجود.' });
          await db.update(users).set({ accountStatus: input.status }).where(eq(users.id, input.userId));
          await writeAuditLog({ actorId: ctx.user.id, action: `user.${input.status}`, entityType: 'user', entityId: input.userId, beforeData: before, afterData: { accountStatus: input.status } });
          return { success: true as const, status: input.status };
        }),
      health: superAdminProcedure.query(async () => {
        const started = performance.now();
        let dbOk = false;
        let dbLatencyMs = 0;
        try {
          const db = await getDb();
          if (db) {
            await db.execute(sql`select 1`);
            dbOk = true;
            dbLatencyMs = Math.round(performance.now() - started);
          }
        } catch {
          dbOk = false;
          dbLatencyMs = Math.round(performance.now() - started);
        }
        const token = process.env.WHATSAPP_ACCESS_TOKEN;
        const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
        let whatsapp: { status: 'not_configured' | 'connected' | 'error'; latencyMs: number; message: string } = { status: 'not_configured', latencyMs: 0, message: '' };
        if (token && phoneNumberId) {
          const version = process.env.WHATSAPP_API_VERSION || 'v20.0';
          const waStarted = performance.now();
          try {
            const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}`, {
              method: 'GET',
              headers: { authorization: `Bearer ${token}` },
              signal: AbortSignal.timeout(4000),
            });
            const latencyMs = Math.round(performance.now() - waStarted);
            if (response.ok) {
              whatsapp = { status: 'connected', latencyMs, message: `HTTP ${response.status}` };
            } else {
              whatsapp = { status: 'error', latencyMs, message: `HTTP ${response.status}` };
            }
          } catch (error) {
            whatsapp = {
              status: 'error',
              latencyMs: Math.round(performance.now() - waStarted),
              message: error instanceof Error ? error.message.slice(0, 200) : 'المزود غير متاح.',
            };
          }
        }
        return {
          db: { ok: dbOk, latencyMs: dbOk ? dbLatencyMs : null },
          whatsapp: { ...whatsapp, configured: Boolean(token && phoneNumberId), webhookConfigured: false },
          timestamp: new Date().toISOString(),
          uptimeSeconds: Math.round(process.uptime()),
        };
      }),
    }),
    ownerFinancials: ownerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return { gross: 0, platformFees: 0, net: 0, requested: 0, paid: 0 };
      const rows = await db.select({ totalPrice: bookings.totalPrice, commissionFee: bookings.commissionFee, netProfit: bookings.netProfit })
        .from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id))
        .where(and(eq(listings.ownerId, ctx.user!.id), eq(bookings.status, 'Confirmed')));
      const payouts = await db.select({ amount: payoutRequests.amount, status: payoutRequests.status }).from(payoutRequests).where(eq(payoutRequests.ownerId, ctx.user!.id));
      return {
        gross: rows.reduce((sum, row) => sum + row.totalPrice, 0),
        platformFees: rows.reduce((sum, row) => sum + row.commissionFee, 0),
        net: rows.reduce((sum, row) => sum + row.netProfit, 0),
        requested: payouts.filter(p => p.status === 'Pending' || p.status === 'Approved').reduce((sum, p) => sum + p.amount, 0),
        paid: payouts.filter(p => p.status === 'Paid').reduce((sum, p) => sum + p.amount, 0),
      };
    }),
  }),

  supportTickets: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: supportTickets.id, subject: supportTickets.subject, category: supportTickets.category, description: supportTickets.description, status: supportTickets.status, lastResponse: supportTickets.lastResponse, respondedAt: supportTickets.respondedAt, createdAt: supportTickets.createdAt, updatedAt: supportTickets.updatedAt })
        .from(supportTickets).where(eq(supportTickets.userId, ctx.user!.id)).orderBy(desc(supportTickets.createdAt)).limit(100);
    }),
    create: protectedProcedure
      .use(spamGuard("supportTicket"))
      .input(z.object({ subject: z.string().trim().min(3).max(255), category: z.string().trim().min(2).max(120), description: z.string().trim().min(5).max(5000) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const [inserted] = await db.insert(supportTickets).values({ userId: ctx.user!.id, subject: input.subject, category: input.category, description: input.description, status: "Open" }).returning({ insertId: supportTickets.id });
        const ticketId = Number(inserted.insertId);
        const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(20);
        await Promise.all(admins.filter(admin => admin.id !== ctx.user!.id).map(admin => safeNotifyUser({
          userId: admin.id,
          type: "system",
          title: "تذكرة دعم جديدة / Nouveau ticket",
          message: `تم فتح تذكرة دعم جديدة: ${input.subject}`,
          href: "/admin",
          entityType: "support_ticket",
          entityId: ticketId,
        })));
        return { success: true, ticketId };
      }),
  }),

  disputes: router({
    listMine: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db.select({ id: disputes.id, bookingId: disputes.bookingId, type: disputes.type, description: disputes.description, status: disputes.status, resolutionNote: disputes.resolutionNote, createdAt: disputes.createdAt, updatedAt: disputes.updatedAt })
        .from(disputes).where(eq(disputes.openedBy, ctx.user!.id)).orderBy(desc(disputes.createdAt)).limit(100);
      if (!rows.length) return [];
      const attachments = await db.select({ id: disputeAttachments.id, disputeId: disputeAttachments.disputeId, originalFileName: disputeAttachments.originalFileName, fileKey: disputeAttachments.fileKey, mimeType: disputeAttachments.mimeType, fileSize: disputeAttachments.fileSize })
        .from(disputeAttachments).where(inArray(disputeAttachments.disputeId, rows.map(row => row.id)));
      return rows.map(row => ({ ...row, attachments: attachments.filter(file => file.disputeId === row.id).map(file => ({ id: file.id, name: file.originalFileName, mimeType: file.mimeType, size: file.fileSize, url: `/storage/${file.fileKey}` })) }));
    }),
    create: protectedProcedure
      .input(z.object({ bookingId: z.number().int().positive(), type: z.string().trim().min(2).max(120), description: z.string().trim().min(5).max(5000), attachments: z.array(z.object({ name: z.string().trim().min(1).max(255), mimeType: z.string().trim().min(1).max(100), contentBase64: z.string().max(14000000) })).max(5).optional() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const booking = await db.select({ id: bookings.id, renterId: bookings.renterId, listingId: bookings.listingId }).from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
        if (!booking[0]) throw new Error("الحجز المرتبط بالنزاع غير موجود.");
        const listing = await db.select({ ownerId: listings.ownerId, title: listings.title }).from(listings).where(eq(listings.id, booking[0].listingId)).limit(1);
        const canOpen = ctx.user!.role === "admin" || booking[0].renterId === ctx.user!.id || listing[0]?.ownerId === ctx.user!.id;
        if (!canOpen) throw new Error("لا يمكنك فتح نزاع حول حجز لا يخصك.");
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
        const files = input.attachments ?? [];
        if (files.some(file => !allowedTypes.includes(file.mimeType))) throw new Error("نوع ملف مرفق غير مدعوم.");
        const totalBytes = files.reduce((total, file) => total + Math.floor(file.contentBase64.length * 0.75), 0);
        if (totalBytes > 10 * 1024 * 1024) throw new Error("إجمالي المرفقات يتجاوز 10 ميجابايت.");
        const [inserted] = await db.insert(disputes).values({ bookingId: input.bookingId, openedBy: ctx.user!.id, type: input.type, description: input.description, status: "Open" }).returning({ insertId: disputes.id });
        const disputeId = Number(inserted.insertId);
        for (const file of files) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const uploaded = await storagePut(`disputes/${disputeId}/${safeName}`, Buffer.from(file.contentBase64, "base64"), file.mimeType);
          await db.insert(disputeAttachments).values({ disputeId, fileKey: uploaded.key, originalFileName: file.name, mimeType: file.mimeType, fileSize: Math.floor(file.contentBase64.length * 0.75) });
        }
        const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(20);
        await Promise.all(admins.filter(admin => admin.id !== ctx.user!.id).map(admin => safeNotifyUser({
          userId: admin.id,
          type: "system",
          title: "نزاع جديد / Nouveau litige",
          message: `تم فتح نزاع جديد مرتبط بالحجز #${input.bookingId}.`,
          href: "/admin",
          entityType: "dispute",
          entityId: disputeId,
        })));
        return { success: true, disputeId };
      }),
  }),

  payouts: router({
    request: ownerProcedure
      .input(z.object({ amount: z.number().int().positive(), method: z.enum(['bank_transfer', 'cash_plus', 'wafacash']) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const rows = await db.select({ netProfit: bookings.netProfit }).from(bookings).innerJoin(listings, eq(bookings.listingId, listings.id)).where(and(eq(listings.ownerId, ctx.user!.id), eq(bookings.status, 'Confirmed')));
        const previous = await db.select({ amount: payoutRequests.amount, status: payoutRequests.status }).from(payoutRequests).where(eq(payoutRequests.ownerId, ctx.user!.id));
        const available = rows.reduce((sum, row) => sum + row.netProfit, 0) - previous.filter(p => p.status !== 'Rejected').reduce((sum, p) => sum + p.amount, 0);
        if (input.amount > available) throw new Error('Requested amount exceeds available owner balance');
        await db.insert(payoutRequests).values({ ownerId: ctx.user!.id, amount: input.amount, method: input.method });
        return { success: true };
      }),
  }),
  listings: router({
    list: publicProcedure
      .input(
        z.object({
          startDate: z.string().optional(),
          endDate: z.string().optional(),
        }).optional()
      )
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const allListings = await db.select({ listing: listings, ownerName: users.name, ownerRole: users.role, ownerOpenId: users.openId, ownerKyc: users.kycVerificationStatus }).from(listings).leftJoin(users, eq(listings.ownerId, users.id)).where(inArray(listings.status, PUBLIC_LISTING_STATUSES)).orderBy(desc(listings.createdAt)).limit(MAX_LISTING_ROWS);
        const requestedRange = input?.startDate && input?.endDate ? parseDateRange(input.startDate, input.endDate) : null;
        const confirmedRanges = requestedRange
          ? await db.select({ listingId: bookings.listingId, start: bookings.startDate, end: bookings.endDate }).from(bookings).where(eq(bookings.status, "Confirmed"))
          : [];

        const reviewAgg = await db
          .select({
            listingId: reviews.listingId,
            average: sql<number>`round(avg(${reviews.rating})::numeric, 1)::float8`,
            count: sql<number>`count(*)::int4`,
          })
          .from(reviews)
          .where(inArray(reviews.listingId, allListings.map(({ listing: item }) => item.id)))
          .groupBy(reviews.listingId);
        const reviewStats = new Map(reviewAgg.map((row) => [row.listingId, row]));

        // Dynamic Pricing Engine calculation
        return allListings.filter(({ listing: item }) => {
          if (!requestedRange) return true;
          const blockedRanges = [
            ...parseBlockedRanges(item.availability),
            ...parseBlockedRanges(item.icalImportedRanges),
            ...confirmedRanges.filter((range) => range.listingId === item.id).map((range) => ({ start: new Date(range.start), end: new Date(range.end) })),
          ];
          return isRangeAvailable(requestedRange, blockedRanges);
        }).map(({ listing: item, ownerName, ownerRole, ownerOpenId, ownerKyc }) => {
          let adjustedPrice = item.pricePerDay;
          if (requestedRange) {
            const { start, end } = requestedRange;
            const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));

            // Weekend surge (Friday/Saturday)
            const dayOfWeek = start.getDay();
            if (dayOfWeek === 5 || dayOfWeek === 6) {
              adjustedPrice = Math.round(adjustedPrice * 1.20); // 20% weekend surge
            }

            // Long-stay discount
            if (days > 30) {
              adjustedPrice = Math.round(adjustedPrice * 0.80); // 20% off for > 1 month
            } else if (days > 7) {
              adjustedPrice = Math.round(adjustedPrice * 0.90); // 10% off for > 7 days
            }
          }
          return toPublicListing({
            ...item,
            ownerName: ownerName ?? null,
            ownerRole: ownerRole ?? null,
            ...listingOwnerFlags({ role: ownerRole, openId: ownerOpenId, kycVerificationStatus: ownerKyc }),
            dynamicPricePerDay: adjustedPrice,
            averageRating: reviewStats.get(item.id)?.average ?? 0,
            reviewCount: reviewStats.get(item.id)?.count ?? 0,
          });
        });
      }),

    search: publicProcedure
      .input(
        z.object({
          lat: z.number().min(-90).max(90).optional(),
          lng: z.number().min(-180).max(180).optional(),
          radiusKm: z.number().positive().max(500).optional(),
          city: z.string().trim().min(1).max(64).optional(),
          q: z.string().trim().max(200).optional(),
          type: z.enum(["all", "car", "property", "office"]).optional(),
          officeType: z.string().trim().max(64).optional(),
          rentalPeriod: z.enum(["daily", "monthly", "yearly"]).optional(),
          amenities: z.array(z.string()).max(10).optional(),
          minPrice: z.number().nonnegative().optional(),
          maxPrice: z.number().positive().optional(),
          startDate: z.string().optional(),
          endDate: z.string().optional(),
          sort: z.enum(["price-asc", "price-desc", "newest", "distance"]).optional(),
          page: z.number().int().min(1).optional(),
          pageSize: z.number().int().min(1).max(200).optional(),
        }).optional()
      )
      .query(async ({ input }) => {
        const db = await getDb();
        const page = input?.page ?? 1;
        const pageSize = input?.pageSize ?? 50;
        if (!db) return { items: [], total: 0, page, pageSize, hasMore: false };

        const conds: (SQL | undefined)[] = [inArray(listings.status, PUBLIC_LISTING_STATUSES)];

        if (input?.city && input.city !== "all") conds.push(eq(listings.city, input.city));

        if (input?.q?.trim()) {
          const q = `%${input.q.trim().toLowerCase()}%`;
          conds.push(or(ilike(listings.title, q), ilike(listings.description, q), ilike(listings.city, q), ilike(listings.category, q)));
        }

        if (input?.minPrice !== undefined || input?.maxPrice !== undefined) {
          if (input.minPrice !== undefined) conds.push(gte(listings.pricePerDay, input.minPrice));
          if (input.maxPrice !== undefined) conds.push(lte(listings.pricePerDay, input.maxPrice));
        }

        const carCond = or(ilike(listings.category, "%car%"), ilike(listings.category, "%سيارة%"))!;
        const officeCond = or(ilike(listings.category, "%office%"), ilike(listings.category, "%مكتب%"))!;
        if (input?.type && input.type !== "all") {
          if (input.type === "car") conds.push(carCond);
          else if (input.type === "office") conds.push(officeCond);
          else conds.push(and(not(carCond), not(officeCond)));
        }
        if (input?.type === "office" && input.officeType) {
          conds.push(eq(listings.officeType, input.officeType));
        }
        if (input?.type === "office" && input.rentalPeriod) {
          conds.push(eq(listings.rentalPeriod, input.rentalPeriod));
        }
        if (input?.type === "office" && Array.isArray(input.amenities) && input.amenities.length > 0) {
          conds.push(ilike(listings.amenities, `%${input.amenities.join("%")}%`));
        }

        let origin: { lat: number; lng: number } | null = null;
        if (input?.lat !== undefined && input?.lng !== undefined) {
          origin = { lat: input.lat, lng: input.lng };
          const radiusKm = input.radiusKm ?? 25;
          const deltaLat = radiusKm / 110.574;
          const deltaLng = radiusKm / (111.32 * Math.max(0.2, Math.cos((origin.lat * Math.PI) / 180)));
          conds.push(
            gte(listings.lat, origin.lat - deltaLat),
            lte(listings.lat, origin.lat + deltaLat),
            gte(listings.lng, origin.lng - deltaLng),
            lte(listings.lng, origin.lng + deltaLng),
            not(isNull(listings.lat)),
            not(isNull(listings.lng))
          );
        }

        const baseFilter = and(...conds);
        const rows = await db
          .select({ listing: listings, ownerName: users.name, ownerRole: users.role, ownerOpenId: users.openId, ownerKyc: users.kycVerificationStatus })
          .from(listings)
          .leftJoin(users, eq(listings.ownerId, users.id))
          .where(baseFilter)
          .orderBy(desc(listings.createdAt))
          .limit(MAX_LISTING_ROWS);

        const requestedRange = input?.startDate && input?.endDate ? parseDateRange(input.startDate, input.endDate) : null;
        const confirmedRanges = requestedRange
          ? await db.select({ listingId: bookings.listingId, start: bookings.startDate, end: bookings.endDate }).from(bookings).where(eq(bookings.status, "Confirmed"))
          : [];

        const reviewAgg = await db
          .select({
            listingId: reviews.listingId,
            average: sql<number>`round(avg(${reviews.rating})::numeric, 1)::float8`,
            count: sql<number>`count(*)::int4`,
          })
          .from(reviews)
          .where(inArray(reviews.listingId, rows.map(({ listing: item }) => item.id)))
          .groupBy(reviews.listingId);
        const reviewStats = new Map(reviewAgg.map((row) => [row.listingId, row]));

        const enriched = rows
          .filter(({ listing: item }) => {
            if (!requestedRange) return true;
            const blockedRanges = [
              ...parseBlockedRanges(item.availability),
              ...parseBlockedRanges(item.icalImportedRanges),
              ...confirmedRanges.filter((range) => range.listingId === item.id).map((range) => ({ start: new Date(range.start), end: new Date(range.end) })),
            ];
            return isRangeAvailable(requestedRange, blockedRanges);
          })
          .map(({ listing: item, ownerName, ownerRole, ownerOpenId, ownerKyc }) =>
            toPublicListing({
              ...item,
              ownerName: ownerName ?? null,
              ownerRole: ownerRole ?? null,
              ...listingOwnerFlags({ role: ownerRole, openId: ownerOpenId, kycVerificationStatus: ownerKyc }),
              distanceKm: origin && item.lat !== null && item.lng !== null ? haversineKm(origin.lat, origin.lng, item.lat, item.lng) : null,
              averageRating: reviewStats.get(item.id)?.average ?? 0,
              reviewCount: reviewStats.get(item.id)?.count ?? 0,
            }),
          );

        if (input?.sort === "price-asc") enriched.sort((a, b) => a.pricePerDay - b.pricePerDay);
        else if (input?.sort === "price-desc") enriched.sort((a, b) => b.pricePerDay - a.pricePerDay);
        else if (input?.sort === "distance") enriched.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

        const start = (page - 1) * pageSize;
        const items = enriched.slice(start, start + pageSize);
        return { items, total: enriched.length, page, pageSize, hasMore: start + items.length < enriched.length };
      }),

    trackEvent: publicProcedure
      .use(spamGuard("listingEvent"))
      .input(z.object({ listingId: z.number().int().positive(), eventType: z.enum(["view", "whatsapp_click", "contact_click"]), visitorKey: z.string().trim().min(16).max(128).optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) return { recorded: false as const };
        const listing = await db.select({ id: listings.id }).from(listings).where(and(eq(listings.id, input.listingId), inArray(listings.status, PUBLIC_LISTING_STATUSES))).limit(1);
        if (!listing[0]) return { recorded: false as const };
        if (input.eventType === "view" && input.visitorKey) {
          const previous = await db.select({ id: listingAnalyticsEvents.id }).from(listingAnalyticsEvents).where(and(eq(listingAnalyticsEvents.listingId, input.listingId), eq(listingAnalyticsEvents.eventType, "view"), eq(listingAnalyticsEvents.visitorKey, input.visitorKey))).limit(1);
          if (previous[0]) return { recorded: false as const, reason: "duplicate" as const };
        }
        await db.insert(listingAnalyticsEvents).values({ listingId: input.listingId, eventType: input.eventType, visitorKey: input.visitorKey ?? null });
        return { recorded: true as const };
      }),

    getById: publicProcedure
      .input(z.object({ id: z.number(), language: z.enum(["ar", "fr", "en"]).optional() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) {
          console.error('Database unavailable in getById query for listing ID:', input.id);
          return null;
        }
        // M-7: the owner's private booking-alert number (`users.whatsappPhone`)
        // is NOT selected here — a public listing payload may only carry the
        // public agency line (`agencyPhone` / `whatsappNumber`). An owner or
        // admin viewer gets it back from the separate, gated query below.
        const result = await db
          .select({
            listing: listings,
            ownerName: users.name,
            ownerRole: users.role,
            ownerOpenId: users.openId,
            ownerKyc: users.kycVerificationStatus,
            agencyName: users.agencyName,
            agencyPhone: users.agencyPhone,
            whatsappNumber: users.whatsappNumber,
          })
          .from(listings)
          .leftJoin(users, eq(listings.ownerId, users.id))
          .where(and(eq(listings.id, input.id), inArray(listings.status, PUBLIC_LISTING_STATUSES)))
          .limit(1);
        if (!result[0]) {
          console.error(`Listing not found or not accessible. ID: ${input.id}, Status check: ${PUBLIC_LISTING_STATUSES.join(', ')}`);
          const fullListing = await db.select({ id: listings.id, status: listings.status }).from(listings).where(eq(listings.id, input.id)).limit(1);
          console.error(`Full listing debug - ID: ${input.id}, Actual status: ${fullListing[0]?.status || 'Not found'}`);
          return null;
        }

        const { listing, ownerName, ownerRole, ownerOpenId, ownerKyc, agencyName, agencyPhone, whatsappNumber } = result[0];
        const ownerFlags = listingOwnerFlags({ role: ownerRole, openId: ownerOpenId, kycVerificationStatus: ownerKyc });
        const sourceLanguage = "ar" as const;
        const targetLanguage = input.language ?? sourceLanguage;

        // The private booking-alert number is readable ONLY by the listing's own
        // owner or an admin. It comes from a separate query so the public join
        // above can never carry it by accident (`toPublicListing` strips it as
        // well); owners can always re-read it from agency.settings.
        const privateContact = ctx.user && (ctx.user.id === listing.ownerId || ctx.user.role === "admin" || ctx.user.role === "SUPER_ADMIN")
          ? await db.select({ whatsappPhone: users.whatsappPhone }).from(users).where(eq(users.id, listing.ownerId)).limit(1)
          : [];
        const privateContactFields = privateContact.length > 0 ? { whatsappPhone: privateContact[0].whatsappPhone } : {};

        // Computed review aggregates (avg rounded to 1 decimal + exact count) —
        // pair with the groupBy aggregates already shipped by list/search.
        const reviewSummary = await fetchListingReviewSummary(db, input.id);

        // Per-criterion averages behind the rating-breakdown bars. Cached per
        // listing for 5 minutes; a criterion nobody rated comes back null.
        const ratingBreakdown = await fetchListingRatingBreakdown(db, input.id);

        // If translation requested and different from source, fetch translations
        if (targetLanguage !== sourceLanguage && isTranslationAvailable() && listing.title) {
          const translated = await getTranslatedListing(
            { id: listing.id, title: listing.title, description: listing.description ?? null },
            targetLanguage,
            sourceLanguage
          );
          return {
            ...toPublicListing({
              ...listing,
              title: translated.title ?? listing.title,
              description: translated.description ?? listing.description,
              _translationMeta: {
                titleFromCache: translated.titleFromCache,
                descriptionFromCache: translated.descriptionFromCache,
                titleProvider: translated.titleProvider,
                descriptionProvider: translated.descriptionProvider,
              },
              ownerName,
              ownerRole,
              ...ownerFlags,
              agencyName,
              agencyPhone,
              whatsappNumber,
              averageRating: reviewSummary.average,
              reviewCount: reviewSummary.count,
              ratingBreakdown,
            }),
            ...privateContactFields,
          };
        }

        return {
          ...toPublicListing({ ...listing, _translationMeta: null, ownerName, ownerRole, ...ownerFlags, agencyName, agencyPhone, whatsappNumber, averageRating: reviewSummary.average, reviewCount: reviewSummary.count, ratingBreakdown }),
          ...privateContactFields,
        };
      }),

    getBookedDates: publicProcedure
      .input(z.object({ listingId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const res = await db.select({ start: bookings.startDate, end: bookings.endDate }).from(bookings).where(and(eq(bookings.listingId, input.listingId), eq(bookings.status, "Confirmed")));
        const listingRows = await db.select({ availability: listings.availability, icalImportedRanges: listings.icalImportedRanges }).from(listings).where(eq(listings.id, input.listingId)).limit(1);
        const parseRanges = (value: string | null | undefined, source: "manual" | "ical") => {
          if (!value) return [];
          try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed.filter((range) => typeof range?.start === "string" && typeof range?.end === "string").map((range) => ({ start: range.start, end: range.end, source })) : []; } catch { return []; }
        };
        return [
          ...res.map(b => ({ start: new Date(b.start).toISOString().split('T')[0], end: new Date(b.end).toISOString().split('T')[0], source: "booking" as const })),
          ...parseRanges(listingRows[0]?.availability, "manual"),
          ...parseRanges(listingRows[0]?.icalImportedRanges, "ical"),
        ];
      }),

    toggleAvailability: partnerProcedure
      .input(z.object({ listingId: z.number().int().positive(), available: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const owned = await db.select({ id: listings.id, status: listings.status }).from(listings).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!owned[0]) throw new TRPCError({ code: "NOT_FOUND", message: "الإعلان غير موجود ضمن ممتلكاتك." });
        // THE GATE. "Available" is a PUBLIC status, so without this guard an
        // agency could publish its own unreviewed submission by flipping its
        // availability: the review queue would never see it again (it only reads
        // Pending) and the catalog would serve it to visitors.
        if (!isReviewApprovedStatus(owned[0].status)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "لا يمكن تغيير التوفر قبل موافقة الإدارة على الإعلان." });
        }
        const status = input.available ? "Available" : "Rented";
        await db.update(listings).set({ status }).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id)));
        await writeAuditLog({ actorId: ctx.user!.id, action: "listing.availability.updated", entityType: "listing", entityId: input.listingId, beforeData: { status: owned[0].status }, afterData: { status } });
        return { success: true as const, status, review: describeListingStatus(status) };
      }),

    setFleetStatus: partnerProcedure
      .input(z.object({ listingId: z.number().int().positive(), status: z.enum(['Available', 'Rented', 'Maintenance']) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const owned = await db.select({ id: listings.id, status: listings.status }).from(listings).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!owned[0]) throw new TRPCError({ code: "NOT_FOUND", message: "الإعلان غير موجود ضمن ممتلكاتك." });
        // Same gate as toggleAvailability: this is the second door to the same
        // bypass, and the fleet table on the agency dashboard is the one an
        // agency actually uses.
        if (!isReviewApprovedStatus(owned[0].status)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "لا يمكن تغيير حالة الأسطول قبل موافقة الإدارة على الإعلان." });
        }
        await db.update(listings).set({ status: input.status }).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id)));
        await writeAuditLog({ actorId: ctx.user!.id, action: "listing.fleet_status.updated", entityType: "listing", entityId: input.listingId, beforeData: { status: owned[0].status }, afterData: { status: input.status } });
        return { success: true as const, status: input.status, review: describeListingStatus(input.status) };
      }),

    setAvailability: partnerProcedure
      .input(z.object({ listingId: z.number().int().positive(), blockedRanges: z.array(z.object({ start: z.string(), end: z.string() })).max(100) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const listing = await db.select({ id: listings.id }).from(listings).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!listing[0]) throw new Error('لا يمكنك تعديل توفر إعلان لا تملكه');
        const normalized = input.blockedRanges.map(range => {
          const start = new Date(range.start);
          const end = new Date(range.end);
          if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) throw new Error('فترة التوفر غير صالحة');
          return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
        });
        await db.update(listings).set({ availability: JSON.stringify(normalized) }).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id)));
        return { success: true, blockedRanges: normalized };
      }),

    getIcalSettings: partnerProcedure
      .input(z.object({ listingId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const rows = await db.select({ id: listings.id, icalImportUrl: listings.icalImportUrl, icalExportToken: listings.icalExportToken, icalLastSyncedAt: listings.icalLastSyncedAt, icalSyncStatus: listings.icalSyncStatus, icalSyncError: listings.icalSyncError }).from(listings).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!rows[0]) throw new Error("الإعلان غير موجود ضمن ممتلكاتك.");
        return { ...rows[0], exportPath: rows[0].icalExportToken ? `/api/ical/export/${rows[0].icalExportToken}` : null };
      }),

    saveIcalSettings: partnerProcedure
      .input(z.object({ listingId: z.number().int().positive(), importUrl: z.string().trim().url().max(2000).nullable().optional() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const owned = await db.select({ id: listings.id, icalExportToken: listings.icalExportToken }).from(listings).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!owned[0]) throw new Error("الإعلان غير موجود ضمن ممتلكاتك.");
        const importUrl = input.importUrl ? validateIcalImportUrl(input.importUrl) : null;
        const token = owned[0].icalExportToken ?? randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
        await db.update(listings).set({ icalImportUrl: importUrl, icalExportToken: token, icalImportedRanges: null, icalLastSyncedAt: null, icalSyncStatus: importUrl ? "never" : "never", icalSyncError: null }).where(eq(listings.id, input.listingId));
        return { success: true, exportPath: `/api/ical/export/${token}`, importConfigured: Boolean(importUrl) };
      }),

    syncIcalNow: partnerProcedure
      .input(z.object({ listingId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const owned = await db.select({ id: listings.id }).from(listings).where(and(eq(listings.id, input.listingId), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!owned[0]) throw new Error("الإعلان غير موجود ضمن ممتلكاتك.");
        return syncListingIcal(input.listingId);
      }),

    create: partnerProcedure
      .input(
        z.object({
          title: z.string(),
          description: z.string().optional(),
          category: z.string(),
          pricePerDay: z.number(),
          imageUrl: z.string().min(1),
          imageVerificationProof: z.string().min(1),
          city: z.string(),
          lat: z.number().min(-90).max(90).optional(),
          lng: z.number().min(-180).max(180).optional(),
          officeType: z.string().optional(),
          rentalPeriod: z.enum(['daily', 'monthly', 'yearly']).optional(),
          amenities: z.array(z.string()).optional(),
          rooms: z.number().int().nonnegative().optional(),
          propertyType: z.string().trim().max(32).optional(),
          pricePerMonth: z.number().int().nonnegative().optional(),
          fuelType: z.string().trim().max(32).optional(),
          transmission: z.string().trim().max(32).optional(),
          // Rental terms (cars). Optional on the wire so an older client keeps
          // publishing; the column defaults then supply honest values instead
          // of an empty terms block on the public page.
          depositAmount: z.number().int().nonnegative().max(200000).optional(),
          franchiseAmount: z.number().int().nonnegative().max(200000).optional(),
          mileagePolicy: z.enum(["limited", "unlimited"]).optional(),
          mileageKmPerDay: z.number().int().nonnegative().max(2000).optional(),
          fuelPolicy: z.enum(["full_to_full", "same_level"]).optional(),
          minDriverAge: z.number().int().min(18).max(90).optional(),
          minLicenceYears: z.number().int().min(0).max(40).optional(),
          cancellationPolicy: z.enum(["flexible", "moderate", "strict"]).optional(),
          confirmationMode: z.enum(["request", "instant"]).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        if (!verifyImageVerificationProof({ proof: input.imageVerificationProof, ownerId: ctx.user!.id, url: input.imageUrl })) {
          const notificationTitle = "تعذر نشر إعلانك / Annonce refusée";
          const notificationMessage = "تعذر نشر الإعلان لأن إثبات فحص الصورة غير صالح. يرجى رفع الصورة من خلال أداة الفحص ثم المحاولة مجدداً.\n\nLa publication a été refusée car la preuve de vérification de l'image est invalide. Veuillez téléverser l'image via l'outil de vérification.";
          await safeNotifyUser({
            userId: ctx.user!.id,
            type: "listing_rejected",
            title: notificationTitle,
            message: notificationMessage,
            href: "/host",
            entityType: "listing_image_verification",
            dedupeKey: `listing-proof-rejected:${ctx.user!.id}:${input.imageUrl}`,
            email: ctx.user!.email ? { to: ctx.user!.email, subject: notificationTitle, ...buildEmailContent(notificationTitle, notificationMessage, "/host") } : undefined,
          });
          throw new TRPCError({ code: "BAD_REQUEST", message: "يجب رفع الصورة عبر أداة الفحص الآمن قبل نشر الإعلان." });
        }
        const [inserted] = await db.insert(listings).values({
          ownerId: ctx.user!.id,
          title: input.title,
          description: input.description,
          category: input.category,
          pricePerDay: input.pricePerDay,
          imageUrl: input.imageUrl,
          city: input.city,
          lat: input.lat,
          lng: input.lng,
          officeType: input.officeType,
          rentalPeriod: input.rentalPeriod,
          amenities: input.amenities?.join(',') || null,
          rooms: input.rooms ?? 0,
          propertyType: input.propertyType,
          pricePerMonth: input.pricePerMonth,
          fuelType: input.fuelType ?? undefined,
          transmission: input.transmission ?? undefined,
          depositAmount: input.depositAmount,
          franchiseAmount: input.franchiseAmount,
          mileagePolicy: input.mileagePolicy,
          mileageKmPerDay: input.mileageKmPerDay,
          fuelPolicy: input.fuelPolicy,
          minDriverAge: input.minDriverAge,
          minLicenceYears: input.minLicenceYears,
          cancellationPolicy: input.cancellationPolicy,
          confirmationMode: input.confirmationMode,
          status: "Pending",
          // The queue measures the wait from here, not from `createdAt`: a
          // resubmission after a rejection keeps the original row, and the
          // agency is waiting since the resubmission.
          reviewSubmittedAt: new Date(),
        }).returning({ insertId: listings.id });
        const listingId = Number(inserted.insertId);

        // Verify before anyone is told anything. The agency gets one message and
        // it is the decision, not a receipt followed by a correction a minute
        // later, and the admin inbox only hears about it when it needs a person.
        // The budget keeps the request bounded: photos the budget does not reach
        // are recorded as unverified, which is a hold, never a publish.
        // A first submission is verified. A resubmission is not: it already carries
        // a decision from a person (it was rejected), and auto-publishing the second
        // attempt would let a listing bounce until it slipped past the checks. It
        // goes back to Kamal's queue with the reason the agency was given.
        const agency = await loadAgencyProfile(db, ctx.user!.id);
        let verified: { status: "Published" | "Pending" | "Rejected"; decision: string } | null = null;
        if (agency) {
          try {
            const applied = await verifyAndApply({
              db,
              agency,
              deadlineMs: INLINE_VERIFICATION_BUDGET_MS,
              submission: {
                id: listingId,
                ownerId: ctx.user!.id,
                title: input.title,
                description: input.description ?? null,
                category: input.category,
                city: input.city,
                imageUrl: input.imageUrl ?? null,
                images: null,
              },
            });
            verified = { status: applied.status, decision: applied.outcome.decision };
          } catch (error) {
            // verifyAndApply turns its own failures into a hold; reaching here
            // means the write itself failed, so the receipt below is the honest
            // fallback and the row stays Pending for the cron sweep.
            console.error("[verifier] could not apply the decision inline", error);
          }
        }

        if (!verified) {
          const notificationTitle = "تم استلام إعلانك للمراجعة / Annonce reçue pour examen";
          const notificationMessage = `تم استلام إعلان «${input.title}» وهو الآن قيد المراجعة. سيتم إشعارك فور نشره.\n\nL'annonce «${input.title}» est en cours d'examen. Vous serez notifié dès sa publication.`;
          await safeNotifyUser({
            userId: ctx.user!.id,
            type: "system",
            title: notificationTitle,
            message: notificationMessage,
            href: "/host",
            entityType: "listing",
            entityId: listingId,
            dedupeKey: `listing-submitted:${ctx.user!.id}:${listingId}`,
            email: ctx.user!.email ? { to: ctx.user!.email, subject: notificationTitle, ...buildEmailContent(notificationTitle, notificationMessage, "/host") } : undefined,
          });
          // Notify the admin inbox + operator accounts about the new submission.
          await alertAdmins({
            type: "system",
            title: "إعلان جديد / Nouvelle annonce",
            message: `أضاف ${ctx.user!.name ?? "شريك"} إعلان «${input.title}» (${input.city}) للمراجعة.`,
            href: "/admin",
            entityType: "listing",
            entityId: listingId,
            dedupeKey: `listing-submitted:${listingId}`,
          });
        }

        const finalStatus = verified?.status ?? ("Pending" as const);
        return {
          success: true,
          listingId,
          status: finalStatus,
          // The same descriptor the review queue renders, so the agency dashboard
          // reads the outcome from one vocabulary rather than two.
          review: describeListingStatus(finalStatus),
          decision: verified?.decision ?? null,
        };
      }),

    update: partnerProcedure
      .input(z.object({
        id: z.number().int().positive(),
        title: z.string().min(2).optional(),
        description: z.string().optional(),
        pricePerDay: z.number().int().nonnegative().optional(),
        city: z.string().min(2).optional(),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        imageUrl: z.string().optional(),
        imageVerificationProof: z.string().optional(),
        officeType: z.string().optional(),
        rentalPeriod: z.enum(['daily', 'monthly', 'yearly']).optional(),
        amenities: z.array(z.string()).optional(),
        rooms: z.number().int().nonnegative().optional(),
        propertyType: z.string().trim().max(32).nullable().optional(),
        pricePerMonth: z.number().int().nonnegative().nullable().optional(),
        fuelType: z.string().trim().max(32).nullable().optional(),
        transmission: z.string().trim().max(32).nullable().optional(),
        // Rental terms. Deliberately not nullable: the columns are NOT NULL, and
        // "clear the deposit" is not a state the public page can render.
        depositAmount: z.number().int().nonnegative().max(200000).optional(),
        franchiseAmount: z.number().int().nonnegative().max(200000).optional(),
        mileagePolicy: z.enum(["limited", "unlimited"]).optional(),
        mileageKmPerDay: z.number().int().nonnegative().max(2000).optional(),
        fuelPolicy: z.enum(["full_to_full", "same_level"]).optional(),
        minDriverAge: z.number().int().min(18).max(90).optional(),
        minLicenceYears: z.number().int().min(0).max(40).optional(),
        cancellationPolicy: z.enum(["flexible", "moderate", "strict"]).optional(),
        confirmationMode: z.enum(["request", "instant"]).optional(),
        /**
         * Explicit "fix and send it back". Only valid on a Rejected listing, and
         * only when the agency asks for it: an ordinary edit of a rejected
         * listing keeps it rejected, so a typo fix does not silently re-enter
         * the queue.
         */
        resubmit: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const { id, amenities, imageVerificationProof, resubmit, ...fields } = input;
        const owned = await db.select({ id: listings.id, imageUrl: listings.imageUrl, status: listings.status, pricePerDay: listings.pricePerDay }).from(listings)
          .where(and(eq(listings.id, id), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!owned[0]) throw new Error('الإعلان غير موجود ضمن ممتلكاتك.');
        if (fields.imageUrl !== undefined && (!imageVerificationProof || !verifyImageVerificationProof({ proof: imageVerificationProof, ownerId: ctx.user!.id, url: fields.imageUrl }))) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "يجب إعادة رفع الصورة عبر أداة الفحص الآمن قبل تعديلها." });
        }
        // An edit never moves the review state by itself. It used to promote
        // every non-Pending/non-Rejected row to "Published", which quietly
        // turned an approved-but-booked car into a published one and turned a
        // maintenance row into a live listing. The two explicit transitions are
        // resubmission (below) and the owner's decision in the review queue.
        if (resubmit && owned[0].status !== "Rejected") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "يمكن إعادة إرسال الإعلانات المرفوضة فقط." });
        }
        const nextStatus = resubmit ? "Pending" : owned[0].status;
        const reviewedAt = new Date();
        await db.update(listings).set({
          ...fields,
          ...(amenities ? { amenities: amenities.join(',') } : {}),
          status: nextStatus,
          ...(resubmit ? { reviewSubmittedAt: reviewedAt, reviewedAt: null, reviewNotes: null } : {}),
        }).where(eq(listings.id, id));
        invalidateListingMediaCache(ctx.user!.id);
        const priceChanged = fields.pricePerDay !== undefined && fields.pricePerDay !== owned[0].pricePerDay;
        await writeAuditLog({
          actorId: ctx.user!.id,
          action: priceChanged ? "listing.price_changed" : "listing.updated",
          entityType: "listing",
          entityId: id,
          beforeData: { pricePerDay: owned[0].pricePerDay, status: owned[0].status },
          afterData: { pricePerDay: fields.pricePerDay ?? owned[0].pricePerDay, title: fields.title ?? null, transmission: fields.transmission ?? null, fuelType: fields.fuelType ?? null, status: nextStatus },
        });
        if (resubmit) {
          // A resubmission is a new item in the owner's queue, so the owner is
          // told about it exactly like a first submission.
          await alertAdmins({
            type: "system",
            title: "إعلان أعيد إرساله للمراجعة / Annonce redéposée",
            message: `صحّح ${ctx.user!.name ?? "شريك"} الإعلان #${id} وأعاده للمراجعة.`,
            href: "/admin/review",
            entityType: "listing",
            entityId: id,
            dedupeKey: `listing-resubmitted:${id}:${reviewedAt.getTime()}`,
          });
        }
        return { success: true, status: nextStatus, review: describeListingStatus(nextStatus) };
      }),

    resubmitRejected: partnerProcedure
      .input(z.object({
        id: z.number().int().positive(),
        title: z.string().min(2),
        description: z.string().optional(),
        pricePerDay: z.number().int().nonnegative(),
        city: z.string().min(2),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        imageUrl: z.string().min(1),
        imageVerificationProof: z.string().min(1),
        officeType: z.string().optional(),
        rentalPeriod: z.enum(['daily', 'monthly', 'yearly']).optional(),
        amenities: z.array(z.string()).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const owned = await db.select({ id: listings.id, status: listings.status }).from(listings)
          .where(and(eq(listings.id, input.id), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!owned[0]) throw new TRPCError({ code: "NOT_FOUND", message: "الإعلان غير موجود ضمن ممتلكاتك." });
        if (owned[0].status !== "Rejected") throw new TRPCError({ code: "BAD_REQUEST", message: "يمكن إعادة إرسال الإعلانات المرفوضة فقط." });
        if (!verifyImageVerificationProof({ proof: input.imageVerificationProof, ownerId: ctx.user!.id, url: input.imageUrl })) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "يجب رفع صورة أصلية واجتياز الفحص قبل إعادة الإرسال." });
        }
        const resubmittedAt = new Date();
        await db.update(listings).set({ title: input.title, description: input.description, pricePerDay: input.pricePerDay, city: input.city, imageUrl: input.imageUrl, officeType: input.officeType, rentalPeriod: input.rentalPeriod, amenities: input.amenities?.join(',') || null, status: "Pending", reviewSubmittedAt: resubmittedAt, reviewedAt: null, reviewNotes: null }).where(eq(listings.id, input.id));
        await writeAuditLog({ actorId: ctx.user!.id, action: "listing.resubmitted", entityType: "listing", entityId: input.id, afterData: { status: "Pending" } });

        // Notify the admin inbox + operator accounts that a listing is back for review.
        await alertAdmins({
          type: "system",
          title: "إعلان أعيد إرساله للمراجعة / Annonce redéposée",
          message: `أعاد ${ctx.user!.name ?? "شريك"} إرسال «${input.title}» للمراجعة.`,
          href: "/admin/review",
          entityType: "listing",
          entityId: input.id,
          dedupeKey: `listing-resubmitted:${input.id}:${resubmittedAt.getTime()}`,
        });
        return { success: true as const, status: "Pending" as const, review: describeListingStatus("Pending") };
      }),

    remove: partnerProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        const owned = await db.select({ id: listings.id }).from(listings)
          .where(and(eq(listings.id, input.id), eq(listings.ownerId, ctx.user!.id))).limit(1);
        if (!owned[0]) throw new Error('الإعلان غير موجود ضمن ممتلكاتك.');
        const photoKeys = (await db
          .select({ imageUrl: listings.imageUrl, images: listings.images })
          .from(listings)
          .where(eq(listings.id, input.id))
          .limit(1))[0];
        await db.delete(listings).where(eq(listings.id, input.id));
        // Deleting the row is not deleting the photo. The agency asked for the
        // listing to go, so the bytes go too — only the keys that live under this
        // owner's own prefix, and never at the cost of the deletion itself.
        const removable = [photoKeys?.imageUrl, ...(photoKeys?.images ?? [])]
          .map((value) => (value ?? "").replace(/^\/?storage\//, ""))
          .filter((key) => key.startsWith(`users/${ctx.user!.id}/listings/`));
        for (const key of Array.from(new Set(removable))) {
          try {
            await storageRemove(key);
          } catch (error) {
            console.error("[listings] could not delete a listing photo", error);
          }
        }
        // The row is gone, so its photos are no longer public: the proxy serves
        // a key only while a public listing still references it.
        invalidateListingMediaCache(ctx.user!.id);
        return { success: true };
      }),

    mine: partnerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      if (!['owner', 'admin', 'partner'].includes(ctx.user!.role)) throw new Error('هذه الصفحة مخصصة للملاك.');
      const rows = await db.select().from(listings).where(eq(listings.ownerId, ctx.user!.id)).orderBy(desc(listings.createdAt));
      // The agency's own rows, with the review facts attached. Without these the
      // dashboard had only `status`, and mapped everything that was not
      // Rented/Maintenance to a green "available" badge — including a submission
      // nobody had looked at yet.
      const now = new Date();
      return rows.map((row) => withReviewState(row, now));
    }),
  }),



  bookings: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      try {
        // Join the listing owner so the renter page can offer a post-submission
        // agency WhatsApp CTA. Only the PUBLIC agency number is joined, and it is
        // released as soon as the request exists: the platform takes no commission
        // and holds no money, so there is nothing to protect by withholding a
        // number the listing page already shows to everyone. The private
        // booking-alert number (whatsappPhone) is never returned to renters.
        const base = db.select({
          ...getTableColumns(bookings),
          agencyWhatsApp: users.whatsappNumber,
        }).from(bookings)
          .leftJoin(listings, eq(bookings.listingId, listings.id))
          .leftJoin(users, eq(listings.ownerId, users.id));
        const rows = ctx.user!.role === 'admin'
          ? await base.orderBy(desc(bookings.createdAt))
          : await base.where(eq(bookings.renterId, ctx.user!.id)).orderBy(desc(bookings.createdAt));
        return rows;
      } catch (error) {
        console.error("[bookings.list] Failed to load bookings:", error);
        return [];
      }
    }),

    getById: protectedProcedure
      .input(z.object({ bookingId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const rows = await db.select({
          id: bookings.id,
          renterId: bookings.renterId,
          listingId: bookings.listingId,
          startDate: bookings.startDate,
          endDate: bookings.endDate,
          totalPrice: bookings.totalPrice,
          commissionFee: bookings.commissionFee,
          netProfit: bookings.netProfit,
          status: bookings.status,
          createdAt: bookings.createdAt,
          listingTitle: listings.title,
          listingCity: listings.city,
          listingCategory: listings.category,
          ownerName: users.name,
          agencyWhatsApp: users.whatsappNumber,
        }).from(bookings)
          .innerJoin(listings, eq(bookings.listingId, listings.id))
          .leftJoin(users, eq(listings.ownerId, users.id))
          .where(eq(bookings.id, input.bookingId)).limit(1);
        const booking = rows[0];
        if (!booking || (ctx.user!.role !== "admin" && booking.renterId !== ctx.user!.id)) {
          throw new TRPCError({ code: "NOT_FOUND", message: "الحجز غير موجود أو لا يخص حسابك." });
        }
        // The PUBLIC agency number is released with the request itself (see
        // bookings.list). The private booking-alert number (whatsappPhone) is
        // never returned to renters (M-7).
        return booking;
      }),

    create: protectedProcedure
      .input(
        z.object({
          listingId: z.number().int().positive(),
          startDate: z.string(),
          endDate: z.string(),
          // Optional checkout add-ons. The server re-prices these from the
          // canonical catalog — client-sent amounts are never trusted.
          addOns: z
            .array(z.enum(["insurance", "baby_seat", "delivery", "additional_driver", "cleaning", "parking", "late_checkin"]))
            .optional(),
          // Residency + the two mandatory checkout documents (driver's licence
          // and CIN/Passport). Files are stored server-side (Forge/S3) exactly
          // like KYC documents; the agency reviews them before handover.
          residency: z.enum(["resident", "foreigner"]).optional(),
          drivingLicense: z.object({
            fileName: z.string().trim().min(1).max(255),
            mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"]),
            contentBase64: z.string().min(1).max(12_000_000),
          }).optional(),
          identityDocument: z.object({
            fileName: z.string().trim().min(1).max(255),
            mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"]),
            contentBase64: z.string().min(1).max(12_000_000),
          }).optional(),
          // Airport pickup logistics (Mohammed V / Nouaceur) so the agency can
          // meet the renter at arrivals with the confirmed flight and time.
          flightNumber: z.string().trim().max(24).optional(),
          arrivalTime: z.string().optional(),
          // Long-stay rentals. Optional for backwards compatibility: legacy
          // clients omit these and keep the canonical daily calculation.
          period: z.enum(["daily", "monthly"]).optional(),
          months: z.number().int().positive().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");

        const requestedRange = parseDateRange(input.startDate, input.endDate);
        if (!requestedRange) {
          throw new Error("تواريخ الحجز غير صالحة.");
        }
        const { start, end } = requestedRange;
        const arrivalParsed = input.arrivalTime ? new Date(input.arrivalTime) : null;
        if (input.arrivalTime && (!arrivalParsed || Number.isNaN(arrivalParsed.getTime()))) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "وقت وصول الرحلة غير صالح." });
        }
        const listing = await db.select().from(listings).where(eq(listings.id, input.listingId)).limit(1);
        if (!listing[0]) throw new Error("الإعلان غير موجود.");
        // Maintenance mode blocks every overlapping date: a car in maintenance is
        // off the market until it returns to Available, so requests are rejected.
        if (listing[0].status === "Maintenance") {
          throw new TRPCError({ code: "CONFLICT", message: "السيارة في وضع الصيانة — الفترة محجوبة تلقائياً ولا يمكن حجزها." });
        }
        if (!PUBLIC_LISTING_STATUSES.includes(listing[0].status)) {
          throw new TRPCError({ code: "CONFLICT", message: "الإعلان غير متاح للحجز حالياً." });
        }
        const bookingCategory = normalizeBookingCategory(listing[0].category ?? null);

        // Add-ons must match the listing type: car bookings get vehicle
        // add-ons, property stays get cleaning/parking/late check-in — never
        // a mix, so totals always reconcile with the rendered options.
        const allowedAddOnIds = bookingCategory === "car" ? CAR_ADDON_IDS : PROPERTY_ADDON_IDS;
        if ((input.addOns ?? []).some((id) => !allowedAddOnIds.includes(id))) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "الإضافة المختارة غير متوافقة مع نوع الإعلان." });
        }
        const blockedRanges = [
          ...parseBlockedRanges(listing[0].availability),
          ...parseBlockedRanges(listing[0].icalImportedRanges),
        ];
        const confirmedRanges = await db.select({ start: bookings.startDate, end: bookings.endDate }).from(bookings).where(and(
          eq(bookings.listingId, input.listingId),
          eq(bookings.status, "Confirmed"),
          lt(bookings.startDate, end),
          gt(bookings.endDate, start),
        ));
        if (!isRangeAvailable(requestedRange, blockedRanges) || confirmedRanges.length > 0) {
          throw new Error("الإعلان غير متاح خلال الفترة المحددة.");
        }
        const owner = await db.select({ id: users.id, name: users.name, email: users.email, whatsappPhone: users.whatsappPhone, agencyPhone: users.agencyPhone })
          .from(users).where(eq(users.id, listing[0].ownerId)).limit(1);

        const durationDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
        if (!Number.isInteger(durationDays) || durationDays <= 0) throw new Error("مدة الحجز غير صالحة.");
        // Long stays are priced from the published monthly rate so the stored
        // total matches the checkout preview and the WhatsApp handoff. When the
        // client omits the monthly period (or the listing has no monthly rate),
        // the canonical daily calculation is preserved.
        const monthlyRate = Number(listing[0].pricePerMonth ?? 0);
        const monthlyMonths = input.period === "monthly" && input.months && monthlyRate > 0 ? input.months : 0;
        const subtotal = monthlyMonths > 0
          ? monthlyRate * monthlyMonths
          : listing[0].pricePerDay * durationDays;

        // No identity gate here on purpose. A booking request is an ask, not a
        // payment: the owner's model is that the customer sends the request with
        // the licence and the ID attached and brings them to the agency in
        // person. KYC stays enforced where it belongs, on the payment path
        // (payments.create) and at handover.

        // Add-ons are re-priced server-side from the canonical catalog so the
        // stored total always reconciles with the checkout preview.
        const selectedAddOns = (input.addOns ?? []).filter(isAddOnId);
        const addOnsTotal = calculateAddOnsTotal(selectedAddOns, durationDays);
        const addOnsSnapshot = selectedAddOns.map((id) => {
          const def = ADDONS_CATALOG[id];
          return { id, perDay: def.perDay, amount: def.perDay ? def.fee * durationDays : def.fee };
        });

        // Tier-aware, live commission split: recomputed from the database on
        // every booking so Commission Controller changes apply instantly.
        const commissionPolicy = await resolveEffectiveCommission(db, listing[0].ownerId, subtotal);
        const commissionFee = commissionPolicy.fee;
        const netProfit = (subtotal + addOnsTotal) - commissionFee;

        // Residency and documents are mandatory together: if the renter states
        // residency, the documents required for that listing category must be
        // attached and uploaded. Car bookings need the driving licence + ID,
        // while property (real estate/office) bookings only need the ID.
        if (input.residency) {
          if (bookingCategory === "car" && (!input.drivingLicense || !input.identityDocument)) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "المرجو إرفاق رخصة السياقة ووثيقة الهوية مع حالة الإقامة." });
          }
          if (bookingCategory !== "car" && !input.identityDocument) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "المرجو إرفاق وثيقة الهوية مع حالة الإقامة." });
          }
        }
        const uploadCheckoutDocument = async (kind: "driving-license" | "identity", doc: { fileName: string; mimeType: string; contentBase64: string }) => {
          const bytes = Buffer.from(doc.contentBase64, "base64");
          if (!bytes.length || bytes.length > 8 * 1024 * 1024) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "حجم الوثيقة يجب ألا يتجاوز 8 ميجابايت." });
          }
          const safeName = doc.fileName.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-180) || (kind === "driving-license" ? "driving-license" : "identity-document");
          return storagePut(`users/${ctx.user!.id}/checkout/${kind}/${Date.now()}-${safeName}`, bytes, doc.mimeType);
        };
        const drivingLicenseFile = input.drivingLicense ? await uploadCheckoutDocument("driving-license", input.drivingLicense) : null;
        const identityDocumentFile = input.identityDocument ? await uploadCheckoutDocument("identity", input.identityDocument) : null;

        // Pending requests may overlap while awaiting approval. The owner/admin confirmation path below
        // takes the same row lock and performs the authoritative confirmed-overlap check.
        // Instant-confirmation listings confirm on the spot; every other listing
        // stays a request the agency answers. The overlap check above has
        // already run against confirmed bookings, so an instant confirmation
        // cannot double-book the same dates.
        const instantConfirmation = listing[0].confirmationMode === "instant";
        const policyAcceptedAt = new Date();
        // Instant confirmations must not race: the pre-check above runs outside
        // any lock, so two simultaneous requests for the same dates can both
        // pass it. Inside the transaction that inserts the row, the listing is
        // locked and the overlap re-checked against Confirmed bookings — the
        // same lock the owner confirmation path takes (see updateStatus).
        // Requests that stay Pending keep the cheap path: they block nothing.
        const [inserted] = await withTransaction(async (tx) => {
          if (instantConfirmation) {
            await tx.execute(sql`SELECT listing_id FROM listings WHERE listing_id = ${input.listingId} FOR UPDATE`);
            const clash = await tx.select({ id: bookings.id }).from(bookings).where(and(
              eq(bookings.listingId, input.listingId),
              eq(bookings.status, "Confirmed"),
              lt(bookings.startDate, end),
              gt(bookings.endDate, start),
            )).limit(1);
            if (clash[0]) {
              throw new TRPCError({ code: "CONFLICT", message: "الإعلان انحجز للتو في هذه الفترة — جرّب تواريخ أخرى." });
            }
          }
          return tx.insert(bookings).values({
          renterId: ctx.user!.id,
          listingId: input.listingId,
          startDate: start,
          endDate: end,
          totalPrice: subtotal + addOnsTotal,
          commissionFee,
          netProfit,
          addOns: addOnsSnapshot.length > 0 ? addOnsSnapshot : null,
          residency: input.residency ?? null,
          drivingLicenseKey: drivingLicenseFile?.key ?? null,
          drivingLicenseFileName: input.drivingLicense?.fileName ?? null,
          drivingLicenseMimeType: input.drivingLicense?.mimeType ?? null,
          identityDocumentKey: identityDocumentFile?.key ?? null,
          identityDocumentFileName: input.identityDocument?.fileName ?? null,
          identityDocumentMimeType: input.identityDocument?.mimeType ?? null,
          flightNumber: input.flightNumber?.trim() || null,
          arrivalTime: arrivalParsed,
          status: instantConfirmation ? "Confirmed" : "Pending",
          cancellationPolicyVersion: CANCELLATION_POLICY_VERSION,
          cancellationPolicySnapshot: CANCELLATION_POLICY_TEXT,
          cancellationPolicyFingerprint: CANCELLATION_POLICY_FINGERPRINT,
          cancellationPolicyAcceptedAt: policyAcceptedAt,
          cancellationPolicyAcceptedBy: ctx.user!.id,
          }).returning({ insertId: bookings.id });
        });
        const bookingId = Number(inserted.insertId);
        const dateLabel = `${start.toLocaleDateString("fr-MA")} → ${end.toLocaleDateString("fr-MA")}`;
        const ownerTitle = instantConfirmation
          ? "حجز مؤكد فوراً / Réservation confirmée immédiatement"
          : "حجز جديد / Nouvelle réservation";
        const ownerMessage = `توصلت بحجز جديد للإعلان «${listing[0].title}» من ${dateLabel}.\nVous avez reçu une nouvelle réservation pour «${listing[0].title}».`;
        await safeNotifyUser({
          userId: listing[0].ownerId,
          type: "booking_new",
          title: ownerTitle,
          message: ownerMessage,
          href: "/host",
          entityType: "booking",
          entityId: bookingId,
          email: owner[0]?.email ? { to: owner[0].email, subject: ownerTitle, ...buildEmailContent(ownerTitle, ownerMessage, "/host") } : undefined,
        });

        // Instant WhatsApp alert to the agency when a booking is persisted with
        // the renter's verified KYC and checkout documents. Fire-and-forget so
        // a misconfigured provider never blocks the booking confirmation.
        void sendWhatsAppText(owner[0]?.whatsappPhone ?? owner[0]?.agencyPhone, [
          "ALTUSplace — حجز جديد / Nouvelle réservation",
          `رقم الحجز / Réservation: #${bookingId}`,
          `${bookingCategory === "car" ? "السيارة / Véhicule" : "العقار / Bien"}: ${listing[0].title}`,
          `الفترة / Période: ${dateLabel}`,
          `الإجمالي / Total: ${(subtotal + addOnsTotal).toLocaleString("fr-MA")} MAD`,
          `المستأجر / Client: ${ctx.user!.name ?? "عميل ALTUSplace"}`,
          "الوثائق مرفوعة والهوية محققة / Documents soumis, identité vérifiée",
        ].join("\n"));

        return { success: true, bookingId, subtotal, addOnsTotal, durationDays, commissionFee, netProfit, status: instantConfirmation ? "Confirmed" as const : "Pending" as const };
      }),

    // L-1: platform-only status override. The admin tier is expressed by the
    // procedure type (`adminProcedure`) instead of an inline role check, so a
    // refactor cannot silently drop the gate.
    updateStatus: adminProcedure
      .input(
        z.object({
          bookingId: z.number(),
          status: z.enum(["Pending", "Confirmed", "Cancelled"]),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const bookingRow = (await db.select({ listingId: bookings.listingId }).from(bookings).where(eq(bookings.id, input.bookingId)).limit(1))[0];
        if (!bookingRow) throw new Error("الحجز غير موجود.");
        await db
          .update(bookings)
          .set({ status: input.status })
          .where(eq(bookings.id, input.bookingId));
        // Availability is derived from bookings: Confirming rents the listing
        // while Cancelling frees it — unless another confirmed booking exists.
        if (input.status === "Confirmed") {
          await db.update(listings).set({ status: "Rented" }).where(eq(listings.id, bookingRow.listingId));
        } else if (input.status === "Cancelled") {
          const otherActive = await db.select({ id: bookings.id }).from(bookings).where(and(
            eq(bookings.listingId, bookingRow.listingId),
            eq(bookings.status, "Confirmed"),
            ne(bookings.id, input.bookingId),
          )).limit(1);
          if (otherActive.length === 0) {
            await db.update(listings).set({ status: "Available" }).where(eq(listings.id, bookingRow.listingId));
          }
        }
        return { success: true };
      }),

    // M-1: this endpoint returns renter PII (name / email / phone) for the
    // caller's own listings, so it stays on the owner tier — a self-registered
    // `partner` never reaches it. Partners keep `partnerProcedure` routes (own
    // listings + own agency settings/analytics) instead.
    ownerList: ownerProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      if (!['owner', 'admin', 'partner'].includes(ctx.user!.role)) throw new Error('هذه العملية مخصصة للملاك.');
      const rows = await db.select({
        id: bookings.id,
        renterId: bookings.renterId,
        listingId: bookings.listingId,
        startDate: bookings.startDate,
        endDate: bookings.endDate,
        totalPrice: bookings.totalPrice,
        commissionFee: bookings.commissionFee,
        netProfit: bookings.netProfit,
        status: bookings.status,
        createdAt: bookings.createdAt,
        residency: bookings.residency,
        drivingLicenseKey: bookings.drivingLicenseKey,
        drivingLicenseFileName: bookings.drivingLicenseFileName,
        drivingLicenseMimeType: bookings.drivingLicenseMimeType,
        identityDocumentKey: bookings.identityDocumentKey,
        identityDocumentFileName: bookings.identityDocumentFileName,
        identityDocumentMimeType: bookings.identityDocumentMimeType,
        flightNumber: bookings.flightNumber,
        arrivalTime: bookings.arrivalTime,
        listingTitle: listings.title,
        category: listings.category,
        renterName: users.name,
        renterEmail: users.email,
        // The agency owns the listing and the request came to it; the renter's
        // phone belongs on the request row so it can answer by call, not only
        // by email.
        renterPhone: users.whatsappPhone,
      }).from(bookings)
        .innerJoin(listings, eq(bookings.listingId, listings.id))
        .leftJoin(users, eq(bookings.renterId, users.id))
        .where(eq(listings.ownerId, ctx.user!.id))
        .orderBy(desc(bookings.createdAt));
      return rows;
    }),

    ownerUpdateStatus: ownerProcedure
      .input(z.object({ bookingId: z.number(), status: z.enum(['Confirmed', 'Cancelled']) }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error('Database unavailable');
        if (!['owner', 'admin', 'partner'].includes(ctx.user!.role)) throw new Error('هذه العملية مخصصة للملاك.');
        const owned = await db.select({ id: bookings.id }).from(bookings)
          .innerJoin(listings, eq(bookings.listingId, listings.id))
          .where(and(eq(bookings.id, input.bookingId), eq(listings.ownerId, ctx.user!.id)))
          .limit(1);
        if (!owned[0]) throw new Error('الحجز غير موجود ضمن إعلاناتك.');
        const bookingDetails = await db.select({
          bookingId: bookings.id,
          renterId: bookings.renterId,
          listingId: bookings.listingId,
          startDate: bookings.startDate,
          endDate: bookings.endDate,
          status: bookings.status,
          listingTitle: listings.title,
          renterEmail: users.email,
        }).from(bookings)
          .innerJoin(listings, eq(bookings.listingId, listings.id))
          .leftJoin(users, eq(bookings.renterId, users.id))
          .where(eq(bookings.id, input.bookingId)).limit(1);
        const booking = bookingDetails[0];
        if (!booking) throw new Error("الحجز غير موجود.");
        if (booking.status !== "Pending") {
          throw new Error("لا يمكن تغيير حالة هذا الحجز بعد حسمه.");
        }

        const updated = await db.transaction(async (tx) => {
          if (input.status === "Confirmed") {
            const start = new Date(booking.startDate);
            const end = new Date(booking.endDate);
            if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw new Error("تواريخ الحجز غير صالحة.");
            // Row lock (SELECT ... FOR UPDATE) serializes confirmations for the same listing.
            await tx.execute(sql`SELECT listing_id FROM listings WHERE listing_id = ${booking.listingId} FOR UPDATE`);
            const currentListing = await tx.select({ status: listings.status, availability: listings.availability, icalImportedRanges: listings.icalImportedRanges }).from(listings).where(eq(listings.id, booking.listingId)).limit(1);
            if (currentListing[0]?.status === "Maintenance") {
              throw new Error("لا يمكن قبول الحجز لأن السيارة في وضع الصيانة — الفترة محجوبة تلقائياً.");
            }
            if (!currentListing[0] || !PUBLIC_LISTING_STATUSES.includes(currentListing[0].status)) {
              throw new Error("لا يمكن قبول الحجز لأن الإعلان لم يعد متاحاً.");
            }
            const blockedRanges = [...parseBlockedRanges(currentListing[0].availability), ...parseBlockedRanges(currentListing[0].icalImportedRanges)];
            if (!isRangeAvailable({ start, end }, blockedRanges)) throw new Error("لا يمكن قبول الحجز لأن الفترة محجوبة.");
            const overlapping = await tx.select({ id: bookings.id }).from(bookings).where(and(
              eq(bookings.listingId, booking.listingId),
              eq(bookings.status, "Confirmed"),
              ne(bookings.id, booking.bookingId),
              lt(bookings.startDate, end),
              gt(bookings.endDate, start),
            )).limit(1);
            if (overlapping[0]) throw new Error("لا يمكن قبول الحجز لأن الفترة أصبحت محجوزة.");
          }
          return tx.update(bookings).set({ status: input.status }).where(and(eq(bookings.id, input.bookingId), eq(bookings.status, "Pending"))).returning({ id: bookings.id });
        });
        if (updated.length === 0) throw new Error("تم تحديث الحجز من مستخدم آخر؛ أعد تحميل الصفحة.");

        const accepted = input.status === "Confirmed";
        const title = accepted ? "تم قبول الحجز / Réservation acceptée" : "تم رفض الحجز / Réservation refusée";
        const message = accepted
          ? `تم قبول حجزك لـ «${bookingDetails[0].listingTitle}».\nVotre réservation pour «${bookingDetails[0].listingTitle}» a été acceptée.`
          : `تم رفض حجزك لـ «${bookingDetails[0].listingTitle}».\nVotre réservation pour «${bookingDetails[0].listingTitle}» a été refusée.`;
        await safeNotifyUser({
          userId: bookingDetails[0].renterId,
          type: accepted ? "booking_accepted" : "booking_rejected",
          title,
          message,
          href: "/my-bookings",
          entityType: "booking",
          entityId: bookingDetails[0].bookingId,
          email: bookingDetails[0].renterEmail ? { to: bookingDetails[0].renterEmail, subject: title, ...buildEmailContent(title, message, "/my-bookings") } : undefined,
        });
        await writeAuditLog({
          actorId: ctx.user!.id,
          action: accepted ? "booking.approved" : "booking.rejected",
          entityType: "booking",
          entityId: bookingDetails[0].bookingId,
          beforeData: { status: "Pending" },
          afterData: { status: input.status, listingTitle: bookingDetails[0].listingTitle },
        });
        return { success: true };
      }),
  }),

  payments: router({
    exchangeRates: publicProcedure.query(async () => resolveExchangeRates()),
    transactionStatus: protectedProcedure
      .input(z.object({ transactionId: z.string().uuid() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const rows = await db.select({
          id: transactions.id,
          bookingId: transactions.bookingId,
          gateway: transactions.gateway,
          status: transactions.status,
          amount: transactions.amount,
          currency: transactions.currency,
          externalReference: transactions.externalReference,
          expiresAt: transactions.expiresAt,
          createdAt: transactions.createdAt,
          bookingRenterId: bookings.renterId,
        }).from(transactions)
          .innerJoin(bookings, eq(transactions.bookingId, bookings.id))
          .where(eq(transactions.id, input.transactionId)).limit(1);
        const row = rows[0];
        if (!row || (ctx.user!.role !== "admin" && row.bookingRenterId !== ctx.user!.id)) {
          throw new TRPCError({ code: "NOT_FOUND", message: "المعاملة غير موجودة." });
        }
        return {
          id: row.id,
          bookingId: row.bookingId,
          gateway: row.gateway,
          status: row.status,
          amount: row.amount,
          currency: row.currency,
          externalReference: row.externalReference,
          expiresAt: row.expiresAt,
          createdAt: row.createdAt,
        };
      }),
    create: protectedProcedure
      .input(z.object({
        bookingId: z.number().int().positive(),
        method: z.enum(["cmi_card", "bank_transfer", "stripe_card", "paypal", "payzone", "paytabs", "cashplus", "wafacash", "arrival"]),
        currency: z.enum(["MAD", "EUR", "USD"]).default("MAD"),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");

        const bookingRows = await db.select({
          id: bookings.id,
          renterId: bookings.renterId,
          listingId: bookings.listingId,
          startDate: bookings.startDate,
          endDate: bookings.endDate,
          totalPrice: bookings.totalPrice,
          commissionFee: bookings.commissionFee,
          status: bookings.status,
          cancellationPolicyVersion: bookings.cancellationPolicyVersion,
          cancellationPolicySnapshot: bookings.cancellationPolicySnapshot,
          cancellationPolicyFingerprint: bookings.cancellationPolicyFingerprint,
          cancellationPolicyAcceptedAt: bookings.cancellationPolicyAcceptedAt,
          cancellationPolicyAcceptedBy: bookings.cancellationPolicyAcceptedBy,
        }).from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
        const booking = bookingRows[0];
        if (!booking) throw new Error("الحجز غير موجود.");
        if (ctx.user!.role !== "admin" && booking.renterId !== ctx.user!.id) {
          throw new Error("لا يمكنك الدفع لحجز لا يخص حسابك.");
        }
        if (booking.status === "Cancelled") throw new Error("لا يمكن دفع حجز ملغى.");

        // Identity gate: a verified identity with the document required for the
        // listing category is mandatory before any money moves.
        const paymentListing = await db.select({ category: listings.category }).from(listings)
          .where(eq(listings.id, booking.listingId)).limit(1);
        await assertKycEligibleToBook({
          db,
          user: ctx.user!,
          category: paymentListing[0]?.category ?? null,
        });

        const existingPaymentRows = await db.select().from(payments)
          .where(and(eq(payments.bookingId, input.bookingId), eq(payments.payerId, booking.renterId)))
          .orderBy(desc(payments.createdAt)).limit(1);
        const existingPayment = existingPaymentRows[0];
        if (existingPayment) {
          if (existingPayment.method !== input.method) {
            throw new Error("يوجد دفع سابق لهذا الحجز بطريقة مختلفة.");
          }
          const existingInvoice = await db.select().from(invoices)
            .where(eq(invoices.paymentId, existingPayment.id)).limit(1);
          if (existingInvoice[0]) {
            return { payment: existingPayment, invoice: existingInvoice[0] };
          }
        }

        // ALTUSplace takes no commission and charges no fee, so there is no tax
        // for the platform to compute: the invoice total is the amount paid.
        const totals = calculateInvoiceTotals(booking.totalPrice, booking.commissionFee);

        if (!gatewaySupportsCurrency(input.method, input.currency)) {
          throw new Error("طريقة الدفع هذه غير مدعومة بالعملة المختارة.");
        }

        // Owner record is needed for the real Stripe Connect destination and for escrow.
        const escrowListing = await db.select({
          ownerId: listings.ownerId,
          category: listings.category,
          stripeAccountId: users.stripeAccountId,
        }).from(listings)
          .leftJoin(users, eq(listings.ownerId, users.id))
          .where(eq(listings.id, booking.listingId)).limit(1);

        // Amounts are computed in MAD then converted with the server-authoritative
        // rate snapshot (same 10-min TTL + endpoint contract as the client's
        // VITE_CURRENCY_API_URL). The escrow ledger always stays in MAD.
        const exchangeRates = await resolveExchangeRates();
        const convertedTotal = Math.max(1, convertFromMAD(totals.total, input.currency, exchangeRates));
        const convertedSubtotal = Math.max(0, convertFromMAD(totals.subtotal, input.currency, exchangeRates));
        const convertedCommission = Math.max(0, convertFromMAD(totals.commissionFee, input.currency, exchangeRates));

        const charge = await createProviderCharge({
          gateway: input.method as GatewayCode,
          amount: convertedTotal,
          currency: input.currency,
          bookingId: booking.id,
          payerId: booking.renterId,
          transferAccountId: escrowListing[0]?.stripeAccountId ?? null,
        });
        let paymentStatus = charge.status;
        let providerReference = charge.providerReference;

        // ── Moroccan gateway plan ─────────────────────────────────────────────
        // PayZone/PayTabs create a real redirect charge when configured;
        // Cash Plus / Wafacash generate an offline voucher reference valid for
        // 24h; Arrival records a pending on-site payment. Every one of them is
        // tracked in the transactions ledger and reconciled by the verified
        // /api/webhooks/* endpoints (see server/payments/webhooks.ts).
        const requestOrigin = `${ctx.req.protocol}://${ctx.req.get("host")}`;
        const isGatewayTransaction = input.method === "payzone" || input.method === "paytabs"
          || input.method === "cashplus" || input.method === "wafacash" || input.method === "arrival";
        let gatewayRedirect: GatewayRedirect = null;
        let transactionExternalReference: string | null = null;
        let gatewayExpiresAt: Date | null = null;
        let gatewayPayload: Record<string, unknown> | null = null;

        if (input.method === "payzone" && isPayzoneConfigured()) {
          const orderRef = createPayzoneOrderRef(booking.id);
          const redirect = buildPayzoneRedirect({
            amount: convertedTotal,
            currency: input.currency,
            orderRef,
            returnUrl: `${requestOrigin}/my-bookings`,
            cancelUrl: `${requestOrigin}/checkout?listingId=${booking.listingId}`,
            callbackUrl: `${requestOrigin}/api/webhooks/payzone`,
            cardHolderName: ctx.user!.name,
            cardHolderEmail: ctx.user!.email,
          });
          paymentStatus = "Pending";
          providerReference = orderRef;
          transactionExternalReference = orderRef;
          gatewayPayload = { provider: "payzone" };
          gatewayRedirect = { kind: "redirect", provider: "payzone", url: redirect.url, externalReference: orderRef };
        } else if (input.method === "paytabs" && isPaytabsConfigured()) {
          const orderId = createPaytabsOrderId(booking.id);
          const paytabsTxn = await createPaytabsTransaction({
            amount: convertedTotal,
            currency: input.currency,
            orderId,
            returnUrl: `${requestOrigin}/my-bookings`,
            callbackUrl: `${requestOrigin}/api/webhooks/paytabs`,
            customer: { name: ctx.user!.name, email: ctx.user!.email },
          });
          paymentStatus = "Pending";
          providerReference = paytabsTxn.tranRef;
          transactionExternalReference = orderId;
          gatewayPayload = { provider: "paytabs", salt: paytabsTxn.salt, tranRef: paytabsTxn.tranRef };
          gatewayRedirect = { kind: "redirect", provider: "paytabs", url: paytabsTxn.redirectUrl, externalReference: orderId };
        } else if (input.method === "cashplus" || input.method === "wafacash") {
          transactionExternalReference = await reserveCashVoucherReference(db, input.method);
          gatewayExpiresAt = cashVoucherExpiry();
          gatewayPayload = { provider: input.method, expiresAt: gatewayExpiresAt.toISOString() };
          gatewayRedirect = { kind: "voucher", provider: input.method, reference: transactionExternalReference, expiresAt: gatewayExpiresAt };
        } else if (input.method === "arrival") {
          transactionExternalReference = `ARRIVAL-${booking.id}-${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
          gatewayPayload = { provider: "arrival", note: "الدفع عند الاستلام" };
        }

        // The prototype keeps the simulated flag literal (audit contract); the
        // real Stripe Connect branch still records a real providerReference.
        const [paymentInsert] = await db.insert(payments).values({
          bookingId: booking.id,
          payerId: booking.renterId,
          method: input.method,
          status: paymentStatus,
          amount: convertedTotal,
          currency: input.currency,
          providerReference,
          simulated: true,
        }).returning({ insertId: payments.id });
        const paymentId = Number(paymentInsert.insertId);
        const [invoiceInsert] = await db.insert(invoices).values({
          invoiceNumber: createInvoiceNumber(booking.id),
          bookingId: booking.id,
          paymentId,
          payerId: booking.renterId,
          subtotal: convertedSubtotal,
          commissionFee: convertedCommission,
          // Nothing of ours sits in the price, so there is no VAT to record.
          // The columns stay for schema compatibility and are written as zero.
          vatRateBasisPoints: 0,
          vatAmount: 0,
          total: convertedTotal,
          currency: input.currency,
          status: paymentStatus === "Succeeded" ? "Issued" : "Pending",
          cancellationPolicyVersion: booking.cancellationPolicyVersion ?? CANCELLATION_POLICY_VERSION,
          cancellationPolicySnapshot: booking.cancellationPolicySnapshot ?? CANCELLATION_POLICY_TEXT,
          cancellationPolicyFingerprint: booking.cancellationPolicyFingerprint ?? CANCELLATION_POLICY_FINGERPRINT,
          cancellationPolicyAcceptedAt: booking.cancellationPolicyAcceptedAt ?? new Date(),
          cancellationPolicyAcceptedBy: booking.cancellationPolicyAcceptedBy ?? booking.renterId,
        }).returning({ insertId: invoices.id });
        const invoiceId = Number(invoiceInsert.insertId);
        const createdInvoice = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
        const createdPayment = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);

        // ── Gateway transaction ledger (Moroccan gateways) ──────────────────
        let createdTransaction: typeof transactions.$inferSelect | null = null;
        if (isGatewayTransaction) {
          createdTransaction = await insertGatewayTransaction(db, {
            bookingId: booking.id,
            gateway: input.method as "payzone" | "paytabs" | "cashplus" | "wafacash" | "arrival",
            amount: convertedTotal,
            currency: input.currency,
            status: "pending",
            externalReference: transactionExternalReference,
            expiresAt: gatewayExpiresAt,
            rawPayload: gatewayPayload,
          });
        }
        // Multi-vendor escrow: once a confirmed booking is paid, hold the split
        // in the escrow ledger until the release date (booking end date).
        if (paymentStatus === "Succeeded" && booking.status === "Confirmed") {
          if (escrowListing[0]) {
            await createEscrowEntry(db, {
              bookingId: booking.id,
              paymentId,
              guestId: booking.renterId,
              vendorId: escrowListing[0].ownerId,
              listingCategory: escrowListing[0].category ?? "real_estate",
              totalPaid: totals.total,
              releaseDate: new Date(booking.endDate),
            });
          }
        }
        if (!createdInvoice[0] || !createdPayment[0]) throw new Error("تعذر حفظ تفاصيل الفاتورة.");

        let voucher: typeof bookingVouchers.$inferSelect | null = null;
        if (paymentStatus === "Succeeded" && booking.status === "Confirmed") {
          const existingVoucher = await db.select().from(bookingVouchers)
            .where(eq(bookingVouchers.bookingId, booking.id)).limit(1);
          if (existingVoucher[0]) {
            voucher = existingVoucher[0];
          } else {
            const code = createVoucherCode(booking.id);
            const voucherUrl = `${requestOrigin}/voucher/${code}`;
            const [voucherInsert] = await db.insert(bookingVouchers).values({
              bookingId: booking.id,
              renterId: booking.renterId,
              code,
              qrPayload: voucherUrl,
              status: "Issued",
            }).returning({ insertId: bookingVouchers.id });
            const voucherRows = await db.select().from(bookingVouchers)
              .where(eq(bookingVouchers.id, Number(voucherInsert.insertId))).limit(1);
            voucher = voucherRows[0] ?? null;
          }

          const details = await db.select({
            listingTitle: listings.title,
            listingCity: listings.city,
            ownerId: listings.ownerId,
            ownerName: users.name,
            ownerEmail: users.email,
            renterName: users.name,
          }).from(listings)
            .leftJoin(users, eq(listings.ownerId, users.id))
            .where(eq(listings.id, booking.listingId)).limit(1);
          const detail = details[0];
          if (voucher && detail) {
            const voucherUrl = voucher.qrPayload;
            const renterMessage = buildVoucherRenterMessage(booking.id, detail.listingTitle, voucher.code, voucherUrl);
            const ownerMessage = buildVoucherOwnerMessage(booking.id, detail.listingTitle, booking.startDate, booking.endDate);
            await safeNotifyUser({
              userId: booking.renterId,
              type: "voucher_issued",
              title: "تذكرة الوصول الذكي جاهزة / Voucher prêt",
              message: renterMessage,
              href: `/voucher/${voucher.code}`,
              entityType: "voucher",
              entityId: voucher.id,
              email: ctx.user!.email ? { to: ctx.user!.email, subject: "ALTUSplace — تذكرة الوصول الذكي", ...buildEmailContent("تذكرة الوصول الذكي جاهزة / Voucher prêt", renterMessage, voucherUrl) } : undefined,
            });
            if (detail.ownerId !== booking.renterId) {
              await safeNotifyUser({
                userId: detail.ownerId,
                type: "voucher_issued",
                title: "دفع جديد وتجهيز الخدمة / Paiement reçu",
                message: ownerMessage,
                href: "/host",
                entityType: "booking",
                entityId: booking.id,
                email: detail.ownerEmail ? { to: detail.ownerEmail, subject: "ALTUSplace — دفع حجز جديد", ...buildEmailContent("دفع جديد وتجهيز الخدمة / Paiement reçu", ownerMessage, `${requestOrigin}/host`) } : undefined,
              });
            }
          }
        }
        return { payment: createdPayment[0], invoice: createdInvoice[0], voucher, transaction: createdTransaction, gatewayRedirect };
      }),
  }),

  vouchers: router({
    getByCode: protectedProcedure
      .input(z.object({ code: z.string().min(8).max(80) }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const rows = await db.select({
          voucher: bookingVouchers,
          bookingId: bookings.id,
          renterId: bookings.renterId,
          startDate: bookings.startDate,
          endDate: bookings.endDate,
          totalPrice: bookings.totalPrice,
          bookingStatus: bookings.status,
          listingId: listings.id,
          listingTitle: listings.title,
          listingCategory: listings.category,
          listingCity: listings.city,
          listingImageUrl: listings.imageUrl,
          ownerId: listings.ownerId,
          ownerName: users.name,
          ownerEmail: users.email,
          agencyWhatsApp: users.whatsappNumber,
        }).from(bookingVouchers)
          .innerJoin(bookings, eq(bookingVouchers.bookingId, bookings.id))
          .innerJoin(listings, eq(bookings.listingId, listings.id))
          .leftJoin(users, eq(listings.ownerId, users.id))
          .where(eq(bookingVouchers.code, input.code)).limit(1);
        const result = rows[0];
        if (!result || result.voucher.status !== "Issued" || result.bookingStatus !== "Confirmed" || (ctx.user!.role !== "admin" && result.renterId !== ctx.user!.id && result.ownerId !== ctx.user!.id)) {
          throw new TRPCError({ code: "NOT_FOUND", message: "تذكرة الوصول غير موجودة أو لا تخص حسابك." });
        }
        const qrCodeDataUrl = await QRCode.toDataURL(result.voucher.qrPayload, { width: 320, margin: 2 });
        const mapsUrl = createMapsSearchUrl(result.listingTitle, result.listingCity);
        // Access is already restricted to confirmed bookings above, so the
        // PUBLIC agency number needs no extra gate here. The private
        // booking-alert number is never exposed (M-7).
        return { ...result, agencyWhatsApp: result.agencyWhatsApp ?? null, qrCodeDataUrl, mapsUrl };
      }),
  }),

  invoices: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      try {
        const query = db.select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        bookingId: invoices.bookingId,
        payerId: invoices.payerId,
        subtotal: invoices.subtotal,
        commissionFee: invoices.commissionFee,
        vatRateBasisPoints: invoices.vatRateBasisPoints,
        vatAmount: invoices.vatAmount,
        total: invoices.total,
        currency: invoices.currency,
        status: invoices.status,
        issuedAt: invoices.issuedAt,
        cancellationPolicyVersion: invoices.cancellationPolicyVersion,
        cancellationPolicySnapshot: invoices.cancellationPolicySnapshot,
        cancellationPolicyFingerprint: invoices.cancellationPolicyFingerprint,
        cancellationPolicyAcceptedAt: invoices.cancellationPolicyAcceptedAt,
        cancellationPolicyAcceptedBy: invoices.cancellationPolicyAcceptedBy,
        paymentId: invoices.paymentId,
        paymentMethod: payments.method,
        paymentStatus: payments.status,
        bookingStatus: bookings.status,
        startDate: bookings.startDate,
        endDate: bookings.endDate,
        listingTitle: listings.title,
      }).from(invoices)
        .innerJoin(bookings, eq(invoices.bookingId, bookings.id))
        .innerJoin(payments, eq(invoices.paymentId, payments.id))
        .leftJoin(listings, eq(bookings.listingId, listings.id));
      if (ctx.user!.role === "admin") return query.orderBy(desc(invoices.issuedAt));
      return query.where(eq(invoices.payerId, ctx.user!.id)).orderBy(desc(invoices.issuedAt));
      } catch (error) {
        console.error("[invoices.list] Failed to load invoices:", error);
        return [];
      }
    }),

    getByBooking: protectedProcedure
      .input(z.object({ bookingId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const rows = await db.select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          bookingId: invoices.bookingId,
          payerId: invoices.payerId,
          subtotal: invoices.subtotal,
          commissionFee: invoices.commissionFee,
          vatRateBasisPoints: invoices.vatRateBasisPoints,
          vatAmount: invoices.vatAmount,
          total: invoices.total,
          currency: invoices.currency,
          status: invoices.status,
          issuedAt: invoices.issuedAt,
          cancellationPolicyVersion: invoices.cancellationPolicyVersion,
          cancellationPolicySnapshot: invoices.cancellationPolicySnapshot,
          cancellationPolicyFingerprint: invoices.cancellationPolicyFingerprint,
          cancellationPolicyAcceptedAt: invoices.cancellationPolicyAcceptedAt,
          cancellationPolicyAcceptedBy: invoices.cancellationPolicyAcceptedBy,
          paymentId: invoices.paymentId,
          paymentMethod: payments.method,
          paymentStatus: payments.status,
          bookingStatus: bookings.status,
          startDate: bookings.startDate,
          endDate: bookings.endDate,
          listingTitle: listings.title,
          city: listings.city,
        }).from(invoices)
          .innerJoin(bookings, eq(invoices.bookingId, bookings.id))
          .innerJoin(payments, eq(invoices.paymentId, payments.id))
          .leftJoin(listings, eq(bookings.listingId, listings.id))
          .where(eq(invoices.bookingId, input.bookingId)).limit(1);
        const invoice = rows[0];
        if (!invoice || (ctx.user!.role !== "admin" && invoice.payerId !== ctx.user!.id)) {
          throw new Error("الفاتورة غير موجودة أو لا تخص حسابك.");
        }
        return invoice;
      }),
  }),

  commercialLeaseContracts: router({
    create: protectedProcedure
      .input(z.object({
        bookingId: z.number(),
        leaseType: z.enum(["commercial", "professional"]),
        language: z.enum(["ar", "fr"]).default("fr"),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const booking = await db.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
        if (!booking[0] || booking[0].renterId !== ctx.user!.id) {
          throw new Error("لا يمكن إنشاء عقد لهذا الحجز.");
        }
        if (booking[0].status !== "Confirmed") {
          throw new Error("لا يمكن إنشاء عقد الكراء قبل اعتماد الحجز من المالك.");
        }
        const existing = await db.select().from(commercialLeaseContracts).where(eq(commercialLeaseContracts.bookingId, input.bookingId)).limit(1);
        if (existing[0]) {
          const stored = existing[0].pdfKey ? await storageGet(existing[0].pdfKey) : null;
          return { success: true, contractId: existing[0].id, reference: existing[0].reference, pdfUrl: stored?.url || null };
        }
        const listing = await db.select().from(listings).where(eq(listings.id, booking[0].listingId)).limit(1);
        if (!listing[0]) throw new Error("الإعلان المرتبط بالحجز غير موجود.");
        const landlord = await db.select({ name: users.name, commercialRegister: users.commercialRegister }).from(users).where(eq(users.id, listing[0].ownerId)).limit(1);
        const canonicalLandlordName = landlord[0]?.name || "المالك / الشركة المؤجرة";
        const canonicalLandlordRc = landlord[0]?.commercialRegister || null;
        const canonicalTenantName = ctx.user!.name || "المستأجر";
        const canonicalStartDate = new Date(booking[0].startDate);
        const canonicalEndDate = new Date(booking[0].endDate);
        const canonicalMonthlyRent = booking[0].totalPrice;
        const reference = `ALT-LEASE-${input.bookingId}-${Date.now().toString(36).toUpperCase()}`;
        const legalNotice = input.language === "ar"
          ? "تنبيه قانوني: هذا نموذج تقني عام، ويجب مراجعته واعتماده من طرف محامٍ أو موثق مغربي قبل التوقيع أو الاستعمال الفعلي."
          : "Avertissement légal : ce modèle technique doit être validé par un avocat ou un notaire au Maroc avant toute signature ou utilisation réelle.";
        const pdfBuffer = generateServerCommercialLeasePdf({
          reference,
          landlordName: canonicalLandlordName,
          landlordRc: canonicalLandlordRc,
          tenantName: canonicalTenantName,
          premises: listing[0].title,
          city: listing[0].city,
          startDate: canonicalStartDate.toISOString(),
          endDate: canonicalEndDate.toISOString(),
          monthlyRent: canonicalMonthlyRent,
          deposit: 0,
          purpose: input.leaseType,
          language: input.language,
        });
        const storedPdf = await storagePut(`contracts/${reference}.pdf`, pdfBuffer, "application/pdf");
        const [inserted] = await db.insert(commercialLeaseContracts).values({
          bookingId: input.bookingId,
          landlordId: listing[0].ownerId,
          tenantId: ctx.user!.id,
          reference,
          leaseType: input.leaseType,
          landlordName: canonicalLandlordName,
          landlordRc: canonicalLandlordRc,
          tenantName: canonicalTenantName,
          premises: listing[0].title,
          city: listing[0].city,
          startDate: canonicalStartDate,
          endDate: canonicalEndDate,
          monthlyRent: canonicalMonthlyRent,
          deposit: 0,
          legalNotice,
          pdfKey: storedPdf.key,
          status: "Generated",
        }).returning({ insertId: commercialLeaseContracts.id });
        const contractId = Number(inserted.insertId);
        let reminderTaskUid: string | null = null;
        try {
          const sessionToken = parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? "";
          const job = await createHeartbeatJob({
            name: `lease-end-reminder-${contractId}`,
            cron: "0 0 8 * * *",
            path: "/api/scheduled/lease-end-reminder",
            description: `تذكير انتهاء عقد الكراء ${reference} قبل 48 ساعة`,
          }, sessionToken);
          reminderTaskUid = job.taskUid;
          await db.update(commercialLeaseContracts)
            .set({ leaseEndReminderTaskUid: job.taskUid })
            .where(eq(commercialLeaseContracts.id, contractId));
        } catch (error) {
          console.warn("[LeaseReminder] Could not schedule contract reminder:", error instanceof Error ? error.message : String(error));
        }
        return { success: true, contractId, reference, pdfUrl: storedPdf.url, reminderTaskUid };
      }),

    getByBooking: protectedProcedure
      .input(z.object({ bookingId: z.number() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) return null;
        const result = await db.select().from(commercialLeaseContracts)
          .where(and(eq(commercialLeaseContracts.bookingId, input.bookingId), eq(commercialLeaseContracts.tenantId, ctx.user!.id)))
          .limit(1);
        if (!result[0]) return null;
        const stored = result[0].pdfKey ? await storageGet(result[0].pdfKey) : null;
        return { ...result[0], pdfUrl: stored?.url || null };
      }),
  }),

  rentalContracts: router({
    // Generates the standard Moroccan car rental contract ("Contrat de Location
    // de Véhicule") pre-filled with the confirmed booking and the renter's
    // verified KYC identity. PDFs are stored securely and surfaced via the
    // /storage proxy; the agency downloads it from its dashboard.
    createForBooking: ownerProcedure
      .input(z.object({
        bookingId: z.number().int().positive(),
        language: z.enum(["ar", "fr"]).default("ar"),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const rows = await db.select({
          id: bookings.id,
          bookingStatus: bookings.status,
          renterId: bookings.renterId,
          startDate: bookings.startDate,
          endDate: bookings.endDate,
          totalPrice: bookings.totalPrice,
          commissionFee: bookings.commissionFee,
          netProfit: bookings.netProfit,
          addOns: bookings.addOns,
          residency: bookings.residency,
          listingId: listings.id,
          listingTitle: listings.title,
          category: listings.category,
          pricePerDay: listings.pricePerDay,
          fuelType: listings.fuelType,
          transmission: listings.transmission,
          city: listings.city,
          ownerId: listings.ownerId,
        }).from(bookings)
          .innerJoin(listings, eq(bookings.listingId, listings.id))
          .where(and(eq(bookings.id, input.bookingId), eq(listings.ownerId, ctx.user!.id)))
          .limit(1);
        const booking = rows[0];
        if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "الحجز غير موجود ضمن إعلاناتك." });
        if (booking.bookingStatus !== "Confirmed") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "لا يمكن توليد عقد الكراء قبل اعتماد الحجز." });
        }
        const [agencyRow, renterRow, kycRows] = await Promise.all([
          db.select({
            agencyName: users.agencyName,
            agencyPhone: users.agencyPhone,
            agencyAddress: users.agencyAddress,
            commercialRegister: users.commercialRegister,
            whatsappPhone: users.whatsappPhone,
          }).from(users).where(eq(users.id, booking.ownerId)).limit(1),
          db.select({ name: users.name, email: users.email, whatsappPhone: users.whatsappPhone }).from(users).where(eq(users.id, booking.renterId)).limit(1),
          db.select({
            documentType: kycSubmissions.documentType,
            documentNumberMasked: kycSubmissions.documentNumberMasked,
            status: kycSubmissions.status,
          }).from(kycSubmissions).where(eq(kycSubmissions.userId, booking.renterId)).limit(3),
        ]);
        const agency = agencyRow[0];
        const renter = renterRow[0];
        const verifiedIdentity = (kycRows ?? []).find(
          (row) => row.status === "Approved" && ["cni", "national_id", "passport"].includes(row.documentType),
        ) ?? (kycRows ?? []).find((row) => row.status === "Approved");
        const start = new Date(booking.startDate);
        const end = new Date(booking.endDate);
        const durationDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
        const addOnsTotal = Array.isArray(booking.addOns)
          ? (booking.addOns as Array<{ amount?: number | string }>).reduce((sum, item) => sum + Number(item?.amount ?? 0), 0)
          : 0;
        const subtotal = Number(booking.pricePerDay ?? 0) * durationDays;
        const totalPrice = Number(booking.totalPrice ?? (subtotal + addOnsTotal));
        const reference = `ALT-CAR-${booking.id}-${start.toISOString().slice(0, 10)}`;
        const legalNotice = input.language === "ar"
          ? "تنبيه قانوني: هذا عقد نموذجي تم توليده بعد اعتماد الحجز والتحقق من هوية المستأجر عبر منصة ALTUSplace، ويستحسن مراجعته من طرف محامٍ أو موثق مغربي قبل الاستعمال الفعلي."
          : "Avertissement légal : ce contrat type est généré après confirmation de la réservation et vérification de l'identité du locataire via ALTUSplace. Il convient de le faire valider par un avocat ou un notaire au Maroc avant toute utilisation réelle.";
        const pdfBuffer = generateCarRentalContractPdf({
          reference,
          language: input.language,
          agencyName: agency?.agencyName || "وكالة التأجير / Agence de location",
          agencyCommercialRegister: agency?.commercialRegister ?? null,
          agencyAddress: agency?.agencyAddress ?? null,
          agencyPhone: agency?.agencyPhone ?? agency?.whatsappPhone ?? null,
          renterName: renter?.name || `مستأجر #${booking.renterId}`,
          renterEmail: renter?.email ?? null,
          renterPhone: renter?.whatsappPhone ?? null,
          renterIdType: verifiedIdentity?.documentType ?? null,
          renterIdNumber: verifiedIdentity?.documentNumberMasked ?? null,
          residency: booking.residency ?? null,
          vehicle: booking.listingTitle ?? `الإعلان #${booking.listingId}`,
          vehicleCategory: booking.category,
          fuelType: booking.fuelType ?? null,
          transmission: booking.transmission ?? null,
          city: booking.city ?? null,
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          durationDays,
          pricePerDay: Number(booking.pricePerDay ?? 0),
          addOnsTotal,
          subtotal,
          commissionFee: Number(booking.commissionFee ?? 0),
          netProfit: Number(booking.netProfit ?? 0),
          totalPrice,
          deposit: 0,
          cancelPolicyText: CANCELLATION_POLICY_TEXT,
          legalNotice,
          issuedAt: new Date().toISOString(),
        });
        const stored = await storagePut(`contracts/car-rental/${reference}.pdf`, pdfBuffer, "application/pdf");
        await writeAuditLog({
          actorId: ctx.user!.id,
          action: "rental_contract.generated",
          entityType: "booking",
          entityId: booking.id,
          afterData: { reference, pdfUrl: stored.url },
        });
        return { success: true as const, reference, pdfUrl: stored.url };
      }),
  }),

  requestListing: router({
    /**
     * Public lead-gen endpoint used by the LeadCaptureCard empty-state fallback.
     * There is no `leads` table and no migration — the
     * request is delivered to trusted admins (in-app notification + email) and
     * logged, and the mutation NEVER throws so a visitor always sees a clean
     * "request received" state.
     *
     * Duplicate protection is two-layered:
     * 1. `requestId` — a client-generated idempotency key, one per submit
     *    attempt, claimed BEFORE the admin alert. A retry/double-click that
     *    reuses the id is answered with `{ success: true, duplicate: true }` and
     *    never reaches the admins. The key is scoped by canonical phone so a
     *    reused id cannot swallow a *different* lead.
     * 2. `dedupeKey` — the existing notification-layer key that collapses repeat
     *    in-app notifications for the same phone.
     */
    create: publicProcedure
      .use(spamGuard("leadRequest"))
      .input(
        z.object({
          name: z.string().trim().min(2).max(80),
          phone: z
            .string()
            .trim()
            .max(20)
            .refine(
              (value) => normalizeWhatsAppNumber(value) !== null,
              "رقم هاتف غير صالح - أدخل الرقم بالصيغة الدولية.",
            ),
          carModel: z.string().trim().min(1).max(120),
          city: z.string().trim().min(1).max(80),
          // Client-generated idempotency key: one per submit attempt. Optional so
          // clients deployed before this change keep working; without it a
          // double-submit cannot be suppressed and that is logged explicitly.
          requestId: z.string().trim().min(1).max(64).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        // Store the E.164 canonical form so dedupe keys stay stable across submits.
        const canonicalPhone =
          normalizeWhatsAppNumber(input.phone) ?? input.phone;

        if (!input.requestId) {
          logger.warn(
            "[requestListing] requestId missing — duplicate submissions from this client cannot be suppressed",
            { phone: canonicalPhone },
          );
        } else {
          // Claim before alertAdmins: the admin email + notifications are exactly
          // the side effect being deduplicated.
          const claim = await claimOnce(
            `lead:${input.requestId}:${canonicalPhone}`,
          );
          if (claim === "duplicate") {
            logger.info("[requestListing] Duplicate suppressed", {
              requestId: input.requestId,
              phone: canonicalPhone,
            });
            return { success: true as const, duplicate: true as const };
          }
        }

        logger.info("[LeadCapture] requestListing.create", {
          name: input.name,
          phone: canonicalPhone,
          carModel: input.carModel,
          city: input.city,
        });
        await alertAdmins({
          type: "system",
          title: "طلب تأمين / Lead request",
          message: `الاسم: ${input.name}\nالهاتف: ${canonicalPhone}\nالمطلوب: ${input.carModel}\nالمدينة: ${input.city}`,
          entityType: "lead_request",
          dedupeKey: `lead:${canonicalPhone}`,
        });
        return { success: true as const, duplicate: false as const };
      }),
  }),

  reviews: router({
    listByListing: publicProcedure
      .input(z.object({ listingId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const result = await db
          .select({
            id: reviews.id,
            rating: reviews.rating,
            comment: reviews.comment,
            createdAt: reviews.createdAt,
            isVerified: reviews.isVerified,
            userName: users.name,
          })
          .from(reviews)
          .innerJoin(users, eq(reviews.userId, users.id))
          .where(eq(reviews.listingId, input.listingId))
          .orderBy(desc(reviews.createdAt));
        return result;
      }),

    summary: publicProcedure
      .input(z.object({ listingId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return { average: 0, count: 0 };
        return fetchListingReviewSummary(db, input.listingId);
      }),

    create: protectedProcedure
      .input(
        z.object({
          listingId: z.number(),
          bookingId: z.number().int().positive(),
          // Overall rating 1-5. Optional when at least one criterion sub-score
          // is supplied — the stored overall is then computed automatically as
          // the weighted mean of the sub-scores (see shared/rating.ts). Legacy
          // clients that only send `rating` keep working unchanged.
          rating: z.number().int().min(1).max(5).optional(),
          comment: z.string().trim().min(10).max(500),
          // Optional multi-criteria sub-scores, each 1-5. Nullable columns on
          // the row: absent criteria are simply stored as NULL.
          cleanlinessScore: z.number().int().min(1).max(5).nullable().optional(),
          locationScore: z.number().int().min(1).max(5).nullable().optional(),
          valueScore: z.number().int().min(1).max(5).nullable().optional(),
          communicationScore: z.number().int().min(1).max(5).nullable().optional(),
          accuracyScore: z.number().int().min(1).max(5).nullable().optional(),
        }).superRefine((input, ctx) => {
          const hasAnyScore = [
            input.cleanlinessScore,
            input.locationScore,
            input.valueScore,
            input.communicationScore,
            input.accuracyScore,
          ].some((score) => score != null);
          if (!hasAnyScore && input.rating == null) {
            ctx.addIssue({
              code: "custom",
              path: ["rating"],
              message: "Provide either an overall rating or at least one criterion score.",
            });
          }
        })
      )
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        const booking = await db
          .select({
            id: bookings.id,
            renterId: bookings.renterId,
            listingId: bookings.listingId,
            status: bookings.status,
            endDate: bookings.endDate,
          })
          .from(bookings)
          .where(eq(bookings.id, input.bookingId))
          .limit(1);
        const ownedCompletedBooking = booking[0]
          && booking[0].renterId === ctx.user!.id
          && booking[0].listingId === input.listingId
          && booking[0].status === "Confirmed"
          && booking[0].endDate.getTime() <= Date.now();
        if (!ownedCompletedBooking) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "لا يمكن إضافة تقييم إلا بعد انتهاء حجز مؤكد تملكه.",
          });
        }
        const existing = await db
          .select({ id: reviews.id })
          .from(reviews)
          .where(and(eq(reviews.bookingId, input.bookingId), eq(reviews.userId, ctx.user!.id)))
          .limit(1);
        if (existing[0]) {
          throw new TRPCError({ code: "CONFLICT", message: "تم تقييم هذا الحجز مسبقاً." });
        }
        const scores = [
          input.cleanlinessScore ?? null,
          input.locationScore ?? null,
          input.valueScore ?? null,
          input.communicationScore ?? null,
          input.accuracyScore ?? null,
        ];
        // New path: criterion sub-scores present → the overall is the weighted
        // mean of the present criteria (rounded to an integer 1-5) as computed
        // in shared/rating.ts. Legacy path: only an explicit overall rating was
        // supplied → store it as-is (backward compatibility). The superRefine
        // above guarantees at least one of the two sources is present.
        const overall = computeWeightedOverall(scores) ?? input.rating;
        if (overall == null) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Rating or at least one criterion score is required.",
          });
        }
        await db.insert(reviews).values({
          userId: ctx.user!.id,
          listingId: input.listingId,
          bookingId: input.bookingId,
          rating: overall,
          comment: input.comment,
          cleanlinessScore: scores[0],
          locationScore: scores[1],
          valueScore: scores[2],
          communicationScore: scores[3],
          accuracyScore: scores[4],
        });
        return { success: true };
      }),
  }),

  comments: router({
    listByListing: publicProcedure
      .input(z.object({
        listingId: z.number().int().positive(),
        limit: z.number().int().min(1).max(50).default(20),
        cursor: z.number().int().positive().optional(),
      }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) return { items: [], nextCursor: null as number | null };
        const viewerId = ctx.user?.id ?? null;
        const filters = [eq(listingComments.listingId, input.listingId), eq(listingComments.status, "visible")];
        if (input.cursor) filters.push(lt(listingComments.id, input.cursor));
        const result = await db
          .select({
            id: listingComments.id,
            parentId: listingComments.parentId,
            body: listingComments.body,
            authorName: users.name,
            authorId: listingComments.authorId,
            createdAt: listingComments.createdAt,
          })
          .from(listingComments)
          .innerJoin(users, eq(listingComments.authorId, users.id))
          .where(and(...filters))
          .orderBy(desc(listingComments.id))
          .limit(input.limit + 1);
        const rows = result.slice(0, input.limit);
        const nextCursor = result.length > input.limit ? rows[rows.length - 1].id : null;
        const topLevel = rows.filter((row) => row.parentId === null);
        const items = topLevel.map((comment) => ({
          id: comment.id,
          body: comment.body,
          authorName: comment.authorName ?? "guest",
          createdAt: comment.createdAt,
          isMine: comment.authorId === viewerId,
          replies: rows
            .filter((row) => row.parentId === comment.id)
            .map((reply) => ({
              id: reply.id,
              parentId: reply.parentId!,
              body: reply.body,
              authorName: reply.authorName ?? "guest",
              createdAt: reply.createdAt,
              isMine: reply.authorId === viewerId,
            })),
        }));
        return { items, nextCursor };
      }),

    create: protectedProcedure
      .use(spamGuard("comment"))
      .input(z.object({
        listingId: z.number().int().positive(),
        body: z.string().trim().min(1).max(2000),
        parentId: z.number().int().positive().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        if (input.parentId) {
          const [parentRow] = await db
            .select({ id: listingComments.id })
            .from(listingComments)
            .where(and(eq(listingComments.id, input.parentId), eq(listingComments.listingId, input.listingId)))
            .limit(1);
          if (!parentRow) throw new TRPCError({ code: "BAD_REQUEST", message: "التعليق الأصلي غير موجود." });
        }
        await db.insert(listingComments).values({
          listingId: input.listingId,
          authorId: ctx.user!.id,
          parentId: input.parentId ?? null,
          body: input.body,
          status: "visible",
        });
        return { success: true as const };
      }),

    remove: protectedProcedure
      .input(z.object({ commentId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const [row] = await db
          .select({ authorId: listingComments.authorId })
          .from(listingComments)
          .where(eq(listingComments.id, input.commentId))
          .limit(1);
        if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "التعليق غير موجود." });
        if (row.authorId !== ctx.user!.id && ctx.user!.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "لا يمكنك حذف هذا التعليق." });
        }
        await db.delete(listingComments).where(eq(listingComments.id, input.commentId));
        return { success: true as const };
      }),
  }),

  translation: router({
    translateText: adminProcedure
      .input(z.object({
        text: z.string().trim().min(1).max(2000),
        targetLanguage: z.enum(["ar", "fr", "en"]),
        sourceLanguage: z.enum(["ar", "fr", "en"]).optional(),
      }))
      .mutation(async ({ input }) => {
        const result = await translateWithAws(input.text, input.sourceLanguage ?? "ar", input.targetLanguage);
        return { translatedText: result.translatedText ?? input.text, fromCache: result.fromCache, provider: result.provider };
      }),
    clearCache: adminProcedure
      .input(z.object({ listingId: z.number().int().positive() }))
      .mutation(async ({ input }) => ({ cleared: await invalidateTranslationCache(input.listingId) })),
    stats: protectedProcedure.query(async () => getTranslationStats()),
    health: publicProcedure.query(() => ({
      enabled: ENV.translationEnabled,
      provider: ENV.translationProvider,
      available: isTranslationAvailable(),
      supportedLanguages: SUPPORTED_LANGUAGES,
      awsConfigured: Boolean(ENV.awsTranslateAccessKeyId && ENV.awsTranslateSecretAccessKey),
      googleConfigured: Boolean(ENV.googleTranslateApiKey),
      deeplConfigured: Boolean(ENV.deeplApiKey),
    })),
  }),

  // ── Favorites / wishlist ─────────────────────────────────────────────────────
  // Server-backed saved listings, scoped strictly to the authenticated user:
  // every read and write filters on ctx.user.id, so one user can never see or
  // mutate another user's favorites (cross-user isolation).
  favorites: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select({
          favoriteId: favorites.favoriteId,
          listingId: favorites.listingId,
          createdAt: favorites.createdAt,
          listing: listings,
          ownerName: users.name,
          ownerRole: users.role,
          ownerOpenId: users.openId,
          ownerKyc: users.kycVerificationStatus,
        })
        .from(favorites)
        .innerJoin(listings, eq(favorites.listingId, listings.id))
        .leftJoin(users, eq(listings.ownerId, users.id))
        .where(eq(favorites.userId, ctx.user!.id))
        .orderBy(desc(favorites.createdAt));
      return rows.map((row) => ({
        favoriteId: row.favoriteId,
        listingId: row.listingId,
        createdAt: row.createdAt,
        listing: toPublicListing({
          ...row.listing,
          ownerName: row.ownerName,
          ownerRole: row.ownerRole ?? null,
          ...listingOwnerFlags({ role: row.ownerRole, openId: row.ownerOpenId, kycVerificationStatus: row.ownerKyc }),
        }),
      }));
    }),

    isFavorited: protectedProcedure
      .input(z.object({ listingId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) return false;
        const [row] = await db
          .select({ favoriteId: favorites.favoriteId })
          .from(favorites)
          .where(and(eq(favorites.userId, ctx.user!.id), eq(favorites.listingId, input.listingId)))
          .limit(1);
        return Boolean(row);
      }),

    add: protectedProcedure
      .input(z.object({ listingId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const listing = await db
          .select({ id: listings.id })
          .from(listings)
          .where(eq(listings.id, input.listingId))
          .limit(1);
        if (!listing[0]) {
          throw new TRPCError({ code: "NOT_FOUND", message: "الإعلان غير موجود." });
        }
        const existing = await db
          .select({ favoriteId: favorites.favoriteId })
          .from(favorites)
          .where(and(eq(favorites.userId, ctx.user!.id), eq(favorites.listingId, input.listingId)))
          .limit(1);
        if (existing[0]) {
          throw new TRPCError({ code: "CONFLICT", message: "هذا الإعلان موجود مسبقاً في المفضلة." });
        }
        const inserted = await db
          .insert(favorites)
          .values({ userId: ctx.user!.id, listingId: input.listingId })
          .returning({ favoriteId: favorites.favoriteId, createdAt: favorites.createdAt });
        return { success: true as const, favoriteId: inserted[0]?.favoriteId ?? null };
      }),

    remove: protectedProcedure
      .input(
        z
          .object({
            favoriteId: z.string().uuid().optional(),
            listingId: z.number().int().positive().optional(),
          })
          .refine((value) => value.favoriteId !== undefined || value.listingId !== undefined, {
            message: "favoriteId أو listingId مطلوب.",
          })
      )
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة." });
        const conditions: SQL[] = [eq(favorites.userId, ctx.user!.id)];
        if (input.favoriteId !== undefined) conditions.push(eq(favorites.favoriteId, input.favoriteId));
        if (input.listingId !== undefined) conditions.push(eq(favorites.listingId, input.listingId));
        const deleted = await db
          .delete(favorites)
          .where(and(...conditions))
          .returning({ favoriteId: favorites.favoriteId });
        if (deleted.length === 0) {
          throw new TRPCError({ code: "NOT_FOUND", message: "العنصر غير موجود في المفضلة." });
        }
        return { success: true as const };
      }),
  }),
});

export type AppRouter = typeof appRouter;
