-- ALTUSplace production schema parity repair (idempotent)
-- Source of truth: drizzle/schema.ts + drizzle migrations 0001-0023
-- SAFE: additive only (no DROP, no destructive ALTER, no data deletes)
-- Run only against the confirmed production DB after backup/restore point.
-- Recommended: run preflight checks below first (read-only), then execute this script.

-- ---------------------------------------------------------------------------
-- PREFLIGHT (read-only) - run manually before this script
-- ---------------------------------------------------------------------------
-- select current_database(), current_user, version();
--
-- -- Missing-column check
-- select table_name, column_name
-- from (values
--   ('listings','watermark_applied'),
--   ('listings','city_slug'),
--   ('listings','price_per_month'),
--   ('listings','property_type'),
--   ('listings','currency'),
--   ('users','whatsapp_number'),
--   ('users','agency_city'),
--   ('users','password_salt'),
--   ('platform_settings','owner_password_hash'),
--   ('platform_settings','owner_password_salt'),
--   ('platform_settings','session_secret'),
--   ('reviews','is_verified'),
--   ('reviews','cleanliness_score')
-- ) as expected(table_name,column_name)
-- where not exists (
--   select 1 from information_schema.columns c
--   where c.table_schema='public' and c.table_name=expected.table_name and c.column_name=expected.column_name
-- );
--
-- -- FK orphan checks before VALIDATE (must all be 0)
-- select count(*) as orphan_listings_owner from listings l left join users u on u.id=l.owner_id where u.id is null;
-- select count(*) as orphan_favorites_user from favorites f left join users u on u.id=f.user_id where u.id is null;
-- select count(*) as orphan_favorites_listing from favorites f left join listings l on l.listing_id=f.listing_id where l.listing_id is null;
-- select count(*) as orphan_reviews_booking from reviews r left join bookings b on b.booking_id=r.booking_id where b.booking_id is null;

BEGIN;

