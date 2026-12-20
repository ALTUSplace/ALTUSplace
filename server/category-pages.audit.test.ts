import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CATEGORY_CANONICAL_PATH,
  CATEGORY_LOCALES,
  categoryCanonicalPath,
  categoryCopyFor,
  categoryKindFromType,
  isIndexableSearchView,
} from "../shared/routes/categoryPages";
import { formatTitle } from "../shared/pageTitle";
import { injectPrerenderMetadata } from "./_core/prerender";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head><title>shell</title>
<meta name="description" content="shell">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://altusplace.vercel.app/">
</head><body><div id="root"></div></body></html>`;

const head = (html: string, pattern: RegExp) => (html.match(pattern) ?? [])[1] ?? "";

describe("category pages: one source for the client and the prerenderer", () => {
  it("maps every ?type= value the search page accepts to a category", () => {
    expect(categoryKindFromType("car")).toBe("car");
    expect(categoryKindFromType("property")).toBe("property");
    // An office is a stay, not a third category.
    expect(categoryKindFromType("office")).toBe("property");
    expect(categoryKindFromType("")).toBeNull();
    expect(categoryKindFromType(null)).toBeNull();
  });

  it("gives each category and language its own title, description and h1", () => {
    for (const kind of ["car", "property"] as const) {
      for (const locale of CATEGORY_LOCALES) {
        const copy = categoryCopyFor(kind, locale);
        expect(copy.title.length).toBeGreaterThan(10);
        expect(copy.description.length).toBeGreaterThan(60);
        expect(copy.h1.length).toBeGreaterThan(5);
      }
      // The two categories must not share a title in the same language: that is
      // the defect this module exists to prevent.
      expect(categoryCopyFor(kind, "ar").title).not.toBe(
        categoryCopyFor(kind === "car" ? "property" : "car", "ar").title,
      );
    }
  });

  it("keeps the car view as the only indexable search view", () => {
    expect(isIndexableSearchView("car")).toBe(true);
    expect(isIndexableSearchView("property")).toBe(false);
    expect(isIndexableSearchView(null)).toBe(false);
    expect(categoryCanonicalPath("property")).toBe("/properties/for-rent");
  });

  it("prerenders /search?type=car with its own title, h1 and canonical", async () => {
    const html = await injectPrerenderMetadata(TEMPLATE, "/search?type=car");
    expect(head(html, /<title>([\s\S]*?)<\/title>/)).toBe(formatTitle(categoryCopyFor("car", "ar").title));
    expect(head(html, /<link rel="canonical" href="([^"]+)"/)).toBe(
      `https://altusplace.vercel.app${CATEGORY_CANONICAL_PATH.car}`,
    );
    expect(html).toContain(categoryCopyFor("car", "ar").h1);
  });

  it("canonicalises the property view to the hub instead of opening a second one", async () => {
    const html = await injectPrerenderMetadata(TEMPLATE, "/search?type=property");
    expect(head(html, /<link rel="canonical" href="([^"]+)"/)).toBe(
      "https://altusplace.vercel.app/properties/for-rent",
    );
    expect(head(html, /<meta name="robots" content="([^"]+)"/)).toContain("noindex");
  });

  it("keeps the untyped search out of the index and out of the sitemap", async () => {
    const html = await injectPrerenderMetadata(TEMPLATE, "/search");
    expect(head(html, /<meta name="robots" content="([^"]+)"/)).toContain("noindex");
    expect(read("shared/sitemap.ts")).not.toMatch(/path:\s*"\/search"/);
  });

  it("no longer lets the category count as a thin-content filter", () => {
    // The client used to noindex ?type=car after hydration while the prerender
    // said index: two authors, two answers, on the same URL.
    const source = read("client/src/pages/Search.tsx");
    const hasActiveFilters = source.slice(
      source.indexOf("const hasActiveFilters"),
      source.indexOf("const resultsEmpty"),
    );
    expect(hasActiveFilters).not.toContain("typeFilter");
  });

  it("carries the one-string typo fix into the city copy", () => {
    expect(read("client/src/data/cityPageCopy.json")).not.toContain("فحسب وقتك");
  });
});
