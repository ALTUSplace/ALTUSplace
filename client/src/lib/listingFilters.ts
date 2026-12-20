/**
 * Public-display filters that keep demo/test/seed rows and synthetic reviews
 * out of every marketplace surface. The server seed stays intact — its tests
 * assert the dataset exists — so this only gates what customers can see, it
 * never deletes server data.
 *
 * Exception: the seeded showcase catalog (`ALTUSplace Demo Partner`, cars +
 * apartments from `server/seed/demo-listings.ts`) is intentionally
 * customer-visible — see `SEEDED_CATALOG_PROVIDER_NAME` below.
 */

/** Provider ids minted by the demo seeds (users.openId markers). */
export const DEMO_PROVIDER_IDS: readonly string[] = [
  "demo-owner-altusplace",
  "demo-owner-id",
  "platform-owner",
];

/**
 * Display names of demo/seed owners hidden from the marketplace, e.g.
 * `server/demoSeed.ts` ("ALTUSplace Team").
 */
export const DEMO_PROVIDER_NAMES: readonly string[] = ["altusplace team"];

/**
 * Seeded demo-catalog partner (`server/seed/demo-listings.ts`,
 * "ALTUSplace Demo Partner") whose listings are intentionally
 * customer-visible on the marketplace. Exempted in `isDemoListing` below
 * despite its "demo" token — keep in sync with the seed's agency name.
 */
export const SEEDED_CATALOG_PROVIDER_NAME = "altusplace demo partner";

/** Human/machine markers that flag a row as demo, test, or the platform owner. */
const DEMO_MARKER = /\b(demo|test|platform\s*owner)\b/i;

/** Arabic "demo"/"experimental" marker used by the static showcase provider. */
const AR_DEMO_MARKER = /تجريبي/;

/** Seed ids look like `ALT-9942` (case-insensitive). */
const SEED_ID = /^alt-\d+/i;

/** Placeholder copy that must never reach customers. */
const LOREM_MARKER = /\b(lorem ipsum|dolor sit amet|consectetur)\b/i;

/** Minimal shape shared by raw DB rows and mapped ListingItem values. */
export interface DemoFilterable {
  id?: string | number | null;
  providerId?: string | number | null;
  providerName?: string | null;
  title?: string | null;
  description?: string | null;
  image?: string | null;
  images?: string[] | null;
  ownerId?: string | number | null;
  ownerName?: string | null;
  ownerRole?: string | null;
}

/** Minimal shape shared by server and static review objects. */
export interface ReviewFilterable {
  userName?: string | null;
  comment?: string | null;
  providerName?: string | null;
}

const asText = (value: unknown): string => (value === null || value === undefined ? "" : String(value));
const asId = (value: unknown): string => asText(value).trim().toLowerCase();

const DEMO_ID_SET = new Set(DEMO_PROVIDER_IDS.map((id) => id.toLowerCase()));
const DEMO_NAME_SET = new Set(DEMO_PROVIDER_NAMES.map((name) => name.toLowerCase()));

/**
 * True when a listing belongs to the demo/test/platform-owner dataset, either
 * by provider id, owner name, demo marker (Latin or Arabic), or a seed-style
 * `ALT-####` id.
 */
export function isDemoListing(item: DemoFilterable): boolean {
  const providerId = asId(item.providerId) || asId(item.ownerId);
  if (providerId && DEMO_ID_SET.has(providerId)) return true;
  const id = asText(item.id).trim();
  if (SEED_ID.test(id)) return true;
  const providerName = (asText(item.providerName) || asText(item.ownerName)).trim();
  if (!providerName) return false;
  const normalizedProviderName = providerName.toLowerCase();
  // Seeded showcase catalog (cars + apartments, every category) stays visible.
  if (normalizedProviderName === SEEDED_CATALOG_PROVIDER_NAME) return false;
  if (DEMO_NAME_SET.has(normalizedProviderName)) return true;
  return DEMO_MARKER.test(providerName) || AR_DEMO_MARKER.test(providerName);
}

/**
 * True when a listing can carry a public card: a real title, and no placeholder
 * (lorem) copy.
 *
 * A photo is not required. The card has a designed placeholder for a listing
 * without one (`ui/ListingCard` renders the muted frame with the car or home
 * glyph), so requiring a photo did not protect the customer — it hid a
 * published offer from every stranger who searched. Measured on 2026-12-20:
 * listings 20 (Peugeot 208) and 21 (Toyota Yaris) were published with no photo
 * and the marketplace showed 15 cards for 17 public rows. The row is still not
 * deleted anywhere: the owner sees it in the dashboard, and the detail page
 * says no photo exists yet.
 */
export function hasDisplayableContent(item: DemoFilterable): boolean {
  const title = asText(item.title).trim();
  const description = asText(item.description).trim();
  if (title.length < 3) return false;
  if (LOREM_MARKER.test(title) || LOREM_MARKER.test(description)) return false;
  return true;
}

/**
 * The host name a public card may print. The seeded showcase catalog is
 * inventory the platform publishes itself, so its provider label ("ALTUSplace
 * Demo Partner") must never reach a customer as if it were a real agency. Demo
 * and test providers are hidden for the same reason; a real agency name passes
 * through unchanged.
 */
export function publicHostName(ownerName: string | null | undefined): string | undefined {
  const name = asText(ownerName).trim();
  if (!name) return undefined;
  const normalized = name.toLowerCase();
  if (normalized === SEEDED_CATALOG_PROVIDER_NAME) return undefined;
  if (DEMO_NAME_SET.has(normalized)) return undefined;
  if (DEMO_MARKER.test(name) || AR_DEMO_MARKER.test(name)) return undefined;
  return name;
}

/** Drops demo/test rows and incomplete cards from a public listing list. */
export function filterMarketplaceListings<T extends DemoFilterable>(items: readonly T[]): T[] {
  return items.filter((item) => !isDemoListing(item) && hasDisplayableContent(item));
}

/**
 * True when a review is synthetic (demo/test author) or has no usable comment
 * — such entries must not inflate a listing's rating.
 */
export function isDemoReview(review: ReviewFilterable): boolean {
  const author = asText(review.userName).trim();
  const comment = asText(review.comment).trim();
  if (author && DEMO_MARKER.test(author)) return true;
  if (review.providerName && DEMO_MARKER.test(asText(review.providerName))) return true;
  if (LOREM_MARKER.test(comment)) return true;
  return comment.length < 3;
}

/** Drops synthetic/empty reviews before they are shown or averaged. */
export function filterMarketplaceReviews<T extends ReviewFilterable>(reviews: readonly T[]): T[] {
  return reviews.filter((review) => !isDemoReview(review));
}
