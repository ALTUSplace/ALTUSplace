import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AGENCY_ONBOARDING_COPY, agencyOnboardingCopy } from "../agencyOnboarding/copy";

const ARABIC = /[\u0600-\u06FF]/;
const LANGUAGES = ["ar", "fr", "en"] as const;

describe("agency onboarding copy", () => {
  it("has every key in every language", () => {
    const arKeys = Object.keys(AGENCY_ONBOARDING_COPY.ar).sort();
    for (const language of LANGUAGES) {
      expect(Object.keys(AGENCY_ONBOARDING_COPY[language]).sort()).toEqual(arKeys);
    }
    expect(Object.keys(AGENCY_ONBOARDING_COPY.ar.errors).sort()).toEqual(
      Object.keys(AGENCY_ONBOARDING_COPY.en.errors).sort(),
    );
    expect(Object.keys(AGENCY_ONBOARDING_COPY.ar.toasts).sort()).toEqual(
      Object.keys(AGENCY_ONBOARDING_COPY.fr.toasts).sort(),
    );
  });

  it("never ships an empty string", () => {
    for (const language of LANGUAGES) {
      const copy = agencyOnboardingCopy(language);
      for (const [key, value] of Object.entries(copy)) {
        if (typeof value === "string") expect(value.trim(), `${language}.${key}`).not.toBe("");
      }
      for (const [key, value] of Object.entries(copy.errors)) {
        const text = typeof value === "function" ? value(3) : value;
        expect(text.trim(), `${language}.errors.${key}`).not.toBe("");
      }
    }
  });

  it("keeps the French and English copy free of Arabic characters", () => {
    for (const language of ["fr", "en"] as const) {
      const copy = agencyOnboardingCopy(language);
      const strings = [
        copy.badge,
        copy.heroTitleLogin,
        copy.heroTitleRegister,
        copy.heroSubLogin,
        copy.heroSubRegister,
        ...copy.heroBullets,
        copy.ctaStart,
        copy.ctaResume,
        copy.formTitle,
        copy.agencyNameLabel,
        copy.cityLabel,
        copy.phoneLabel,
        copy.whatsappLabel,
        copy.emailLabel,
        copy.passwordLabel,
        copy.confirmLabel,
        copy.submitRegister,
        copy.submitLogin,
        copy.loginCardTitle,
        copy.emailStepTitle,
        copy.emailStepSub,
        copy.haveAccount,
        copy.signInLink,
        copy.whyTitle,
        copy.whySub,
        copy.loading,
        copy.privilegedTitle,
        copy.privilegedNoAgency,
        copy.goToDashboard,
        copy.goToBookings,
        copy.home,
        copy.privilegedAgency("Test"),
        ...copy.benefits.flatMap((b) => [b.label, b.title, b.description, ...b.points]),
        ...Object.values(copy.errors).map((v) => (typeof v === "function" ? v(3) : v)),
        ...Object.values(copy.toasts),
      ];
      for (const text of strings) {
        expect(ARABIC.test(text), `${language}: ${text}`).toBe(false);
      }
    }
  });

  it("carries the same three benefit cards with the same number of points", () => {
    const shape = (language: (typeof LANGUAGES)[number]) =>
      agencyOnboardingCopy(language).benefits.map((b) => b.points.length);
    expect(shape("ar")).toEqual([3, 3, 3]);
    expect(shape("fr")).toEqual(shape("ar"));
    expect(shape("en")).toEqual(shape("ar"));
  });

  it("actually differs between languages rather than repeating the Arabic", () => {
    expect(agencyOnboardingCopy("fr").heroTitleRegister).not.toBe(agencyOnboardingCopy("ar").heroTitleRegister);
    expect(agencyOnboardingCopy("en").submitLogin).not.toBe(agencyOnboardingCopy("ar").submitLogin);
  });

  it("leaves no hardcoded Arabic in the page itself", () => {
    const page = readFileSync(resolve(process.cwd(), "client/src/pages/AgencyOnboarding.tsx"), "utf8");
    expect(ARABIC.test(page)).toBe(false);
  });
});
