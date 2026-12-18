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

describe("prerendered body", () => {
  it("puts the page's own copy inside #root", () => {
    const html = applyPrerenderMetadata(TEMPLATE, {
      ...base,
      bodyHtml: "<article><h1>كراء سيارة في الدار البيضاء</h1><p>مقدمة</p></article>",
    });
    expect(html).toContain('<div id="root"><article><h1>كراء سيارة في الدار البيضاء</h1>');
    expect(html).not.toContain('<div id="root"></div>');
  });

  it("leaves the shell untouched when a page has no copy of its own", () => {
    const html = applyPrerenderMetadata(TEMPLATE, { ...base });
    expect(html).toContain('<div id="root"></div>');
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
