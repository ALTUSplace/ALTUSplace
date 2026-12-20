/**
 * Locale-parity guard for the photographic hero's new copy.
 *
 * The hero's step flow and category rail are the first surface where a missing
 * key is immediately visible — a `t()` miss renders the raw key string straight
 * into the middle of the headline block. `translations` is typed
 * `Record<Language, Record<string, string>>`, so TypeScript cannot catch a key
 * added to `ar` and forgotten in `fr`/`en`; this test can.
 *
 * It also pins the exact Arabic wording, because the step labels are a numbered
 * instruction flow and a reworded label is a UX change, not a copy tweak.
 */
import { describe, expect, it } from "vitest";
import { getTranslation, SUPPORTED_LANGUAGES, type Language } from "./LanguageContext";

/** Keys introduced with the hero redesign. */
const HERO_KEYS = [
  "heroStepType",
  "heroStepLocation",
  "heroStepSearch",
  "heroShowcaseBadge",
  "heroShowcaseTitle",
  "heroHeadline",
  "heroEdition",
  "heroImageAlt",
  "heroCatLuxuryCars",
  "heroCatFurnishedApts",
  "heroCatFamilyVillas",
] as const;

const EXPECTED_AR: Record<(typeof HERO_KEYS)[number], string> = {
  heroStepType: "اختر النوع",
  heroStepLocation: "حدد الموقع",
  heroStepSearch: "ابحث الآن",
  heroShowcaseBadge: "تصفح حسب الفئة",
  heroShowcaseTitle: "ابدأ من الفئة التي تناسبك",
  heroHeadline: "لأول مرة في\u00a0المغرب: كل\u00a0وكالات الكراء\u00a0والعقارات في\u00a0منصة\u00a0واحدة",
  heroEdition: "المغرب — إصدار ٢٠٢٦",
  heroImageAlt: "فيلا فاخرة بمسبح في المغرب",
  heroCatLuxuryCars: "سيارات فاخرة للكراء اليومي",
  heroCatFurnishedApts: "شقق مؤثثة للإيجار الشهري",
  heroCatFamilyVillas: "فيلات عائلية للعطلات",
};

describe("hero redesign i18n", () => {
  it.each(HERO_KEYS)("resolves %s in every supported locale", (key) => {
    for (const language of SUPPORTED_LANGUAGES) {
      const value = getTranslation(language, key);
      expect(value, `${key} missing in ${language}`).toBeTruthy();
      // A miss returns the key itself; anything equal to the key is a gap.
      expect(value, `${key} unresolved in ${language}`).not.toBe(key);
    }
  });

  it("pins the Arabic step flow and category labels", () => {
    for (const key of HERO_KEYS) {
      expect(getTranslation("ar", key)).toBe(EXPECTED_AR[key]);
    }
  });

  it("pins the headline Kamal chose, in all three languages", () => {
    // The H1 carries the site's highest-volume head terms, and the copy is his
    // own choice (20 December), so it is pinned exactly. A reword has to fail
    // here and be re-pinned deliberately rather than drift.
    expect(getTranslation("ar", "heroHeadline")).toBe(
      "لأول مرة في\u00a0المغرب: كل\u00a0وكالات الكراء\u00a0والعقارات في\u00a0منصة\u00a0واحدة",
    );
    expect(getTranslation("fr", "heroHeadline")).toBe(
      "Pour la première fois au\u00a0Maroc\u00a0: toutes les agences de location et l'immobilier sur\u00a0une\u00a0seule\u00a0plateforme",
    );
    expect(getTranslation("en", "heroHeadline")).toBe(
      "For the first time in\u00a0Morocco: every rental and property agency on one platform",
    );
  });

  it("keeps the head terms in every language's headline", () => {
    // Belt and braces on top of the exact pin above: if the copy is re-pinned
    // some day, the terms that earn the page its traffic still have to be in
    // it - rentals, property, Morocco - in each language.
    const ar = getTranslation("ar", "heroHeadline");
    expect(ar).toContain("وكالات الكراء");
    expect(ar).toContain("والعقارات");
    expect(ar).toContain("المغرب");

    const fr = getTranslation("fr", "heroHeadline");
    expect(fr).toContain("agences de location");
    expect(fr).toContain("l'immobilier");
    expect(fr).toContain("Maroc");

    const en = getTranslation("en", "heroHeadline");
    expect(en).toContain("rental");
    expect(en).toContain("property");
    expect(en).toContain("Morocco");
  });

  it("keeps the three category labels distinct per locale", () => {
    // Guards against copy-paste collapsing two cards onto one label.
    const labels = ["heroCatLuxuryCars", "heroCatFurnishedApts", "heroCatFamilyVillas"] as const;
    for (const language of SUPPORTED_LANGUAGES as readonly Language[]) {
      const rendered = labels.map((key) => getTranslation(language, key));
      expect(new Set(rendered).size, `duplicate category label in ${language}`).toBe(labels.length);
    }
  });
});
