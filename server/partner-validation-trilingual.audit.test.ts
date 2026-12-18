import { describe, expect, it } from "vitest";
import { partnerFieldLabel, partnerFieldMessage, partnerFirstFieldMessage, partnerValidationSummary } from "../shared/partnerApplication";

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

  it("gives fr and en a localized reason per field instead of an Arabic one", () => {
    expect(partnerFieldMessage("اسم الوكالة مطلوب.", "fr")).toBe("Champ incomplet ou invalide.");
    expect(partnerFieldMessage("اسم الوكالة مطلوب.", "en")).toBe("This field is incomplete or invalid.");
    expect(partnerFieldMessage("اسم الوكالة مطلوب.", "ar")).toBe("اسم الوكالة مطلوب.");
  });

  it("is wired into the page and the endpoint", () => {
    const page = require("node:fs").readFileSync(require("node:path").resolve(__dirname, "..", "client/src/pages/PartnerApply.tsx"), "utf8");
    expect(page).toContain("partnerValidationSummary(errors, language)");
    expect(page).toContain("partnerFieldLabel(key, language)");
    expect(page).toContain("partnerFieldMessage(errors[key], language)");
    expect(page).toContain("language,");
    const endpoint = require("node:fs").readFileSync(require("node:path").resolve(__dirname, "_core/partnerApplication.ts"), "utf8");
    expect(endpoint).toContain("partnerFirstFieldMessage(validation.fieldErrors, requestedLanguage)");
  });
});