-- ---------------------------------------------------------------------------
-- 0) EXTENSION (for gen_random_uuid() used by uuid defaults)
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1) ENUM TYPES (create if missing)
-- ---------------------------------------------------------------------------
DO $$ BEGIN CREATE TYPE public.user_role AS ENUM ('renter','owner','admin','partner','user','SUPER_ADMIN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.vendor_tier AS ENUM ('bronze','silver','gold'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.account_status AS ENUM ('active','suspended','banned'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.listing_status AS ENUM ('Pending','Approved','Available','Rented','Rejected','Published','Maintenance'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.rental_period AS ENUM ('daily','monthly','yearly'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.ical_sync_status AS ENUM ('never','ok','error'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.analytics_event_type AS ENUM ('view','whatsapp_click','contact_click'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.booking_status AS ENUM ('Pending','Confirmed','Cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.applicant_role AS ENUM ('renter','owner','company'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.kyc_submission_status AS ENUM ('Pending','Approved','Rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.payment_method AS ENUM ('cmi_card','bank_transfer','stripe_card','paypal','payzone','paytabs','cashplus','wafacash','arrival'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.payment_status AS ENUM ('Pending','Succeeded','Failed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.transaction_gateway AS ENUM ('payzone','paytabs','cashplus','wafacash','arrival'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.transaction_status AS ENUM ('pending','paid','failed','expired'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.lease_type AS ENUM ('commercial','professional'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.contract_status AS ENUM ('Draft','Generated','Signed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.notification_type AS ENUM ('booking_new','booking_accepted','booking_rejected','listing_approved','listing_rejected','lease_expiring','voucher_issued','system'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.email_status AS ENUM ('not_sent','sent','skipped','failed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.comment_status AS ENUM ('visible','hidden'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.refund_request_status AS ENUM ('Pending','Approved','Rejected','Paid'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.commission_mode AS ENUM ('percent','flat'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.escrow_transfer_status AS ENUM ('pending','sent','held','failed','released'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.escrow_status AS ENUM ('held','releasable','released','frozen','mediated'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.payout_method AS ENUM ('bank_transfer','cash_plus','wafacash'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.payout_status AS ENUM ('Pending','Approved','Paid','Rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.voucher_status AS ENUM ('Issued','Revoked'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.invoice_status AS ENUM ('Pending','Issued'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.dispute_status AS ENUM ('Open','UnderReview','Resolved','Rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.support_ticket_status AS ENUM ('Open','InProgress','Resolved'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.partner_application_status AS ENUM ('pending','approved','rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.partner_application_type AS ENUM ('car_rental','real_estate'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Enum values that may be missing on older DBs (safe on Supabase/Postgres)
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'partner';
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'user';
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';
ALTER TYPE public.listing_status ADD VALUE IF NOT EXISTS 'Pending';
ALTER TYPE public.listing_status ADD VALUE IF NOT EXISTS 'Approved';
ALTER TYPE public.listing_status ADD VALUE IF NOT EXISTS 'Available';
ALTER TYPE public.listing_status ADD VALUE IF NOT EXISTS 'Rented';
ALTER TYPE public.listing_status ADD VALUE IF NOT EXISTS 'Rejected';
ALTER TYPE public.listing_status ADD VALUE IF NOT EXISTS 'Published';
ALTER TYPE public.listing_status ADD VALUE IF NOT EXISTS 'Maintenance';

-- ---------------------------------------------------------------------------
-- 2) TABLES (create if missing) - matches current schema intent
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "openId" varchar(64) NOT NULL UNIQUE,
  "name" text,
  "email" varchar(320),
  "whatsapp_phone" varchar(32),
  "whatsapp_number" text,
  "commercial_register" varchar(120),
  "agency_name" varchar(180),
  "agency_logo_url" text,
  "agency_phone" varchar(32),
  "agency_email" varchar(320),
  "agency_address" varchar(255),
  "agency_website" varchar(255),
  "agency_latitude" varchar(32),
  "agency_longitude" varchar(32),
  "agency_hours" text,
  "loginMethod" varchar(64),
  "passwordHash" varchar(255),
  "password_salt" text,
  "agency_city" varchar(120),
  "role" public.user_role DEFAULT 'user' NOT NULL,
  "vendor_tier" public.vendor_tier DEFAULT 'bronze' NOT NULL,
  "stripe_account_id" varchar(120),
  "account_status" public.account_status DEFAULT 'active' NOT NULL,
  "kyc_verification_status" varchar(20) DEFAULT 'unverified' NOT NULL,
  "kyc_verified_at" timestamp,
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL,
  "lastSignedIn" timestamp DEFAULT now() NOT NULL,
  "legal_consent_version" varchar(80),
  "legal_consent_at" timestamp
);

CREATE TABLE IF NOT EXISTS public.vendor_profiles (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" integer NOT NULL,
  "business_name" varchar(180) NOT NULL,
  "logo_url" text,
  "is_verified" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.partner_applications (
  "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "type" public.partner_application_type NOT NULL,
  "status" public.partner_application_status DEFAULT 'pending' NOT NULL,
  "agency_name" varchar(180) NOT NULL,
  "city" varchar(120) NOT NULL,
  "phone" varchar(32) NOT NULL,
  "email" varchar(320) NOT NULL,
  "website" varchar(255),
  "contact_person" varchar(120),
  "fleet_size" integer,
  "property_count" integer,
  "description" text,
  "logo_url" text,
  "gallery_urls" text[],
  "vehicles" jsonb,
  "password_hash" text,
  "password_salt" varchar(64),
  "admin_note" text,
  "reviewed_at" timestamp,
  "createdAt" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.listings (
  "listing_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "owner_id" integer NOT NULL,
  "title" text NOT NULL,
  "description" text,
  "category" varchar(64) NOT NULL,
  "price_per_day" integer NOT NULL,
  "currency" varchar(3) DEFAULT 'MAD' NOT NULL,
  "image_url" text,
  "images" text[],
  "seats" integer,
  "year" integer,
  "area" integer,
  "floor" integer,
  "status" public.listing_status DEFAULT 'Published' NOT NULL,
  "is_featured" boolean DEFAULT false NOT NULL,
  "watermark_applied" boolean DEFAULT false NOT NULL,
  "city" varchar(64) DEFAULT 'Ø§Ù„Ø¯Ø§Ø± Ø§Ù„Ø¨ÙŠØ¶Ø§Ø¡' NOT NULL,
  "city_slug" varchar(64),
  "latitude" double precision,
  "longitude" double precision,
  "fuel_type" varchar(32) DEFAULT 'Ø¯ÙŠØ²Ù„',
  "transmission" varchar(32) DEFAULT 'Ø£ÙˆØªÙˆÙ…Ø§ØªÙŠÙƒ',
  "rooms" integer DEFAULT 0,
  "property_type" varchar(32),
  "office_type" varchar(64),
  "price_per_month" integer,
  "rental_period" public.rental_period,
  "amenities" text,
  "availability" text,
  "ical_import_url" text,
  "ical_export_token" varchar(96),
  "ical_imported_ranges" text,
  "ical_last_synced_at" timestamp,
  "ical_sync_status" public.ical_sync_status DEFAULT 'never' NOT NULL,
  "ical_sync_error" varchar(500),
  "createdAt" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.listing_analytics_events (
  "event_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "listing_id" integer NOT NULL,
  "event_type" public.analytics_event_type NOT NULL,
  "visitor_key" varchar(128),
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bookings (
  "booking_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "renter_id" integer NOT NULL,
  "listing_id" integer NOT NULL,
  "secondary_listing_id" integer,
  "start_date" timestamp NOT NULL,
  "end_date" timestamp NOT NULL,
  "total_price" integer NOT NULL,
  "commission_fee" integer NOT NULL,
  "net_profit" integer NOT NULL,
  "add_ons" jsonb,
  "residency" varchar(16),
  "driving_license_key" varchar(512),
  "driving_license_file_name" varchar(255),
  "driving_license_mime_type" varchar(100),
  "identity_document_key" varchar(512),
  "identity_document_file_name" varchar(255),
  "identity_document_mime_type" varchar(100),
  "flight_number" varchar(24),
  "arrival_time" timestamp,
  "status" public.booking_status DEFAULT 'Pending' NOT NULL,
  "cancellation_policy_version" varchar(80),
  "cancellation_policy_snapshot" text,
  "cancellation_policy_fingerprint" varchar(80),
  "cancellation_policy_accepted_at" timestamp,
  "cancellation_policy_accepted_by" integer,
  "createdAt" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.reviews (
  "review_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "booking_id" integer NOT NULL,
  "listing_id" integer NOT NULL,
  "user_id" integer NOT NULL,
  "rating" integer NOT NULL,
  "comment" text,
  "cleanliness_score" smallint,
  "location_score" smallint,
  "value_score" smallint,
  "communication_score" smallint,
  "accuracy_score" smallint,
  "is_verified" boolean DEFAULT true NOT NULL,
  "createdAt" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.favorites (
  "favorite_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" integer NOT NULL,
  "listing_id" integer NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.kyc_submissions (
  "kyc_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "user_id" integer NOT NULL,
  "applicant_role" public.applicant_role DEFAULT 'renter' NOT NULL,
  "document_type" varchar(24) NOT NULL,
  "document_key" varchar(512) NOT NULL,
  "original_file_name" varchar(255) NOT NULL,
  "mime_type" varchar(100) NOT NULL,
  "provider" varchar(40) DEFAULT 'manual' NOT NULL,
  "provider_session_id" varchar(128),
  "file_size" integer,
  "document_number_masked" varchar(32),
  "expiry_date" timestamp,
  "category_context" varchar(32),
  "status" public.kyc_submission_status DEFAULT 'Pending' NOT NULL,
  "rejection_reason" text,
  "submitted_at" timestamp DEFAULT now() NOT NULL,
  "reviewed_at" timestamp
);

CREATE TABLE IF NOT EXISTS public.payments (
  "payment_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "booking_id" integer NOT NULL,
  "payer_id" integer NOT NULL,
  "method" public.payment_method NOT NULL,
  "status" public.payment_status DEFAULT 'Pending' NOT NULL,
  "amount" integer NOT NULL,
  "currency" varchar(3) DEFAULT 'MAD' NOT NULL,
  "provider_reference" varchar(120) NOT NULL,
  "simulated" boolean DEFAULT true NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.transactions (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" integer NOT NULL,
  "gateway" public.transaction_gateway NOT NULL,
  "amount" integer NOT NULL,
  "currency" varchar(3) DEFAULT 'MAD' NOT NULL,
  "status" public.transaction_status DEFAULT 'pending' NOT NULL,
  "external_reference" varchar(120),
  "expires_at" timestamp,
  "raw_payload" jsonb,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.commercial_lease_contracts (
  "contract_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "booking_id" integer NOT NULL UNIQUE,
  "landlord_id" integer NOT NULL,
  "tenant_id" integer NOT NULL,
  "reference" varchar(80) NOT NULL UNIQUE,
  "lease_type" public.lease_type NOT NULL,
  "landlord_name" varchar(255) NOT NULL,
  "landlord_rc" varchar(120),
  "tenant_name" varchar(255) NOT NULL,
  "premises" text NOT NULL,
  "city" varchar(100) NOT NULL,
  "start_date" timestamp NOT NULL,
  "end_date" timestamp NOT NULL,
  "monthly_rent" integer NOT NULL,
  "deposit" integer DEFAULT 0 NOT NULL,
  "pdf_key" varchar(512),
  "status" public.contract_status DEFAULT 'Generated' NOT NULL,
  "legal_notice" text NOT NULL,
  "lease_end_reminder_task_uid" varchar(65),
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.notifications (
  "notification_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "user_id" integer NOT NULL,
  "type" public.notification_type NOT NULL,
  "title" varchar(255) NOT NULL,
  "message" text NOT NULL,
  "href" varchar(512),
  "entity_type" varchar(64),
  "entity_id" integer,
  "read_at" timestamp,
  "email_status" public.email_status DEFAULT 'not_sent' NOT NULL,
  "email_sent_at" timestamp,
  "dedupe_key" varchar(191),
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.booking_messages (
  "message_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "booking_id" integer NOT NULL,
  "sender_id" integer NOT NULL,
  "recipient_id" integer NOT NULL,
  "body" text NOT NULL,
  "read_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.listing_comments (
  "comment_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "listing_id" integer NOT NULL,
  "author_id" integer NOT NULL,
  "parent_id" integer,
  "body" text NOT NULL,
  "status" public.comment_status DEFAULT 'visible' NOT NULL,
  "edited_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  "audit_log_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "actor_id" integer NOT NULL,
  "action" varchar(120) NOT NULL,
  "entity_type" varchar(80) NOT NULL,
  "entity_id" integer,
  "before_data" text,
  "after_data" text,
  "notes" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.refund_requests (
  "refund_request_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "booking_id" integer NOT NULL,
  "requested_by" integer NOT NULL,
  "amount" integer NOT NULL,
  "reason" text NOT NULL,
  "status" public.refund_request_status DEFAULT 'Pending' NOT NULL,
  "admin_note" text,
  "reviewed_by" integer,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "reviewed_at" timestamp
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  "setting_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "commission_rate_basis_points" integer DEFAULT 1000 NOT NULL,
  "commission_mode" public.commission_mode DEFAULT 'percent' NOT NULL,
  "flat_commission_amount" integer DEFAULT 0 NOT NULL,
  "vat_rate_basis_points" integer DEFAULT 2000 NOT NULL,
  "platform_name" varchar(180) DEFAULT 'ALTUSplace' NOT NULL,
  "contact_email" varchar(320),
  "contact_phone" varchar(40),
  "maintenance_mode" boolean DEFAULT false NOT NULL,
  "owner_password_hash" text,
  "owner_password_salt" text,
  "session_secret" text,
  "updated_by" integer,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.commission_tiers (
  "tier_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "tier" public.vendor_tier NOT NULL UNIQUE,
  "mode" public.commission_mode DEFAULT 'percent' NOT NULL,
  "percent_basis_points" integer DEFAULT 1000 NOT NULL,
  "flat_amount" integer DEFAULT 0 NOT NULL,
  "updated_by" integer,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.escrow_ledger (
  "escrow_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "booking_id" integer NOT NULL,
  "payment_id" integer NOT NULL,
  "guest_id" integer NOT NULL,
  "vendor_id" integer NOT NULL,
  "listing_category" varchar(64) NOT NULL,
  "total_paid" integer NOT NULL,
  "platform_cut" integer NOT NULL,
  "vendor_payout_share" integer NOT NULL,
  "release_date" timestamp NOT NULL,
  "stripe_transfer_status" public.escrow_transfer_status DEFAULT 'pending' NOT NULL,
  "stripe_transfer_id" varchar(120),
  "status" public.escrow_status DEFAULT 'held' NOT NULL,
  "mediation_note" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.payout_requests (
  "payout_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "owner_id" integer NOT NULL,
  "amount" integer NOT NULL,
  "method" public.payout_method NOT NULL,
  "status" public.payout_status DEFAULT 'Pending' NOT NULL,
  "reference" varchar(120),
  "admin_note" text,
  "reviewed_by" integer,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "reviewed_at" timestamp
);

CREATE TABLE IF NOT EXISTS public.booking_vouchers (
  "voucher_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "booking_id" integer NOT NULL UNIQUE,
  "renter_id" integer NOT NULL,
  "code" varchar(80) NOT NULL UNIQUE,
  "qr_payload" text NOT NULL,
  "status" public.voucher_status DEFAULT 'Issued' NOT NULL,
  "issued_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.invoices (
  "invoice_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "invoice_number" varchar(80) NOT NULL UNIQUE,
  "booking_id" integer NOT NULL,
  "payment_id" integer NOT NULL,
  "payer_id" integer NOT NULL,
  "subtotal" integer NOT NULL,
  "commission_fee" integer NOT NULL,
  "vat_rate_basis_points" integer DEFAULT 2000 NOT NULL,
  "vat_amount" integer NOT NULL,
  "total" integer NOT NULL,
  "currency" varchar(3) DEFAULT 'MAD' NOT NULL,
  "status" public.invoice_status DEFAULT 'Issued' NOT NULL,
  "cancellation_policy_version" varchar(80),
  "cancellation_policy_snapshot" text,
  "cancellation_policy_fingerprint" varchar(80),
  "cancellation_policy_accepted_at" timestamp,
  "cancellation_policy_accepted_by" integer,
  "issued_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.disputes (
  "dispute_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "booking_id" integer NOT NULL,
  "opened_by" integer NOT NULL,
  "type" varchar(120) NOT NULL,
  "description" text NOT NULL,
  "status" public.dispute_status DEFAULT 'Open' NOT NULL,
  "resolution_note" text,
  "reviewed_by" integer,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.dispute_attachments (
  "attachment_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "dispute_id" integer NOT NULL,
  "file_key" varchar(512) NOT NULL,
  "original_file_name" varchar(255) NOT NULL,
  "mime_type" varchar(100) NOT NULL,
  "file_size" integer NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  "ticket_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "user_id" integer NOT NULL,
  "subject" varchar(255) NOT NULL,
  "category" varchar(120) NOT NULL,
  "description" text NOT NULL,
  "status" public.support_ticket_status DEFAULT 'Open' NOT NULL,
  "last_response" text,
  "responded_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.translations (
  "translation_id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "listing_id" integer NOT NULL,
  "language" varchar(10) NOT NULL,
  "field" varchar(50) NOT NULL,
  "original_text" text NOT NULL,
  "translated_text" text NOT NULL,
  "provider" varchar(20) DEFAULT 'aws' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

-- ensure listings has listing_id (older DBs may differ; additive/skip-safe)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='listings')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='listing_id')
  THEN
    -- Add missing listing_id. If an older schema used "id", we do NOT rename it automatically.
    ALTER TABLE public.listings ADD COLUMN "listing_id" integer GENERATED ALWAYS AS IDENTITY;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3) COLUMNS for existing tables (idempotent)
-- ---------------------------------------------------------------------------
-- users
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "whatsapp_phone" varchar(32);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "whatsapp_number" text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "commercial_register" varchar(120);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_name" varchar(180);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_logo_url" text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_phone" varchar(32);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_email" varchar(320);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_address" varchar(255);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_website" varchar(255);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_latitude" varchar(32);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_longitude" varchar(32);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_hours" text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "loginMethod" varchar(64);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "passwordHash" varchar(255);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "password_salt" text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "agency_city" varchar(120);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "vendor_tier" public.vendor_tier DEFAULT 'bronze' NOT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "stripe_account_id" varchar(120);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "account_status" public.account_status DEFAULT 'active' NOT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "kyc_verification_status" varchar(20) DEFAULT 'unverified' NOT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "kyc_verified_at" timestamp;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "legal_consent_version" varchar(80);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "legal_consent_at" timestamp;

-- listings (includes columns causing current prod 500)
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "currency" varchar(3) DEFAULT 'MAD' NOT NULL;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "image_url" text;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "images" text[];
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "seats" integer;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "year" integer;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "area" integer;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "floor" integer;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "is_featured" boolean DEFAULT false NOT NULL;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "watermark_applied" boolean DEFAULT false NOT NULL;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "city_slug" varchar(64);
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "latitude" double precision;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "longitude" double precision;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "fuel_type" varchar(32) DEFAULT 'Ø¯ÙŠØ²Ù„';
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "transmission" varchar(32) DEFAULT 'Ø£ÙˆØªÙˆÙ…Ø§ØªÙŠÙƒ';
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "rooms" integer DEFAULT 0;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "property_type" varchar(32);
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "office_type" varchar(64);
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "price_per_month" integer;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "rental_period" public.rental_period;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "amenities" text;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "availability" text;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "ical_import_url" text;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "ical_export_token" varchar(96);
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "ical_imported_ranges" text;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "ical_last_synced_at" timestamp;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "ical_sync_status" public.ical_sync_status DEFAULT 'never' NOT NULL;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS "ical_sync_error" varchar(500);

-- bookings
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "secondary_listing_id" integer;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "add_ons" jsonb;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "residency" varchar(16);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "driving_license_key" varchar(512);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "driving_license_file_name" varchar(255);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "driving_license_mime_type" varchar(100);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "identity_document_key" varchar(512);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "identity_document_file_name" varchar(255);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "identity_document_mime_type" varchar(100);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "flight_number" varchar(24);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "arrival_time" timestamp;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "cancellation_policy_version" varchar(80);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "cancellation_policy_snapshot" text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "cancellation_policy_fingerprint" varchar(80);
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "cancellation_policy_accepted_at" timestamp;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "cancellation_policy_accepted_by" integer;

-- reviews
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS "cleanliness_score" smallint;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS "location_score" smallint;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS "value_score" smallint;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS "communication_score" smallint;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS "accuracy_score" smallint;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS "is_verified" boolean DEFAULT true NOT NULL;

-- partner applications
ALTER TABLE public.partner_applications ADD COLUMN IF NOT EXISTS "vehicles" jsonb;

-- platform settings (boot check currently failing on missing columns)
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "commission_rate_basis_points" integer DEFAULT 1000 NOT NULL;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "commission_mode" public.commission_mode DEFAULT 'percent' NOT NULL;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "flat_commission_amount" integer DEFAULT 0 NOT NULL;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "vat_rate_basis_points" integer DEFAULT 2000 NOT NULL;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "platform_name" varchar(180) DEFAULT 'ALTUSplace' NOT NULL;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "contact_email" varchar(320);
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "contact_phone" varchar(40);
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "maintenance_mode" boolean DEFAULT false NOT NULL;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "owner_password_hash" text;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "owner_password_salt" text;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "session_secret" text;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "updated_by" integer;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;

-- audit logs / notifications / kyc / payments / invoices etc. additive fields
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE public.kyc_submissions ADD COLUMN IF NOT EXISTS "provider" varchar(40) DEFAULT 'manual' NOT NULL;
ALTER TABLE public.kyc_submissions ADD COLUMN IF NOT EXISTS "provider_session_id" varchar(128);
ALTER TABLE public.kyc_submissions ADD COLUMN IF NOT EXISTS "file_size" integer;
ALTER TABLE public.kyc_submissions ADD COLUMN IF NOT EXISTS "document_number_masked" varchar(32);
ALTER TABLE public.kyc_submissions ADD COLUMN IF NOT EXISTS "expiry_date" timestamp;
ALTER TABLE public.kyc_submissions ADD COLUMN IF NOT EXISTS "category_context" varchar(32);
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "entity_type" varchar(64);
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "entity_id" integer;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "email_status" public.email_status DEFAULT 'not_sent' NOT NULL;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "email_sent_at" timestamp;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "dedupe_key" varchar(191);

-- ---------------------------------------------------------------------------
-- 4) INDEXES / UNIQUE CONSTRAINTS (idempotent)
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='city') THEN
    CREATE INDEX IF NOT EXISTS "listings_city_idx" ON public.listings ("city");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='category') THEN
    CREATE INDEX IF NOT EXISTS "listings_category_idx" ON public.listings ("category");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='price_per_day') THEN
    CREATE INDEX IF NOT EXISTS "listings_price_per_day_idx" ON public.listings ("price_per_day");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "listings_status_idx" ON public.listings ("status");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='owner_id') THEN
    CREATE INDEX IF NOT EXISTS "listings_owner_id_idx" ON public.listings ("owner_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='city')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='category')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "listings_search_composite_idx" ON public.listings ("city", "category", "status");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='owner_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='status')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='category') THEN
    CREATE INDEX IF NOT EXISTS "listings_owner_status_category_idx" ON public.listings ("owner_id", "status", "category");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='latitude')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='longitude') THEN
    CREATE INDEX IF NOT EXISTS "listings_lat_lng_idx" ON public.listings ("latitude", "longitude");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='ical_export_token')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'listings_ical_export_token_unique') THEN
    ALTER TABLE public.listings ADD CONSTRAINT "listings_ical_export_token_unique" UNIQUE ("ical_export_token");
  END IF;
END $$;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listing_analytics_events' AND column_name='listing_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listing_analytics_events' AND column_name='event_type') THEN
    CREATE INDEX IF NOT EXISTS "listing_analytics_listing_event_idx" ON public.listing_analytics_events ("listing_id", "event_type");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listing_analytics_events' AND column_name='listing_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listing_analytics_events' AND column_name='created_at') THEN
    CREATE INDEX IF NOT EXISTS "listing_analytics_listing_created_idx" ON public.listing_analytics_events ("listing_id", "created_at");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bookings' AND column_name='listing_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bookings' AND column_name='status')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bookings' AND column_name='start_date')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bookings' AND column_name='end_date') THEN
    CREATE INDEX IF NOT EXISTS "bookings_listing_status_dates_idx" ON public.bookings ("listing_id", "status", "start_date", "end_date");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bookings' AND column_name='renter_id') THEN
    CREATE INDEX IF NOT EXISTS "bookings_renter_id_idx" ON public.bookings ("renter_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bookings' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "bookings_status_idx" ON public.bookings ("status");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='reviews' AND column_name='listing_id') THEN
    CREATE INDEX IF NOT EXISTS "reviews_listing_idx" ON public.reviews ("listing_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='favorites' AND column_name='user_id') THEN
    CREATE INDEX IF NOT EXISTS "favorites_user_idx" ON public.favorites ("user_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='favorites' AND column_name='listing_id') THEN
    CREATE INDEX IF NOT EXISTS "favorites_listing_idx" ON public.favorites ("listing_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='favorites' AND column_name='user_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='favorites' AND column_name='listing_id') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "favorites_user_listing_unique_idx" ON public.favorites ("user_id", "listing_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='kyc_submissions' AND column_name='provider_session_id') THEN
    CREATE INDEX IF NOT EXISTS "kyc_submissions_provider_session_idx" ON public.kyc_submissions ("provider_session_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='kyc_submissions' AND column_name='user_id') THEN
    CREATE INDEX IF NOT EXISTS "kyc_submissions_user_id_idx" ON public.kyc_submissions ("user_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='kyc_submissions' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "kyc_submissions_pending_status_idx" ON public.kyc_submissions ("status") WHERE status = 'Pending';
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payments' AND column_name='booking_id') THEN
    CREATE INDEX IF NOT EXISTS "payments_booking_id_idx" ON public.payments ("booking_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payments' AND column_name='payer_id') THEN
    CREATE INDEX IF NOT EXISTS "payments_payer_id_idx" ON public.payments ("payer_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='transactions' AND column_name='booking_id') THEN
    CREATE INDEX IF NOT EXISTS "transactions_booking_id_idx" ON public.transactions ("booking_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='transactions' AND column_name='gateway')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='transactions' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "transactions_gateway_status_idx" ON public.transactions ("gateway", "status");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='transactions' AND column_name='external_reference') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "transactions_external_reference_unique" ON public.transactions ("external_reference");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='notifications' AND column_name='user_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='notifications' AND column_name='created_at') THEN
    CREATE INDEX IF NOT EXISTS "notifications_user_created_idx" ON public.notifications ("user_id", "created_at");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='notifications' AND column_name='user_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='notifications' AND column_name='read_at') THEN
    CREATE INDEX IF NOT EXISTS "notifications_user_unread_idx" ON public.notifications ("user_id", "read_at");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='notifications' AND column_name='user_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='notifications' AND column_name='dedupe_key') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "notifications_dedupe_idx" ON public.notifications ("user_id", "dedupe_key");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='booking_messages' AND column_name='booking_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='booking_messages' AND column_name='created_at') THEN
    CREATE INDEX IF NOT EXISTS "booking_messages_booking_created_idx" ON public.booking_messages ("booking_id", "created_at");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='booking_messages' AND column_name='recipient_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='booking_messages' AND column_name='read_at') THEN
    CREATE INDEX IF NOT EXISTS "booking_messages_recipient_unread_idx" ON public.booking_messages ("recipient_id", "read_at");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listing_comments' AND column_name='listing_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listing_comments' AND column_name='created_at') THEN
    CREATE INDEX IF NOT EXISTS "listing_comments_listing_created_idx" ON public.listing_comments ("listing_id", "created_at");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listing_comments' AND column_name='author_id') THEN
    CREATE INDEX IF NOT EXISTS "listing_comments_author_idx" ON public.listing_comments ("author_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='audit_logs' AND column_name='entity_type')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='audit_logs' AND column_name='entity_id') THEN
    CREATE INDEX IF NOT EXISTS "audit_logs_entity_idx" ON public.audit_logs ("entity_type", "entity_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='audit_logs' AND column_name='actor_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='audit_logs' AND column_name='created_at') THEN
    CREATE INDEX IF NOT EXISTS "audit_logs_actor_created_idx" ON public.audit_logs ("actor_id", "created_at");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='refund_requests' AND column_name='booking_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='refund_requests' AND column_name='created_at') THEN
    CREATE INDEX IF NOT EXISTS "refund_requests_booking_idx" ON public.refund_requests ("booking_id", "created_at");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='refund_requests' AND column_name='requested_by')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='refund_requests' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "refund_requests_requester_idx" ON public.refund_requests ("requested_by", "status");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='refund_requests' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "refund_requests_pending_status_idx" ON public.refund_requests ("status") WHERE status = 'Pending';
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='escrow_ledger' AND column_name='booking_id') THEN
    CREATE INDEX IF NOT EXISTS "escrow_ledger_booking_idx" ON public.escrow_ledger ("booking_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='escrow_ledger' AND column_name='vendor_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='escrow_ledger' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "escrow_ledger_vendor_status_idx" ON public.escrow_ledger ("vendor_id", "status");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payout_requests' AND column_name='owner_id') THEN
    CREATE INDEX IF NOT EXISTS "payout_requests_owner_id_idx" ON public.payout_requests ("owner_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payout_requests' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "payout_requests_status_idx" ON public.payout_requests ("status");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='invoices' AND column_name='booking_id') THEN
    CREATE INDEX IF NOT EXISTS "invoices_booking_id_idx" ON public.invoices ("booking_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='disputes' AND column_name='booking_id') THEN
    CREATE INDEX IF NOT EXISTS "disputes_booking_id_idx" ON public.disputes ("booking_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='disputes' AND column_name='opened_by') THEN
    CREATE INDEX IF NOT EXISTS "disputes_opened_by_idx" ON public.disputes ("opened_by");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='support_tickets' AND column_name='user_id') THEN
    CREATE INDEX IF NOT EXISTS "support_tickets_user_id_idx" ON public.support_tickets ("user_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='support_tickets' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "support_tickets_status_idx" ON public.support_tickets ("status");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='translations' AND column_name='listing_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='translations' AND column_name='language')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='translations' AND column_name='field') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "translation_listing_language_field_idx" ON public.translations ("listing_id", "language", "field");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='translations' AND column_name='listing_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='translations' AND column_name='language') THEN
    CREATE INDEX IF NOT EXISTS "translation_listing_language_idx" ON public.translations ("listing_id", "language");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='vendor_profiles' AND column_name='user_id') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "vendor_profiles_user_id_unique_idx" ON public.vendor_profiles ("user_id");
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='partner_applications' AND column_name='status') THEN
    CREATE INDEX IF NOT EXISTS "partner_applications_pending_status_idx" ON public.partner_applications ("status") WHERE status = 'pending';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5) CHECK / FK CONSTRAINTS (guarded; VALIDATE only after orphan preflight = 0)
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_rating_check') THEN
    ALTER TABLE public.reviews ADD CONSTRAINT "reviews_rating_check" CHECK ("rating" >= 1 AND "rating" <= 5);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_scores_check') THEN
    ALTER TABLE public.reviews ADD CONSTRAINT "reviews_scores_check" CHECK (
      ("cleanliness_score" IS NULL OR ("cleanliness_score" >= 1 AND "cleanliness_score" <= 5))
      AND ("location_score" IS NULL OR ("location_score" >= 1 AND "location_score" <= 5))
      AND ("value_score" IS NULL OR ("value_score" >= 1 AND "value_score" <= 5))
      AND ("communication_score" IS NULL OR ("communication_score" >= 1 AND "communication_score" <= 5))
      AND ("accuracy_score" IS NULL OR ("accuracy_score" >= 1 AND "accuracy_score" <= 5))
    );
  END IF;
END $$;

-- Vendor profile -> users (safe if table is new/empty or already consistent)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='vendor_profiles' AND column_name='user_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='id')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vendor_profiles_user_id_users_id_fk') THEN
    ALTER TABLE public.vendor_profiles
      ADD CONSTRAINT "vendor_profiles_user_id_users_id_fk"
      FOREIGN KEY ("user_id") REFERENCES public.users("id") ON DELETE cascade ON UPDATE cascade;
  END IF;
END $$;

-- Core FKs from migration 0022. Added as NOT VALID so this script never fails on existing rows.
-- After running orphan preflight checks (must all be 0), VALIDATE manually in a separate step.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='owner_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='id')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'listings_owner_id_users_id_fk') THEN
    ALTER TABLE public.listings
      ADD CONSTRAINT "listings_owner_id_users_id_fk"
      FOREIGN KEY ("owner_id") REFERENCES public.users("id") ON DELETE restrict ON UPDATE no action NOT VALID;
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='favorites' AND column_name='user_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='id')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'favorites_user_id_users_id_fk') THEN
    ALTER TABLE public.favorites
      ADD CONSTRAINT "favorites_user_id_users_id_fk"
      FOREIGN KEY ("user_id") REFERENCES public.users("id") ON DELETE cascade ON UPDATE no action NOT VALID;
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='favorites' AND column_name='listing_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='listings' AND column_name='listing_id')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'favorites_listing_id_listings_listing_id_fk') THEN
    ALTER TABLE public.favorites
      ADD CONSTRAINT "favorites_listing_id_listings_listing_id_fk"
      FOREIGN KEY ("listing_id") REFERENCES public.listings("listing_id") ON DELETE cascade ON UPDATE no action NOT VALID;
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='reviews' AND column_name='booking_id')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bookings' AND column_name='booking_id')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_booking_id_bookings_booking_id_fk') THEN
    ALTER TABLE public.reviews
      ADD CONSTRAINT "reviews_booking_id_bookings_booking_id_fk"
      FOREIGN KEY ("booking_id") REFERENCES public.bookings("booking_id") ON DELETE cascade ON UPDATE no action NOT VALID;
  END IF;
END $$;

-- OPTIONAL (run separately ONLY after orphan preflight queries return 0 for all four):
-- ALTER TABLE public.listings VALIDATE CONSTRAINT "listings_owner_id_users_id_fk";
-- ALTER TABLE public.favorites VALIDATE CONSTRAINT "favorites_user_id_users_id_fk";
-- ALTER TABLE public.favorites VALIDATE CONSTRAINT "favorites_listing_id_listings_listing_id_fk";
-- ALTER TABLE public.reviews VALIDATE CONSTRAINT "reviews_booking_id_bookings_booking_id_fk";

COMMIT;

-- ---------------------------------------------------------------------------
-- POST-RUN (manual)
-- ---------------------------------------------------------------------------
-- 1) Re-run the read-only column checks and /api/trpc/listings.list.
-- 2) Reconcile Drizzle migration ledger/baseline for this DB so future
--    `drizzle-kit migrate` does not replay conflicting migrations.
-- 3) Do NOT run this script against an unconfirmed DB.

