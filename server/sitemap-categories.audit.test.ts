import { describe, expect, it } from "vitest";
import { buildCategoriesSitemap, buildRuntimeSitemapIndex, SEO_SITE_URL } from "./_core/sitemap";
import { CATEGORIES_SITEMAP_PATH } from "../shared/sitemap";

/**
 * The category landing pages are indexable only while they have inventory, so
 * their sitemap is built from the database at request time. These assertions are
 * the rule, not the current catalogue: a page that answers noindex must not be
 * advertised, and a page that answers index must not be missing.
 */
const row = (over: Partial<Parameters<typeof buildCategoriesSitemap>[0] extends never ? never : Record<string, unknown>>) => ({
  category: "car",
  city: "الدار البيضاء",
  title: "Dacia Logan",
  description: "سيارة للكراء في الدار البيضاء.",
  imageUrl: "/images/cars/dacia-logan-1.jpg",
  images: null,
  ownerOpenId: "agency-open-id",
  ...over,
});

describe("category sitemap", () => {
  it("lists the car landing page when a car is live", async () => {
    const xml = await buildCategoriesSitemap(async () => [row({})]);
    expect(xml).toContain(`${SEO_SITE_URL}/search?type=car`);
  });

  it("lists a property city page when that city has a property", async () => {
    const xml = await buildCategoriesSitemap(async () => [
      row({ category: "apartment", city: "مراكش" }),
    ]);
    expect(xml).toContain(`${SEO_SITE_URL}/properties/for-rent/marrakech`);
    // No car is live, so the car landing page is not advertised.
    expect(xml).not.toContain("/search?type=car");
  });

  it("leaves out a city with no property", async () => {
    const xml = await buildCategoriesSitemap(async () => [
      row({ category: "apartment", city: "مراكش" }),
    ]);
    expect(xml).not.toContain("/properties/for-rent/casablanca");
    expect(xml).not.toContain("/properties/for-rent/agadir");
  });

  it("lists one URL per city, not one per property", async () => {
    const xml = await buildCategoriesSitemap(async () => [
      row({ category: "apartment", city: "الدار البيضاء" }),
      row({ category: "villa", city: "الدار البيضاء" }),
      row({ category: "apartment", city: "الدار البيضاء" }),
    ]);
    const casablanca = xml.match(/\/properties\/for-rent\/casablanca/g) ?? [];
    expect(casablanca.length).toBe(1);
  });

  it("lists the seeded showcase rows the pages show, even though another rule calls them demo", async () => {
    // `listingOwnerFlags` marks this owner demo by openId; the pages keep it
    // visible through SEEDED_CATALOG_PROVIDER_NAME, so /search?type=car answers
    // index with these cards and the map has to say the same thing.
    const xml = await buildCategoriesSitemap(async () => [
      row({ ownerOpenId: "demo-owner-id", ownerName: "altusplace demo partner" }),
      row({ category: "apartment", city: "الدار البيضاء", ownerOpenId: "demo-owner-id", ownerName: "altusplace demo partner" }),
    ]);
    expect(xml).toContain(`${SEO_SITE_URL}/search?type=car`);
    expect(xml).toContain(`${SEO_SITE_URL}/properties/for-rent/casablanca`);
  });

  it("drops a listing the site would not show", async () => {
    // No image and no title: the same row is hidden in the browser, so the city
    // page answers noindex and must not be advertised.
    const xml = await buildCategoriesSitemap(async () => [
      row({ category: "apartment", city: "أغادير", title: "", imageUrl: null, images: [] }),
    ]);
    expect(xml).not.toContain("/properties/for-rent/agadir");
  });

  it("is an empty urlset, not an error, when nothing is live", async () => {
    const xml = await buildCategoriesSitemap(async () => []);
    expect(xml).toContain("<urlset");
    expect(xml).not.toContain("<loc>");
  });

  it("is advertised by the index only when it carries URLs", async () => {
    const index = await buildRuntimeSitemapIndex(async () => []);
    expect(index).not.toContain(CATEGORIES_SITEMAP_PATH);
  });
});
