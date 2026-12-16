/**
 * Localized copy for public listing payloads.
 *
 * `listings.list`, `listings.search` and `listings.getById` return a listing's
 * title and description as stored, which is normally Arabic. A French or
 * English visitor then read Arabic inside an otherwise translated page.
 *
 * This module attaches `titleFr` / `titleEn` / `descriptionFr` /
 * `descriptionEn` to the rows, from two sources:
 *
 *  1. the curated table in `shared/demoListingTranslations.ts`, for the demo
 *     catalogue that belongs to us (the twelve seeded demo listings and the two
 *     boot-time ones). Our own listings must read correctly in all three
 *     languages, so they never depend on a machine translation;
 *  2. the `translations` cache, for agency listings a translation has already
 *     been produced for (`server/_core/translation.ts` writes it).
 *
 * A listing with neither stays Arabic in the payload. That is deliberate: the
 * client marks such copy as the original language instead of pretending it is
 * translated, because an agency's title is user-entered content.
 */
import { and, eq, inArray } from "drizzle-orm";
import { translations } from "../drizzle/schema";
import { demoTranslationFor } from "../shared/demoListingTranslations";
import type { getDb } from "./db";

export type LocalizableListing = {
  id: number;
  title: string;
  description?: string | null;
  isDemo?: boolean | null;
};

export type ListingTranslations = {
  titleFr: string | null;
  titleEn: string | null;
  descriptionFr: string | null;
  descriptionEn: string | null;
};

const EMPTY: ListingTranslations = {
  titleFr: null,
  titleEn: null,
  descriptionFr: null,
  descriptionEn: null,
};

/**
 * Curated copy for a demo listing, matched on its Arabic title. Pure, so the
 * matching rule is unit-testable without a database. Non-demo rows are skipped:
 * an agency's listing must never pick up our demo copy, even if it happens to
 * reuse a title.
 */
export function curatedTranslationsFor(row: LocalizableListing): ListingTranslations {
  if (row.isDemo !== true) return { ...EMPTY };
  const copy = demoTranslationFor(row.title);
  if (!copy) return { ...EMPTY };
  return {
    titleFr: copy.fr.title,
    titleEn: copy.en.title,
    descriptionFr: copy.fr.description,
    descriptionEn: copy.en.description,
  };
}

type TranslationRow = {
  listingId: number;
  language: string;
  field: string;
  translatedText: string;
};

/** Folds cached translation rows into per-listing fr/en fields. Pure. */
export function foldCachedTranslations(rows: readonly TranslationRow[]): Map<number, ListingTranslations> {
  const byListing = new Map<number, ListingTranslations>();
  for (const row of rows) {
    if (row.language !== "fr" && row.language !== "en") continue;
    if (row.field !== "title" && row.field !== "description") continue;
    const current = byListing.get(row.listingId) ?? { ...EMPTY };
    if (row.language === "fr" && row.field === "title") current.titleFr = row.translatedText;
    if (row.language === "fr" && row.field === "description") current.descriptionFr = row.translatedText;
    if (row.language === "en" && row.field === "title") current.titleEn = row.translatedText;
    if (row.language === "en" && row.field === "description") current.descriptionEn = row.translatedText;
    byListing.set(row.listingId, current);
  }
  return byListing;
}

/** The app's drizzle client, so callers pass `await getDb()` unchanged. */
export type TranslationDb = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/**
 * Attaches localized copy to public listing rows.
 *
 * Curated demo copy wins over the cache (it is written and reviewed by us), and
 * the cache fills anything the curated table does not cover. Any failure to read
 * the cache degrades to "no translation" rather than breaking the catalogue:
 * the page still renders, with the original copy flagged.
 */
export async function attachListingTranslations<T extends LocalizableListing>(
  db: TranslationDb | null,
  rows: readonly T[],
): Promise<(T & ListingTranslations)[]> {
  if (rows.length === 0) return [];

  const merged = new Map<number, ListingTranslations>();
  const missing: number[] = [];
  for (const row of rows) {
    const curated = curatedTranslationsFor(row);
    merged.set(row.id, curated);
    if (!curated.titleFr || !curated.titleEn) missing.push(row.id);
  }

  if (db && missing.length > 0) {
    try {
      const cached = await db
        .select({
          listingId: translations.listingId,
          language: translations.language,
          field: translations.field,
          translatedText: translations.translatedText,
        })
        .from(translations)
        .where(and(inArray(translations.listingId, missing), inArray(translations.language, ["fr", "en"])));
      for (const [listingId, fields] of Array.from(foldCachedTranslations(cached).entries())) {
        const current = merged.get(listingId);
        if (!current) continue;
        merged.set(listingId, {
          titleFr: current.titleFr ?? fields.titleFr,
          titleEn: current.titleEn ?? fields.titleEn,
          descriptionFr: current.descriptionFr ?? fields.descriptionFr,
          descriptionEn: current.descriptionEn ?? fields.descriptionEn,
        });
      }
    } catch {
      // A translation-cache read must never take the catalogue down.
    }
  }

  return rows.map((row) => ({ ...row, ...(merged.get(row.id) ?? { ...EMPTY }) }));
}
