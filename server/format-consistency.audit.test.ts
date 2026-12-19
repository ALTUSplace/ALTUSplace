import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { formatAmount, formatDate, formatMoney } from "../client/src/lib/format";
import { formatPriceAmount } from "../client/src/lib/pricing";

/**
 * Guard: one money formatter and one date formatter per language.
 *
 * Measured on the live site 19 Dec: /property/25 in French showed "7,000 MAD"
 * next to "2.250 MAD" on the same page, and the same French browser saw
 * 12/20/2026 on the property page and 20/12/2026 on the car page. Two causes,
 * both the same shape: `formatPriceAmount` used `en-US` while the page's total
 * used `fr-MA`, and each detail page picked its own date locale.
 *
 * The assertions are about the values a reader sees, not about which module
 * holds the helper.
 */
const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("money and dates are formatted per language", () => {
  it("writes thousands the way each language does", () => {
    expect(formatAmount(2250, "fr")).toBe("2.250");
    expect(formatAmount(2250, "ar")).toBe("2.250");
    expect(formatAmount(2250, "en")).toBe("2,250");
    expect(formatMoney(7000, "fr")).toBe("7.000 MAD");
    expect(formatMoney(7000, "en")).toBe("7,000 MAD");
  });

  it("formats a price through the same formatter, not a fixed locale", () => {
    // The old implementation returned "7,000" for every language.
    expect(formatPriceAmount(7000, "fr")).toBe("7.000");
    expect(formatPriceAmount(7000, "en")).toBe("7,000");
  });

  it("writes dates day-first in all three languages", () => {
    const value = new Date("2026-12-20T00:00:00Z");
    for (const language of ["ar", "fr", "en"] as const) {
      expect(formatDate(value, language), language).toBe("20/12/2026");
    }
    expect(formatDate(null, "fr")).toBe("—");
  });

  it("leaves no page formatting a price or a date with its own locale", () => {
    const pages = [
      "client/src/pages/PropertyDetailWithVideo.tsx",
      "client/src/pages/CarDetails.tsx",
    ];
    for (const page of pages) {
      const source = read(page);
      expect(source, `${page} formats a number with a fixed locale`).not.toMatch(
        /toLocaleString\("(?:fr-MA|en-US|en-GB|ar-MA)"\)/,
      );
      expect(source, `${page} formats a date with a fixed locale`).not.toMatch(
        /toLocaleDateString\("(?:fr-MA|en-US|en-GB|ar-MA)"\)/,
      );
    }
  });
});
