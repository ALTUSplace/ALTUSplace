/**
 * The listing view that reaches the platform's own table.
 *
 * `trackEvent` from `@/lib/analytics` is GA4 and never inserts a row, so the
 * partner dashboard's «المشاهدات» was reading a table nothing wrote: on
 * 2026-12-20 `listing_analytics_events` held one row in five days, from the
 * WhatsApp handoff, and that handoff cannot fire for a listing with no agency
 * number. A real agency would have signed up to two permanent zeros.
 *
 * One view per page load. The ref is what makes that true: a re-render (a query
 * resolving, the language switching, a parent state change) cannot send a
 * second event, and nothing polls or retries.
 */
import { useEffect, useRef } from "react";

/** The event type `listings.trackEvent` already understands for a view. */
export const LISTING_VIEW_EVENT = "view" as const;

/** A real, positive listing id - the shape the procedure accepts. */
export function isTrackableListingId(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/**
 * Reports one view for a listing detail page. `ready` is the page's own
 * "the listing resolved" flag; `track` is the mutation call.
 */
export function useListingViewEvent(
  listingId: number | null | undefined,
  ready: boolean,
  track: (listingId: number) => void,
): void {
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current || !ready || !isTrackableListingId(listingId)) return;
    reported.current = true;
    track(listingId);
  }, [ready, listingId, track]);
}
