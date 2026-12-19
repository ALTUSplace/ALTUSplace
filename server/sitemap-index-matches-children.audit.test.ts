/**
 * The index and the children must agree, and one function decides for both.
 *
 * The index advertised two children that answered an empty urlset, because it was
 * written at build time and the children are built from the database. This runs
 * the same fixture through the decision and through the child it names: whatever
 * the index lists answers with real `<loc>`s, and whatever has `<loc>`s is listed.
 */
import { describe, expect, it } from "vitest";

import { buildListingsSitemap, buildRuntimeSitemapIndex, countSitemapUrls, sitemapChildCounts } from "./_core/sitemap";
import { LISTINGS_SITEMAP_PATH } from "../shared/sitemap";

const row = (id: number, demo: boolean) => ({
  id,
  category: "car",
  createdAt: "2026-12-15",
  ownerOpenId: demo ? "demo-owner-id" : "agency-owner-id",
});

describe("the index lists exactly the children that answer with URLs", () => {
  it("a demo-only catalogue: the listings child is not advertised", async () => {
    const fetcher = async () => [row(1, true), row(2, true)];
    const index = await buildRuntimeSitemapIndex(fetcher);
    const child = await buildListingsSitemap(fetcher);

    expect(countSitemapUrls(child)).toBe(0);
    expect(index).not.toContain(LISTINGS_SITEMAP_PATH);
    // The two build-time children always have URLs.
    expect(index).toContain("/sitemap-static.xml");
    expect(index).toContain("/sitemap-cities.xml");
  });

  it("one real listing: the child is advertised and it answers", async () => {
    const fetcher = async () => [row(1, true), row(7, false)];
    const index = await buildRuntimeSitemapIndex(fetcher);
    const child = await buildListingsSitemap(fetcher);

    expect(countSitemapUrls(child)).toBe(1);
    expect(index).toContain(LISTINGS_SITEMAP_PATH);
  });

  it("every child the index names has a count above zero", async () => {
    const counts = await sitemapChildCounts(async () => [row(7, false)]);
    const index = await buildRuntimeSitemapIndex(async () => [row(7, false)]);
    for (const child of counts) {
      const listed = index.includes(child.path);
      expect(listed, `${child.path} listed=${listed} but urlCount=${child.urlCount}`).toBe(child.urlCount > 0);
    }
  });
});
