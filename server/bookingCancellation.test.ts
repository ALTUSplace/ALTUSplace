import { describe, expect, it } from "vitest";
import { canCancelBooking } from "@shared/bookingCancellation";

const now = new Date("2026-12-19T12:00:00.000Z");

describe("canCancelBooking", () => {
  it("lets a renter cancel a booking that has not started", () => {
    expect(canCancelBooking({ status: "Pending", startDate: "2026-12-25T00:00:00Z" }, "renter", now)).toEqual({ allowed: true, reason: "renter" });
  });

  it("refuses the renter once the rental has started", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-18T00:00:00Z" }, "renter", now)).toEqual({ allowed: false, reason: "started" });
  });

  it("lets an agency cancel a confirmed booking that has not started", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-25T00:00:00Z" }, "partner", now)).toEqual({ allowed: true, reason: "agency" });
  });

  it("lets the agency close a rental the customer never collected", () => {
    // Kamal, 19 December: «إلا مجاش الزبون الوكالة تلغي الحجز». A started rental
    // that nobody collected used to stay Confirmed for ever and keep its dates
    // blocked, because the agency's window closed at the start day.
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-18T00:00:00Z" }, "partner", now)).toEqual({ allowed: true, reason: "no_show" });
  });

  it("switches to a no-show at the start instant, not before it", () => {
    // A car due at 18:00 is still an agency cancellation at noon; a booking that
    // began at 08:00 has a customer who is not there, and that is a no-show.
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T18:00:00Z" }, "partner", now)).toEqual({ allowed: true, reason: "agency" });
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T08:00:00Z" }, "partner", now)).toEqual({ allowed: true, reason: "no_show" });
    // The renter's own door closes at the same instant.
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T08:00:00Z" }, "renter", now)).toEqual({ allowed: false, reason: "started" });
  });

  it("refuses a booking that is already cancelled or completed", () => {
    for (const status of ["Cancelled", "Completed"]) {
      expect(canCancelBooking({ status, startDate: "2026-12-25T00:00:00Z" }, "renter", now)).toEqual({ allowed: false, reason: "status" });
      expect(canCancelBooking({ status, startDate: "2026-12-25T00:00:00Z" }, "partner", now)).toEqual({ allowed: false, reason: "status" });
    }
  });

  it("refuses an unparseable start date rather than allowing it", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "not a date" }, "renter", now)).toEqual({ allowed: false, reason: "status" });
  });
});
