import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * A migration that runs against production must be additive.
 *
 * On 2026-12-19 the build itself applied migrations, so a staged deployment could
 * write the production schema before anyone promoted it; that step is gone and
 * `pnpm db:migrate:deploy` is now the only way in. What is left is the other half
 * of the same risk: a destructive migration breaks the deployment that is still
 * serving, and an alias rollback cannot undo DDL. Expand-and-contract is the rule
 * — add the new shape, move the code, then drop the old shape in a later release
 * once nothing reads it.
 *
 * The files below are history: they are applied, and editing them would be worse
 * than leaving them. Everything added from here is checked. Adding a name to the
 * list is a decision a reviewer can see, which is the point.
 */
const GRANDFATHERED = new Set([
  "0000_soft_skreet.sql",
  "0001_add_listing_latitude_longitude.sql",
  "0002_add_booking_add_ons.sql",
  "0003_add_payment_gateways.sql",
  "0004_add_moroccan_gateway_transactions.sql",
  "0005_add_booking_verification_documents.sql",
  "0006_add_listing_maintenance_status.sql",
  "0007_add_booking_airport_flight_fields.sql",
  "0008_add_listing_property_monthly_pricing.sql",
  "0009_add_owner_credentials.sql",
  "0010_youthful_professor_monster.sql",
  "0011_add_partner_role_and_agency_fields.sql",
  "0012_late_firestar.sql",
  "0013_add_partner_application_vehicles.sql",
  "0014_add_favorites.sql",
  "0015_add_reviews_constraints.sql",
  "0016_add_reviews_is_verified.sql",
  "0017_add_agency_whatsapp_number.sql",
  "0020_detailed_ratings.sql",
  "0021_vendor_profiles_and_listing_state.sql",
  "0022_add_core_fk_constraints.sql",
  "0023_modERATION_queue_indexes.sql",
  "0024_listing_rental_terms.sql",
  "0025_password_reset_tokens.sql"
]);

const DESTRUCTIVE = [
  { pattern: /\bdrop\s+table\b/i, why: "drops a table" },
  { pattern: /\bdrop\s+column\b/i, why: "drops a column" },
  { pattern: /\bdrop\s+constraint\b/i, why: "drops a constraint" },
  { pattern: /\btruncate\b/i, why: "empties a table" },
  { pattern: /\brename\s+(column|to|constraint)\b/i, why: "renames a column or constraint" },
  { pattern: /\balter\s+column\s+\S+\s+type\b/i, why: "changes a column type in place" },
  { pattern: /\badd\s+column\s+\S+\s+[^;]*\bnot\s+null\b(?![^;]*\bdefault\b)/i, why: "adds a NOT NULL column with no default" },
];

const MIGRATIONS = join(process.cwd(), "drizzle");
const files = readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql")).sort();

describe("migrations stay additive", () => {
  it("knows the history it is grandfathering", () => {
    for (const name of GRANDFATHERED) {
      expect(files, `${name} is grandfathered but no longer exists`).toContain(name);
    }
  });

  it("every new migration is additive", () => {
    const offenders = [];
    for (const name of files) {
      if (GRANDFATHERED.has(name)) continue;
      const sql = readFileSync(join(MIGRATIONS, name), "utf8")
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n");
      for (const { pattern, why } of DESTRUCTIVE) {
        if (pattern.test(sql)) offenders.push(`${name}: ${why}`);
      }
    }
    expect(offenders, "expand-and-contract: ship the new shape, move the code, drop the old shape later").toEqual([]);
  });
});
