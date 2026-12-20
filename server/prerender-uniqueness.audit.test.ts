import { describe, expect, it } from "vitest";
import { applyPrerenderMetadata } from "./_core/prerender";

const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head><title>old</title><meta name="description" content="old"></head><body><div id="root"></div></body></html>`;

const base = {
  title: "t",
  description: "d",
  image: "i",
  type: "website",
  robots: "index, follow",
  canonical: "https://altusplace.vercel.app/x",
};

/**
 * The shell is the home page's document, so its head carries the home page's
 * social tags. They have to be removed before the route's own are written, or
 * every bot-served page advertises the home page: measured on
 * /properties/for-rent, the served HTML carried two complete sets, the home
 * page's first, and a crawler or a link unfurler reads the first.
 */
describe("a route's head carries one set of social tags", () => {
  const SHELL = `<!doctype html><html lang="ar" dir="rtl"><head><title>home</title><meta name="description" content="home d"><meta property="og:title" content="home og"><meta property="og:url" content="https://altusplace.vercel.app/"><meta property="og:image:width" content="1200"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="home tw"></head><body><div id="root"></div></body></html>`;

  it("strips the shell's own og and twitter tags before writing the route's", () => {
    const html = applyPrerenderMetadata(SHELL, { ...base, title: "route t", description: "route d" });
    const count = (re: RegExp) => (html.match(re) ?? []).length;
    expect(count(/property="og:title"/g), "og:title appears twice").toBe(1);
    expect(count(/property="og:url"/g), "og:url appears twice").toBe(1);
    expect(count(/name="twitter:title"/g), "twitter:title appears twice").toBe(1);
    expect(count(/name="description"/g), "description appears twice").toBe(1);
    expect(html).toContain('<meta property="og:title" content="route t">');
    expect(html, "the home page's og:title survived").not.toContain("home og");
    expect(html, "the home page's twitter:title survived").not.toContain("home tw");
  });
});

describe("prerendered body", () => {
  it("puts the page's own copy inside #root", () => {
    const html = applyPrerenderMetadata(TEMPLATE, {
      ...base,
      bodyHtml: "<article><h1>كراء سيارة في الدار البيضاء</h1><p>مقدمة</p></article>",
    });
    expect(html).toContain('<div id="root"><article><h1>كراء سيارة في الدار البيضاء</h1>');
    expect(html).not.toContain('<div id="root"></div>');
  });

  it("leaves the root empty of copy when a page has no copy of its own", () => {
    const html = applyPrerenderMetadata(TEMPLATE, { ...base });
    // The site-wide link block is the only thing in the root: no other page's
    // words leak in, which is the defect this file guards.
    expect(html).toContain('<div id="root"><nav aria-label="خريطة الموقع">');
  });

  it("never lets two city pages share the same body", async () => {
    // The guard the content work is for: if two cities end up with the same
    // words, Google sees one page twice and the whole point is lost.
    const { cityPageCopyFor } = await import("../client/src/data/cityPageCopy");
    const slugs = ["casablanca", "marrakech", "agadir", "tanger", "deroua", "nouaceur", "berrechid", "mohammed-v-airport-car-rental"];
    const bodies = new Map<string, string>();
    for (const slug of slugs) {
      const block = cityPageCopyFor(slug)?.ar;
      expect(block, slug).toBeDefined();
      const html = applyPrerenderMetadata(TEMPLATE, { ...base, bodyHtml: `<article>${block!.title}${block!.intro}</article>` });
      const body = html.slice(html.indexOf('<div id="root">'));
      const owner = bodies.get(body);
      expect(owner, `${slug} renders the same body as ${owner}`).toBeUndefined();
      bodies.set(body, slug);
    }
    expect(bodies.size).toBe(slugs.length);
  });
});

/**
 * The shell is the home page's document, so stripping its social tags also
 * removes the card's own dimensions and type. They have to be written back:
 * measured on the live build 2026-12-20, every prerendered page declared
 * og:image:width 1200 and og:image:height 630 from the template, and the
 * crawler path dropped them along with the home page's stale tags.
 */
describe("the share card survives the strip", () => {
  const CARD = "https://altusplace.vercel.app/images/og-default.png";
  const PHOTO = "https://images.unsplash.com/photo-1503376780353-7e6692767b70.jpg";
  const SHELL2 = `<!doctype html><html lang="ar" dir="rtl"><head><title>home</title><meta property="og:image" content="https://altusplace.vercel.app/images/og-default.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="image/png"></head><body><div id="root"></div></body></html>`;

  it("re-declares the card's size and type after removing the shell's", () => {
    const html = applyPrerenderMetadata(SHELL2, { ...base, image: CARD });
    expect(html, "og:image:width").toContain('<meta property="og:image:width" content="1200">');
    expect(html, "og:image:height").toContain('<meta property="og:image:height" content="630">');
    expect(html, "og:image:type").toContain('<meta property="og:image:type" content="image/png">');
    expect(html, "og:image:alt").toContain('<meta property="og:image:alt"');
  });

  it("does not claim the card's size for a listing photo", () => {
    const html = applyPrerenderMetadata(SHELL2, { ...base, image: PHOTO });
    expect(html).toContain(`<meta property="og:image" content="${PHOTO}">`);
    expect(html, "a photo is not 1200x630").not.toContain("og:image:width");
    expect(html, "a photo is not necessarily a PNG").not.toContain("og:image:type");
  });
});
