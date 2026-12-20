/**
 * Runtime sitemap routes.
 *
 * The static sitemap index (`/sitemap.xml`), `/sitemap-static.xml` and
 * `/sitemap-cities.xml` are generated at build time by
 * `scripts/generate-sitemap.ts`. Listings change with inventory, so their
 * sub-sitemap (and the Phase 2 companies sub-sitemap) are served from the
 * database here and referenced by the index.
 */
import type { Express, Response } from "express";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../db";
import { listings, users } from "../../drizzle/schema";
import { listingOwnerFlags } from "../listingOwnerFlags";
import { SEO_LISTING_STATUSES } from "../constants/listingStatuses";
import { isCarCategory } from "../../client/src/lib/categories";
import { logger } from "./logger";
import {
  buildCitiesSitemap,
  buildSitemapIndexFromChildren,
  buildStaticSitemap,
  buildUrlset,
  normalizeSiteUrl,
  CITY_SITEMAP_SLUGS,
  LISTINGS_SITEMAP_PATH,
  COMPANIES_SITEMAP_PATH,
  CATEGORIES_SITEMAP_PATH,
  type SitemapChildCount,
} from "../../shared/sitemap";
import { filterMarketplaceListings } from "../../client/src/lib/listingFilters";
import { slugForCity } from "../../client/src/data/moroccoCities";

/** Raised when a sitemap could not be built, as opposed to built and empty. */
export class SitemapBuildError extends Error {}

export const SEO_SITE_URL = normalizeSiteUrl(process.env.VITE_SITE_URL || "https://altusplace.vercel.app");

const MAX_LISTING_URLS = 5000;

/** A partner agency that owns at least one publicly visible listing. */
export type SitemapAgencyRow = { id: number; openId?: string | null };

export type SitemapListingRow = {
  id: number;
  category: string | null;
  createdAt?: Date | string | null;
  /** The owner's `users.openId`, which is what marks a seeded demo row. */
  ownerOpenId?: string | null;
};

/**
 * Demo inventory never goes in a sitemap.
 *
 * The seeded catalogue exists so the marketplace is not empty on a fresh
 * database, and it carries the demo chip in the UI. Submitting it to Google
 * would ask the search engine to rank sample cars and flats as real offers,
 * which is the same mistake as showing a listing with no photograph. The flag
 * is derived from the owner's openId through `listingOwnerFlags`, the one place
 * that decides what counts as demo, so this cannot drift from the chip.
 */
export function isDemoSitemapRow(row: SitemapListingRow): boolean {
  return listingOwnerFlags({ openId: row.ownerOpenId ?? null }).isDemo;
}

function lastmodOf(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
}

