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

  it("treats a booking starting later today as cancellable by the agency until the day begins", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T18:00:00Z" }, "partner", now)).toEqual({ allowed: true });
  });

  it("refuses an unparseable start date rather than allowing it", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "not a date" }, "renter", now)).toEqual({ allowed: false, reason: "status" });
  });
});
