-- Email verification for partner accounts.
--
-- Hand-written to match this repository's journal convention (the drizzle/meta
-- snapshots stop before 0022, so drizzle-kit generate would re-emit statements
-- that are already applied).
--
-- All three columns are nullable: every existing row keeps working and reads as
-- "never confirmed", which is what it is. Nothing is backfilled, because we have
-- no evidence any stored address was ever confirmed.
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verification_token_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verification_sent_at" timestamp;--> statement-breakpoint
-- notifications.user_id had no foreign key at all, so deleting a user left its
-- notification rows behind (found 2026-12-16 when the QA account was removed and
-- the orphan row had to be deleted by hand).
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;
