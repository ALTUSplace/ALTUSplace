-- Rental terms per car listing: deposit, franchise, mileage, fuel, driver age,
-- licence seniority, cancellation policy and confirmation mode.
--
-- Hand-written (not drizzle-kit generate) to match this repository's journal
-- convention: the drizzle/meta snapshots stop before 0022, so `generate` would
-- re-emit already-applied statements. Every column is NOT NULL with a default,
-- so the demo catalogue and every existing row get honest values in the same
-- statement — no backfill step and no half-empty terms block on the live site.
ALTER TABLE "listings" ADD COLUMN "deposit_amount" integer DEFAULT 5000 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "franchise_amount" integer DEFAULT 5000 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "mileage_policy" varchar(24) DEFAULT 'limited' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "mileage_km_per_day" integer DEFAULT 200 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "fuel_policy" varchar(24) DEFAULT 'full_to_full' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "min_driver_age" integer DEFAULT 21 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "min_licence_years" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "cancellation_policy" varchar(24) DEFAULT 'flexible' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "confirmation_mode" varchar(16) DEFAULT 'request' NOT NULL;
