import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatDayMonth, formatNumber, localeFor } from "./format";

describe("locale-aware formatting", () => {
  const date = new Date(Date.UTC(2026, 11, 16, 12, 0, 0));

  it("writes dates the same way in every language, with Latin digits", () => {
    // The site has always shown dd/mm/yyyy. Arabic keeps that shape (Latin
    // digits) so switching to Arabic changes nothing a visitor sees today.
    for (const language of ["ar", "fr", "en"] as const) {
      expect(formatDate(date, language)).toBe("16/12/2026");
    }
  });

  it("uses the interface language for month and weekday names", () => {
    const fr = formatDate(date, "fr", { day: "numeric", month: "long", year: "numeric" });
    const en = formatDate(date, "en", { day: "numeric", month: "long", year: "numeric" });
    const ar = formatDate(date, "ar", { day: "numeric", month: "long", year: "numeric" });
    expect(fr.toLowerCase()).toContain("décembre");
    expect(en.toLowerCase()).toContain("december");
    expect(ar).toMatch(/[\u0600-\u06FF]/);
    // No Arabic month name may reach a French or English page.
    expect(fr).not.toMatch(/[\u0600-\u06FF]/);
    expect(en).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("never renders an Arabic locale for a French or English visitor", () => {
    expect(localeFor("fr")).toContain("fr-MA");
    expect(localeFor("en")).toContain("en-GB");
    expect(localeFor("ar")).toContain("ar-MA");
    for (const language of ["fr", "en"] as const) {
      expect(formatDayMonth(date, language)).not.toMatch(/[\u0600-\u06FF]/);
      expect(formatDateTime(date, language)).not.toMatch(/[\u0600-\u06FF]/);
    }
  });

  it("formats numbers for the visitor's language and keeps Latin digits", () => {
    expect(formatNumber(12500, "fr")).toBe("12.500");
    expect(formatNumber(12500, "en")).toBe("12,500");
    expect(formatNumber(12500, "ar")).toBe("12.500");
  });

  it("returns an empty string for a missing or invalid date instead of 'Invalid Date'", () => {
    expect(formatDate(null, "fr")).toBe("");
    expect(formatDate("", "en")).toBe("");
    expect(formatDate("not-a-date", "fr")).toBe("");
  });
});
