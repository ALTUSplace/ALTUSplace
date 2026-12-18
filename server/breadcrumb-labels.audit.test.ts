import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The breadcrumb is on every page. It printed the English word "Property" in
 * the middle of an Arabic trail, because `/car` and `/property` had no entry in
 * the language map and fell through to the slug humaniser.
 *
 * Two rules hold from now on: every crumb label comes from the language map or
 * the page's registered name, never from a bare slug; and no crumb is English on
 * an Arabic or French page.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const nav = read("client/src/components/BreadcrumbNav.tsx");
// The language map lives in its own module so a test can walk every route.
const routes = read("client/src/lib/breadcrumbRoutes.ts");

describe("breadcrumb crumbs", () => {
  it("names the car and property families in all three languages", () => {
    for (const expected of [
      'ar: "السيارات"',
      'fr: "Voitures"',
      'en: "Cars"',
      'ar: "العقارات"',
      'fr: "Immobilier"',
      'en: "Property"',
    ]) {
      expect(routes, expected).toContain(expected);
    }
    // The family paths must be map keys, not something the humaniser produces.
    expect(routes).toMatch(/"\/car":\s*\{/);
    expect(routes).toMatch(/"\/property":\s*\{/);
  });

  it("puts the provider above the routes, so pages and the breadcrumb share it", () => {
    // 2026-12-18: the provider wrapped only <BreadcrumbNav />. The routed pages
    // render inside <RoutedContent /> elsewhere in the tree, so every page read
    // the default context, where setLabel is a no-op, and the last crumb kept the
    // family label. One provider has to wrap both the nav and the routes.
    const app = read("client/src/App.tsx");
    const open = app.indexOf("<BreadcrumbLabelProvider>");
    expect(open, "no provider in App.tsx").toBeGreaterThan(-1);
    expect(app.indexOf("<BreadcrumbNav />")).toBeGreaterThan(open);
    expect(app.indexOf("<RoutedContent />")).toBeGreaterThan(open);
    expect(app.indexOf("</BreadcrumbLabelProvider>")).toBeGreaterThan(app.indexOf("<RoutedContent />"));
    expect(app).not.toMatch(/<BreadcrumbLabelProvider>\s*<BreadcrumbNav \/>\s*<\/BreadcrumbLabelProvider>/);
  });

  it("draws one trail per page, from one component", () => {
    // 2026-12-18: CarDetails drew its own trail in a plain div with spans, right
    // under the site-wide one, so /car/22 showed the same three crumbs twice.
    // A count of navs containing a list missed it because the second was a div.
    const pagesDir = resolve(__dirname, "..", "client", "src", "pages");
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((entry) => {
        const full = join(dir, entry);
        return statSync(full).isDirectory() ? walk(full) : full.endsWith(".tsx") ? [full] : [];
      });
    const offenders = walk(pagesDir).filter((file) =>
      // The site-wide trail starts at t("home"); a page rendering it again is
      // building a second trail of its own.
      /\{t\("home"\)\}/.test(readFileSync(file, "utf8")),
    );
    expect(offenders.map((file) => file.slice(file.indexOf("/client/")))).toEqual([]);
  });

  it("takes the last crumb from the page's own name", () => {
    expect(nav).toContain("useBreadcrumbLabelValue()");
    expect(nav).toContain("items[items.length - 1] = { label: pageLabel, path: null };");
  });

  it("is fed by the pages the trail has to name", () => {
    for (const [path, expected] of [
      ["client/src/pages/CarDetails.tsx", "useBreadcrumbLabel(listing?.title)"],
      ["client/src/pages/PropertyDetailWithVideo.tsx", "useBreadcrumbLabel(title || arabicTitle)"],
      ["client/src/pages/LocationLanding.tsx", "useBreadcrumbLabel(cityLabel(city, language))"],
      ["client/src/pages/BlogArticleBookingSteps.tsx", "useBreadcrumbLabel(copy.title)"],
      ["client/src/pages/BlogArticleRentalTerms.tsx", "useBreadcrumbLabel(copy.title)"],
      ["client/src/pages/BlogArticleAgencyPrep.tsx", "useBreadcrumbLabel(copy.title)"],
    ]) {
      expect(read(path), path).toContain(expected);
    }
  });

  it("never falls back to an English slug inside another language", () => {
    // `dynamicLabel` still humanises unknown segments, but the crumb label must
    // be read from the map first, in the visitor's language.
    expect(nav).toContain("const mapped = routeNames[currentPath]?.[language];");
    expect(nav).toContain("if (!mapped && !hasPage) return;");
    // The humaniser must not be the only source for a known family path.
    for (const family of ["/car", "/property"]) {
      expect(routes).toContain(`"${family}": {`);
    }
  });
});
