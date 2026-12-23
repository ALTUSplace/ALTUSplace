import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * A removed listing is not an unknown URL.
 *
 * `/car/28` used to answer with the site's generic 404 - "the page you are
 * looking for does not exist" - which tells someone following an old link that
 * they typed the address wrong, when the truth is that the listing was taken
 * down. The specific state has its own page, in all three languages, with other
 * listings to look at; genuinely unknown paths keep `pages/NotFound`.
 */
const ROOT = process.cwd();
const component = fs.readFileSync(
  path.join(ROOT, "client/src/components/ListingUnavailable.tsx"),
  "utf8",
);

describe("the removed-listing page", () => {
  it("speaks all three languages", () => {
    for (const marker of ["ar: {", "fr: {", "en: {"]) {
      expect(component).toContain(marker);
    }
    // One heading and one body per language, not a single Arabic string reused.
    expect(component.match(/heading: "/g)?.length).toBe(3);
    expect(component.match(/body: "/g)?.length).toBe(3);
  });

  it("offers other listings and a way back", () => {
    expect(component).toContain("listings.search.useQuery");
    expect(component).toContain("ListingCard");
    expect(component).toContain('href="/"');
  });

  it("is what a missing car and a missing property render", () => {
    const car = fs.readFileSync(path.join(ROOT, "client/src/pages/CarDetails.tsx"), "utf8");
    const property = fs.readFileSync(
      path.join(ROOT, "client/src/pages/PropertyDetailWithVideo.tsx"),
      "utf8",
    );
    expect(car).toContain('<ListingUnavailable type="car" />');
    expect(property).toContain('<ListingUnavailable type="property" />');
    // The generic 404 stays for unknown URLs only.
    expect(car).not.toContain("if (!car) {\n    return <NotFound />;");
  });
});
