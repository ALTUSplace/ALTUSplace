/**
 * City landing page copy, three languages, one entry per slug.
 */
import CITY_PAGE_COPY_JSON from "./cityPageCopy.json";

export type PageLanguage = "ar" | "fr" | "en";

export type PageCopyBlock = {
  /** The H1 and the tab title: the copywriter's file has one `title` field. */
  title: string;
  /**
   * The meta description, as the copy file writes it. Without it the intro is
   * used, which is what these pages did before the field existed.
   */
  description?: string;
  intro: string;
  sections: readonly { h: string; p: string }[];
  faq: readonly { q: string; a: string }[];
};

export type PageCopy = {
  facts: Record<string, string | number | null>;
  ar: PageCopyBlock;
  fr: PageCopyBlock;
  en: PageCopyBlock;
};

/**
 * Per-city copy for the /city/<slug> landing pages (batch 1).
 *
 * Generated from the content agent's JSON. Do not hand-edit: a sentence reused
 * across pages with the name swapped is exactly what the copy was written to
 * avoid, and the prerender guard compares pages for identical text. Rules
 * carried from the source: no car price, no market average, no availability
 * promise, and the ADM toll source line stays wherever a toll figure shows.
 */
export const CITY_PAGE_COPY: Record<string, PageCopy> = CITY_PAGE_COPY_JSON as Record<string, PageCopy>;

export function cityPageCopyFor(slug: string | null | undefined): PageCopy | undefined {
  if (!slug) return undefined;
  return CITY_PAGE_COPY[slug];
}
