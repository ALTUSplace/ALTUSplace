-- Who cancelled a booking, and why.
--
-- Kamal, 19 December: «إلا مجاش الزبون الوكالة تلغي الحجز» - when the customer
-- does not turn up, the agency cancels the booking and the customer sees it as
-- cancelled by the agency, not by themselves. Nothing stored that: `bookings` had
-- the status enum and nothing about who changed it, so the renter's card could
-- not tell an agency cancellation from their own, and a no-show could not be
-- named. No money is involved - there is no fee, penalty or refund rule here.
ALTER TABLE "bookings" ADD COLUMN "cancelled_by" varchar(16);--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "cancellation_reason" varchar(32);
