import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { routeAffordance } from "../client/src/pages/RouteLanding";

/**
 * One language per URL, and a way out for a visitor whose browser disagrees.
 *
 * This guard used to assert the opposite: that `/route/:slug` took its locale
 * from the language context (`RouteLandingAutoLocale`). That was the 18 Dec
 * change that made one URL declare two languages - an English browser on the
 * Arabic URL rendered English and set an English canonical - which hreflang
 * cannot survive. The rule is now the address decides, and the reason the
 * change was made (a French or English visitor stranded on an Arabic link) is
 * answered by a link to the sibling URL instead of by a redirect.
 *
 * So this asserts the rule, not the component: the bare route is Arabic, the
 * prefixed routes are pinned, no component reads the UI language for a route
 * locale, and the language link appears only when it can help.
 */

const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("route landing pages: the URL decides the language", () => {
  it("the bare /route/:slug route is Arabic, whatever the UI language is", () => {
    const app = read("client/src/App.tsx");
    // No component may derive a route locale from the UI language again.
    expect(app).not.toContain("RouteLandingAutoLocale");
    expect(app).not.toContain("locale={language}");
    const bare = app.slice(app.indexOf('<Route path="/route/:slug">'), app.indexOf('<Route path="/fr/route/:slug">'));
    expect(bare).toContain('locale="ar"');
  });

  it("the prefixed routes stay pinned to their own locale", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('<RouteLandingPage slug={slug} locale="fr" />');
    expect(app).toContain('<RouteLandingPage slug={slug} locale="en" />');
  });

  it("a language link appears only when the browser's language differs and a translation exists", () => {
    // The rule, not the markup: fr-FR on the Arabic page points at the French
    // URL, en-GB at the English one, the page's own language and anything the
    // site does not publish offer nothing.
    expect(routeAffordance("fr-FR", "ar", "casablanca-tangier")).toEqual({
      href: "/fr/route/casablanca-tangier",
      label: "Lire cette page en français",
    });
    expect(routeAffordance("en-GB", "ar", "casablanca-tangier")?.href).toBe("/en/route/casablanca-tangier");
    expect(routeAffordance("fr-FR", "fr", "casablanca-tangier")).toBeNull();
    expect(routeAffordance("de-DE", "ar", "casablanca-tangier")).toBeNull();
  });
});
