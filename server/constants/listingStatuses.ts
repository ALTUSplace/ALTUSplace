/**
 * Single Source of Truth for publicly visible inventory filters.
 *
 * WHY THIS EXISTS
 *   Every customer-facing surface that exposes a listing (homepage, search,
 *   listing detail, booking guards, admin KPIs, sitemap, prerender) must agree
 *   on which `status` values count as "public". The same literal array used to
 *   be copy-pasted across `server/routers.ts` and had already drifted, so a
 *   future status change risked updating only one call site.
 *
 * WHERE THE LISTS LIVE NOW
 *   The lists moved to `shared/listingReview.ts` because the agency dashboard
 *   has to say, in Arabic, whether a listing is visible — and a client bundle
 *   must not import `drizzle/schema.ts` to find out. This module stays as the
 *   server-side entry point so every existing import keeps working, and it
 *   keeps one job that only the server can do: prove the shared union still
 *   matches the Postgres enum.
 */
import { listingStatusEnum } from "../../drizzle/schema";
import { LISTING_STATUSES, PUBLIC_LISTING_STATUSES, SEO_LISTING_STATUSES, type ListingStatus } from "../../shared/listingReview";

export {
  PUBLIC_LISTING_STATUSES,
  SEO_LISTING_STATUSES,
  describeListingStatus,
  formatDuration,
  hoursBetween,
  isPublicListingStatus,
  isReviewApprovedStatus,
  medianHours,
  reviewTimingSentence,
} from "../../shared/listingReview";
export type { ListingStatus, ListingStatusDescriptor, ListingReviewState } from "../../shared/listingReview";

type EnumStatus = (typeof listingStatusEnum.enumValues)[number];

type Assert<T extends true> = T;

/**
<<<<<<< ours
 * The set SEO output uses. It is deliberately the SAME array as the public
 * catalogue, not a narrower copy.
 *
 * It used to exclude "Approved", with a note calling that an open product
 * question. The answer, on 2026-12-18: what a visitor can see is what a crawler
 * must be able to see. A real agency's listing sitting in "Approved" was public
 * on the site and invisible to Google, which is a correctness bug, not a policy
 * choice. Demo inventory stays out of the sitemap by a separate filter
 * (isDemoSitemapRow), because that one IS a policy choice.
 */
export const SEO_LISTING_STATUSES: readonly ListingStatus[] = PUBLIC_LISTING_STATUSES;
=======
 * Compile-time proof that the shared union and the Drizzle enum are the same
 * set of values. If someone adds a status to the enum and forgets the shared
 * list (or the reverse), `tsc` fails here instead of the catalog quietly
 * disagreeing with the dashboard.
 */
type SameUnion<A extends string, B extends string> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export type SharedStatusMatchesEnum = Assert<SameUnion<ListingStatus, EnumStatus>>;

/** Runtime mirror of the assertion above, for callers that want a value. */
export const LISTING_STATUS_VALUES: readonly ListingStatus[] = LISTING_STATUSES;
>>>>>>> theirs
