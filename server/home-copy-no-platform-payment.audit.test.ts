/**
 * The home page promised platform payment and protection.
 *
 * The badge said «دفع آمن» / «Paiement sécurisé» / «Secure Payment» and the social
 * description promised "platform protection and secure payment". Neither is
 * true: ALTUSplace is a marketplace with 0% commission, it holds no money, and
 * payment happens at the agency. A visitor arriving from a shared link read a
 * promise the Terms and the Refunds page contradict.
 *
 * Kamal settled it on 19 December: commission is 0%, there is no payment on the
 * site, and the copy must not claim one. These assertions are the copy, not the
 * policy - the Terms, the privacy page and the cancellation paragraph are his
 * and counsel's, and are deliberately not touched here.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { translations } from "../shared/translations";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

/** Wording that claims the platform handles, secures or guarantees payment. */
const PAYMENT_CLAIM = /secure payment|paiement s[ée]curis|دفع آمن|بضمان المنصة|garantie de la plateforme|platform protection/i;

describe("the home page does not claim platform payment", () => {
  it("says the payment goes to the agency, in all three languages", () => {
    expect(translations.ar.secure_payment).toBe("دفع للوكالة");
    expect(translations.fr.secure_payment).toBe("Payez l’agence");
    expect(translations.en.secure_payment).toBe("Pay the agency");
    for (const language of ["ar", "fr", "en"] as const) {
      expect(translations[language].secure_payment, language).not.toMatch(PAYMENT_CLAIM);
    }
  });

  it("does not promise platform protection or secure payment in the social preview", () => {
    const home = read("client/src/pages/Home.tsx");
    const seo = home.slice(home.indexOf("const HOME_SEO"), home.indexOf("};", home.indexOf("const HOME_SEO")));
    expect(seo, "the social description still claims platform protection or secure payment").not.toMatch(PAYMENT_CLAIM);
    for (const language of ["ar", "fr", "en"] as const) {
      // Every language has to carry the same fact: the payment is at the agency.
      expect(seo, `${language} does not say who is paid`).toMatch(/الوكالة|l’agence|the agency/);
    }
  });
});