/** Builds the listings sub-sitemap. Accepts an optional fetcher for tests. */
export async function buildListingsSitemap(fetcher?: () => Promise<SitemapListingRow[]>): Promise<string> {
  let rows: SitemapListingRow[] = [];
  try {
    if (fetcher) {
      rows = await fetcher();
    } else {
      const db = await getDb();
      if (db) {
        rows = await db
          .select({
            id: listings.id,
            category: listings.category,
            createdAt: listings.createdAt,
            ownerOpenId: users.openId,
          })
          .from(listings)
          .leftJoin(users, eq(listings.ownerId, users.id))
          .where(inArray(listings.status, SEO_LISTING_STATUSES))
          .orderBy(desc(listings.id))
          .limit(MAX_LISTING_URLS);
      }
    }
  } catch (error) {
    // A broken query and a policy that filtered everything both used to produce
    // an empty sitemap with nothing said about which. That is the same silence
    // that hid the rate limiter: the caller cannot tell "no pages" from "I broke".
    logger.error("[sitemap] listings query failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw new SitemapBuildError("listings sitemap query failed");
  }

  const listed = rows.filter((row) => !isDemoSitemapRow(row));

  // An empty sitemap is a normal state for a site with no real inventory yet —
  // but it should never be a silent one. When the catalogue has public rows and
  // every one of them is demo, that is a policy outcome worth seeing in the log,
  // not a query that quietly returned nothing. (A 503 would be worse than an
  // empty map: Google records errors against the property.)
  if (rows.length > 0 && listed.length === 0) {
    logger.warn(
      "[sitemap] every public listing is demo inventory; the listings sitemap is empty by policy",
      { publicRows: rows.length },
    );
  }

  return buildUrlset(
    listed.map((row) => ({
      loc: `${SEO_SITE_URL}${isCarCategory(row.category ?? "") ? "/car/" : "/property/"}${row.id}`,
      lastmod: lastmodOf(row.createdAt),
      changefreq: "weekly",
      priority: "0.6",
    })),
  );
}

/**
 * The companies sub-sitemap: one URL per agency that has a public page worth
 * crawling.
 *
 * The public page is `/agency/<users.id>` (AgencyProfile), and it is worth
 * listing only when the agency actually has something on it: at least one
 * listing in a public status, and not demo inventory, for the same reason the
 * listings sub-sitemap drops demo rows.
 *
 * This shipped as `buildUrlset([])` — a valid, permanently empty document. The
 * index skips a child with no URLs, so nothing looked broken, while the live
 * `/api/sitemap-companies.xml` answered empty with three agencies published.
 * Same class as the rest of this file: one value computed in two places with
 * nothing making them agree.
 */
export async function buildCompaniesSitemap(fetcher?: () => Promise<SitemapAgencyRow[]>): Promise<string> {
  let rows: SitemapAgencyRow[] = [];
  try {
    if (fetcher) {
      rows = await fetcher();
    } else {
      const db = await getDb();
      if (db) {
        rows = await db
          .selectDistinct({ id: users.id, openId: users.openId })
          .from(users)
          .innerJoin(listings, eq(listings.ownerId, users.id))
          .where(inArray(listings.status, SEO_LISTING_STATUSES))
          .limit(MAX_LISTING_URLS);
      }
    }
  } catch (error) {
    logger.error("[sitemap] companies query failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw new SitemapBuildError("companies sitemap query failed");
  }

  const listed = rows.filter((row) => !listingOwnerFlags({ openId: row.openId ?? null }).isDemo);

  return buildUrlset(
    listed.map((row) => ({
      loc: `${SEO_SITE_URL}/agency/${row.id}`,
      changefreq: "weekly",
      priority: "0.5",
    })),
  );
}

/**
 * A listing as the category sitemap needs it: enough to run the same visibility
 * filter the pages run, and the city to group properties by.
 */
export type SitemapCategoryRow = {
  category: string | null;
  city: string | null;
  title?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  images?: string[] | null;
  ownerOpenId?: string | null;
};

/**
 * The category landing pages that answer `index` right now.
 *
 * Two pages were indexable and self-canonical with no sitemap entry: the car
 * landing page at `/search?type=car` and the property city pages. Both are
 * indexable only while they have inventory, so this is a runtime map rather than
 * a build artifact — it asks the same question the prerenderer asks, with the
 * same filter (`filterMarketplaceListings`), and lists exactly the URLs that
 * would answer index at this moment. When a city's last property is unpublished
 * it drops out of the map on the next request instead of being advertised as a
 * page that now says noindex.
 */
export async function buildCategoriesSitemap(
  fetcher?: () => Promise<SitemapCategoryRow[]>,
): Promise<string> {
  let rows: SitemapCategoryRow[] = [];
  try {
    if (fetcher) {
      rows = await fetcher();
    } else {
      const db = await getDb();
      if (db) {
        rows = await db
          .select({
            category: listings.category,
            city: listings.city,
            title: listings.title,
            description: listings.description,
            imageUrl: listings.imageUrl,
            images: listings.images,
            ownerOpenId: users.openId,
          })
          .from(listings)
          .leftJoin(users, eq(listings.ownerId, users.id))
          .where(inArray(listings.status, SEO_LISTING_STATUSES))
          .limit(MAX_LISTING_URLS);
      }
    }
  } catch (error) {
    logger.error("[sitemap] category query failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw new SitemapBuildError("category sitemap query failed");
  }

  // The visibility rule here is the pages' rule, not the sitemap's.
  //
  // Two definitions of "demo" disagree, and the disagreement is what emptied this
  // map: `listingOwnerFlags` calls every row of the seeded agency demo by its
  // owner openId, while `filterMarketplaceListings` deliberately keeps the seeded
  // showcase catalogue visible (`SEEDED_CATALOG_PROVIDER_NAME`). The prerenderer
  // builds these pages with the second rule, so /search?type=car and the property
  // city pages answer index and render those cards today. A sitemap built with the
  // first rule says "nothing here" about pages that say "index this" — the exact
  // mismatch this map exists to end.
  //
  // So: whatever the page shows is what the map lists. When the seeded catalogue
  // is replaced by a real agency, both rules agree and nothing here changes.
  const visible = filterMarketplaceListings(rows.map((row) => ({ ...row, image: row.imageUrl })));

  const entries: Array<{ loc: string; changefreq: string; priority: string }> = [];
  if (visible.some((row) => isCarCategory(row.category ?? ""))) {
    entries.push({ loc: `${SEO_SITE_URL}/search?type=car`, changefreq: "daily", priority: "0.8" });
  }
  const propertyCities = new Set<string>();
  for (const row of visible) {
    if (isCarCategory(row.category ?? "")) continue;
    const slug = slugForCity(row.city ?? "");
    if (slug) propertyCities.add(slug);
  }
  for (const slug of Array.from(propertyCities).sort()) {
    entries.push({
      loc: `${SEO_SITE_URL}/properties/for-rent/${slug}`,
      changefreq: "weekly",
      priority: "0.7",
    });
  }

  return buildUrlset(entries);
}

/** How many URLs a sitemap document carries. */
export function countSitemapUrls(xml: string): number {
  return (xml.match(/<loc>/g) ?? []).length;
}

/**
 * The children and how many URLs each carries right now.
 *
 * This is the one decision the index and the children share: a child is listed
 * when it answers with at least one `<loc>`. The index used to be written at
 * build time and always named all four children, so it advertised two empty maps
 * until the next build - and the first real listing would not have appeared in it
 * without one.
 */
export async function sitemapChildCounts(
  fetcher?: () => Promise<SitemapListingRow[]>,
): Promise<SitemapChildCount[]> {
  return [
    { path: "/sitemap-static.xml", urlCount: countSitemapUrls(buildStaticSitemap(SEO_SITE_URL)) },
    {
      path: "/sitemap-cities.xml",
      urlCount: countSitemapUrls(buildCitiesSitemap(SEO_SITE_URL, CITY_SITEMAP_SLUGS)),
    },
    { path: CATEGORIES_SITEMAP_PATH, urlCount: countSitemapUrls(await buildCategoriesSitemap()) },
    { path: LISTINGS_SITEMAP_PATH, urlCount: countSitemapUrls(await buildListingsSitemap(fetcher)) },
    { path: COMPANIES_SITEMAP_PATH, urlCount: countSitemapUrls(await buildCompaniesSitemap()) },
  ];
}

/** `/sitemap.xml`, built from the children that actually have entries. */
export async function buildRuntimeSitemapIndex(
  fetcher?: () => Promise<SitemapListingRow[]>,
): Promise<string> {
  return buildSitemapIndexFromChildren(SEO_SITE_URL, await sitemapChildCounts(fetcher));
}

function sendXml(res: Response, body: string): void {
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  // One hour at the edge, not a day. The listings sub-sitemap is built from the
  // database, so a listing deleted or unpublished after the response was cached
  // kept being advertised for up to 24 hours — and every one of those URLs
  // answers "listing unavailable". One hour bounds that window to the same
  // freshness as the browser cache.
  // The sitemap is generated from the database on every request, so an hour of
  // edge cache meant a deleted listing stayed advertised long after the row was
  // gone (measured: HIT, age 2190s). A minute keeps the crawler close to the
  // truth without turning the sitemap into a per-view query.
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60, stale-while-revalidate=300");
  res.status(200).send(body);
}

export function registerSitemapRoutes(app: Express): void {
  // The index is a route now, not a build artifact: it asks the same question the
  // children answer, so it cannot advertise a map that answers empty and cannot
  // miss one that has URLs.
  app.get("/sitemap.xml", async (_req, res) => {
    try {
      sendXml(res, await buildRuntimeSitemapIndex());
    } catch (error) {
      logger.error("[sitemap] index route failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(503).type("text/plain").send("sitemap temporarily unavailable");
    }
  });

  app.get(CATEGORIES_SITEMAP_PATH, async (_req, res) => {
    try {
      sendXml(res, await buildCategoriesSitemap());
    } catch (error) {
      logger.error("[sitemap] categories route failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(503).type("text/plain").send("sitemap temporarily unavailable");
    }
  });

  app.get("/api/sitemap-listings.xml", async (_req, res) => {
    try {
      sendXml(res, await buildListingsSitemap());
    } catch (error) {
      // An empty urlset with a 200 tells a crawler "this site has no pages".
      // A 503 tells it to come back. The distinction is the whole point.
      logger.error("[sitemap] listings route failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(503).type("text/plain").send("sitemap temporarily unavailable");
    }
  });
  app.get("/api/sitemap-companies.xml", async (_req, res) => {
    try {
      sendXml(res, await buildCompaniesSitemap());
    } catch (error) {
      logger.error("[sitemap] companies route failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(503).type("text/plain").send("sitemap temporarily unavailable");
    }
  });
}
