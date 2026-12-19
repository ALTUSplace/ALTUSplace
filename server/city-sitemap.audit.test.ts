import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CITY_SITEMAP_SLUGS, buildCitiesSitemap } from "@shared/sitemap";
import { CITY_PAGE_COPY } from "../client/src/data/cityPageCopy";
import { cityFromSlug } from "../client/src/data/moroccoCities";

/**
 * The sitemap used to advertise six cities from a hand-kept list in
 * `scripts/sitemap.mjs`, while eleven city pages existed. Berrechid, Deroua and
 * Nouaceur were published and in no sitemap; `/city/tanger`, an alias, was
 * listed instead of the canonical `/city/tangier`. This walks the real copy keys
 * and the real slug resolver, so the two cannot drift again without a red test.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

/** Copy key -> the slug that actually renders it. `tangier` renders `tanger`'s copy. */
const COPY_SLUG_ALIAS: Record<string, string> = { tangier: "tanger" };

describe("the city sitemap lists the pages that exist", () => {
  it("names the cities that were missing", () => {
    for (const slug of ["berrechid", "deroua", "nouaceur", "tangier"]) {
      expect(CITY_SITEMAP_SLUGS).toContain(slug);
    }
  });

  it("does not advertise the alias instead of the canonical page", () => {
    expect(CITY_SITEMAP_SLUGS).not.toContain("tanger");
    expect(cityFromSlug("tanger")).toBe(cityFromSlug("tangier"));
  });

  it("has copy for every city it lists", () => {
    for (const slug of CITY_SITEMAP_SLUGS) {
      const copyKey = COPY_SLUG_ALIAS[slug] ?? slug;
      expect(CITY_PAGE_COPY[copyKey], `${slug} is in the sitemap but has no copy`).toBeTruthy();
    }
  });

  it("lists every city that has copy and a resolvable slug", () => {
    const notACity = new Set(["marrakech-car-rental", "mohammed-v-airport-car-rental"]);
    for (const copyKey of Object.keys(CITY_PAGE_COPY)) {
      if (notACity.has(copyKey)) continue;
      const slug = copyKey === "tanger" ? "tangier" : copyKey;
      expect(CITY_SITEMAP_SLUGS, `${slug} has copy and a page but is not in the sitemap`).toContain(slug);
    }
  });

  it("writes one <loc> per city, plus the two bespoke location pages", () => {
    const xml = buildCitiesSitemap("https://altusplace.vercel.app", [...CITY_SITEMAP_SLUGS]);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(locs).toHaveLength(CITY_SITEMAP_SLUGS.length + 2);
    for (const slug of ["deroua", "nouaceur", "berrechid", "tangier"]) {
      expect(locs).toContain(`https://altusplace.vercel.app/city/${slug}`);
    }
    expect(locs.some((loc) => loc.endsWith("/city/tanger"))).toBe(false);
  });

  it("is what the build script actually uses", () => {
    const script = read("scripts/sitemap.mjs");
    expect(script).toContain("CITY_SITEMAP_SLUGS");
    expect(script).not.toMatch(/const CITY_SLUGS = \[/);
  });
});
