import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error - plain .mjs module without types
import { matchesAddColumn, matchesAddConstraint, splitStatements } from "./migrate.mjs";

/**
 * A migration the runner cannot recognise is a migration it cannot skip.
 *
 * 0022 writes `ALTER TABLE "listings"` and `ADD CONSTRAINT ...` on separate
 * lines. The old patterns demanded one space between them, so the existence
 * check never fired, the raw statement reached Postgres, and the deploy failed
 * on "constraint already exists" — which then blocked 0023, 0024 and everything
 * behind them. This test walks the real migration files, not a fixture.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("the runner recognises what it has to skip", () => {
  it("sees every ADD CONSTRAINT in 0022, including the multi-line ones", () => {
    const statements = splitStatements(read("drizzle/0022_add_core_fk_constraints.sql"));
    const constraints = statements.map(matchesAddConstraint).filter(Boolean);
    expect(constraints.length).toBe(4);
    expect(constraints.map((c: { name: string }) => c.name)).toEqual([
      "listings_owner_id_users_id_fkey",
      "favorites_user_id_users_id_fkey",
      "favorites_listing_id_listings_listing_id_fkey",
      "reviews_booking_id_bookings_booking_id_fkey",
    ]);
    for (const constraint of constraints) {
      expect(constraint.table).toBeTruthy();
    }
  });

  it("sees ADD COLUMN however the statement is broken across lines", () => {
    expect(matchesAddColumn('ALTER TABLE "listings" ADD COLUMN "deposit" integer')).toEqual({
      table: "listings",
      column: "deposit",
    });
    expect(matchesAddColumn('ALTER TABLE "listings"\n  ADD COLUMN "deposit" integer')).toEqual({
      table: "listings",
      column: "deposit",
    });
    expect(matchesAddColumn("ALTER TABLE listings ALTER COLUMN deposit DROP NOT NULL")).toBeNull();
  });

  it("does not claim a statement it cannot name", () => {
    expect(matchesAddConstraint("ALTER TABLE listings VALIDATE CONSTRAINT x")).toBeNull();
    expect(matchesAddConstraint("CREATE INDEX x ON listings (id)")).toBeNull();
  });

  it("sees the ADD COLUMN statements in 0024", () => {
    const statements = splitStatements(read("drizzle/0024_listing_rental_terms.sql"));
    const columns = statements.map(matchesAddColumn).filter(Boolean);
    expect(columns.length).toBeGreaterThan(0);
    for (const column of columns) expect(column.table).toBe("listings");
  });
});
