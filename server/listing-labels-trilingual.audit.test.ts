import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LISTING_LABEL_TABLES, listingStatusLabel, officeTypeLabel, propertyTypeLabel, rentalPeriodLabel } from "../client/src/lib/listingLabels";

/**
 * The chips on a listing page read Arabic on the French and English site: the
 * status chip printed a hardcoded Arabic map and the type chip printed the
 * stored value as saved. English also fell through to the Arabic office-type
 * and rental-period maps, which only had an `fr` variant.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const page = read("client/src/pages/PropertyDetailWithVideo.tsx");
const ARABIC = /[\u0600-\u06ff]/;

describe("listing chips in the visitor's language", () => {
  it("translates every status the schema can hold", () => {
    for (const status of ["Pending", "Approved", "Available", "Rented", "Rejected", "Published", "Maintenance"]) {
      for (const language of ["fr", "en"] as const) {
        const label = listingStatusLabel(status, language);
        expect(label.length, `${language}.${status}`).toBeGreaterThan(0);
        expect(ARABIC.test(label), `${language}.${status} = ${label}`).toBe(false);
      }
      expect(listingStatusLabel(status, "ar").length).toBeGreaterThan(0);
    }
    expect(listingStatusLabel("Published", "ar")).toBe("منشور");
    expect(listingStatusLabel("Published", "fr")).toBe("Publié");
    expect(listingStatusLabel("Published", "en")).toBe("Published");
  });

  it("translates the stored property type, whatever language it was saved in", () => {
    expect(propertyTypeLabel("شقة", "fr")).toBe("Appartement");
    expect(propertyTypeLabel("شقة", "en")).toBe("Apartment");
    expect(propertyTypeLabel("شقة", "ar")).toBe("شقة");
    expect(propertyTypeLabel("Appartement", "fr")).toBe("Appartement");
    expect(propertyTypeLabel("apartment", "en")).toBe("Apartment");
    expect(propertyTypeLabel("شقة مفروشة", "fr")).toBe("شقة مفروشة");
  });

  it("does not fall back to Arabic for English on office type or rental period", () => {
    expect(officeTypeLabel("private", "en")).toBe("Private office");
    expect(officeTypeLabel("coworking", "fr")).toBe("Coworking");
    expect(officeTypeLabel("private", "ar")).toBe("مكتب خاص");
    expect(rentalPeriodLabel("daily", "en")).toBe("Daily");
    expect(rentalPeriodLabel("monthly", "fr")).toBe("Mensuel");
    expect(rentalPeriodLabel("yearly", "ar")).toBe("سنوي");
  });

  it("carries no Arabic in the fr or en side of any table", () => {
    const offenders: string[] = [];
    const entries = Object.values(LISTING_LABEL_TABLES).flatMap((table) => (Array.isArray(table) ? table : Object.values(table)));
    for (const entry of entries) {
      for (const language of ["fr", "en"] as const) {
        if (ARABIC.test(entry[language])) offenders.push(`${language}: ${entry[language]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("is wired into the listing page", () => {
    expect(page).toContain("listingStatusLabel(listing.status, language)");
    expect(page).toContain("officeTypeLabel(listing.officeType, language)");
    expect(page).toContain("propertyTypeLabel(listing.propertyType || listing.category, language)");
    expect(page).toContain("rentalPeriodLabel(listing.rentalPeriod, language)");
    expect(page).not.toContain("منشور");
    expect(page).not.toContain("OFFICE_TYPE_LABEL_FR");
    expect(page).not.toContain("RENTAL_LABEL_FR");
  });
});
