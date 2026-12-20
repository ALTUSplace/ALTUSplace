import { describe, expect, it } from "vitest";
import { translations } from "../shared/translations";
import { ROUTE_NAMES } from "../client/src/lib/breadcrumbRoutes";

/**
 * The checkout screen says what it does: it records a booking request.
 *
 * Measured on the live build: the page and its success state were headed
 * «إتمام الدفع» / «Paiement» / "Checkout" — complete the payment — on a flow that
 * never takes a payment, and the in-progress line said it was "saving your booking
 * and uploading documents", a step that does not exist either. The customer sends
 * a request, the agency confirms it, and the customer pays the agency.
 *
 * The keys are named one by one on purpose. A blanket scan of every `checkout*`
 * string would flag the two that legitimately say no document is uploaded
 * (`checkoutPrivacyCar`, `checkoutPrivacyProperty`), and it would say nothing
 * about the four dead strings that are listed in the patch description instead.
 */
const PAYMENT_WORDING = /الدفع|paiement|payment|pay\b/i;
const UPLOAD_WORDING = /رفع|télévers|upload/i;

describe("the checkout heading names what happens", () => {
  it.each(["ar", "fr", "en"] as const)("breadcrumb label, %s", (language) => {
    const label = ROUTE_NAMES["/checkout"]?.[language];
    expect(label, `no label for ${language}`).toBeTruthy();
    expect(label, `${language} still heads the page with a payment`).not.toMatch(PAYMENT_WORDING);
    expect(label, `${language} does not say it is a booking request`).toMatch(/حجز|réservation|booking/i);
  });

  it.each(["ar", "fr", "en"] as const)("the success state, %s", (language) => {
    const label = ROUTE_NAMES["/success"]?.[language];
    expect(label, language).toBeTruthy();
    expect(label, language).not.toMatch(PAYMENT_WORDING);
  });

  // The success screen the customer actually lands on is `createdBooking`'s card,
  // not the `/success` route. Its heading says the request is recorded.
  it.each(["ar", "fr", "en"] as const)("the recorded-request heading, %s", (language) => {
    const value = translations[language].checkoutRequestRecordedTitle;
    expect(value, `${language} mentions a payment`).not.toMatch(PAYMENT_WORDING);
    expect(value, `${language} does not say the request was recorded`).toMatch(/تسجيل|enregistr|recorded/i);
  });
});

describe("the reachable checkout strings promise nothing that is not there", () => {
  it.each(["ar", "fr", "en"] as const)("in progress line, %s", (language) => {
    const value = translations[language].checkoutSubmitting;
    expect(value, `${language} still mentions an upload`).not.toMatch(UPLOAD_WORDING);
    expect(value, `${language} still mentions a payment`).not.toMatch(PAYMENT_WORDING);
    expect(value, `${language} does not say it is saving a request`).toMatch(/طلب|demande|request/i);
  });

  it.each(["ar", "fr", "en"] as const)("incomplete form message, %s", (language) => {
    const value = translations[language].checkoutDocumentsRequired;
    expect(value, `${language} still asks for an upload`).not.toMatch(UPLOAD_WORDING);
  });
});
