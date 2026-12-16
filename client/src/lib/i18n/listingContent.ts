/**
 * Localized listing copy.
 *
 * A listing's title and description are user-entered content: an agency writes
 * them, usually in Arabic. Two different things can happen on a French or
 * English page, and they must not be confused:
 *
 *  1. A translation exists — ours for the twelve demo listings, or one the
 *     translation cache produced for an agency listing. The visitor reads the
 *     listing in their own language.
 *  2. No translation exists. The honest thing is to show the original and say
 *     so, not to quietly leave Arabic in a French page. `isOriginal` is the flag
 *     that lets a component render the original with its own `lang`/`dir` and a
 *     visible "original language" tag.
 *
 * Arabic visitors always get the stored value and never a tag: for them the
 * content is not a translation of anything.
 */
import type { Language } from "@/contexts/LanguageContext";

export type LocalizableCopy = {
  title: string;
  description?: string | null;
  titleFr?: string | null;
  titleEn?: string | null;
  descriptionFr?: string | null;
  descriptionEn?: string | null;
};

export type LocalizedField = {
  /** Text to render. */
  text: string;
  /** True when the text is the original Arabic because no translation exists. */
  isOriginal: boolean;
};

function pick(
  original: string | null | undefined,
  fr: string | null | undefined,
  en: string | null | undefined,
  language: Language,
): LocalizedField {
  const text = original ?? "";
  if (language === "ar") return { text, isOriginal: false };
  const translated = language === "fr" ? fr : en;
  if (translated && translated.trim().length > 0) return { text: translated, isOriginal: false };
  return { text, isOriginal: text.trim().length > 0 };
}

/** Title in the visitor's language, with the untranslated-original flag. */
export function localizedTitle(listing: LocalizableCopy, language: Language): LocalizedField {
  return pick(listing.title, listing.titleFr, listing.titleEn, language);
}

/** Description in the visitor's language, with the untranslated-original flag. */
export function localizedDescription(listing: LocalizableCopy, language: Language): LocalizedField {
  return pick(listing.description, listing.descriptionFr, listing.descriptionEn, language);
}

/**
 * Attributes for a node that renders original Arabic inside an LTR page: the
 * language and direction so the browser shapes and orders the text correctly,
 * plus `data-original-language="ar"` so the copy is machine-identifiable as
 * untranslated (the locale guard test uses exactly this marker as its
 * allow-list, and the visible tag next to the title tells the visitor).
 */
export function originalLanguageProps(isOriginal: boolean): {
  lang?: string;
  dir?: "rtl";
  "data-original-language"?: string;
} {
  return isOriginal ? { lang: "ar", dir: "rtl", "data-original-language": "ar" } : {};
}
