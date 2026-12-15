/**
 * The five SEO route pages: /route/<origin>-<destination> in Arabic, and
 * /fr/route/... plus /en/route/... for the other two languages.
 *
 * These tests hold the things that can silently break a page like this: the URL
 * is declared to the router and the edge middleware, the prerendered metadata is
 * the page's own in the language of the URL, the sitemap lists all fifteen URLs
 * with reciprocal hreflang, and the copy stays inside what the platform can
 * honestly say.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ROUTE_LOCALES,
  ROUTE_PAGES,
  ROUTE_PAGE_PATHS,
  routeAlternates,
  routeAvailableLocales,
  routeCopyFor,
  routePageFromSlug,
  routePathFor,
  type RoutePage,
} from "../shared/routes/routePages";
import { classifySpaPath } from "../shared/routes/spaPaths";
import { buildStaticSitemap, STATIC_PAGES } from "../shared/sitemap";
import { resolveRouteMetadata } from "./_core/prerender";

const SITE = "https://altusplace.vercel.app";
const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string): string => readFileSync(resolve(root, relativePath), "utf8");
const sitemapPaths = STATIC_PAGES.map((entry) => entry.path);

describe("route pages are wired into the router and the sitemap", () => {
  it("ships exactly the five approved routes", () => {
    expect(ROUTE_PAGES.map((page) => page.slug).sort()).toEqual([
      "casablanca-agadir",
      "casablanca-marrakech",
      "casablanca-tangier",
      "marrakech-agadir",
      "marrakech-essaouira",
    ]);
  });

  it("declares every route URL in every locale to the SPA classifier", () => {
    expect(ROUTE_PAGE_PATHS).toHaveLength(15);
    for (const path of ROUTE_PAGE_PATHS) {
      expect(classifySpaPath(path), `${path} is not classified known`).toBe("known");
    }
  });

  it("lists all fifteen route URLs in the static sitemap", () => {
    for (const path of ROUTE_PAGE_PATHS) {
      expect(sitemapPaths, `${path} missing from the sitemap`).toContain(path);
    }
    expect(sitemapPaths.filter((path) => /(^|\/)route\//.test(path))).toHaveLength(15);
  });

  it("never spells the destination the wrong way", () => {
    // «casablanca-tanger» is a slug that does not exist; the approved one is
    // «casablanca-tangier». A stray spelling would create a dead URL.
    const generated = buildStaticSitemap(SITE);
    const sources = [
      read("shared/routes/routePages.ts"),
      read("shared/sitemap.ts"),
      generated,
    ];
    for (const source of sources) {
      expect(source).not.toContain("casablanca-tanger");
    }
  });

  it("gives every route URL its three siblings and an x-default", () => {
    for (const page of ROUTE_PAGES) {
      const alternates = routeAlternates(page.slug);
      expect(alternates.map((alternate) => alternate.hreflang).sort()).toEqual([
        "ar",
        "en",
        "fr",
        "x-default",
      ]);
      expect(alternates.find((alternate) => alternate.hreflang === "x-default")?.path).toBe(
        routePathFor(page.slug, "ar"),
      );
      const xml = buildStaticSitemap(SITE);
      for (const alternate of alternates) {
        expect(xml).toContain(`href="${SITE}${alternate.path}"`);
      }
    }
  });

  it("resolves a slug to its page and rejects an unknown one", () => {
    expect(routePageFromSlug("casablanca-marrakech")?.labels.ar.destination).toBe("مراكش");
    expect(routePageFromSlug("casablanca-algiers")).toBeNull();
    expect(routePageFromSlug(undefined)).toBeNull();
  });
});

describe("prerendered metadata is the page's own, in the URL's language", () => {
  it("serves each route its own title and a self canonical", async () => {
    for (const page of ROUTE_PAGES) {
      for (const locale of ROUTE_LOCALES) {
        const path = routePathFor(page.slug, locale);
        const copy = routeCopyFor(page, locale)!;
        const meta = await resolveRouteMetadata(path, SITE);
        expect(meta.title, path).toBe(copy.title);
        expect(meta.description, path).toBe(copy.description);
        expect(meta.canonical, path).toBe(`${SITE}${path}`);
        expect(meta.alternates).toHaveLength(4);
      }
    }
  });

  it("does not serve the homepage title to a route URL", async () => {
    const home = await resolveRouteMetadata("/", SITE);
    for (const path of ROUTE_PAGE_PATHS) {
      const meta = await resolveRouteMetadata(path, SITE);
      expect(meta.title, path).not.toBe(home.title);
    }
  });

  it("answers an undeclared route slug as a soft-404, not a thin page", async () => {
    for (const path of ["/route/casablanca-algiers", "/fr/route/casablanca-algiers"]) {
      const meta = await resolveRouteMetadata(path, SITE);
      expect(meta.robots).toContain("noindex");
      expect(meta.notFound).toBe(true);
    }
  });
});

describe("the copy stays inside what the platform can say", () => {
  const forbidden = ["فوري", "أرخص", "24/7", "مئات السيارات", "مجانا", "ضمان مجاني"];

  it("carries no claim the site cannot keep", () => {
    for (const page of ROUTE_PAGES) {
      for (const locale of ROUTE_LOCALES) {
        const copy = routeCopyFor(page, locale)!;
        const text = [
          copy.h1,
          copy.title,
          copy.description,
          copy.intro,
          copy.availableBody,
          copy.returnBody,
          copy.roadBody,
          ...copy.howSteps,
          ...copy.faq.flatMap((entry) => [entry.q, entry.a]),
        ].join(" ");
        for (const word of forbidden) {
          expect(text, `${page.slug} (${locale}) contains "${word}"`).not.toContain(word);
        }
      }
    }
  });

  it("marks every distance and drive time as approximate", () => {
    for (const page of ROUTE_PAGES) {
      expect(page.distanceKm).toBeGreaterThan(0);
      expect(page.distanceLabel.ar).toContain("حوالي");
      expect(page.driveTimeLabel.ar).toContain("حوالي");
      expect(page.distanceLabel.fr).toContain("environ");
      expect(page.distanceLabel.en).toContain("about");
    }
  });

  it("carries the corrected distances the SEO review signed off", () => {
    const byslug = new Map(ROUTE_PAGES.map((page) => [page.slug, page]));
    expect(byslug.get("casablanca-agadir")?.distanceKm).toBe(460);
    expect(byslug.get("marrakech-essaouira")?.distanceKm).toBe(185);
    // Marrakech–Essaouira is 2 h 45, not 2 h 30: the correction must reach all
    // three languages, not just the Arabic page.
    for (const locale of ROUTE_LOCALES) {
      const drive = byslug.get("marrakech-essaouira")?.driveTimeLabel[locale] ?? "";
      expect(drive, locale).toMatch(/45/);
    }
  });

  it("keeps the slug shape the URL and the sitemap rely on", () => {
    for (const page of ROUTE_PAGES) {
      expect(page.slug).toMatch(/^[a-z]+-[a-z]+$/);
      expect(page.originCity.length).toBeGreaterThan(0);
      expect(page.labels.ar.destination.length).toBeGreaterThan(0);
      expect(page.labels.fr.destination.length).toBeGreaterThan(0);
    }
  });

  it("has approved copy in all three languages for every route", () => {
    for (const page of ROUTE_PAGES) {
      for (const locale of ROUTE_LOCALES) {
        const copy = routeCopyFor(page, locale)!;
        expect(copy.h1.length, `${page.slug} ${locale} h1`).toBeGreaterThan(0);
        expect(copy.title, `${page.slug} ${locale} title`).toContain("ALTUSplace");
        expect(copy.intro.length, `${page.slug} ${locale} intro`).toBeGreaterThan(80);
        expect(copy.faq.length, `${page.slug} ${locale} faq`).toBeGreaterThanOrEqual(3);
        expect(copy.howSteps.length, `${page.slug} ${locale} steps`).toBeGreaterThanOrEqual(3);
        expect(copy.conditionsText, `${page.slug} ${locale} conditions`).toContain(
          copy.conditionsPath,
        );
      }
    }
  });
});

describe("a language with no copy is a 404, not Arabic in disguise", () => {
  /** A route that is written in Arabic and French only. */
  const partial: RoutePage = {
    ...ROUTE_PAGES[0],
    copy: { ar: ROUTE_PAGES[0].copy.ar, fr: ROUTE_PAGES[0].copy.fr } as RoutePage["copy"],
  };

  it("returns null instead of falling back to Arabic", () => {
    expect(routeCopyFor(partial, "en")).toBeNull();
    expect(routeCopyFor(partial, "fr")).not.toBeNull();
  });

  it("lists only the languages that exist", () => {
    expect(routeAvailableLocales(partial)).toEqual(["ar", "fr"]);
  });

  it("keeps a missing language out of the hreflang set", () => {
    for (const page of ROUTE_PAGES) {
      const alternates = routeAlternates(page.slug);
      const languages = alternates
        .map((alternate) => alternate.hreflang)
        .filter((tag) => tag !== "x-default");
      expect(languages.sort()).toEqual([...routeAvailableLocales(page)].sort());
    }
  });

  it("keeps the sitemap in step with the copy that exists", () => {
    // shared/sitemap.ts is dependency-free by contract, so it carries its own
    // locale list. This test is what keeps that list honest: a route whose
    // French or English copy disappears fails here before it reaches a crawler.
    const sitemapRoutePaths = STATIC_PAGES.map((entry) => entry.path).filter((path) =>
      /(^|\/)route\//.test(path),
    );
    for (const page of ROUTE_PAGES) {
      for (const locale of ROUTE_LOCALES) {
        const path = routePathFor(page.slug, locale);
        if (routeCopyFor(page, locale)) {
          expect(sitemapRoutePaths, `${path} has copy but is not in the sitemap`).toContain(path);
        } else {
          expect(sitemapRoutePaths, `${path} has no copy but is in the sitemap`).not.toContain(path);
        }
      }
    }
  });
});

describe("the crawler and the page agree on noindex", () => {
  it("serves a route with visible cars as indexable", async () => {
    // No database in this test, so the count is unknown and the page stays
    // indexable: a transient database error must not deindex a live page.
    const meta = await resolveRouteMetadata("/route/casablanca-marrakech", SITE);
    expect(meta.robots).toContain("index");
    expect(meta.notFound).toBeUndefined();
  });

  it("counts with the same filter the page uses", () => {
    // The prerenderer must not roll its own visibility rule: the shared filter
    // is what hides a photo-less, lorem or demo-owned row.
    const source = read("server/_core/prerender.ts");
    expect(source).toContain("filterMarketplaceListings");
    expect(source).toContain("matchListingCity");
    expect(source).toContain("countVisibleCarsInCity");
    expect(source).toContain("visibleCars === null || visibleCars > 0");
  });
});
