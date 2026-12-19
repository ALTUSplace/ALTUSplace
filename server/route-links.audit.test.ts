import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROUTE_PAGES, routePathFor } from "../shared/routes/routePages";
import { routeLinksFor } from "../client/src/components/RouteLinks";

/**
 * Google discovered all fifteen route URLs through the sitemap and crawled none:
 * Search Console said "Aucune page d'origine détectée", because `ROUTE_PAGES` was
 * imported by exactly one file — the route page itself. These assertions are the
 * links that give the crawler a path in from pages it already visits.
 */
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

describe("route links", () => {
  it("links every route page from the hub", () => {
    const hub = routeLinksFor(undefined, "ar");
    expect(hub.length).toBe(ROUTE_PAGES.length);
    const slugs = hub.map((link) => link.slug);
    for (const page of ROUTE_PAGES) expect(slugs).toContain(page.slug);
  });

  it("shows only that city's routes on a city page", () => {
    // The spec said two for Casablanca; the catalogue has three routes leaving
    // Casablanca, so the assertion follows ROUTE_PAGES rather than the estimate.
    const expected = ROUTE_PAGES.filter((page) => page.originSlug === "casablanca").length;
    const casablanca = routeLinksFor("casablanca", "ar");
    expect(casablanca.length).toBe(expected);
    expect(casablanca.every((link) => link.slug.startsWith("casablanca-"))).toBe(true);
    expect(routeLinksFor("marrakech", "ar").length).toBe(
      ROUTE_PAGES.filter((page) => page.originSlug === "marrakech").length,
    );
    expect(routeLinksFor("rabat", "ar")).toEqual([]);
  });

  it("points the arrow the way each language reads", () => {
    // Arabic runs right to left, so its arrow points left; French and English
    // pointed left too, which read backwards on the page.
    for (const link of routeLinksFor(undefined, "ar")) expect(link.label).toContain(" ← ");
    for (const language of ["fr", "en"] as const) {
      for (const link of routeLinksFor(undefined, language)) {
        expect(link.label).toContain(" → ");
        expect(link.label).not.toContain("←");
      }
    }
  });

  it("keeps the visitor in their language", () => {
    const fr = routeLinksFor(undefined, "fr");
    for (const link of fr) expect(link.href).toBe(routePathFor(link.slug, "fr"));
    expect(fr[0]!.href.startsWith("/fr/route/")).toBe(true);
  });

  it("is rendered on the hub and on the city pages, and reachable from the footer", () => {
    const page = read("client/src/pages/LocationLanding.tsx");
    expect(page).toContain("<RouteLinks />");
    expect(page).toContain("<RouteLinks originSlug={slug} />");
    const footer = read("client/src/components/Footer.tsx");
    expect(footer).toContain('href: "/locations"');
  });
});
