import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TAXONOMY_KEYS } from "../client/src/lib/i18n/taxonomy";

const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

/**
 * A listing page must never print a stored Arabic value to a French or English
 * visitor, and no reassurance line may fall through to Arabic just because it
 * only had a French branch.
 */
describe("listing page language", () => {
  const carDetails = read("client/src/pages/CarDetails.tsx");
  const propertyDetail = read("client/src/pages/PropertyDetailWithVideo.tsx");
  const dashboard = read("client/src/pages/AgencyDashboard.tsx");

  it("localizes the gearbox and fuel labels at render", () => {
    expect(carDetails).toContain('localizeTaxonomyValue(listing.transmission, language)');
    expect(carDetails).toContain('localizeTaxonomyValue(listing.fuelType, language)');
  });

  it("maps every value the agency dashboard can store", () => {
    const options = [...dashboard.matchAll(/const (?:TRANSMISSION|FUEL)_OPTIONS = \[([^\]]+)\]/g)]
      .flatMap((match) => [...match[1]!.matchAll(/"([^"]+)"/g)].map((value) => value[1]!));
    expect(options.length).toBeGreaterThanOrEqual(7);
    for (const value of options) {
      expect(TAXONOMY_KEYS[value], `no taxonomy label for "${value}"`).toBeTruthy();
    }
  });

  it("does not fall back to Arabic on English pages in the booking sidebar", () => {
    expect(propertyDetail).toContain("BOOKING_SIDEBAR_NOTES[language].finalPrice");
    expect(propertyDetail).toContain("BOOKING_SIDEBAR_NOTES[language].identityCheck");
    expect(propertyDetail).toContain("BOOKING_SIDEBAR_NOTES[language].contactDirect");
    expect(propertyDetail).toMatch(/en: \{\s*\n\s*contactDirect:/);
  });

  it("gives every French-only ternary on the property page an English branch", () => {
    const lines = propertyDetail.split("\n");
    const orphans = lines.filter((line, index) => {
      if (!line.includes('language === "fr"')) return false;
      if (line.trim().startsWith("*")) return false;
      // Only a ternary that CHOOSES copy can fall through to Arabic. A guard
      // (`language === "fr" && something`) is a condition, not a fallback.
      const next = lines[index + 1] ?? "";
      const isTernary = line.includes("?") || next.trim().startsWith("?");
      if (!isTernary) return false;
      const window = lines.slice(index, index + 4).join("\n");
      return !window.includes('language === "en"');
    });
    expect(orphans).toEqual([]);
  });
});
