/**
 * Turning a verification into what actually happens to the listing.
 *
 * Three things live here and nowhere else:
 *   1. the kill switch, read in one place so it cannot be forgotten on a path;
 *   2. the write to the listing row (status, review trail, Arabic reason);
 *   3. the audit record and the message to the agency.
 *
 * The audit record is the promise Kamal asked for: he can open any listing that
 * went live without him and read what was checked, what passed, what failed and
 * why. It records the finding. It never records the document: `redactForAudit`
 * whitelists the fields, and no check carries extracted text in the first
 * place.
 */
import { and, eq, like, ne, sql } from "drizzle-orm";
import { listings, photoFingerprints, platformSettings, users } from "../../drizzle/schema";
import {
  agencyNotification,
  auditSummaryAr,
  decideFromChecks,
  redactForAudit,
  VERIFIER_VERSION,
  type VerificationOutcome,
} from "../../shared/listingVerification";
import { alertAdmins, buildEmailContent, safeNotifyUser } from "../notificationService";
import { logger } from "../_core/logger";
import { storageDownload } from "../storage";
import { inspectPhoto } from "./externalVision";
import { verifyListingSubmission, type AgencyProfile, type ListingSubmission, type VerifierDeps } from "./listingVerifier";
import { isSamePhoto } from "./photoForensics";

type Db = NonNullable<Awaited<ReturnType<typeof import("../db").getDb>>>;

/**
 * The environment switch, and it can only ever turn automation OFF. A deploy is
 * not needed to stop automatic publishing: set AUTO_PUBLISH_LISTINGS=off, or
 * untick the switch in the admin panel (platform_settings.auto_publish_enabled).
 */
export const AUTO_PUBLISH_ENV = "AUTO_PUBLISH_LISTINGS";

export function autoPublishDisabledByEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  const value = (env[AUTO_PUBLISH_ENV] ?? "").trim().toLowerCase();
  return value === "off" || value === "false" || value === "0" || value === "no";
}

/**
 * Is automatic publishing allowed right now?
 *
 * Two switches, either of which stops it: the environment (for an operator
 * without database access) and the settings row (for Kamal, from the admin
 * panel). A missing settings row means the column default, which is on, because
 * that is what he asked for; and with the external checks off every submission
 * holds anyway, so "on" cannot publish anything unverified.
 */
