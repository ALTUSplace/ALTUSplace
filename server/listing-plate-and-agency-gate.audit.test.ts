import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PLATE_REQUIRED_MESSAGE, plateIsMissing, requiresPlate } from "./listingPlate";

/**
 * Two decisions Kamal made on 20 December.
 *
 * 1. A car listing must carry a plate: the rental contract names the vehicle by
 *    plate. Existing listings keep working and are asked for it on their next
 *    edit, so the rule is enforced at save, not as a migration.
 * 2. A public agency page needs at least one approved, published listing, in
 *    addition to the role check. An agency with nothing published answers
 *    exactly like a renter: null.
 */

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const routers = read("server/routers.ts");

describe("the plate is required for a car", () => {
  it("decides by category, and only a car needs one", () => {
    expect(requiresPlate("car")).toBe(true);
    expect(requiresPlate("CAR")).toBe(true);
    expect(requiresPlate("property")).toBe(false);
    expect(requiresPlate(null)).toBe(false);
    expect(plateIsMissing("car", "")).toBe(true);
    expect(plateIsMissing("car", "   ")).toBe(true);
    expect(plateIsMissing("car", null)).toBe(true);
    expect(plateIsMissing("car", "12345-A-6")).toBe(false);
    expect(plateIsMissing("property", null)).toBe(false);
  });

  it("refuses it on both create paths", () => {
    const occurrences = routers.split("plateIsMissing(").length - 1;
    // partner create, admin create, and the update path.
    expect(occurrences).toBeGreaterThanOrEqual(3);
    expect(routers).toContain("message: PLATE_REQUIRED_MESSAGE");
  });

  it("asks an existing car for its plate on the next edit, without losing one it has", () => {
    // The update check falls back to the stored plate, so a form that omits the
    // field cannot wipe it and cannot fail a listing that already has one.
    expect(routers).toContain("fields.plateNumber ?? owned[0].plateNumber");
    expect(routers).toContain("category: listings.category, plateNumber: listings.plateNumber");
  });

  it("refuses an empty plate in the agency form before the request", () => {
    const form = read("client/src/pages/AgencyDashboard.tsx");
    expect(form).toContain("if (!carForm.plate.trim())");
    expect(form).toContain("رقم لوحة الترقيم");
    expect(form).not.toContain("plateNumber: carForm.plate.trim() || null");
  });
});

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
