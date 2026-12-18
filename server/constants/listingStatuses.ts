/**
 * Single Source of Truth for publicly visible inventory filters.
 *
 * WHY THIS EXISTS
 *   Every customer-facing surface that exposes a listing (homepage, search,
 *   listing detail, booking guards, admin KPIs, sitemap, prerender) must agree
 *   on which `status` values count as "public". The same literal array used to
 *   be copy-pasted across `server/routers.ts` and had already drifted, so a
 *   future status change risked updating only one call site.
 */
import { listingStatusEnum } from "../../drizzle/schema";

/** Every value of the `listing_status` Postgres enum, from the Drizzle schema. */
export type ListingStatus = (typeof listingStatusEnum.enumValues)[number];

/**
 * Statuses that make a listing publicly visible across the marketplace.
 */
export const PUBLIC_LISTING_STATUSES: readonly ListingStatus[] = [
  "Published",
  "Available",
  "Approved",
];

/**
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
