import { readFileSync } from "node:fs";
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
      expect(nav, expected).toContain(expected);
    }
    // The family paths must be map keys, not something the humaniser produces.
    expect(nav).toMatch(/"\/car":\s*\{/);
    expect(nav).toMatch(/"\/property":\s*\{/);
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
    expect(nav).toContain("routeNames[currentPath]?.[language] || dynamicLabel(");
    // The humaniser must not be the only source for a known family path.
    for (const family of ["/car", "/property"]) {
      expect(nav).toContain(`"${family}": {`);
    }
  });
});
