import { describe, expect, it } from "vitest";
import { canCancelBooking } from "@shared/bookingCancellation";

const now = new Date("2026-12-19T12:00:00.000Z");

describe("canCancelBooking", () => {
  it("lets a renter cancel a pending booking that has not started", () => {
    expect(canCancelBooking({ status: "Pending", startDate: "2026-12-25T00:00:00Z" }, "renter", now)).toEqual({ allowed: true });
  });

  it("lets an agency cancel a confirmed booking that has not started", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-25T00:00:00Z" }, "partner", now)).toEqual({ allowed: true });
  });

  it("refuses once the rental has started, on both sides", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-18T00:00:00Z" }, "renter", now)).toEqual({ allowed: false, reason: "started" });
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-18T00:00:00Z" }, "partner", now)).toEqual({ allowed: false, reason: "started" });
  });

  it("refuses a booking that is already cancelled or completed", () => {
    for (const status of ["Cancelled", "Completed"]) {
      expect(canCancelBooking({ status, startDate: "2026-12-25T00:00:00Z" }, "renter", now)).toEqual({ allowed: false, reason: "status" });
    }
  });

  it("treats the start DAY as the agency's window, not the start instant", () => {
    // Deliberate, and the owner's decision: an agency has to be able to free a
    // car on the morning of a no-show, so the agency clock is the start day
    // while the renter's is the start instant. On the start day the two sides
    // answer differently, and that is correct.
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T18:00:00Z" }, "partner", now)).toEqual({ allowed: true });
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T00:00:00Z" }, "partner", now)).toEqual({ allowed: true });
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T00:00:00Z" }, "renter", now)).toEqual({ allowed: false, reason: "started" });
  });

  it("refuses the agency from the day after the start date", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-18T00:00:00Z" }, "partner", now)).toEqual({ allowed: false, reason: "started" });
  });

  it("refuses an unparseable start date rather than allowing it", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "not a date" }, "renter", now)).toEqual({ allowed: false, reason: "status" });
  });
});
