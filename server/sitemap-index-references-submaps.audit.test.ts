import { describe, expect, it } from "vitest";
import { buildSitemapIndexXml, LISTINGS_SITEMAP_PATH, COMPANIES_SITEMAP_PATH } from "../shared/sitemap";

/**
 * The index listed only the two build-time maps. The listings and companies
 * sub-sitemaps were served and referenced by nothing, so a real agency's listing
 * would have been undiscoverable from the index the day it published.
 */
describe("sitemap index", () => {
  const xml = buildSitemapIndexXml("https://altusplace.vercel.app");

  it("references the runtime listings and companies maps", () => {
    expect(xml).toContain("https://altusplace.vercel.app" + LISTINGS_SITEMAP_PATH);
    expect(xml).toContain("https://altusplace.vercel.app" + COMPANIES_SITEMAP_PATH);
  });

  it("still references the build-time maps", () => {
    expect(xml).toContain("/sitemap-static.xml");
    expect(xml).toContain("/sitemap-cities.xml");
  });

  it("lists four sub-sitemaps", () => {
    expect((xml.match(/<sitemap>/g) ?? []).length).toBe(4);
  });
});
