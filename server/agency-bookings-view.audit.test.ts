import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AGENCY_BOOKINGS_COPY } from "../client/src/lib/agencyBookingsCopy";

const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

/**
 * A booking reached the agency on 18 Dec (#4, listing 30, 1,250 MAD) and no
 * agency screen could open or answer it. This is the guard for the screen that
 * fixes that: a partner-scoped list and answer, no renter documents or contact
 * details on either, and the owner tier untouched.
 */
describe("agency bookings view", () => {
  const routers = read("server/routers.ts");
  const panel = read("client/src/components/AgencyBookingsPanel.tsx");
  const dashboard = read("client/src/pages/AgencyDashboard.tsx");

  it("adds partner-scoped procedures without widening the owner tier", () => {
    expect(routers).toMatch(/agencyList: partnerProcedure/);
    expect(routers).toMatch(/agencyAnswer: partnerProcedure/);
    expect(routers).toMatch(/ownerUpdateStatus: ownerProcedure/);
    expect(routers).toMatch(/ownerList: ownerProcedure/);
  });

  it("scopes the agency list to the caller's own listings", () => {
    const start = routers.indexOf("agencyList: partnerProcedure");
    const block = routers.slice(start, start + 1400);
    expect(block).toContain("eq(listings.ownerId, ctx.user!.id)");
  });

  it("never returns renter documents, email or phone to the agency", () => {
    const start = routers.indexOf("agencyList: partnerProcedure");
    const block = routers.slice(start, routers.indexOf("agencyAnswer: partnerProcedure"));
    for (const forbidden of ["drivingLicenseKey", "identityDocumentKey", "renterEmail", "renterPhone", "whatsappPhone"]) {
      expect(block).not.toContain(forbidden);
    }
  });

  it("answers through the same code path as the owner tier", () => {
    expect(routers).toContain("answerBookingAsAgency(ctx.user!, input)");
    expect((routers.match(/answerBookingAsAgency\(ctx\.user!, input\)/g) ?? []).length).toBe(2);
  });

  it("renders the requests tab for a partner", () => {
    expect(dashboard).toContain('<TabsTrigger value="requests">');
    expect(dashboard).toContain("<AgencyBookingsPanel />");
    expect(panel).toContain("trpc.bookings.agencyList.useQuery");
    expect(panel).toContain("trpc.bookings.agencyAnswer.useMutation");
  });

  it("carries complete copy in all three languages", () => {
    const keys = Object.keys(AGENCY_BOOKINGS_COPY.ar).sort();
    for (const language of ["fr", "en"] as const) {
      expect(Object.keys(AGENCY_BOOKINGS_COPY[language]).sort()).toEqual(keys);
      for (const [key, value] of Object.entries(AGENCY_BOOKINGS_COPY[language])) {
        expect(String(value).trim().length, `${language}.${key} is empty`).toBeGreaterThan(0);
      }
    }
  });
});
