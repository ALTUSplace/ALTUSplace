import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  BOOKING_TERMS_CONSENT_LABEL,
  BOOKING_TERMS_PATH,
  BOOKING_TERMS_VERSION,
  isCurrentTermsConsent,
} from "../shared/bookingTermsConsent";

describe("terms consent", () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

  it("names the terms and the withdrawal right in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const label = BOOKING_TERMS_CONSENT_LABEL[language];
      expect(label.length).toBeGreaterThan(60);
      expect(label).toMatch(/31-08/);
    }
    expect(BOOKING_TERMS_CONSENT_LABEL.ar).toContain("سبعة أيام");
    expect(BOOKING_TERMS_CONSENT_LABEL.fr).toContain("sept jours");
    expect(BOOKING_TERMS_CONSENT_LABEL.en).toContain("seven-day");
    expect(BOOKING_TERMS_PATH).toBe("/conditions-utilisation");
  });

  it("accepts only the version of the terms that is currently published", () => {
    expect(isCurrentTermsConsent({ version: BOOKING_TERMS_VERSION, language: "fr" })).toBe(true);
    expect(isCurrentTermsConsent({ version: "terms-2026-01-01", language: "fr" })).toBe(false);
    expect(isCurrentTermsConsent({ version: "", language: "fr" })).toBe(false);
    expect(isCurrentTermsConsent(null)).toBe(false);
    expect(isCurrentTermsConsent(undefined)).toBe(false);
  });

  it("the booking mutation requires the acceptance and refuses a stale version", () => {
    const router = read("server/routers.ts");
    expect(router).toContain("termsConsent: z.object({");
    expect(router).toContain("isCurrentTermsConsent(input.termsConsent)");
    expect(router).toContain('code: "BAD_REQUEST"');
    expect(router).toContain("terms=${input.termsConsent.version};lang=${input.termsConsent.language}");
    const guardAt = router.indexOf("isCurrentTermsConsent(input.termsConsent)");
    const insertAt = router.indexOf("cancellationPolicyAcceptedAt: policyAcceptedAt");
    expect(guardAt).toBeGreaterThan(-1);
    expect(insertAt).toBeGreaterThan(guardAt);
  });

  it("the checkout consent starts unchecked, blocks the submit and is sent", () => {
    const checkout = read("client/src/pages/Checkout.tsx");
    expect(checkout).toContain("const [termsAccepted, setTermsAccepted] = useState(false);");
    expect(checkout).toContain("const canSubmit = (isGuest || isFormValid) && termsAccepted;");
    expect(checkout).toContain('data-testid="checkout-terms-consent"');
    expect(checkout).toContain("checked={accepted}");
    expect(checkout).toContain("termsConsent: { version: BOOKING_TERMS_VERSION");
  });
});
