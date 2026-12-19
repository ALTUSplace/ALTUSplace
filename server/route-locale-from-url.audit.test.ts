import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { routeAffordance } from "../client/src/pages/RouteLanding";

/**
 * Guard: one language per URL, with a link instead of a redirect.
 *
 * On 18 Dec the bare /route/:slug page was changed to take its language from
 * the UI language (`RouteLandingAutoLocale`). That made one URL declare two
 * languages: an English browser on the Arabic URL rendered English and set an
 * English canonical, which is the one thing hreflang cannot survive. The reason
 * was real - a French or English visitor arriving on an Arabic link was stranded
 * - so the fix is a visible link to the sibling URL, not the reverse.
 *
 * These assertions are about the shape, not the words: the bare route must pass
 * an explicit Arabic locale, the component that read the UI language must be
 * gone, and the affordance must point at the sibling URL and nothing else.
 */
const APP = readFileSync(resolve(process.cwd(), "client/src/App.tsx"), "utf8");

describe("route pages: the URL decides the language", () => {
  it("has no component that takes the route locale from the UI language", () => {
    expect(APP).not.toContain("RouteLandingAutoLocale");
    expect(APP).not.toContain("RouteLandingPage slug={slug} locale={language}");
  });

  it("renders the bare /route/:slug page as Arabic", () => {
    expect(APP).toContain('<Route path="/route/:slug">');
    expect(APP).toMatch(/path="\/route\/:slug"[\s\S]{0,200}locale="ar"/);
  });

  it("keeps the prefixed routes pinned to their own locale", () => {
    expect(APP).toMatch(/path="\/fr\/route\/:slug"[\s\S]{0,200}locale="fr"/);
    expect(APP).toMatch(/path="\/en\/route\/:slug"[\s\S]{0,200}locale="en"/);
  });

  it("offers the French URL to a French browser on the Arabic page", () => {
    expect(routeAffordance("fr-FR", "ar", "casablanca-tangier")).toEqual({
      href: "/fr/route/casablanca-tangier",
      label: "Lire cette page en français",
    });
  });

  it("offers the English URL to an English browser on the Arabic page", () => {
    expect(routeAffordance("en-GB", "ar", "casablanca-tangier")).toEqual({
      href: "/en/route/casablanca-tangier",
      label: "Read this page in English",
    });
  });

  it("offers nothing when the page is already in the browser's language", () => {
    expect(routeAffordance("fr-FR", "fr", "casablanca-tangier")).toBeNull();
    expect(routeAffordance("ar-MA", "ar", "casablanca-tangier")).toBeNull();
  });

  it("offers nothing for a language the site does not publish", () => {
    expect(routeAffordance("de-DE", "ar", "casablanca-tangier")).toBeNull();
    expect(routeAffordance(null, "ar", "casablanca-tangier")).toBeNull();
  });
});
