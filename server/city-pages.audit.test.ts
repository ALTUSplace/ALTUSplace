import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { applyPrerenderMetadata } from "./_core/prerender";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head><title>ALTUSplace</title>
<meta name="description" content="old"></head><body><div id="root"></div></body></html>`;

const metadata = {
  title: "كراء السيارات في الدار البيضاء | ALTUSplace",
  description: "وصف",
  canonical: "https://altusplace.vercel.app/city/casablanca",
  image: "https://altusplace.vercel.app/og.png",
  type: "website",
  robots: "index, follow, max-image-preview:large",
};

/**
 * City pages (2026-12-16): a city page whose offers arrive only through
 * client-side tRPC was, to a crawler that does not run JavaScript, a title with
 * nothing under it. The page now carries the first offers in the served HTML,
 * and an empty city is noindex until there is inventory to show.
 */
describe("city page contracts", () => {
  it("server-renders the offers inside the app root", () => {
    const html = applyPrerenderMetadata(TEMPLATE, {
      ...metadata,
      bodyHtml: "<section><h1>الكراء في الدار البيضاء</h1></section>",
    });
    expect(html).toContain('<div id="root"><section><h1>الكراء في الدار البيضاء</h1></section></div>');
  });

  it("leaves the root empty when there is nothing to render", () => {
    const html = applyPrerenderMetadata(TEMPLATE, { ...metadata, bodyHtml: "" });
    expect(html).toContain('<div id="root"></div>');
  });

  it("still writes the head tags whether or not there is body content", () => {
    const withBody = applyPrerenderMetadata(TEMPLATE, { ...metadata, bodyHtml: "<p>x</p>" });
    const without = applyPrerenderMetadata(TEMPLATE, { ...metadata });
    for (const html of [withBody, without]) {
      expect(html).toContain(`<link rel="canonical" href="${metadata.canonical}">`);
      expect(html).toContain('<meta name="robots" content="index, follow, max-image-preview:large">');
    }
  });

  it("is noindex with no inventory, indexable with inventory, and indexable when the database cannot answer", () => {
    const server = read("server/_core/prerender.ts");
    // null from the database must not deindex a page on a transient error
    expect(server).toContain("const hasInventory = offers === null || offers.length > 0;");
    expect(server).toContain(
      'robots: hasInventory ? "index, follow, max-image-preview:large" : "noindex, follow",',
    );
  });

  it("lists a link, a title and a price per offer, all escaped", () => {
    const server = read("server/_core/prerender.ts");
    expect(server).toContain("async function visibleListingsInCity(");
    // the same visibility filter the page uses, so page and crawler cannot disagree
    expect(server).toContain("filterMarketplaceListings(");
    expect(server).toContain("${escapeHtml(offer.title)}");
    expect(server).toContain("escapeHtml(`${origin}${path}`)");
    // at most four offers in the served HTML
    expect(server).toContain("cityOffersHtml(city, offers.slice(0, 4), origin)");
  });

  it("gives an agency a door of its own instead of the owner setup form", () => {
    const login = read("client/src/pages/Login.tsx");
    expect(login).toContain("agencyLogin:");
    expect(login).toContain('href="/become-agency"');
    // the old label sent partners to the owner form
    expect(login).not.toContain('ownerLogin: "Owner & partner login"');
  });
});
