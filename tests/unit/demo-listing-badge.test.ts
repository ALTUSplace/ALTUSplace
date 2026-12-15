/**
 * A demo listing must never look like a real agency's inventory.
 *
 * The catalogue is seeded sample data until real agencies join, so every
 * surface that shows a listing has to say so: the cards in the grids, the deal
 * strip, the detail pages and the checkout. This test guards the wiring rather
 * than the pixels: if a new card forgets the flag, the visitor is the one who
 * finds out.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { listingOwnerFlags, DEMO_OWNER_OPENIDS } from "../../server/listingOwnerFlags";
import { getTranslation } from "../../client/src/contexts/LanguageContext";

const root = resolve(import.meta.dirname, "../..");
const read = (relativePath: string): string => readFileSync(resolve(root, relativePath), "utf8");

const CARD_PAGES = [
  "client/src/pages/Home.tsx",
  "client/src/pages/Search.tsx",
  "client/src/pages/LocationLanding.tsx",
  "client/src/pages/PropertiesForRent.tsx",
  "client/src/pages/RouteLanding.tsx",
  "client/src/pages/Favorites.tsx",
];

/**
 * Every `<ListingCard ... />` element in a file, as source text. The skeleton
 * placeholder takes no listing, so it is not one of these.
 */
function listingCardElements(source: string): string[] {
  const elements: string[] = [];
  const pattern = /<ListingCard(?![A-Za-z])/g;
  let match = pattern.exec(source);
  while (match) {
    const end = source.indexOf("/>", match.index);
    if (end < 0) break;
    elements.push(source.slice(match.index, end));
    match = pattern.exec(source);
  }
  return elements;
}

describe("every listing card carries the demo flag", () => {
  it("passes isDemo to ListingCard wherever a card is built", () => {
    for (const page of CARD_PAGES) {
      const source = read(page);
      const elements = listingCardElements(source);
      expect(elements.length, `${page} builds no card`).toBeGreaterThan(0);
      for (const element of elements) {
        expect(element, `${page} renders a card without isDemo`).toContain("isDemo=");
      }
    }
  });

  it("shows the badge on the home page's deal strip", () => {
    const home = read("client/src/pages/Home.tsx");
    expect(home).toContain("DemoListingBadge");
    expect(home).toContain("{item.isDemo === true && <DemoListingBadge");
  });

  it("shows the badge on the checkout summary", () => {
    const checkout = read("client/src/pages/Checkout.tsx");
    expect(checkout).toContain("import { DemoListingBadge }");
    expect(checkout).toContain("{isDemoListing && <DemoListingBadge />}");
    // The static seed catalogue is demo inventory as well, so a checkout that
    // falls back to it must still say so.
    expect(checkout).toContain("Boolean(staticListing && !listing)");
  });
});

describe("the demo label reads correctly in each language", () => {
  it("says عرض تجريبي in Arabic", () => {
    expect(getTranslation("ar", "demoListing")).toBe("عرض تجريبي");
  });

  it("has a label in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const label = getTranslation(language, "demoListing");
      expect(label.length, language).toBeGreaterThan(3);
    }
  });
});

describe("the server decides demo, and a demo row is never verified", () => {
  it("marks the seeded agency's rows as demo", () => {
    for (const openId of DEMO_OWNER_OPENIDS) {
      const flags = listingOwnerFlags({ role: "partner", openId, kycVerificationStatus: "verified" });
      expect(flags.isDemo, openId).toBe(true);
      expect(flags.providerVerified, openId).toBe(false);
    }
  });

  it("does not mark a real agency as demo", () => {
    const flags = listingOwnerFlags({
      role: "partner",
      openId: "real-agency-openid",
      kycVerificationStatus: "verified",
    });
    expect(flags.isDemo).toBe(false);
    expect(flags.providerVerified).toBe(true);
  });
});
