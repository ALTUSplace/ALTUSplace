import { describe, expect, it } from "vitest";
import {
  buildSitemapIndexFromChildren,
  COMPANIES_SITEMAP_PATH,
  LISTINGS_SITEMAP_PATH,
} from "../shared/sitemap";

/**
 * The index names the runtime sub-sitemaps when they carry URLs.
 *
 * It used to be a build artifact that always named all four children, so it
 * advertised two empty maps and could not know that the first real listing would
 * fill one. The index is a runtime route now and this is the decision it uses.
 */
describe("sitemap index", () => {
  const SITE = "https://altusplace.vercel.app";
  const withInventory = buildSitemapIndexFromChildren(SITE, [
    { path: "/sitemap-static.xml", urlCount: 40 },
    { path: "/sitemap-cities.xml", urlCount: 18 },
    { path: LISTINGS_SITEMAP_PATH, urlCount: 3 },
    { path: COMPANIES_SITEMAP_PATH, urlCount: 1 },
  ]);

  it("references the runtime listings and companies maps when they have entries", () => {
    expect(withInventory).toContain(SITE + LISTINGS_SITEMAP_PATH);
    expect(withInventory).toContain(SITE + COMPANIES_SITEMAP_PATH);
  });

  it("still references the build-time maps", () => {
    expect(withInventory).toContain("/sitemap-static.xml");
    expect(withInventory).toContain("/sitemap-cities.xml");
  });

  it("lists four sub-sitemaps when all four have entries", () => {
    expect((withInventory.match(/<sitemap>/g) ?? []).length).toBe(4);
  });

  it("leaves out a child that answers empty", () => {
    const empty = buildSitemapIndexFromChildren(SITE, [
      { path: "/sitemap-static.xml", urlCount: 40 },
      { path: "/sitemap-cities.xml", urlCount: 18 },
      { path: LISTINGS_SITEMAP_PATH, urlCount: 0 },
      { path: COMPANIES_SITEMAP_PATH, urlCount: 0 },
    ]);
    expect(empty).not.toContain(LISTINGS_SITEMAP_PATH);
    expect(empty).not.toContain(COMPANIES_SITEMAP_PATH);
    expect((empty.match(/<sitemap>/g) ?? []).length).toBe(2);
  });
});
