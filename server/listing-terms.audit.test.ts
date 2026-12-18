import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Phase-1 trust work: per-listing rental terms.
 *
 * These are string-level guards on purpose. The point of the feature is that a
 * customer never meets an empty or invented terms block, which depends on three
 * files agreeing: the Drizzle schema (defaults), the journaled migration that
 * actually puts the columns in the database, and the server path that confirms a
 * booking instantly when the listing says so.
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

const TERM_COLUMNS = [
  "deposit_amount",
  "franchise_amount",
  "mileage_policy",
  "mileage_km_per_day",
  "fuel_policy",
  "min_driver_age",
  "min_licence_years",
  "cancellation_policy",
  "confirmation_mode",
];

describe("listing rental terms", () => {
  it("declares every term NOT NULL with a default, so no listing renders a blank", () => {
    const schema = read("drizzle/schema.ts");
    const expected = [
      'depositAmount: integer("deposit_amount").default(5000).notNull()',
      'franchiseAmount: integer("franchise_amount").default(5000).notNull()',
      'mileagePolicy: varchar("mileage_policy", { length: 24 }).default("limited").notNull()',
      'mileageKmPerDay: integer("mileage_km_per_day").default(200).notNull()',
      'fuelPolicy: varchar("fuel_policy", { length: 24 }).default("full_to_full").notNull()',
      'minDriverAge: integer("min_driver_age").default(21).notNull()',
      'minLicenceYears: integer("min_licence_years").default(1).notNull()',
      'cancellationPolicy: varchar("cancellation_policy", { length: 24 }).default("flexible").notNull()',
      'confirmationMode: varchar("confirmation_mode", { length: 16 }).default("request").notNull()',
    ];
    for (const needle of expected) {
      expect(schema, needle).toContain(needle);
    }
  });

  it("ships the columns in a migration that is present in the journal", () => {
    const sql = read("drizzle/0024_listing_rental_terms.sql");
    const journal = JSON.parse(read("drizzle/meta/_journal.json")) as {
      entries: Array<{ tag: string }>;
    };
    expect(journal.entries.some((entry) => entry.tag === "0024_listing_rental_terms")).toBe(true);
    for (const column of TERM_COLUMNS) {
      expect(sql, column).toContain(`"${column}"`);
    }
    // NOT NULL with a default: existing rows are filled in the same statement,
    // so the live catalogue never shows a half-empty terms block.
    expect(sql.match(/DEFAULT .* NOT NULL/g)?.length).toBe(TERM_COLUMNS.length);
  });

  it("confirms instantly only when the listing asks for it, and stores that status", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain('const instantConfirmation = listing[0].confirmationMode === "instant";');
    expect(routers).toContain('status: instantConfirmation ? "Confirmed" : "Pending",');
  });

  it("states the price line the same way wherever it is quoted", () => {
    // 0 dirhams, no commission, no subscription, and the platform never holds
    // the money — the same sentence shape on every agency-facing and
    // customer-facing surface that quotes it.
    for (const path of [
      "client/src/pages/CarDetails.tsx",
      "client/src/pages/Checkout.tsx",
      "client/src/pages/AgencyProfile.tsx",
      // The partner page renders from its copy map, so the sentence lives there.
      "client/src/lib/partnerWithUsCopy.ts",
    ]) {
      const source = read(path);
      expect(source, path).toMatch(/0 درهم|0 dirham/);
      expect(source, path).toMatch(/بلا كوميسيون|aucune commission|no commission/);
      expect(source, path).toMatch(/بلا اشتراك|aucun abonnement|no subscription/);
    }
  });

  it("never publishes the agency contact number Kamal asked to keep private", () => {
    for (const path of [
      "client/src/pages/CarDetails.tsx",
      "client/src/pages/AgencyProfile.tsx",
      "client/src/pages/PartnerWithUs.tsx",
      "client/src/pages/Checkout.tsx",
    ]) {
      expect(read(path), path).not.toContain("754382654");
    }
  });
});
