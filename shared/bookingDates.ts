/**
 * Booking date rules, enforced on the server.
 *
 * The checkout form checked all of this in the browser, which meant the server
 * accepted anything a client sent: a start date eleven months in the past, a
 * full year for a car the agency never agreed to hold, or a range that ends
 * before it starts. Each case now has its own answer so the checkout can show
 * the sentence that matches the mistake.
 */

/** The longest range a single booking may cover, in days. */
export const MAX_BOOKING_RANGE_DAYS = 90;

export type BookingDateProblem = "invalid" | "past" | "order" | "too_long";

export type BookingDateResult =
  | { ok: true; start: Date; end: Date; days: number }
  | { ok: false; problem: BookingDateProblem };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight UTC of the day `now` falls in: "today" for a date-only comparison. */
function startOfUtcDay(value: Date): number {
  return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
}

export function validateBookingDates(
  startValue: string,
  endValue: string,
  now: Date = new Date(),
): BookingDateResult {
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { ok: false, problem: "invalid" };
  }
  if (startOfUtcDay(start) < startOfUtcDay(now)) {
    return { ok: false, problem: "past" };
  }
  if (end <= start) {
    return { ok: false, problem: "order" };
  }
  const days = Math.ceil((end.getTime() - start.getTime()) / DAY_MS);
  if (days > MAX_BOOKING_RANGE_DAYS) {
    return { ok: false, problem: "too_long" };
  }
  return { ok: true, start, end, days };
}

/** The message the checkout shows for each problem, in the site's own Arabic. */
export function bookingDateMessage(problem: BookingDateProblem): string {
  switch (problem) {
    case "past":
      return "تاريخ البداية لا يمكن أن يكون في الماضي.";
    case "order":
      return "تاريخ النهاية يجب أن يكون بعد تاريخ البداية.";
    case "too_long":
      return `أقصى مدة للحجز ${MAX_BOOKING_RANGE_DAYS} يوماً. للحجز الأطول تواصل مع الوكالة.`;
    case "invalid":
    default:
      return "تواريخ الحجز غير صالحة.";
  }
}
