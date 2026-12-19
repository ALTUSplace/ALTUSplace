/**
 * The close control's accessible name has to agree with the dialog around it.
 *
 * It was a hardcoded English "Close" on every dialog. It then followed the page
 * language - right for a dialog written in the page language, wrong for one whose
 * body is written in a single language: the moderation preview is Arabic
 * throughout and pinned RTL, so on a French page its close control announced
 * «Fermer» next to a button saying «إغلاق».
 *
 * Asserting that the key exists cannot catch that. These assert the label the
 * component actually resolves, per language and per override.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { translations } from "@shared/translations";
import { dialogCloseLabel } from "@/components/ui/dialog";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "../..", path), "utf8");
const translateFor = (language: "ar" | "fr" | "en") => (key: string) => translations[language][key] ?? key;

describe("the dialog close label follows the dialog, not just the page", () => {
  it("uses the page language when the dialog does not pin one", () => {
    expect(dialogCloseLabel(undefined, translateFor("ar"))).toBe("إغلاق");
    expect(dialogCloseLabel(undefined, translateFor("fr"))).toBe("Fermer");
    expect(dialogCloseLabel(undefined, translateFor("en"))).toBe("Close");
  });

  it("keeps the dialog's own language when it pins one", () => {
    // The moderation preview is Arabic throughout; its label stays Arabic on a
    // French page, which is the defect the auditor saw.
    expect(dialogCloseLabel("إغلاق", translateFor("fr"))).toBe("إغلاق");
  });

  it("pins the moderation preview to Arabic", () => {
    const source = read("client/src/components/moderation/ListingPreviewDialog.tsx");
    expect(source, "the Arabic-only preview dialog does not pin its close label").toContain('closeLabel="إغلاق"');
  });
});