export async function autoPublishEnabled(db: Db): Promise<boolean> {
  if (autoPublishDisabledByEnv()) return false;
  try {
    const [settings] = await db
      .select({ enabled: platformSettings.autoPublishEnabled })
      .from(platformSettings)
      .limit(1);
    return settings?.enabled ?? true;
  } catch (error) {
    // A settings read that fails must not be read as permission to publish.
    logger.warn("[verifier] auto-publish setting unavailable, holding", {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

/**
 * The database side of the verifier's ports.
 *
 * `findDuplicatePhoto` narrows on the first byte of the hash in SQL and then
 * compares properly in JS, because Hamming distance is not a database operator.
 * The narrowing is safe: two hashes within 6 bits of each other agree on their
 * first 8 bits often enough to be caught here, and a photo that misses this net
 * is still judged on its own merits.
 */
export function createVerifierDeps(db: Db): VerifierDeps {
  return {
    loadMedia: (key) => storageDownload(key),
    inspectPhoto,
    findDuplicatePhoto: async (dHash) => {
      const prefix = dHash.slice(0, 2);
      const rows = await db
        .select({ listingId: photoFingerprints.listingId, dHash: photoFingerprints.dHash })
        .from(photoFingerprints)
        .where(like(photoFingerprints.dHash, `${prefix}%`))
        .limit(400);
      const match = rows.find((row) => isSamePhoto(row.dHash, dHash));
      return match ? { listingId: match.listingId } : null;
    },
    recordPhotoFingerprint: async (input) => {
      await db.insert(photoFingerprints).values({
        listingId: input.listingId,
        ownerId: input.ownerId,
        dHash: input.dHash,
      });
    },
    now: () => new Date(),
  };
}

/**
 * Everything the verifier needs to know about the agency, in one read.
 *
 * The RC arrives as a reference plus the hash of the bytes: the verifier compares
 * hashes, never opens the file, so this is the only place a document key enters
 * the pipeline and there is no path from here to the model.
 */
export async function loadAgencyProfile(db: Db, userId: number): Promise<AgencyProfile | null> {
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      agencyName: users.agencyName,
      commercialRegister: users.commercialRegister,
      agencyCity: users.agencyCity,
      agencyPhone: users.agencyPhone,
      whatsappPhone: users.whatsappPhone,
      agencyAddress: users.agencyAddress,
      rcDocumentKey: users.rcDocumentKey,
      rcDocumentMimeType: users.rcDocumentMimeType,
      rcDocumentSize: users.rcDocumentSize,
      rcDocumentSha256: users.rcDocumentSha256,
      rcVerifiedAt: users.rcVerifiedAt,
      rcApprovedSha256: users.rcApprovedSha256,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    agencyName: row.agencyName,
    commercialRegister: row.commercialRegister,
    agencyCity: row.agencyCity,
    agencyPhone: row.agencyPhone,
    whatsappPhone: row.whatsappPhone,
    agencyAddress: row.agencyAddress,
    rcDocument:
      row.rcDocumentKey && row.rcDocumentSha256 && row.rcDocumentMimeType
        ? {
            key: row.rcDocumentKey,
            mimeType: row.rcDocumentMimeType,
            byteSize: row.rcDocumentSize ?? 0,
            sha256: row.rcDocumentSha256,
          }
        : null,
    rcApprovedAt: row.rcVerifiedAt,
    rcApprovedSha256: row.rcApprovedSha256,
  };
}

export type ApplyResult = {
  outcome: VerificationOutcome;
  status: "Published" | "Pending" | "Rejected";
};

/**
 * Write the decision. Every path through here leaves an audit row, including a
 * publish: that is the whole point of the feature, and a publish with no record
 * would be indistinguishable from a bug.
 */
export async function applyVerificationOutcome(input: {
  db: Db;
  listing: { id: number; ownerId: number; title: string };
  outcome: VerificationOutcome;
}): Promise<ApplyResult> {
  const { db, listing } = input;
  let outcome = input.outcome;

  if (outcome.decision === "publish" && !(await autoPublishEnabled(db))) {
    outcome = decideFromChecks(outcome.checks, "kill_switch_off");
  }

  const notes = auditSummaryAr(outcome);
  const now = new Date();

  await db
    .update(listings)
    .set({
      status: outcome.status,
      reviewSubmittedAt: sql`COALESCE(${listings.reviewSubmittedAt}, ${now})`,
      reviewedAt: now,
      reviewNotes: notes,
    })
    .where(eq(listings.id, listing.id));

  // actorId 0 is deliberate: this decision was made by the verifier, not by a
  // person, and the audit trail should say so rather than attribute it to the
  // agency that submitted the listing.
  await db.insert(auditLogsTable).values({
    actorId: 0,
    action: "listing.auto_verified",
    entityType: "listing",
    entityId: listing.id,
    beforeData: null,
    afterData: JSON.stringify({ ...redactForAudit(outcome), verifier: VERIFIER_VERSION }),
    notes,
  });

  const message = agencyNotification(outcome, listing.title);
  const notificationType = outcome.decision === "reject" ? "listing_rejected" : outcome.decision === "publish" ? "listing_approved" : "system";
  await safeNotifyUser({
    userId: listing.ownerId,
    type: notificationType,
    title: message.title,
    message: message.message,
    href: "/host",
    entityType: "listing",
    entityId: listing.id,
    dedupeKey: `listing-verified:${listing.id}:${outcome.status}`,
    email: undefined,
  });

  if (outcome.decision !== "publish") {
    await alertAdmins({
      type: "system",
      title: outcome.decision === "reject" ? "إعلان رُفض آلياً / Annonce refusée automatiquement" : "إعلان بانتظار المراجعة / Annonce à vérifier",
      message: `«${listing.title}» — ${notes}`,
      href: "/admin",
      entityType: "listing",
      entityId: listing.id,
      dedupeKey: `listing-verified-admin:${listing.id}:${outcome.status}`,
    });
  }

  return { outcome, status: outcome.status };
}

// Imported late to keep the module graph flat: the audit table is a plain
// insert and does not need the router.
import { auditLogs as auditLogsTable } from "../../drizzle/schema";

/**
 * The whole step, from a stored submission to a written decision.
 *
 * Failures are caught here and turned into a hold: an exception in the verifier
 * must never leave a submission in limbo with no status change and no record,
 * and it must never publish. The error text goes to the log, not to the audit
 * payload, because it can contain a storage key.
 */
export async function verifyAndApply(input: {
  db: Db;
  submission: ListingSubmission;
  agency: AgencyProfile;
  deps?: VerifierDeps;
  /** Budget for model calls, when this runs inside an HTTP request. */
  deadlineMs?: number;
}): Promise<ApplyResult> {
  const deps = input.deps ?? createVerifierDeps(input.db);
  const options =
    input.deadlineMs === undefined ? {} : { deadline: deps.now().getTime() + input.deadlineMs };
  let outcome: VerificationOutcome;
  try {
    outcome = await verifyListingSubmission(input.submission, input.agency, deps, options);
  } catch (error) {
    logger.error("[verifier] verification failed, holding the submission", {
      listingId: input.submission.id,
      error: error instanceof Error ? error.message : String(error),
    });
    outcome = decideFromChecks(
      [
        {
          id: "photos_authentic",
          verdict: "hold",
          code: "verifier_error",
          detail: "the verification run threw before it could finish",
        },
      ],
      "automatic",
    );
  }
  return applyVerificationOutcome({ db: input.db, listing: input.submission, outcome });
}
