import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CURRENCY_WORD, currencyWord, formatMad } from "./format";

/**
 * One currency word per language, read from one place.
 *
 * The Arabic car booking dialog printed "MAD" («250 MAD / يوم», total «MAD
 * 1.250») while the property dialog in the same language printed «2.250 درهم»:
 * the same thing said two ways on the same site, in the same language. The car
 * dialog took the word as a prop and CarDetails passed "MAD".
 */

const root = join(import.meta.dirname, "../../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("the currency word", () => {
  it("is Arabic in Arabic, and MAD in English", () => {
    expect(currencyWord("ar")).toBe("درهم");
    expect(currencyWord("en")).toBe("MAD");
    expect(formatMad(1250, "ar")).toBe("1.250 درهم");
    expect(formatMad(2250, "ar")).toBe("2.250 درهم");
    expect(formatMad(250, "en")).toBe("250 MAD");
  });

  it("is defined in exactly one place", () => {
    // A second map is how a third dialog invents a fourth spelling.
    expect(Object.keys(CURRENCY_WORD).sort()).toEqual(["ar", "en", "fr"]);
    const dialog = read("client/src/components/ui/BookingWidget.tsx");
    expect(dialog).toContain('import { currencyWord } from "@/lib/format"');
    expect(dialog).toContain("const currency = currencyWord(language)");
  });

  it("never lets an Arabic-facing dialog print MAD", () => {
    const dialog = read("client/src/components/ui/BookingWidget.tsx");
    // Comments may name the old behaviour; code may not carry the word.
    const code = dialog
      .split("\n")
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .join("\n");
    expect(code).not.toMatch(/"MAD"|'MAD'/);
    const car = read("client/src/pages/CarDetails.tsx");
    // The prop is gone; an analytics payload's ISO code is not user-facing and
    // is checked separately below.
    expect(car).not.toContain('currency="MAD"');
    expect(dialog).not.toContain("currency?:");
  });

  it("leaves no price on a page printing its own currency word", () => {
    // The car page printed «5.000 MAD» in its deposit, franchise and baby-seat
    // lines, and the property page carried an inline ternary that spelled the
    // word three ways in one expression.
    for (const path of ["client/src/pages/CarDetails.tsx", "client/src/pages/PropertyDetailWithVideo.tsx"]) {
      const code = read(path)
        .split("\n")
        .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
        .join("\n");
      expect(code).not.toMatch(/\}\s*MAD/);
      expect(code).not.toMatch(/\}\s*\$\{\s*format\w+\([^)]*\)\s*\}\s*MAD/);
      expect(code).not.toContain('language === "fr" ? "MAD"');
    }
  });

  it("leaves no French page printing MAD", () => {
    for (const path of [
      "client/src/pages/SearchV2.tsx",
      "client/src/components/home-e/shared.tsx",
      "client/src/components/AgencyBookingsPanel.tsx",
    ]) {
      const code = read(path)
        .split("\n")
        .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
        .join("\n");
      expect(code).not.toMatch(/\}\s*MAD/);
      expect(code).not.toContain("} MAD`");
    }
    // French prose said "0 MAD" in three sentences; by his recorded decision
    // the French word is dh.
    for (const path of [
      "client/src/pages/CarDetails.tsx",
      "client/src/pages/Checkout.tsx",
      "client/src/pages/AgencyProfile.tsx",
    ]) {
      expect(read(path)).not.toContain("agences — 0 MAD");
    }
  });

  it("makes the card chip say درهم in Arabic, not the ISO code", () => {
    const card = read("client/src/components/ui/ListingCard.tsx");
    expect(card).toContain('activeCurrencyCode === "MAD" ? currencyWord(language) : activeCurrencyCode');
  });

  it("carries dh, not MAD, in the French unit labels", () => {
    // The per-night and per-month labels are translation keys, and the French
    // ones said MAD/nuit and MAD/mois while the amount beside them said dh.
    const t = read("shared/translations.ts");
    expect(t).toContain('madPerNight: "dh/nuit"');
    expect(t).toContain('madPerMonth: "dh/mois"');
    expect(t).not.toContain('madPerNight: "MAD/nuit"');
    expect(t).not.toContain('madPerMonth: "MAD/mois"');
    // English keeps the ISO code.
    expect(t).toContain('madPerNight: "MAD/night"');
  });

  it("keeps the property dialog on the same source", () => {
    const checkout = read("client/src/pages/Checkout.tsx");
    expect(checkout).toContain("formatMad");
  });
});
