/**
 * Availability must not be a way past review.
 *
 * `setFleetStatus` takes Available / Rented / Maintenance, and "Available" is a
 * public status, so an agency could flip a listing the team had not published
 * to Available and put it on the site with no review. The switch now only moves
 * listings that are already public, and this test keeps that rule in place.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const routers = readFileSync("server/routers.ts", "utf8");

describe("setFleetStatus refuses to publish an unpublished listing", () => {
  it("checks the current status before accepting Available", () => {
    const at = routers.indexOf("setFleetStatus: partnerProcedure");
    expect(at).toBeGreaterThan(-1);
    const body = routers.slice(at, at + 4000);
    expect(body).toMatch(/input\.status === "Available" && !isPublicStatus\(owned\[0\]\.status\)/);
  });

  it("says so in the three site languages", () => {
    const at = routers.indexOf('input.status === "Available" && !isPublicStatus(owned[0].status)');
    expect(at).toBeGreaterThan(-1);
    const message = routers.slice(at, at + 900);
    expect(message).toContain("قيد المراجعة");
    expect(message).toContain("en cours de vérification");
    expect(message).toContain("under review and cannot be made available");
  });
});
