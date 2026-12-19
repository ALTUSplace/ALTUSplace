import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cityCopySlugFor } from "../shared/citySlugs";
import { resolveRouteMetadata } from "./_core/prerender";

/**
 * Tangier served two different pages depending on who asked.
 *
 * Measured 2026-12-19: `/city/tangier` gave a browser the real page and a
 * crawler the fallback title with no body, because the copy is stored under
 * `tanger` and the runtime renderer looked up the raw URL segment. `/city/tanger`
 * was a complete page that no link, no sitemap and no route declared.
 *
 * One resolver, both consumers, and one URL.
 */
const SITE = "https://altusplace.vercel.app";
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

describe("one city copy resolver", () => {
  it("knows the spelling the copy file uses", () => {
    expect(cityCopySlugFor("tangier")).toBe("tanger");
    expect(cityCopySlugFor("TANGIER")).toBe("tanger");
    expect(cityCopySlugFor("casablanca")).toBe("casablanca");
    expect(cityCopySlugFor("")).toBeUndefined();
    expect(cityCopySlugFor(null)).toBeUndefined();
  });

  it("serves the copy, not the fallback, to a crawler on /city/tangier", async () => {
    const meta = await resolveRouteMetadata("/city/tangier", SITE);
    expect(meta.bodyHtml, "/city/tangier has no body for a crawler").toBeTruthy();
    expect(meta.title).not.toBe("كراء السيارات والعقارات في طنجة | ALTUSplace");
    expect(meta.title).toContain("طنجة");
    expect(meta.notFound).toBeUndefined();
  });

  it("gives every city in the catalogue its copy from the same lookup", async () => {
    const slugs = ["casablanca", "marrakech", "agadir", "rabat", "tangier", "fes", "deroua", "nouaceur", "berrechid"];
    for (const slug of slugs) {
      const meta = await resolveRouteMetadata(`/city/${slug}`, SITE);
      expect(meta.bodyHtml, `${slug} has no body`).toBeTruthy();
      expect(meta.title, `${slug} fell back to the generic title`).not.toContain("كراء السيارات والعقارات في");
    }
  });

  it("resolves the copy the same way in the build script", () => {
    const script = read("scripts/prerender.mjs");
    expect(script).toContain("CITY_COPY[cityCopySlugFor(city.slug)");
    // The per-entry field that used to carry the answer is gone: a second way
    // to spell the slug is how the two consumers drifted apart.
    expect(script).not.toContain("copySlug");
    const runtime = read("server/_core/prerender.ts");
    expect(runtime).toContain("const copySlug = cityCopySlugFor(cityMatch[1]);");
  });

  it("sends /city/tanger to the one URL the build writes and the sitemap lists", () => {
    const config = read("vercel.json");
    const redirect = /\{\s*"source":\s*"\/city\/tanger",\s*"destination":\s*"\/city\/tangier",\s*"permanent":\s*true\s*\}/;
    expect(config).toMatch(redirect);
  });
});

/**
 * The class, not the instance: a URL the sitemap advertises must have copy.
 *
 * /city/tangier was in the sitemap and resolved to a fallback title with no
 * body, because the copy for that city is keyed `tanger` and the resolver used
 * the URL segment as the key. Every other city worked only because its two
 * spellings are identical. This walks the sitemap's own city list and fails if
 * any of them has no copy block - so a second spelling cannot be advertised
 * again without someone noticing.
 */
describe("a city page is advertised only when it has copy", () => {
  it("resolves a copy block for every slug in the sitemap list", async () => {
    // `CITY_SITEMAP_SLUGS` is what we advertise; `MOROCCO_CITY_SLUGS` is what
    // `slugForCity` turns a city name into, and every internal link and the
    // router use it. Today's bug was the copy resolver disagreeing with the
    // catalogue, so this asserts the invariant that closes the class: whatever
    // the sitemap advertises must resolve to copy through `cityCopySlugFor`,
    // the same function both renderers use.
    const { CITY_SITEMAP_SLUGS } = await import("../shared/sitemap");
    const { cityCopySlugFor } = await import("../shared/citySlugs");
    const { cityPageCopyFor } = await import("../client/src/data/cityPageCopy");
    const missing: string[] = [];
    for (const slug of CITY_SITEMAP_SLUGS) {
      const key = cityCopySlugFor(slug);
      if (!key || !cityPageCopyFor(key)?.ar) missing.push(slug);
    }
    expect(missing).toEqual([]);
  });

  it("does not advertise any city the copy file does not cover", async () => {
    // The catalogue can generate far more city URLs than the copy file covers
    // (measured: 53 of them today). Those pages render the fallback title with
    // no body, which is allowed - a thin page that is not advertised is a
    // deliberate state - but none of them may appear in a sitemap, which is how
    // /city/tangier was published with nothing on it.
    const { CITY_SITEMAP_SLUGS } = await import("../shared/sitemap");
    const { cityCopySlugFor } = await import("../shared/citySlugs");
    const { cityPageCopyFor } = await import("../client/src/data/cityPageCopy");
    const { MOROCCO_CITY_SLUGS } = await import("../client/src/data/moroccoCities");
    const advertised = new Set(CITY_SITEMAP_SLUGS);
    const thin = Object.values(MOROCCO_CITY_SLUGS).filter((slug) => {
      const key = cityCopySlugFor(slug);
      return !key || !cityPageCopyFor(key)?.ar;
    });
    expect(thin.filter((slug) => advertised.has(slug))).toEqual([]);
  });
});
