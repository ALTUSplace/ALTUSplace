/**
 * The safety net under inline verification.
 *
 * A submission is verified inside the request that creates it, with a 10 second
 * budget (`INLINE_VERIFICATION_BUDGET_MS`). If that request dies — a cold start, a
 * model call that outlives the function, a deploy in the middle — the row is left
 * `Pending` with `review_submitted_at` set and `reviewed_at` null, which is
 * indistinguishable from "waiting for Kamal" unless something comes back for it.
 * This handler is that something.
 *
 * It only touches submissions that are older than the grace period and have no
 * decision recorded, so it can never overwrite a decision a human or the inline
 * run already made. Same verifier, same policy: whatever it decides is written to
 * the audit log with the checks attached.
 */
import type { Request, Response } from "express";
import { and, eq, isNull, lt } from "drizzle-orm";
import { listings } from "../../drizzle/schema";
import { getDb } from "../db";
import { logger } from "../_core/logger";
import { loadAgencyProfile, verifyAndApply } from "../verification/applyDecision";

/** Long enough that an inline run still in flight is never raced. */
const GRACE_MS = 3 * 60 * 1000;
const MAX_PER_RUN = 5;

export async function listingVerificationHandler(_req: Request, res: Response) {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ ok: false, error: "db_unavailable" });
    return;
  }

  const cutoff = new Date(Date.now() - GRACE_MS);
  const pending = await db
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
    .where(
      and(
        eq(listings.status, "Pending"),
        isNull(listings.reviewedAt),
        lt(listings.reviewSubmittedAt, cutoff),
      ),
    )
    .limit(MAX_PER_RUN);

  const tally = { checked: 0, published: 0, held: 0, rejected: 0, failed: 0 };

  for (const submission of pending) {
    try {
      const agency = await loadAgencyProfile(db, submission.ownerId);
      if (!agency) {
        logger.warn("[verifier] sweep found a submission with no agency row", { listingId: submission.id });
        tally.failed += 1;
        continue;
      }
      const applied = await verifyAndApply({ db, submission, agency });
      tally.checked += 1;
      if (applied.status === "Published") tally.published += 1;
      else if (applied.status === "Rejected") tally.rejected += 1;
      else tally.held += 1;
    } catch (error) {
      tally.failed += 1;
      logger.error("[verifier] sweep could not verify a submission", {
        listingId: submission.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  res.json({ ok: true, ...tally });
}
