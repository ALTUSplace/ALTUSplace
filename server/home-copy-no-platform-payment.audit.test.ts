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
import { SITE_ROUTE_COPY } from "../shared/siteRouteCopy";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

/**
 * Wording that claims the platform handles, secures or guarantees payment.
 *
 * Widened on 19 December: the same promise lived in six more shipped files and
 * the guard only read two of them, so the merged fix left the served meta
 * description, the build-time prerender, the properties-for-rent copy, the
 * booking widget's badge and three French listing strings still promising it.
 * A second copy of a string is the defect; this list is what closes them.
 */
const PAYMENT_CLAIM =
  /secure payment|secure checkout|paiement s[ée]curis|دفع آمن|الدفع الآمن|بضمان المنصة|garantie de la plateforme|platform protection|platform-guarded/i;

/** Every shipped file whose copy a visitor, a crawler or a link preview reads. */
const SHIPPED_COPY = [
  "client/index.html",
  "server/_core/prerender.ts",
  "scripts/prerender.mjs",
  "client/src/lib/propertiesForRentCopy.ts",
  "client/src/components/ui/BookingWidget.tsx",
  "client/src/pages/CarDetails.tsx",
];

describe("the home page does not claim platform payment", () => {
  it("says the payment goes to the agency, in all three languages", () => {
    expect(translations.ar.secure_payment).toBe("دفع للوكالة");
    expect(translations.fr.secure_payment).toBe("Payez l’agence");
    expect(translations.en.secure_payment).toBe("Pay the agency");
    for (const language of ["ar", "fr", "en"] as const) {
      expect(translations[language].secure_payment, language).not.toMatch(PAYMENT_CLAIM);
    }
  });

  it.each(SHIPPED_COPY)("%s carries no payment promise", (path) => {
    expect(read(path), `${path} still claims a platform payment`).not.toMatch(PAYMENT_CLAIM);
  });

  it("does not name a payment processor in the static head", () => {
    // The head listed CMI among the keywords, which is the same promise in the
    // one place a search engine reads without rendering the page.
    expect(read("client/index.html"), "the static head still names CMI").not.toMatch(/\bCMI\b/);
  });

  it("asks about the visitor's data, not about money", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const question = translations[language].faqQuestion2;
      // The site takes no payment and holds no financial data, so a question
      // about "financial data" describes something that does not exist.
      expect(question, `${language} question`).not.toMatch(/financ|مالي|بنكي|bancaire|bank/i);
      const answer = translations[language].faqAnswer2;
      expect(answer, `${language} answer, encrypted`).toMatch(/مشفر|chiffr|encrypt/i);
      expect(answer, `${language} answer, who is paid`).toMatch(/الوكالة|l’agence|the agency/i);
    }
  });

  it("does not promise platform protection or secure payment in the social preview", () => {
    // The home description lives in one module now, which the page, the runtime
    // prerenderer and the build-time prerenderer all read.
    for (const language of ["ar", "fr", "en"] as const) {
      const seo = SITE_ROUTE_COPY.home[language].description;
      expect(seo, `${language} still claims platform protection or secure payment`).not.toMatch(PAYMENT_CLAIM);
      // Every language has to carry the same fact: the payment is at the agency.
      expect(seo, `${language} does not say who is paid`).toMatch(/الوكالة|للوكالة|l’agence|the agency/);
    }
  });
});
