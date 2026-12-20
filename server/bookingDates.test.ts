import { describe, expect, it } from "vitest";
import { MAX_BOOKING_RANGE_DAYS, bookingDateMessage, validateBookingDates } from "@shared/bookingDates";

const NOW = new Date("2026-12-20T09:00:00Z");

describe("booking date validation", () => {
  it("refuses a start date in the past", () => {
    const result = validateBookingDates("2026-01-10", "2026-01-12", NOW);
    expect(result).toEqual({ ok: false, problem: "past" });
    expect(bookingDateMessage("past")).toBe("تاريخ البداية لا يمكن أن يكون في الماضي.");
  });

  it("allows a booking that starts today", () => {
    const result = validateBookingDates("2026-12-20", "2026-12-22", NOW);
    expect(result.ok).toBe(true);
  });

  it("refuses a range that ends before it starts", () => {
    expect(validateBookingDates("2026-12-23", "2026-12-20", NOW)).toEqual({ ok: false, problem: "order" });
    expect(bookingDateMessage("order")).toBe("تاريخ النهاية يجب أن يكون بعد تاريخ البداية.");
  });

  it("refuses a same-day range", () => {
    expect(validateBookingDates("2026-12-20", "2026-12-20", NOW)).toEqual({ ok: false, problem: "order" });
  });

  it("refuses a range longer than the maximum", () => {
    const tooLong = validateBookingDates("2026-12-20", "2027-12-20", NOW);
    expect(tooLong).toEqual({ ok: false, problem: "too_long" });
    expect(bookingDateMessage("too_long")).toContain(String(MAX_BOOKING_RANGE_DAYS));
  });

  it("allows exactly the maximum", () => {
    const end = new Date(Date.UTC(2026, 11, 20) + MAX_BOOKING_RANGE_DAYS * 24 * 60 * 60 * 1000);
    const result = validateBookingDates("2026-12-20", end.toISOString(), NOW);
    expect(result.ok).toBe(true);
  });

  it("refuses text that is not a date", () => {
    expect(validateBookingDates("not-a-date", "2026-12-22", NOW)).toEqual({ ok: false, problem: "invalid" });
    expect(bookingDateMessage("invalid")).toBe("تواريخ الحجز غير صالحة.");
  });

  it("returns the parsed range and its length", () => {
    const result = validateBookingDates("2026-12-20", "2026-12-25", NOW);
    expect(result.ok && result.days).toBe(5);
  });
});
