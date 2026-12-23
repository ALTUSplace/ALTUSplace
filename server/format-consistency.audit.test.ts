import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { formatAmount, formatDate, formatIsoDate, formatMoney } from "../client/src/lib/format";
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
    // The digits do not change with the language (see `formatAmount`): an English
    // page reads 2.250 like every other page, and only the word differs.
    expect(formatAmount(2250, "en")).toBe("2.250");
    expect(formatMoney(7000, "fr")).toBe("7.000 MAD");
    expect(formatMoney(7000, "en")).toBe("7.000 MAD");
  });

  it("formats a price through the same formatter, not a fixed locale", () => {
    // The old implementation returned "7,000" for every language.
    expect(formatPriceAmount(7000, "fr")).toBe("7.000");
    expect(formatPriceAmount(7000, "en")).toBe("7.000");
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
  it("writes a native date input's value day-first in every language, with no timezone shift", () => {
    // A native <input type="date"> renders in the BROWSER's locale, which is a
    // property of the control, not something a formatter can change. The page's
    // own text has to be right regardless, so the chosen dates are echoed under
    // the inputs - and that echo must never be a day off. `new Date("2026-01-01")`
    // is UTC midnight, which is 31/12 in any timezone behind UTC; the parts are
    // parsed by hand for that reason.
    for (const language of ["ar", "fr", "en"] as const) {
      // The echo must say what the rest of the page says, so it is compared
      // against the page's own formatter rather than against a hardcoded string:
      // ICU writes Arabic dates without a leading zero ("1/1/2026") and that is
      // the same shape every other date on the page has.
      expect(formatIsoDate("2026-12-20", language), language).toBe(
        formatDate(new Date(2026, 11, 20), language),
      );
      expect(formatIsoDate("2026-01-01", language), language).toBe(
        formatDate(new Date(2026, 0, 1), language),
      );
      // ...and day-first in all three, which is the property the sweep found
      // broken between the car and property pages.
      expect(formatIsoDate("2026-12-20", language), language).toMatch(/^20\D/);
      expect(formatIsoDate("", language), language).toBe("—");
    }
  });

  it("types the property page's dates in the site's own dd/mm/yyyy field", () => {
    // The defect was two listing types disagreeing about the date order on screen
    // in the same language. The echo used to be the only thing keeping the page
    // from speaking in the browser's order; since 2026-12-19 the field itself is
    // the site's dd/mm/yyyy input, which renders the same order in every browser,
    // so the echo is gone and the mechanism is what the test checks.
    const source = read("client/src/pages/PropertyDetailWithVideo.tsx");
    expect(source).toContain("DateInputDMY");
    expect((source.match(/<DateInputDMY/g) ?? []).length).toBe(2);
    expect(source).not.toContain('type="date"');
    expect(source).not.toContain("formatIsoDate");
  });
  it("passes the page language to every price formatter in client code", () => {
    // The check above only caught a page calling `toLocaleString("en-US")`
    // itself. Once `formatPriceAmount` took a language and defaulted it to
    // Arabic, the same defect came back silently: a call site with no second
    // argument formats every language the Arabic way. That is how /car/22 showed
    // "5.000 MAD" for the deposit beside "1,250 MAD" for the total - the deposit
    // went through a bare call, the total through a language-aware one.
    const offenders: string[] = [];
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(full));
        else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) out.push(full);
      }
      return out;
    };
    for (const file of walk("client/src")) {
      const source = read(file);
      for (const match of source.matchAll(/formatPriceAmount\(((?:[^()]|\([^()]*\))*)\)/g)) {
        const inner = match[1];
        let depth = 0;
        let hasSecondArgument = false;
        for (const character of inner) {
          if (character === "(") depth += 1;
          else if (character === ")") depth -= 1;
          else if (character === "," && depth === 0) hasSecondArgument = true;
        }
        if (!hasSecondArgument) offenders.push(`${file}: formatPriceAmount(${inner})`);
      }
    }
    expect(offenders, offenders.join("\n")).toEqual([]);
  });
});
