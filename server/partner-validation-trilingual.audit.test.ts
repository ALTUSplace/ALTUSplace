import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { partnerFieldLabel, partnerFieldMessage, partnerFirstFieldMessage, partnerMessageCopy, partnerValidationSummary, PARTNER_APPLY_MESSAGES } from "../shared/partnerApplication";

/**
 * A French agency that submits an incomplete form must not be answered in
 * Arabic. The field labels, the summary banner, the per-field text and the API
 * `error` string all follow the language the form was displayed in.
 */
const ARABIC = /[\u0600-\u06ff]/;
const errors = { agencyName: "اسم الوكالة مطلوب.", vehicles: { 0: { pricePerDay: "السعر اليومي مطلوب." } } } as never;
const single = { agencyName: "اسم الوكالة مطلوب." } as never;

describe("partner validation in the visitor's language", () => {
  it("labels fields in all three languages", () => {
    expect(partnerFieldLabel("agencyName", "ar")).toBe("اسم الوكالة");
    expect(partnerFieldLabel("agencyName", "fr")).toBe("Nom de l'agence");
    expect(partnerFieldLabel("agencyName", "en")).toBe("Agency name");
    // Indexed vehicle paths keep their suffix, translated.
    expect(partnerFieldLabel("vehicles.0.pricePerDay", "fr")).toContain("véhicule 1");
    expect(partnerFieldLabel("vehicles.0.pricePerDay", "en")).toContain("vehicle 1");
  });

  it("writes the summary banner in fr and en without Arabic", () => {
    for (const language of ["fr", "en"]) {
      const summary = partnerValidationSummary(single, language);
      expect(ARABIC.test(summary), `${language} summary`).toBe(false);
      expect(summary.length).toBeGreaterThan(20);
      const multi = partnerValidationSummary(errors as never, language);
      expect(ARABIC.test(multi), `${language} multi summary`).toBe(false);
    }
  });

  it("answers the API error in the form's language", () => {
    for (const language of ["fr", "en"]) {
      const message = partnerFirstFieldMessage(single as never, language);
      expect(ARABIC.test(message), `${language} api error`).toBe(false);
    }
    // Arabic still gets its exact catalogue message, not the generic one.
    expect(partnerFirstFieldMessage(single as never, "ar")).toContain("اسم الوكالة مطلوب");
  });

  it("gives fr and en the same reason as Arabic, translated, not a generic one", () => {
    // The banner and the text beside the input are the same sentence now.
    expect(partnerFieldMessage(PARTNER_APPLY_MESSAGES.agencyNameRequired, "fr")).toBe("« Nom de l'agence » est obligatoire.");
    expect(partnerFieldMessage(PARTNER_APPLY_MESSAGES.agencyNameRequired, "en")).toBe('"Agency name" is required.');
    // A too-short failure keeps its own reason, so the visitor is told what to fix.
    expect(partnerFieldMessage(PARTNER_APPLY_MESSAGES.agencyNameShort, "fr")).toContain("2 caractères");
    expect(partnerFieldMessage(PARTNER_APPLY_MESSAGES.agencyNameShort, "en")).toContain("2 characters");
    expect(partnerFieldMessage(PARTNER_APPLY_MESSAGES.agencyNameShort, "fr")).not.toBe(partnerFieldMessage(PARTNER_APPLY_MESSAGES.agencyNameRequired, "fr"));
    // Arabic keeps the exact catalogue sentence.
    expect(partnerFieldMessage(PARTNER_APPLY_MESSAGES.agencyNameRequired, "ar")).toBe(PARTNER_APPLY_MESSAGES.agencyNameRequired);
    // A sentence that is not in the catalogue still cannot come back in Arabic.
    expect(ARABIC.test(partnerFieldMessage("رسالة غير معروفة.", "fr"))).toBe(false);
    expect(ARABIC.test(partnerFieldMessage("رسالة غير معروفة.", "en"))).toBe(false);
  });

  it("translates every catalogue sentence the schema can produce", () => {
    const source = readFileSync(resolve(__dirname, "..", "shared/partnerApplication.ts"), "utf8");
    const used = [...new Set([...source.matchAll(/PARTNER_APPLY_MESSAGES\.([a-zA-Z]+)/g)].map((match) => match[1]))].sort();
    expect(used.length).toBeGreaterThan(40);
    const missing: string[] = [];
    for (const key of used) {
      for (const language of ["fr", "en"] as const) {
        const text = partnerMessageCopy(key, language);
        if (!text) missing.push(`${language}.${key}`);
        else if (ARABIC.test(text)) missing.push(`${language}.${key} (Arabic)`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("is wired into the page and the endpoint", () => {
    const page = readFileSync(resolve(__dirname, "..", "client/src/pages/PartnerApply.tsx"), "utf8");
    expect(page).toContain("partnerValidationSummary(errors, language)");
    expect(page).toContain("partnerFieldLabel(key, language)");
    expect(page).toContain("summaryLine(key, errors[key], language)");
    // The text beside each input goes through the same helper as the banner:
    // FieldError used to print the raw message, which stayed Arabic.
    const fieldError = page.slice(page.indexOf("function FieldError"), page.indexOf("export default function PartnerApply"));
    expect(fieldError).toContain("partnerFieldMessage(message, language)");
    expect(fieldError).not.toContain("{message}</span>");
    expect(page).toContain("language,");
    const endpoint = require("node:fs").readFileSync(require("node:path").resolve(__dirname, "_core/partnerApplication.ts"), "utf8");
    expect(endpoint).toContain("partnerFirstFieldMessage(validation.fieldErrors, requestedLanguage)");
  });
});

describe("the error summary does not repeat the field name", () => {
  it("prints the reason alone when the reason already names the field", () => {
    const page = readFileSync(resolve(__dirname, "..", "client/src/pages/PartnerApply.tsx"), "utf8");
    expect(page).toContain("summaryLine(key, errors[key], language)");
    expect(page).not.toContain("{partnerFieldLabel(key, language)}: {partnerFieldMessage(errors[key], language)}");
    const helper = page.slice(page.indexOf("const summaryLine"), page.indexOf("const focusTargetFor"));
    // Compared on the bare field name, case-insensitively: "Taille de la flotte
    // (nombre de voitures)" and "Le mot de passe…" were the two the plain
    // includes() missed.
    expect(helper).toContain('label.replace(/\\s*\\([^)]*\\)\\s*$/, "")');
    expect(helper).toContain("reason.toLowerCase().includes(bare.toLowerCase()) ? reason : `${label}: ${reason}`");
  });
});
