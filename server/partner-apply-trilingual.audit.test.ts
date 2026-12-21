import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PARTNER_APPLY_COPY } from "../client/src/lib/partnerApplyCopy";

/**
 * The agency application form was written in Arabic only, so a French or English
 * agency filled an Arabic form. Every visible string now comes from a copy map,
 * and this test fails if an Arabic literal comes back into the page.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const page = read("client/src/pages/PartnerApply.tsx");
const ARABIC = /[\u0600-\u06ff]/;

describe("agency application form is trilingual", () => {
  it("carries no Arabic literal in the page source", () => {
    const offenders = page
      .split("\n")
      .map((line, index) => ({ line: line.trim(), number: index + 1 }))
      .filter((entry) => ARABIC.test(entry.line))
      .map((entry) => `${entry.number}: ${entry.line.slice(0, 80)}`);
    expect(offenders).toEqual([]);
  });

  it("renders from the copy map in the visitor's language", () => {
    expect(page).toContain("partnerApplyCopy(language)");
    expect(page).toContain("getDirectionForLanguage");
    expect(page).toContain("language,");
  });

  it("has every key filled in all three languages, and no Arabic in fr/en", () => {
    const languages = ["ar", "fr", "en"] as const;
    const arKeys = Object.keys(PARTNER_APPLY_COPY.ar).sort();
    for (const language of languages) {
      expect(Object.keys(PARTNER_APPLY_COPY[language]).sort(), language).toEqual(arKeys);
    }
    for (const language of ["fr", "en"] as const) {
      for (const [key, value] of Object.entries(PARTNER_APPLY_COPY[language])) {
        const text = typeof value === "function" ? String((value as (a: number, b: number) => string)(1, 1)) : String(value);
        expect(ARABIC.test(text), `${language}.${key} still has Arabic`).toBe(false);
        expect(text.trim().length, `${language}.${key} is empty`).toBeGreaterThan(0);
      }
    }
  });
});
