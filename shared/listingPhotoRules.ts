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

/**
 * The most photos a listing can carry. The mutation's own `images` field is
 * capped at this number, so an append has to respect the same ceiling.
 */
export const MAX_LISTING_PHOTOS = 6;

/**
 * Adding photos to a gallery: existing photos keep their places, new ones are
 * appended in the order they were uploaded, a photo already in the gallery is
 * not added twice, and anything past `MAX_LISTING_PHOTOS` comes back in
 * `dropped` so the caller can say so instead of losing it silently.
 *
 * One rule for both sides: the agency screen merges what the uploader just
 * returned, and the server merges what the request asks to append. Two copies
 * of this rule is how the gallery came to replace itself in the first place.
 */
export function mergeListingPhotos<T extends { url: string }>(
  existing: readonly T[],
  added: readonly T[],
): { photos: T[]; dropped: T[] } {
  const photos: T[] = [];
  const seen = new Set<string>();
  for (const photo of existing) {
    const url = (photo?.url ?? "").trim();
    if (!url || seen.has(url) || photos.length >= MAX_LISTING_PHOTOS) continue;
    seen.add(url);
    photos.push(photo);
  }
  const dropped: T[] = [];
  for (const photo of added) {
    const url = (photo?.url ?? "").trim();
    if (!url || seen.has(url)) continue;
    if (photos.length >= MAX_LISTING_PHOTOS) {
      dropped.push(photo);
      continue;
    }
    seen.add(url);
    photos.push(photo);
  }
  return { photos, dropped };
}
