-- Automatic verification of agency submissions.
--
-- Kamal's rule of 16 December (nothing an agency submits appears until he says
-- so) is replaced by: a submission is verified, and only a submission that
-- passes every check publishes without him. Everything uncertain goes to his
-- queue with the reason. See server/verification/ and shared/listingVerification.ts.
--
-- The RC is approved by hand, once per agency (users.rc_verified_at /
-- rc_verified_by), and the approval is bound to users.rc_document_sha256: an
-- agency that swaps its RC afterwards loses the approval and holds again. The
-- document itself never leaves this server, which is why nothing here reads it.
--
-- Numbering: 0025 is the email-verification branch, 0026 is the review queue
-- (which owns review_submitted_at / reviewed_at / review_notes). The ALTERs for
-- those three columns are IF NOT EXISTS so this migration applies whether or not
-- 0026 has landed yet, and is a no-op once it has.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rc_document_key" varchar(512);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rc_document_uploaded_at" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rc_document_mime_type" varchar(100);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rc_document_size" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rc_document_sha256" varchar(64);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rc_approved_sha256" varchar(64);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rc_verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "rc_verified_by" integer;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "auto_publish_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "review_submitted_at" timestamp;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "reviewed_at" timestamp;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN IF NOT EXISTS "review_notes" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "photo_fingerprints" (
  "fingerprint_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "listing_id" integer NOT NULL,
  "owner_id" integer NOT NULL,
  "d_hash" varchar(32) NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "photo_fingerprints_dhash_idx" ON "photo_fingerprints" ("d_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "photo_fingerprints_listing_idx" ON "photo_fingerprints" ("listing_id");
