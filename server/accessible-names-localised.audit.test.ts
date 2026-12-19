/**
 * Accessible names were the one string class a screenshot can never show.
 *
 * The moderation dialog announced «Close» beside «إغلاق»; pagination, the
 * sidebar toggle and the spinner did the same in their own places. A visual
 * sweep reads pixels, so it will never find these - a screen reader hits them on
 * every page.
 *
 * This test pins both halves: the strings exist in the three languages, and the
 * primitives read them instead of a literal.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { translations } from "../shared/translations";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

const KEYS = ["loading", "previous", "next", "toggleSidebar", "close"] as const;

describe("accessible names speak the page's language", () => {
  it("has every string in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      for (const key of KEYS) {
        expect(translations[language][key], `${language}.${key}`).toBeTruthy();
      }
    }
    // The Arabic is the source language, so a blank or an English placeholder
    // here would be the defect itself.
    expect(translations.ar.close).toBe("إغلاق");
    expect(translations.ar.previous).toBe("السابق");
    expect(translations.ar.next).toBe("التالي");
  });

  it("never hardcodes an English accessible name in the primitives", () => {
    const forbidden: Array<[string, string]> = [
      ["client/src/components/ui/spinner.tsx", 'aria-label="Loading"'],
      ["client/src/components/ui/pagination.tsx", 'aria-label="Go to previous page"'],
      ["client/src/components/ui/pagination.tsx", 'aria-label="Go to next page"'],
      ["client/src/components/ui/pagination.tsx", '>Previous<'],
      ["client/src/components/ui/pagination.tsx", '>Next<'],
      ["client/src/components/ui/sidebar.tsx", 'Toggle Sidebar'],
      ["client/src/components/ui/dialog.tsx", 'sr-only">Close<'],
      ["client/src/components/ui/sheet.tsx", 'sr-only">Close<'],
    ];
    for (const [file, literal] of forbidden) {
      expect(read(file), `${file} still contains ${literal}`).not.toContain(literal);
    }
  });

  it("reads the translated string in each primitive", () => {
    expect(read("client/src/components/ui/spinner.tsx")).toContain('t("loading")');
    expect(read("client/src/components/ui/pagination.tsx")).toContain('t("previous")');
    expect(read("client/src/components/ui/pagination.tsx")).toContain('t("next")');
    expect(read("client/src/components/ui/sidebar.tsx")).toContain('t("toggleSidebar")');
  });
});
