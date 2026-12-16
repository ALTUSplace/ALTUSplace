import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { PUBLIC_LISTING_STATUSES as SERVER_PUBLIC_STATUSES } from "./constants/listingStatuses";
import { PUBLIC_LISTING_STATUSES, publicationLabel, publicationState } from "../client/src/lib/listingPublication";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

/**
 * Two rules, both learned from the same live defect (2026-12-16):
 *
 *   1. A listing a registered agency creates is published immediately, and an
 *      edit never changes its publication state.
 *   2. No status may render as «متاحة» unless the public catalogue would show
 *      it. The dashboard used to fall back to "Available" for any status it did
 *      not recognise, so a listing waiting in the moderation queue was presented
 *      to its owner as live while /search hid it.
 */
describe("listing publication contracts", () => {
  it("publishes a listing on create instead of queueing it", () => {
    const routers = read("server/routers.ts");
    // The partner create path is the one whose input carries confirmationMode;
    // the admin create path (status: status ?? 'Published') comes earlier in the file.
    const createStart = routers.indexOf("confirmationMode: input.confirmationMode,");
    const createBlock = routers.slice(createStart, routers.indexOf("returning({ insertId: listings.id })", createStart));
    expect(createStart).toBeGreaterThan(0);
    // Published on create once the address is confirmed; a draft before that.
    expect(createBlock).toContain('status: ctx.user!.emailVerifiedAt ? "Available" : "Pending"');
  });

  it("never changes a listing's status on edit", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain("const nextStatus = owned[0].status;");
    expect(routers).not.toContain('owned[0].status === "Rejected" ? "Rejected"');
    expect(routers).not.toContain(': owned[0].status === "Pending" ? "Pending"');
  });

  it("keeps a hidden listing hidden: only an explicit resubmission returns it to review", () => {
    const routers = read("server/routers.ts");
    const resubmit = routers.slice(routers.indexOf("resubmitRejected: partnerProcedure"));
    expect(resubmit.slice(0, 3000)).toContain('status: "Pending"');
    expect(resubmit.slice(0, 3000)).toContain('owned[0].status !== "Rejected"');
  });

  it("agrees with the server on which statuses are public", () => {
    expect([...PUBLIC_LISTING_STATUSES]).toEqual([...SERVER_PUBLIC_STATUSES]);
  });

  it("never calls a non-public status available", () => {
    expect(publicationState("Available")).toBe("public");
    expect(publicationState("Published")).toBe("public");
    expect(publicationState("Approved")).toBe("public");
    expect(publicationState("Pending")).toBe("pending");
    expect(publicationState("Draft")).toBe("pending");
    expect(publicationState("")).toBe("pending");
    expect(publicationState(null)).toBe("pending");
    expect(publicationState("Rejected")).toBe("hidden");
    expect(publicationState("Suspended")).toBe("hidden");
    expect(publicationLabel.pending).not.toContain("متاح");
    expect(publicationLabel.hidden).not.toContain("متاح");
  });

  it("renders the publication state in the agency dashboard instead of a bare availability badge", () => {
    const dashboard = read("client/src/pages/AgencyDashboard.tsx");
    expect(dashboard).toContain("publicationState(car.status)");
    expect(dashboard).toContain("publicationState(property.status)");
    expect(dashboard).toContain("publicationLabel.pending");
    expect(dashboard).toContain("publicationLabel.hidden");
    expect(dashboard).toContain("/car/${car.id}");
    expect(dashboard).toContain("/property/${property.id}");
  });
});
