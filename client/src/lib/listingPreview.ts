/**
 * What the moderation preview shows, as pure functions.
 *
 * Kept out of the component so they can be tested without a DOM: this repo has
 * no React-testing library, and "the moderator sees every photo" is exactly the
 * property worth pinning.
 */
export type PreviewListing = {
  id?: number | string;
  title?: string | null;
  city?: string | null;
  category?: string | null;
  pricePerDay?: number | string | null;
  pricePerMonth?: number | string | null;
  description?: string | null;
  imageUrl?: string | null;
  images?: readonly string[] | null;
  ownerName?: string | null;
  ownerAgencyName?: string | null;
  year?: number | string | null;
  seats?: number | string | null;
  fuelType?: string | null;
  transmission?: string | null;
  propertyType?: string | null;
  rooms?: number | string | null;
  area?: number | string | null;
};

/** Every photo the listing has: the gallery first, the cover when there is no gallery. */
export function listingPhotos(item: PreviewListing | null | undefined): string[] {
  if (!item) return [];
  const gallery = Array.isArray(item.images) ? item.images.filter(Boolean) : [];
  const photos = gallery.length > 0 ? gallery : item.imageUrl ? [item.imageUrl] : [];
  return Array.from(new Set(photos));
}

/** The facts a moderator decides on, in the order they read them. */
export function listingFacts(item: PreviewListing): { label: string; value: string }[] {
  const money = (value: number | string | null | undefined) =>
    value === null || value === undefined || value === "" ? "" : `${Number(value).toLocaleString("fr-MA")} MAD`;
  const facts: { label: string; value: string }[] = [
    { label: "المدينة", value: String(item.city ?? "") },
    { label: "الفئة", value: String(item.category ?? "") },
    { label: "الثمن / يوم", value: money(item.pricePerDay) },
    { label: "الثمن / شهر", value: money(item.pricePerMonth) },
    { label: "الوكالة", value: String(item.ownerAgencyName ?? item.ownerName ?? "") },
  ];
  if (item.category === "car") {
    facts.push(
      { label: "السنة", value: String(item.year ?? "") },
      { label: "المقاعد", value: String(item.seats ?? "") },
      { label: "الوقود", value: String(item.fuelType ?? "") },
      { label: "ناقل الحركة", value: String(item.transmission ?? "") },
    );
  } else {
    facts.push(
      { label: "النوع", value: String(item.propertyType ?? "") },
      { label: "الغرف", value: String(item.rooms ?? "") },
      { label: "المساحة", value: String(item.area ?? "") },
    );
  }
  return facts.filter((fact) => fact.value && fact.value !== "NaN MAD");
}
