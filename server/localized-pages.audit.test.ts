import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { localizedPathForSwitch } from "../client/src/lib/localizedRoute";
import { LONG_TERM_RENTAL_LOCALES, longTermRentalPath } from "../shared/longTermRental";
import { ROUTE_PAGES } from "../shared/routes/routePages";

/**
 * The two page families whose URL carries the language are /long-term-rental and
 * /route/<slug>. Everything else is single-URL and takes its language from the UI,
 * so it cannot disagree with itself. These tests hold the three rules that keep
 * the localized pages honest:
 *
 *  1. switching language in the navbar navigates to the same page in the new
 *     language instead of leaving the visitor on the old URL with new chrome;
 *  2. visiting a localized page sets the context for the visit but never rewrites
 *     the visitor's stored language preference;
 *  3. each localized page links to its siblings, so a visitor who lands on the
 *     wrong language URL has a way out that is not the navbar.
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("language switching on URL-localized pages", () => {
  it("covers every locale of the long-term rental page", () => {
    expect(localizedPathForSwitch("/long-term-rental", "fr")).toBe("/fr/long-term-rental");
    expect(localizedPathForSwitch("/en/long-term-rental", "ar")).toBe("/long-term-rental");
    for (const locale of LONG_TERM_RENTAL_LOCALES) {
      expect(longTermRentalPath(locale)).toMatch(/^\/(?:(?:fr|en)\/)?long-term-rental$/);
    }
  });

  it("covers every route page", () => {
    for (const page of ROUTE_PAGES) {
      expect(localizedPathForSwitch(`/route/${page.slug}`, "fr")).toBe(`/fr/route/${page.slug}`);
      expect(localizedPathForSwitch(`/en/route/${page.slug}`, "ar")).toBe(`/route/${page.slug}`);
    }
  });

  it("the navbar navigates on a switch and stays put elsewhere", () => {
    const navbar = read("client/src/components/Navbar.tsx");
    expect(navbar).toContain("localizedPathForSwitch");
    expect(navbar).toMatch(/const localizedTarget = localizedPathForSwitch\(location, nextLanguage\)/);
    expect(navbar).toMatch(/if \(localizedTarget\) navigate\(localizedTarget\)/);
  });

  it("a localized page never rewrites the stored language preference", () => {
    const routePage = read("client/src/pages/RouteLanding.tsx");
    expect(routePage).toContain("setLanguageForVisit");
    expect(routePage, "RouteLanding must not call the persisting setLanguage").not.toMatch(/[^t]setLanguage\(locale\)/);
  });

  it("the long-term rental page links to its sibling locales", () => {
    const page = read("client/src/pages/LongTermRental.tsx");
    expect(page).toContain("LONG_TERM_RENTAL_LOCALES.filter");
    expect(page).toContain("longTermRentalPath(other)");
  });

  it("the navbar and footer send the visitor to the page in their own language", () => {
    const navbar = read("client/src/components/Navbar.tsx");
    const footer = read("client/src/components/Footer.tsx");
    // A French visitor clicking «Location longue durée» must not land on the
    // Arabic URL with French chrome around it.
    expect(navbar).toMatch(/longTermRentalPath\(language\)/);
    expect(footer).toContain("longTermRentalPath(");
    expect(navbar, "the hardcoded Arabic URL must not be the nav target").not.toMatch(/href=\{link\.href\}\n\s+onClick/);
  });
});
