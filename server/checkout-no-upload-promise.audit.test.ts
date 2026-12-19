import { describe, expect, it } from "vitest";
import { translations } from "../shared/translations";

/**
 * Five strings on the checkout promised an upload that does not exist.
 *
 * They are unreachable today - the form's validity is hardcoded true, so the
 * branches that render them never run - which is exactly why they were left
 * behind when the upload field was removed: nothing on screen showed them. Text
 * that says "upload your document" is a promise the flow cannot keep, and the day
 * someone flips that hardcoded true it becomes visible again.
 *
 * These assertions are about the instruction, not the word: the two strings that
 * correctly say *no* document is uploaded here ("aucun document n'est téléversé
 * ici") stay, and they are checked to still say it.
 */
const INSTRUCTION = /ارفع|يرجى رفع|المرجو رفع|téléversez|veuillez téléverser|upload your|upload the|upload \{documents\}/i;

const KEYS = [
  "checkoutKycRequired",
  "checkoutUnsupportedFile",
  "checkoutMissingDocsGate",
  "checkoutAttachGateBody",
  "checkoutAttachGateBodyShort",
] as const;

describe("the checkout never asks for an upload it cannot take", () => {
  it.each(["ar", "fr", "en"] as const)("no instruction to upload, %s", (language) => {
    for (const key of KEYS) {
      expect(translations[language][key], `${language}.${key}`).not.toMatch(INSTRUCTION);
    }
  });

  it.each(["ar", "fr", "en"] as const)("says the documents are shown at handover, %s", (language) => {
    for (const key of KEYS) {
      expect(translations[language][key], `${language}.${key}`).toMatch(/تسليم|remise|handover|الوكالة|agence|agency/i);
    }
  });

  it("keeps the two strings that correctly say nothing is uploaded here", () => {
    expect(translations.ar.checkoutPrivacyCar).toContain("ما كتاش رفع");
    expect(translations.fr.checkoutPrivacyCar).toContain("Aucun document n'est téléversé");
    expect(translations.en.checkoutPrivacyCar).toContain("Nothing is uploaded here");
  });
});
