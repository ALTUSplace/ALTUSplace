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
import { buildUrlset, normalizeSiteUrl } from "../../shared/sitemap";

/** Raised when a sitemap could not be built, as opposed to built and empty. */
export class SitemapBuildError extends Error {}

export const SEO_SITE_URL = normalizeSiteUrl(process.env.VITE_SITE_URL || "https://altusplace.vercel.app");

const MAX_LISTING_URLS = 5000;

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

/** Public agency profile pages ship in Phase 2 — keep the sub-sitemap valid. */
export function buildCompaniesSitemap(): string {
  return buildUrlset([]);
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
  app.get("/api/sitemap-companies.xml", (_req, res) => {
    sendXml(res, buildCompaniesSitemap());
  });
}
