import { describe, expect, it } from "vitest";
import { SUPPORTED_LANGUAGES, TRANSLATION_KEYS_FOR_TEST } from "@/contexts/LanguageContext";
import { TAXONOMY_KEYS, localizeTaxonomyList, localizeTaxonomyValue, taxonomyKey } from "./taxonomy";

describe("catalogue taxonomy localization", () => {
  it("maps every stored Arabic value to a key that exists in all three dictionaries", () => {
    for (const [value, key] of Object.entries(TAXONOMY_KEYS)) {
      for (const language of SUPPORTED_LANGUAGES) {
        expect(TRANSLATION_KEYS_FOR_TEST[language][key], `${language} is missing ${key} (for "${value}")`).toBeTruthy();
      }
    }
  });

  it("translates the values the database actually stores", () => {
    expect(localizeTaxonomyValue("ديزل", "fr")).toBe("Diesel");
    expect(localizeTaxonomyValue("ديزل", "en")).toBe("Diesel");
    expect(localizeTaxonomyValue("بنزين", "en")).toBe("Petrol");
    expect(localizeTaxonomyValue("يدوي", "fr")).toBe("Manuelle");
    expect(localizeTaxonomyValue("أوتوماتيك", "en")).toBe("Automatic");
    expect(localizeTaxonomyValue("شقة", "en")).toBe("Apartment");
  });

  it("leaves the value untouched in Arabic, which is the stored language", () => {
    expect(localizeTaxonomyValue("ديزل", "ar")).toBe("ديزل");
    expect(localizeTaxonomyValue("شقة", "ar")).toBe("شقة");
  });

  it("returns unknown agency wording unchanged rather than dropping it", () => {
    expect(taxonomyKey("مصمم خاص")).toBeNull();
    expect(localizeTaxonomyValue("مصمم خاص", "fr")).toBe("مصمم خاص");
    expect(localizeTaxonomyValue(null, "fr")).toBe("");
  });

  it("localizes a list of features", () => {
    expect(localizeTaxonomyList(["ديزل", "يدوي"], "en")).toEqual(["Diesel", "Manual"]);
    expect(localizeTaxonomyList(null, "fr")).toEqual([]);
  });
});
