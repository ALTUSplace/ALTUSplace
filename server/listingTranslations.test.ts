import { describe, expect, it } from "vitest";
import { attachListingTranslations, curatedTranslationsFor, foldCachedTranslations } from "./listingTranslations";
import { DEMO_LISTING_TRANSLATIONS } from "../shared/demoListingTranslations";
import { DEMO_LISTING_ROWS } from "./seed/demo-listings";

const DEMO_TITLE = "Dacia Logan 2023 — كراء سيارة بالدار البيضاء";

describe("public listing translations", () => {
  it("attaches the curated French and English copy to a demo listing", () => {
    const fields = curatedTranslationsFor({ id: 1, title: DEMO_TITLE, description: "x", isDemo: true });
    expect(fields.titleFr).toBe(DEMO_LISTING_TRANSLATIONS[DEMO_TITLE].fr.title);
    expect(fields.titleEn).toBe(DEMO_LISTING_TRANSLATIONS[DEMO_TITLE].en.title);
    expect(fields.descriptionFr).toContain("Casablanca");
    expect(fields.descriptionEn).toContain("Casablanca");
  });

  it("never applies the demo copy to an agency listing, even with the same title", () => {
    const fields = curatedTranslationsFor({ id: 2, title: DEMO_TITLE, description: "x", isDemo: false });
    expect(fields).toEqual({ titleFr: null, titleEn: null, descriptionFr: null, descriptionEn: null });
  });

  it("has curated copy for every demo listing the seeds insert", () => {
    const missing = DEMO_LISTING_ROWS.map((row) => row.title).filter(
      (title) => !DEMO_LISTING_TRANSLATIONS[title as string],
    );
    expect(missing).toEqual([]);
  });

  it("keeps curated copy free of Arabic, so no demo card can leak it on fr/en", () => {
    for (const [title, copy] of Object.entries(DEMO_LISTING_TRANSLATIONS)) {
      for (const language of ["fr", "en"] as const) {
        expect(copy[language].title, `${language} title for "${title}"`).not.toMatch(/[\u0600-\u06FF]/);
        expect(copy[language].description, `${language} description for "${title}"`).not.toMatch(/[\u0600-\u06FF]/);
      }
    }
  });

  it("folds cached translations per listing and ignores unrelated languages and fields", () => {
    const folded = foldCachedTranslations([
      { listingId: 7, language: "fr", field: "title", translatedText: "Titre" },
      { listingId: 7, language: "en", field: "title", translatedText: "Title" },
      { listingId: 7, language: "en", field: "description", translatedText: "Body" },
      { listingId: 7, language: "es", field: "title", translatedText: "Título" },
      { listingId: 7, language: "fr", field: "amenities", translatedText: "Équipements" },
    ]);
    expect(folded.get(7)).toEqual({
      titleFr: "Titre",
      titleEn: "Title",
      descriptionFr: null,
      descriptionEn: "Body",
    });
  });

  it("degrades to untranslated rows when the cache is unavailable", async () => {
    const rows = await attachListingTranslations(null, [{ id: 9, title: "شقة", description: null }]);
    expect(rows[0].titleFr).toBeNull();
    expect(rows[0].title).toBe("شقة");
  });
});
