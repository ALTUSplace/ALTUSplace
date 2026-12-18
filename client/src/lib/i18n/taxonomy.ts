/**
 * Localization of the catalogue's stored taxonomy values.
 *
 * Listings store their fuel, gearbox, property type and category as Arabic
 * labels ("ديزل", "أوتوماتيك", "شقة"), because that is the vocabulary the
 * Moroccan agencies use and the value every search filter matches on. Those
 * values are data, not interface copy, so they were never part of the
 * translation dictionary and a French or English visitor saw Arabic words on
 * every card.
 *
 * This module maps each stored value to a translation key, so the display
 * language decides the word while the stored value stays untouched. Unknown
 * values are returned unchanged: an agency is free to type its own wording, and
 * inventing a translation for it would be worse than showing the original.
 */
import { getTranslation, type Language } from "@/contexts/LanguageContext";

/** Stored value -> translation key. Keys are the canonical Arabic labels. */
export const TAXONOMY_KEYS: Record<string, string> = {
  // Fuel
  "ديزل": "fuelDiesel",
  "بنزين": "fuelPetrol",
  "كهربائي": "fuelElectric",
  "هجين": "fuelHybrid",
  "بنزين وديزل": "fuelDieselPetrol",
  "ديزل وبنزين": "fuelDieselPetrol",
  "ديزل/هجين": "fuelHybrid",
  // Gearbox
  "يدوي": "transmissionManual",
  "عادي": "transmissionManual",
  "أوتوماتيك": "transmissionAutomatic",
  "يدوي (عادي)": "transmissionManual",
  "مانويل": "transmissionManual",
  // Property / office types
  "شقة": "propTypeApartment",
  "شقة مشتركة": "propTypeApartmentShare",
  "فيلا": "propTypeVilla",
  "ستوديو": "propTypeStudio",
  "مكتب": "propTypeOffice",
  "رياض": "propTypeRiad",
  "رياد": "propTypeRiad",
  "محل تجاري": "propTypeShop",
  "أرض": "propTypeLand",
  "مستودع": "propTypeWarehouse",
  "مطعم": "propTypeRestaurant",
  "مكتب مستقل": "propTypePrivateOffice",
  "مساحة عمل مشتركة": "propTypeCoworking",
  "قاعة اجتماعات": "propTypeMeetingRoom",
  "مقر شركة": "propTypeHeadquarters",
  // Categories (the `category` column is usually "car" / "real_estate")
  "سيارة": "listingCategoryCar",
  "عقار": "listingCategoryProperty",
  "سيارات": "listingCategoryCar",
  "عقارات": "listingCategoryProperty",
};

/** The translation key for a stored taxonomy value, or null when unmapped. */
export function taxonomyKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return TAXONOMY_KEYS[trimmed] ?? null;
}

/**
 * The value as it should be displayed in `language`. Falls back to the stored
 * value (agency-authored wording) rather than dropping it.
 */
export function localizeTaxonomyValue(value: string | null | undefined, language: Language): string {
  if (!value) return "";
  const key = taxonomyKey(value);
  if (!key) return value;
  return getTranslation(language, key);
}

/** Same, for a list of stored values (amenities, features). */
export function localizeTaxonomyList(values: readonly string[] | null | undefined, language: Language): string[] {
  if (!values) return [];
  return values.map((value) => localizeTaxonomyValue(value, language)).filter((value) => value !== "");
}

/** True when the stored value has a translation in every supported language. */
export function isTranslatableTaxonomyValue(value: string | null | undefined): boolean {
  return taxonomyKey(value) !== null;
}
