import { describe, expect, it } from "vitest";
import { CITY_PAGE_COPY } from "./cityPageCopy";
import { ROUTE_PAGE_COPY } from "./routePageCopy";

const ARABIC = /[\u0600-\u06FF]/;
const LANGS = ["ar", "fr", "en"] as const;

describe("city and route page copy", () => {
  it("carries a copy block for every city slug the site links to", () => {
    expect(Object.keys(CITY_PAGE_COPY).sort()).toEqual(
      [
        "agadir",
        "berrechid",
        "casablanca",
        "deroua",
        "fes",
        "marrakech",
        "marrakech-car-rental",
        "mohammed-v-airport-car-rental",
        "nouaceur",
        "rabat",
        "tanger",
      ].sort(),
    );
    expect(Object.keys(ROUTE_PAGE_COPY).sort()).toEqual(
      ["casablanca-agadir", "casablanca-marrakech", "casablanca-tanger", "marrakech-agadir", "marrakech-essaouira"].sort(),
    );
  });

  it("has a complete block in all three languages for every page", () => {
    for (const [slug, page] of Object.entries({ ...CITY_PAGE_COPY, ...ROUTE_PAGE_COPY })) {
      for (const lang of LANGS) {
        const block = page[lang];
        expect(block.title.trim(), `${slug}.${lang}.title`).not.toBe("");
        expect(block.intro.trim().length, `${slug}.${lang}.intro`).toBeGreaterThan(80);
        expect(block.sections.length, `${slug}.${lang}.sections`).toBe(3);
        expect(block.faq.length, `${slug}.${lang}.faq`).toBe(3);
        for (const section of block.sections) {
          expect(section.h.trim(), `${slug}.${lang} heading`).not.toBe("");
          expect(section.p.trim().length, `${slug}.${lang} paragraph`).toBeGreaterThan(60);
        }
      }
    }
  });

  it("keeps Arabic out of the French and English blocks", () => {
    for (const [slug, page] of Object.entries({ ...CITY_PAGE_COPY, ...ROUTE_PAGE_COPY })) {
      for (const lang of ["fr", "en"] as const) {
        const text = JSON.stringify(page[lang]);
        expect(ARABIC.test(text), `${slug}.${lang}`).toBe(false);
      }
    }
  });

  it("never repeats a whole paragraph across two pages in the same language", () => {
    // The whole point of per-page copy: Google must not see 76 copies of one
    // page. A paragraph lifted from another page would undo that quietly.
    for (const lang of LANGS) {
      const seen = new Map<string, string>();
      for (const [slug, page] of Object.entries({ ...CITY_PAGE_COPY, ...ROUTE_PAGE_COPY })) {
        const paragraphs = [page[lang].intro, ...page[lang].sections.map((s) => s.p)];
        for (const paragraph of paragraphs) {
          const key = paragraph.trim();
          const owner = seen.get(key);
          expect(owner, `${lang}: ${slug} repeats a paragraph from ${owner}`).toBeUndefined();
          seen.set(key, slug);
        }
      }
    }
  });
});
