import { describe, expect, it } from "vitest";
import { getTranslation, SUPPORTED_LANGUAGES, type Language } from "./LanguageContext";

describe("partner-verified badge i18n", () => {
  it("provides a localized badge label in all 3 locales", () => {
    const expected: Record<Language, string> = {
      ar: "وكالة موثقة",
      fr: "Agence vérifiée",
      en: "Verified agency",
    };
    for (const language of SUPPORTED_LANGUAGES) {
      expect(getTranslation(language, "partnerVerified")).toBe(expected[language]);
    }
  });

  it("labels demo listings in all 3 locales, so demo data never borrows the verification claim", () => {
    const expected: Record<Language, string> = {
      ar: "عرض تجريبي",
      fr: "Annonce de démonstration",
      en: "Demo listing",
    };
    for (const language of SUPPORTED_LANGUAGES) {
      expect(getTranslation(language, "demoListing")).toBe(expected[language]);
    }
  });
});
