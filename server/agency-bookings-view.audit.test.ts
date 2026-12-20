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

/**
 * The agency's side of cancelling a confirmed booking.
 *
 * The first attempt at this put the button in the owner-tier table, which a
 * self-registered agency never renders — and even there it would have been
 * refused, because `cancelByPartner` sat behind the owner tier and a `partner`
 * is deliberately excluded from it. So there are two things to hold: the button
 * lives on the screen the agency actually sees, and the procedure it calls is
 * reachable by that agency without widening the owner tier.
 */
describe("agency cancellation of a confirmed booking", () => {
  const routers = read("server/routers.ts");
  const panel = read("client/src/components/AgencyBookingsPanel.tsx");

  it("puts the cancel on the partner tier so a self-registered agency can reach it", () => {
    expect(routers).toMatch(/cancelByPartner: partnerProcedure/);
    // Widening the owner tier instead would hand renter PII to any partner.
    expect(routers).not.toMatch(/cancelByPartner: ownerProcedure/);
  });

  it("keeps the procedure scoped to the caller's own listing", () => {
    const start = routers.indexOf("cancelByPartner: partnerProcedure");
    const block = routers.slice(start, start + 2200);
    expect(block).toContain("listing.ownerId !== ctx.user!.id");
    expect(block).toContain('canCancelBooking(row, "partner")');
    expect(block).toContain("cancelBookingWithSideEffects(");
  });

  it("renders the control in the agency's own panel, wired to that endpoint", () => {
    expect(panel).toContain("trpc.bookings.cancelByPartner.useMutation");
    // Only a confirmed booking can be cancelled, and the button is inside the
    // agency list the partner actually sees.
    const confirmed = panel.slice(panel.indexOf('row.status === "Confirmed"'));
    expect(confirmed).toContain("setCancelTarget(row.id)");
    expect(confirmed).toContain("copy.cancelBooking");
    // The press opens the panel's own dialog, and the dialog fires the mutation.
    // The dialog fires the mutation with the reason: a started rental is a
    // no-show, and the server refuses it unless it is named as one.
    expect(panel).toContain("cancel.mutate({ bookingId, reason })");
  });

  it("asks in a dialog before cancelling and says what happened afterwards", () => {
    // A native confirm is dismissed without a word in the browsers the site is
    // opened from — which is how the live press looked dead — so the question
    // has to be one the page renders itself.
    expect(panel).not.toContain("window.confirm(");
    expect(panel).toContain("<AlertDialog");
    expect(panel).toContain("{copy.cancelDialogConfirm}");
    expect(panel).toContain("toast.success(copy.cancelDone)");
    expect(panel).toContain("toast.error(error.message || copy.cancelRefused)");
  });

  it("says in all three languages that the renter is told", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const copy = AGENCY_BOOKINGS_COPY[language];
      expect(copy.cancelBooking.trim().length, language).toBeGreaterThan(0);
      expect(copy.cancelConfirm.trim().length, language).toBeGreaterThan(0);
      expect(copy.cancelDone.trim().length, language).toBeGreaterThan(0);
      expect(copy.cancelRefused.trim().length, language).toBeGreaterThan(0);
      expect(copy.cancelling.trim().length, language).toBeGreaterThan(0);
    }
  });
});

/**
 * Two things the live press exposed on 19 Dec: the agency button stayed on a
 * rental that had already begun, and the cancellation notice reached the renter
 * in two languages while the accept notice speaks three.
 */
describe("the agency button asks the rule, not the status", () => {
  const panel = read("client/src/components/AgencyBookingsPanel.tsx");

  it("replaces the control with the reason when the shared rule refuses", () => {
    const at = panel.indexOf('canCancelBooking({ status: row.status, startDate: row.startDate }, "partner")');
    expect(at).toBeGreaterThan(-1);
    // The rule guards the button that actually cancels, not some other branch.
    expect(panel.slice(at, at + 700)).toContain("setCancelTarget(row.id)");
    expect(panel.slice(at, at + 160)).toContain(".allowed");
    // Refused by the rule: the row says who to ask, instead of showing nothing.
    expect(panel.slice(at, at + 700)).toContain("copy.cancelClosed");
  });

  it("asks with the agency clock, which is the start day", () => {
    // Not the renter's clock: an agency must still be able to free a car on the
    // morning the rental begins, which is when a no-show shows up.
    const rule = read("shared/bookingCancellation.ts");
    // The agency clock is the start day: from that morning the car is standing
    // there, and a customer who does not come is a no-show (Kamal, 19 December).
    expect(rule).toContain('return { allowed: true, reason: "no_show" };');
    expect(rule).toContain('if (start <= now) return { allowed: false, reason: "started" };');
  });
});

describe("the cancellation notice speaks three languages", () => {
  const routers = read("server/routers.ts");

  it("carries Arabic, French and English in the title and the body", () => {
    const start = routers.indexOf("async function cancelBookingWithSideEffects");
    const block = routers.slice(start, start + 4200);
    expect(block).toContain("تم إلغاء حجز / Réservation annulée / Booking cancelled");
    expect(block).toContain("a été annulée");
    expect(block).toContain("was cancelled");
  });

  it("matches the shape the accept notification already uses", () => {
    const start = routers.indexOf("async function cancelBookingWithSideEffects");
    const block = routers.slice(start, start + 4200);
    expect(block).toContain('.join("\\n")');
  });
});
