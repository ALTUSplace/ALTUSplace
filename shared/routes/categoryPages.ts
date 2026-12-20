/**
 * The two category views of `/search`, and the URL that owns each one.
 *
 * `/search` used to answer every type with one title and one canonical, so
 * `/search?type=car` and `/search?type=property` competed with each other and
 * with the property hub, and none of them could rank. The copy itself lives in
 * `shared/siteRouteCopy.ts` — the one module the client, the runtime prerenderer
 * and the build-time prerenderer all read — so this file only maps a `?type=`
 * value to a category and a category to its canonical URL.
 *
 * Rules:
 *  - cars: `/search?type=car` is the landing page, self-canonical.
 *  - properties: `/properties/for-rent` is the landing page (it already carries
 *    three-language copy and a sitemap entry), so the typed view canonicalises
 *    there rather than opening a second property landing page.
 *  - `/search` with no type is the search tool, not a landing page: noindex,
 *    out of the sitemap.
 *
 * Import-free by contract: the client bundles it and the prerenderer imports it.
 */
import { siteRouteCopy } from "../../shared/siteRouteCopy";
import type { SiteRouteLocale } from "../../shared/siteRouteCopy";

export type CategoryKind = "car" | "property";
export type CategoryLocale = SiteRouteLocale;

export const CATEGORY_LOCALES: readonly CategoryLocale[] = ["ar", "fr", "en"];

export type CategoryCopy = {
  title: string;
  description: string;
  h1: string;
};

/** The `siteRouteCopy` key each category's copy comes from. */
const CATEGORY_COPY_KEY = {
  car: "searchCars",
  property: "propertiesForRent",
} as const;

/** The path that owns each category's search intent. */
export const CATEGORY_CANONICAL_PATH: Record<CategoryKind, string> = {
  car: "/search?type=car",
  property: "/properties/for-rent",
};

/** `?type=` values the search page accepts, mapped to the category they mean. */
export function categoryKindFromType(value: string | null | undefined): CategoryKind | null {
  const raw = (value ?? "").trim().toLowerCase();
  if (raw === "car") return "car";
  // An office is a stay, not a third category: the property hub covers it.
  if (raw === "property" || raw === "office") return "property";
  return null;
}

export function categoryCopyFor(kind: CategoryKind, locale: CategoryLocale = "ar"): CategoryCopy {
  const copy = siteRouteCopy(CATEGORY_COPY_KEY[kind], locale);
  return {
    title: copy.title,
    description: copy.description,
    // The h1 is authored next to the title; the fallback keeps a page without
    // one from rendering an empty heading.
    h1: copy.h1 ?? copy.title,
  };
}

/** The canonical path a typed search view belongs to. */
export function categoryCanonicalPath(kind: CategoryKind): string {
  return CATEGORY_CANONICAL_PATH[kind];
}

/**
 * Whether a search view is indexable in its own right.
 *
 * Only the car view is: it is the car landing page. The property view points at
 * the hub, and the untyped view is the search tool.
 */
export function isIndexableSearchView(kind: CategoryKind | null): boolean {
  return kind === "car";
}
