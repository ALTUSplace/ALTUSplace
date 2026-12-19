/**
 * How many photos a listing needs before it may be published.
 *
 * The owner settled this on 2026-12-18: three for a car, four for a property. A
 * rental card is a photo first, and one picture is not enough to judge a vehicle
 * or a flat.
 *
 * It lives here, not in the server module that enforces it, because the moderator
 * now sees the same number: the queue marks a card that cannot be approved, and
 * that mark must be the rule the server applies, not a second copy of it.
 */
export const REQUIRED_PHOTOS: Record<"car" | "real_estate", number> = {
  car: 3,
  real_estate: 4,
};

export function requiredPhotoCount(category: string | null | undefined): number {
  return category === "real_estate" ? REQUIRED_PHOTOS.real_estate : REQUIRED_PHOTOS.car;
}

/** The photos a listing has: its gallery, or the cover when there is no gallery. */
export function listingPhotoUrls(listing: {
  images?: readonly (string | null | undefined)[] | null;
  imageUrl?: string | null;
} | null | undefined): string[] {
  if (!listing) return [];
  const gallery = Array.isArray(listing.images) ? listing.images.filter(Boolean) as string[] : [];
  const photos = gallery.length > 0 ? gallery : listing.imageUrl ? [listing.imageUrl] : [];
  return Array.from(new Set(photos));
}

/** True when the listing has fewer photos than publishing it requires. */
export function photosBelowMinimum(listing: {
  category?: string | null;
  images?: readonly (string | null | undefined)[] | null;
  imageUrl?: string | null;
} | null | undefined): { found: number; needed: number; short: boolean } {
  const found = listingPhotoUrls(listing).length;
  const needed = requiredPhotoCount(listing?.category);
  return { found, needed, short: found < needed };
}
