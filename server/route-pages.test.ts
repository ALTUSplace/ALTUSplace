/**
 * The five SEO route pages: /route/<origin>-<destination>.
 *
 * These tests hold the three things that can silently break a page like this:
 * the URL is declared to the router and the edge middleware, the prerendered
 * metadata is the page's own and not the homepage default, and the copy stays
 * inside what the platform can honestly say.
 */
import { describe, expect, it } from "vitest";
import { ROUTE_PAGES, ROUTE_PAGE_PATHS, routePageFromSlug } from "../shared/routes/routePages";
import { classifySpaPath } from "../shared/routes/spaPaths";
import { STATIC_PAGES } from "../shared/sitemap";
import { resolveRouteMetadata } from "./_core/prerender";

const SITE = "https://altusplace.vercel.app";
const sitemapPaths = STATIC_PAGES.map((entry) => entry.path);

describe("route pages are wired into the router and the sitemap", () => {
  it("ships exactly five routes", () => {
    expect(ROUTE_PAGES).toHaveLength(5);
  });

  it("declares every route slug to the SPA classifier", () => {
    for (const path of ROUTE_PAGE_PATHS) {
      expect(classifySpaPath(path)).toBe("known");
    }
  });

  it("lists every route in the static sitemap", () => {
    for (const path of ROUTE_PAGE_PATHS) {
      expect(sitemapPaths).toContain(path);
    }
  });

  it("resolves a slug to its page and rejects an unknown one", () => {
    expect(routePageFromSlug("casablanca-marrakech")?.destinationCity).toBe("مراكش");
    expect(routePageFromSlug("casablanca-algiers")).toBeNull();
    expect(routePageFromSlug(undefined)).toBeNull();
  });
});

describe("prerendered metadata is the page's own", () => {
  it("serves each route its own title and a self canonical", async () => {
    for (const page of ROUTE_PAGES) {
      const meta = await resolveRouteMetadata(`/route/${page.slug}`, SITE);
      expect(meta.title).toBe(page.titleAr);
      expect(meta.description).toBe(page.descriptionAr);
      expect(meta.canonical).toBe(`${SITE}/route/${page.slug}`);
    }
  });

  it("does not serve the homepage title to a route URL", async () => {
    const home = await resolveRouteMetadata("/", SITE);
    for (const page of ROUTE_PAGES) {
      const meta = await resolveRouteMetadata(`/route/${page.slug}`, SITE);
      expect(meta.title).not.toBe(home.title);
    }
  });

  it("answers an undeclared route slug as a soft-404, not a thin page", async () => {
    const meta = await resolveRouteMetadata("/route/casablanca-algiers", SITE);
    expect(meta.robots).toContain("noindex");
    expect(meta.notFound).toBe(true);
  });
});

describe("the copy stays inside what the platform can say", () => {
  const forbidden = ["فوري", "أرخص", "24/7", "مئات السيارات", "مجانا", "ضمان مجاني"];

  it("carries no claim the site cannot keep", () => {
    for (const page of ROUTE_PAGES) {
      const copy = [page.titleAr, page.descriptionAr, page.introAr, ...page.faq.flatMap((entry) => [entry.q, entry.a])].join(" ");
      for (const word of forbidden) {
        expect(copy, `${page.slug} contains "${word}"`).not.toContain(word);
      }
    }
  });

  it("marks every distance and drive time as approximate", () => {
    for (const page of ROUTE_PAGES) {
      expect(page.distanceKm).toBeGreaterThan(0);
      expect(page.driveTimeAr).toContain("تقريبا");
    }
  });

  it("keeps the slug shape the URL and the sitemap rely on", () => {
    for (const page of ROUTE_PAGES) {
      expect(page.slug).toMatch(/^[a-z]+-[a-z]+$/);
      expect(page.originCity.length).toBeGreaterThan(0);
      expect(page.destinationCity.length).toBeGreaterThan(0);
    }
  });
});
