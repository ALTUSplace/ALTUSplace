/**
 * Every dialog and sheet in the app carried a hardcoded English "Close" as the
 * accessible name of its close control. The Arabic moderation preview therefore
 * announced «Close» beside «إغلاق» - item 19 on the sweep, and one string in a
 * class of them: a label that never went through the translator.
 *
 * These are accessible names, so they are invisible in a screenshot and only a
 * screen reader or the DOM shows them. That is exactly why they survive a visual
 * sweep.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { translations } from "../shared/translations";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

describe("dialog close controls speak the page's language", () => {
  it("has a close string in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      expect(translations[language].close, language).toBeTruthy();
    }
    expect(translations.ar.close).toBe("إغلاق");
    expect(translations.fr.close).toBe("Fermer");
    expect(translations.en.close).toBe("Close");
  });

  it("renders the translated string, never the literal", () => {
    const dialog = read("client/src/components/ui/dialog.tsx");
    const sheet = read("client/src/components/ui/sheet.tsx");
    expect(dialog, "dialog.tsx does not resolve the close label through its helper").toContain("dialogCloseLabel(closeLabel, t)");
    expect(sheet, "sheet.tsx does not use the translated label").toContain('{t("close")}');
    for (const [file, source] of [["dialog.tsx", dialog], ["sheet.tsx", sheet]] as const) {
      expect(source, `${file} still hardcodes the English close label`).not.toContain('sr-only">Close<');
    }
  });
});
