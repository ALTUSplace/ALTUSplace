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

export type CancelDecision = { allowed: true } | { allowed: false; reason: "status" | "started" };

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
  // Once the rental has begun, cancelling is a refund decision, not a self-service
  // one: it goes through support so nobody loses money to a stray click.
  const startedFor = side === "renter" ? start <= now : start < startOfDay(now);
  if (startedFor) return { allowed: false, reason: "started" };
  return { allowed: true };
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}
