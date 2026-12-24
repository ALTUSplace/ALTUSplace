import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A public agency page needs at least one approved, published listing, in
 * addition to the role check. An agency with nothing published answers exactly
 * like a renter: null.
 *
 * The plate rule that used to live in this file moved to
 * `server/listing-plate-optional.audit.test.ts` when Kamal made the plate
 * optional (24 December).
 */

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const routers = read("server/routers.ts");

describe("a public agency page needs a published listing", () => {
  it("answers null when the agency has none", () => {
    const start = routers.indexOf("publicProfile: publicProcedure");
    const block = routers.slice(start, routers.indexOf("      }),", start));
    expect(block).toContain("if (rows.length === 0) return null;");
    // The role check stays: the listing gate is in addition to it, not instead.
    expect(block).toContain("inArray(users.role, PUBLIC_AGENCY_ROLES)");
  });

  it("leaves the dashboard's own reads alone", () => {
    const agencyRouter = routers.slice(routers.indexOf("agency: router({"));
    expect(agencyRouter).toContain("settings: partnerProcedure");
    expect(agencyRouter).toContain("statusSummary: partnerProcedure");
  });
});
