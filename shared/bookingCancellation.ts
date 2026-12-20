/**
 * Who may cancel a booking, and when.
 *
 * A confirmed booking could not be cancelled by anyone before this: the only
 * status-changing procedure was the admin one, so a renter who needed to cancel
 * had to email, and an agency could not free its own car. The rules are the same
 * on both sides, so they live here and the two procedures ask this instead of
 * each carrying its own copy.
 */
export type CancelSide = "renter" | "partner";

export type CancellableBooking = {
  status: string;
  startDate: Date | string;
};

/**
 * Why a cancellation is happening. `no_show` is the agency closing a rental the
 * customer never collected; `agency` is the agency cancelling before the start.
 * The renter's own cancellation and the admin path carry their own reason.
 */
export type CancelReason = "renter" | "agency" | "no_show" | "admin";

export type CancelDecision =
  | { allowed: true; reason: CancelReason }
  | { allowed: false; reason: "status" | "started" };

/** Statuses a customer or an agency may cancel from. A completed rental is not one. */
const CANCELLABLE_STATUSES = new Set(["Pending", "Confirmed"]);

export function canCancelBooking(
  booking: CancellableBooking,
  side: CancelSide,
  now: Date = new Date(),
): CancelDecision {
  if (!CANCELLABLE_STATUSES.has(booking.status)) return { allowed: false, reason: "status" };
  const start = booking.startDate instanceof Date ? booking.startDate : new Date(booking.startDate);
  if (Number.isNaN(start.getTime())) return { allowed: false, reason: "status" };
  if (side === "renter") {
    // A renter cannot cancel a rental that has begun: that is a refund decision,
    // not a self-service one, so it goes through support.
    if (start <= now) return { allowed: false, reason: "started" };
    return { allowed: true, reason: "renter" };
  }
  // The agency may cancel at any point before the rental ends: before the start
  // it is an agency cancellation, and once the rental has begun it is the
  // no-show case - the customer never collected the car and the dates would
  // otherwise stay blocked for the whole rental. Kamal, 19 December.
  if (start <= now) return { allowed: true, reason: "no_show" };
  return { allowed: true, reason: "agency" };
}
