/**
 * Which listings the public catalogue actually shows, and what an agency should
 * be told about the ones it does not.
 *
 * WHY THIS EXISTS
 *   The agency dashboard used to label a listing «متاحة» whenever its fleet
 *   status was not recognised, because `toFleetStatus` fell back to "Available".
 *   A listing still sitting in the moderation queue was therefore presented to
 *   the agency as live while /search hid it. A label that lies is worse than a
 *   missing label: the agency plans bookings around inventory no customer can
 *   see, and finds out from a customer.
 *
 *   The catalogue's own rule lives on the server in
 *   server/constants/listingStatuses.ts. This mirrors it for the dashboard, and
 *   server/listing-publication.audit.test.ts fails if the two lists drift.
 */
export const PUBLIC_LISTING_STATUSES = ["Published", "Available", "Approved"] as const;

export type PublicationState = "public" | "pending" | "hidden";

/**
 * "public"  — a customer can open the listing.
 * "pending" — created but not visible; nobody has approved it yet.
 * "hidden"  — deliberately taken down (admin rejection or suspension).
 */
export function publicationState(status: string | null | undefined): PublicationState {
  const value = (status ?? "").trim();
  if ((PUBLIC_LISTING_STATUSES as readonly string[]).includes(value)) return "public";
  if (value === "Rejected" || value === "Suspended" || value === "Hidden") return "hidden";
  return "pending";
}

/** Shown in place of an availability badge when the listing is not public. */
export const publicationLabel: Record<Exclude<PublicationState, "public">, string> = {
  pending: "قيد المراجعة — غير منشورة",
  hidden: "موقوفة من الإدارة",
};
