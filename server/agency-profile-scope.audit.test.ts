import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC_AGENCY_ROLES, hasPublicAgencyProfile } from "./agency-profile-roles";

/**
 * A renter's name sat on a public route keyed by a guessable id.
 *
 * `agency.publicProfile` selected the user by id alone, so /agency/5299 answered
 * with a renter's name and city. Admin approval stops an unverified listing
 * publishing; it says nothing about a name on a public page. The fix is the
 * query, not the client: a renter id must answer exactly what an unknown id
 * answers.
 */

const root = join(import.meta.dirname, "..");
const routers = readFileSync(join(root, "server/routers.ts"), "utf8");

describe("the public agency profile", () => {
  it("selects only an agency account", () => {
    const start = routers.indexOf("publicProfile: publicProcedure");
    const block = routers.slice(start, routers.indexOf("      }),", start));
    expect(block).toContain("inArray(users.role, PUBLIC_AGENCY_ROLES)");
    // The old shape: a user looked up by id alone.
    expect(block).not.toMatch(/\.from\(users\)\s*\.where\(eq\(users\.id, input\.id\)\)/);
    expect(block).toContain("if (!owner) return null;");
  });

  it("treats a renter and a stranger the same", () => {
    expect(hasPublicAgencyProfile("renter")).toBe(false);
    expect(hasPublicAgencyProfile("user")).toBe(false);
    expect(hasPublicAgencyProfile("admin")).toBe(false);
    expect(hasPublicAgencyProfile(null)).toBe(false);
    expect(hasPublicAgencyProfile(undefined)).toBe(false);
  });

  it("keeps an agency with no approved listing a profile", () => {
    // Who is an agency is a role question; whether an agency with no published
    // listing should have a public page is the owner's call, so nothing here
    // depends on listings.
    for (const role of PUBLIC_AGENCY_ROLES) expect(hasPublicAgencyProfile(role)).toBe(true);
    expect(PUBLIC_AGENCY_ROLES).toEqual(["owner", "partner"]);
  });

  it("leaves the agency dashboard's own reads alone", () => {
    // The dashboard reads its own profile through a protected procedure; this
    // guard is about the public route only.
    const dashboard = routers.slice(routers.indexOf("agency: router({"));
    expect(dashboard).toContain("settings: partnerProcedure");
    expect(dashboard).toContain("statusSummary: partnerProcedure");
  });
});
