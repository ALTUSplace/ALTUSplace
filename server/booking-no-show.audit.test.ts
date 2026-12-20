import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { canCancelBooking } from "@shared/bookingCancellation";

/**
 * A no-show is a booking the customer never collected.
 *
 * Kamal, 19 December: «إلا مجاش الزبون الوكالة تلغي الحجز» - the agency cancels it
 * from its dashboard, with a reason that says the customer did not come, and the
 * customer sees it cancelled by the agency rather than by themselves.
 *
 * What existed before: `cancelByPartner` refused from the start day onward, so a
 * started rental nobody collected stayed Confirmed for ever and kept its dates
 * blocked; `bookings` stored no actor and no reason, so the renter's card could
 * not tell an agency cancellation from their own. No money is involved anywhere
 * in this: no fee, no penalty, no refund rule.
 */
const read = (relative: string) => readFileSync(resolve(import.meta.dirname, "..", relative), "utf8");
const now = new Date("2026-12-19T12:00:00.000Z");

describe("the rule lets the agency close a rental nobody collected", () => {
  it("allows it once the rental has begun", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T08:00:00Z" }, "partner", now)).toEqual({ allowed: true, reason: "no_show" });
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-10T08:00:00Z" }, "partner", now)).toEqual({ allowed: true, reason: "no_show" });
  });

  it("still calls a cancellation before the start an agency cancellation", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-25T08:00:00Z" }, "partner", now)).toEqual({ allowed: true, reason: "agency" });
  });

  it("does not open the renter's door at the same time", () => {
    expect(canCancelBooking({ status: "Confirmed", startDate: "2026-12-19T08:00:00Z" }, "renter", now)).toEqual({ allowed: false, reason: "started" });
  });
});

describe("the row records who cancelled and why", () => {
  it("has both columns", () => {
    const schema = read("drizzle/schema.ts");
    expect(schema).toContain('cancelledBy: varchar("cancelled_by", { length: 16 })');
    expect(schema).toContain('cancellationReason: varchar("cancellation_reason", { length: 32 })');
  });

  it("adds them with an additive migration", () => {
    const migration = read("drizzle/0028_booking_cancellation_actor.sql");
    expect(migration).toContain('ADD COLUMN "cancelled_by" varchar(16)');
    expect(migration).toContain('ADD COLUMN "cancellation_reason" varchar(32)');
    expect(migration).not.toContain("NOT NULL");
  });

  it("writes them on the cancellation itself", () => {
    const routers = read("server/routers.ts");
    const block = routers.slice(routers.indexOf("async function cancelBookingWithSideEffects"), routers.indexOf("async function cancelBookingWithSideEffects") + 3000);
    expect(block).toContain("cancelledBy:");
    expect(block).toContain("cancellationReason: reason");
  });
});

describe("a no-show has to be named as one", () => {
  const routers = read("server/routers.ts");
  const block = routers.slice(routers.indexOf("cancelByPartner: partnerProcedure"), routers.indexOf("cancelByPartner: partnerProcedure") + 2500);

  it("asks for the reason on the input", () => {
    expect(block).toContain('reason: z.enum(["agency", "no_show"]).optional()');
  });

  it("refuses a started rental that is not confirmed as a no-show", () => {
    expect(block).toContain('decision.reason === "no_show" && input.reason !== "no_show"');
    expect(block).toContain('code: "PRECONDITION_FAILED"');
  });

  it("tells the customer why, in three languages", () => {
    expect(routers).toContain("الزبون ما جاش يستلم السيارة");
    expect(routers).toContain("le véhicule n'a pas été retiré");
    expect(routers).toContain("the vehicle was not collected");
  });

  it("takes no money: no fee, no penalty, no refund", () => {
    for (const word of ["penalty", "refund", "fee"]) {
      expect(block.toLowerCase()).not.toContain(word);
    }
  });
});

describe("both sides can see what happened", () => {
  it("the agency button offers the no-show case, in three languages", () => {
    const panel = read("client/src/components/AgencyBookingsPanel.tsx");
    expect(panel).toContain('decision.reason === "no_show" ? copy.cancelNoShow');
    expect(panel).toContain('reason = noShowTarget ? "no_show" as const : "agency" as const');
    const copy = read("client/src/lib/agencyBookingsCopy.ts");
    expect((copy.match(/cancelNoShow:/g) ?? []).length).toBe(4); // type + ar + fr + en
  });

  it("the renter's card says the agency cancelled because the car was not collected", () => {
    const myBookings = read("client/src/pages/MyBookings.tsx");
    expect(myBookings).toContain('booking.cancellationReason === "no_show"');
    expect(myBookings).toContain("copy.cancelledByAgency");
    const copy = read("client/src/lib/myBookingsCopy.ts");
    expect((copy.match(/cancelledNoShow:/g) ?? []).length).toBe(4);
  });
});
