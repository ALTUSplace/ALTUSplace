/**
 * Every sitemap URL says when its content last changed, and the answer is real.
 *
 * The sitemap carried no `<lastmod>` at all, so Google had no reason to come
 * back: it last crawled the site on 16 December while the site changed every
 * night. The fix is one committed date per URL (`shared/sitemapLastmod.ts`),
 * taken from git rather than from the clock, and this file is what keeps it
 * honest in both directions:
 *
 *  - a page in the sitemap with no date fails (no silent undated entries);
 *  - a page whose content changed without a refresh fails, because the stored
 *    hash no longer matches the sources (a date that never moves is as useless
 *    as one that moves every deploy);
 *  - two builds of the same content are byte-identical, and the builder never
 *    reads the clock.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BESPOKE_LOCATION_PAGES,
  CITY_SITEMAP_SLUGS,
  STATIC_PAGES,
  buildCitiesSitemap,
  buildStaticSitemap,
} from "../shared/sitemap";
import { SITEMAP_LASTMOD } from "../shared/sitemapLastmod";

const root = resolve(import.meta.dirname, "..");
const SITE = "https://altusplace.vercel.app";
const REFRESH = "node scripts/sitemap.mjs --refresh-lastmod";

const staticXml = buildStaticSitemap(SITE);
const citiesXml = buildCitiesSitemap(SITE, CITY_SITEMAP_SLUGS);

/** The `<loc>` and `<lastmod>` of every `<url>` entry, in document order. */
function entries(xml: string): { loc: string; lastmod?: string }[] {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => {
    const body = match[1];
    return {
      loc: /<loc>([^<]*)<\/loc>/.exec(body)?.[1] ?? "",
      lastmod: /<lastmod>([^<]*)<\/lastmod>/.exec(body)?.[1],
    };
  });
}

const sitemapPaths = [
  ...STATIC_PAGES.map((page) => page.path),
  ...BESPOKE_LOCATION_PAGES,
  ...CITY_SITEMAP_SLUGS.map((slug) => `/city/${slug}`),
];

/** The same hash the refresh script writes: sha256 over the sources, 16 chars. */
function hashFor(sources: readonly string[]): string {
  const hash = createHash("sha256");
  for (const source of sources) {
    hash.update(`--- ${source}\n`);
    hash.update(readFileSync(resolve(root, source)));
    hash.update("\n");
  }
  return hash.digest("hex").slice(0, 16);
}

describe("the emitted sitemaps date every URL", () => {
  it("puts a lastmod inside every url of both sub-sitemaps", () => {
    for (const xml of [staticXml, citiesXml]) {
      const rows = entries(xml);
      expect(rows.length).toBeGreaterThan(0);
      const undated = rows.filter((row) => !row.lastmod).map((row) => row.loc);
      expect(undated, `undated sitemap URLs: ${undated.join(", ")}`).toEqual([]);
    }
  });

  it("emits a real calendar date, never a timestamp", () => {
    for (const row of [...entries(staticXml), ...entries(citiesXml)]) {
      expect(row.lastmod, row.loc).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const parsed = new Date(`${row.lastmod}T00:00:00Z`);
      expect(Number.isNaN(parsed.getTime()), `${row.loc} has an impossible date`).toBe(false);
      expect(parsed.toISOString().slice(0, 10)).toBe(row.lastmod);
    }
  });

  it("dates each URL with its own content date, not one value for the whole map", () => {
    for (const row of entries(staticXml)) {
      const path = row.loc.slice(SITE.length) || "/";
      expect(row.lastmod, `${path} does not match its map entry`).toBe(SITEMAP_LASTMOD[path]?.date);
    }
    // If every URL carried the same date, the value would be a build stamp.
    const distinct = new Set(entries(staticXml).map((row) => row.lastmod));
    expect(distinct.size).toBeGreaterThan(1);
  });

  it("is byte-identical across two builds with no content change", () => {
    expect(buildStaticSitemap(SITE)).toBe(staticXml);
    expect(buildCitiesSitemap(SITE, CITY_SITEMAP_SLUGS)).toBe(citiesXml);
  });

  it("never reads the clock while building", () => {
    const source = readFileSync(resolve(root, "shared/sitemap.ts"), "utf8");
    expect(source).not.toMatch(/Date\.now\(\)|new Date\(\)/);
    // A date in the future is a clock leak, whatever produced it.
    const today = new Date().toISOString().slice(0, 10);
    for (const row of [...entries(staticXml), ...entries(citiesXml)]) {
      expect(row.lastmod! <= today, `${row.loc} is dated in the future (${row.lastmod})`).toBe(true);
    }
  });
});

describe("the date map covers the sitemap exactly", () => {
  it("has an entry for every sitemap URL and nothing else", () => {
    const missing = sitemapPaths.filter((path) => !SITEMAP_LASTMOD[path]);
    expect(missing, `no lastmod entry for: ${missing.join(", ")}`).toEqual([]);
    const extra = Object.keys(SITEMAP_LASTMOD).filter((path) => !sitemapPaths.includes(path));
    expect(extra, `lastmod entries for URLs no sitemap lists: ${extra.join(", ")}`).toEqual([]);
  });

  it("names source files that exist, so the date can be recomputed", () => {
    for (const [path, entry] of Object.entries(SITEMAP_LASTMOD)) {
      expect(entry.sources.length, `${path} has no sources`).toBeGreaterThan(0);
      for (const source of entry.sources) {
        expect(() => readFileSync(resolve(root, source)), `${path} names a missing file: ${source}`).not.toThrow();
      }
    }
  });

  it("matches the content it claims to describe", () => {
    const stale = Object.entries(SITEMAP_LASTMOD)
      .filter(([, entry]) => hashFor(entry.sources) !== entry.hash)
      .map(([path]) => path);
    expect(
      stale,
      `content changed without refreshing its date (${REFRESH}): ${stale.join(", ")}`,
    ).toEqual([]);
  });
});
