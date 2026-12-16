-- Listing review state: when a submission entered the queue, when it was
-- decided, and why it was refused.
--
-- Hand-written and strictly additive, per the 0013-0024 convention. Every
-- column is nullable so the migration is safe on a populated database, and the
-- backfill only fills the one column whose absence would make the queue lie.
--
--   listings.review_submitted_at   when this version was put in front of the
--                                  owner. NULL is treated as `createdAt` by the
--                                  app, so a listing submitted before this
--                                  migration still reports a real wait; the
--                                  backfill below makes the column itself
--                                  readable for anyone querying the table.
--   listings.reviewed_at           the owner's decision time. NULL means
--                                  undecided, which is exactly what the review
--                                  queue filters on.
--   listings.review_notes          the rejection reason, in the owner's words.
--                                  It already existed in audit_logs.notes and in
--                                  the notification body, but neither is
--                                  readable by the agency's own dashboard, so
--                                  "rejected" arrived with no reason attached.
--
-- No index is added: the queue reads `status = 'Pending'`, already covered by
-- listings_status_idx, and the decision time is only read for the handful of
-- rows the agency's own dashboard lists.
--
-- The rationale lives in this one header block on purpose. applyMigration
-- (migrate.mjs:136-202) classifies each statement with a `^`-anchored regex and
-- has no leading-comment tolerance, so a comment placed above a statement makes
-- it fall through to the bare `tx.unsafe(statement)` fallback and lose its
-- existence guard.
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "review_submitted_at" timestamp;
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "reviewed_at" timestamp;
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "review_notes" text;
--> statement-breakpoint
UPDATE "listings" SET "review_submitted_at" = "createdAt" WHERE "review_submitted_at" IS NULL;
