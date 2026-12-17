/**
 * The agency's copy exists in the three languages the product speaks, and the
 * distinction Kamal cares about survives translation: a hold reads as "we are
 * looking, nothing for you to do", a rejection reads as "we did not publish it,
 * here is what to change".
 *
 * A translation that flattened both into one neutral sentence would quietly turn
 * every hold into an unexplained refusal, which is the failure this file exists to
 * prevent. So the test asserts the distinction per language, not just the presence
 * of a string.
 */
import { describe, expect, it } from "vitest";
import {
  AGENCY_MESSAGES,
  agencyNotification,
  decideFromChecks,
  verdictForCode,
  type VerificationCheck,
  type VerificationCode,
} from "../../shared/listingVerification";

const codes = Object.keys(AGENCY_MESSAGES) as VerificationCode[];

describe("every reason speaks Arabic, French and English", () => {
  it("has all six fields, non-empty, for every code", () => {
    for (const code of codes) {
      const entry = AGENCY_MESSAGES[code];
      for (const field of ["ar", "fr", "en", "actionAr", "actionFr", "actionEn"] as const) {
        expect(entry[field], `${code}.${field}`).toBeTruthy();
        expect(entry[field].trim().length).toBeGreaterThan(3);
      }
    }
  });

  it("keeps Latin text in the English fields", () => {
    for (const code of codes) {
      expect(AGENCY_MESSAGES[code].en, code).toMatch(/[A-Za-z]{4,}/);
      expect(AGENCY_MESSAGES[code].actionEn, code).toMatch(/[A-Za-z]{4,}/);
    }
  });
});

describe("a hold reads as a wait and a rejection reads as a refusal", () => {
  // `rc_verified` is the one code that only ever passes, so it belongs to
  // neither the wait copy nor the refusal copy.
  const PASS_ONLY: VerificationCode[] = ["rc_verified"];
  const holds = codes.filter((code) => verdictForCode(code) === "hold");
  const rejections = codes.filter(
    (code) => verdictForCode(code) === "fail" && !PASS_ONLY.includes(code),
  );

  it("tells a held agency there is nothing to fix, in all three languages", () => {
    for (const code of holds) {
      const entry = AGENCY_MESSAGES[code];
      // The wait copy is the same sentence for every hold: that sameness is the
      // signal that the agency is not being asked to do anything.
      expect(entry.actionAr, code).toContain("لا شيء مطلوب");
      expect(entry.actionFr, code).toContain("Rien à faire");
      expect(entry.actionEn, code).toContain("Nothing to do");
    }
  });

  it("never tells a rejected agency there is nothing to do", () => {
    for (const code of rejections) {
      const entry = AGENCY_MESSAGES[code];
      expect(entry.actionAr, code).not.toContain("لا شيء مطلوب");
      expect(entry.actionFr, code).not.toContain("Rien à faire");
      expect(entry.actionEn, code).not.toContain("Nothing to do");
      // And it says what to change, in the imperative.
      expect(entry.actionEn.length, code).toBeGreaterThan(20);
    }
  });
});

describe("the notification carries all three languages", () => {
  const hold: VerificationCheck[] = [
    { id: "rc_document_approved", verdict: "hold", code: "rc_pending_review", detail: "not approved yet" },
  ];
  const reject: VerificationCheck[] = [
    { id: "photos_authentic", verdict: "fail", code: "photo_stock", detail: "photo 1: stock", confidence: 0.92 },
  ];

  it("renders a hold as under review with the wait line", () => {
    const message = agencyNotification(decideFromChecks(hold), "Dacia Duster 2023");
    expect(message.title).toContain("Listing under review");
    expect(message.message).toContain("Nothing to do");
    expect(message.message).toContain("Rien à faire");
    expect(message.message).toContain("لا شيء مطلوب");
  });

  it("renders a rejection as not published with what to change", () => {
    const message = agencyNotification(decideFromChecks(reject), "Dacia Duster 2023");
    expect(message.title).toContain("Listing not published");
    expect(message.message).toContain("Upload your own photos");
    expect(message.message).not.toContain("Nothing to do");
  });
});
