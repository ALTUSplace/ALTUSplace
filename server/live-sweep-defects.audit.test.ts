/**
 * Four defects the 22 December live sweep found, each pinned so it cannot return.
 *
 * The sweep loaded 53 URLs in three languages at two widths (318 loads) and read
 * the rendered page, not the HTTP status. These are the four it found:
 *
 *  1. `/car/22` answered Arabic and French visitors with the agency's English
 *     title and no hint that the words were not the page's language.
 *  2. `/long-term-rental` - the un-prefixed Arabic page - carried an English
 *     footer, because only the route pages pinned the UI language to their URL.
 *  3. `/car/22` in English printed "5.000 MAD" in the agency-terms block beside
 *     "1,250 MAD" in the booking widget: two money formatters on one page.
 *  4. `/property/25` in English and French put the "In Arabic" chip inside the
 *     `<h1>`, so the heading read «شقة مفروشة بغرفة واحدة، 62 م² — كليز In Arabic».
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatAmount, formatMad, formatMoney } from "../client/src/lib/format";
import { formatPriceAmount } from "../client/src/lib/pricing";
import { foreignLanguage, hasArabicScript } from "../client/src/components/StoredValue";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
/** Source with comments removed: the old behaviour may be described, not done. */
const code = (path: string) =>
  read(path)
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join("\n");

const DETAIL_PAGES = ["client/src/pages/CarDetails.tsx", "client/src/pages/PropertyDetailWithVideo.tsx"];

describe("one money format on a page, in every language", () => {
  it("groups the digits one way, whatever the language", () => {
    // Kamal's 19 December decision, quoted in format.ts: the digits do not change
    // with the language, the currency word does.
    expect(formatAmount(1250, "en")).toBe("1.250");
    expect(formatAmount(1250, "fr")).toBe("1.250");
    expect(formatAmount(1250, "ar")).toBe("1.250");
  });

  it("formats the same amount the same way through every formatter", () => {
    for (const amount of [250, 1250, 5000, 125000]) {
      for (const language of ["ar", "fr", "en"] as const) {
        const digits = formatAmount(amount, language);
        // The page's agency-terms block, the booking widget and the listing card
        // must not disagree about one number.
        expect(formatPriceAmount(amount, language), `${language} ${amount}`).toBe(digits);
        expect(formatMad(amount, language), `${language} ${amount}`).toMatch(
          new RegExp(`^${digits.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} `),
        );
      }
    }
  });

  it("prints the English page's 5.000 and 1.250 the same way", () => {
    expect(formatMad(5000, "en")).toBe("5.000 MAD");
    expect(formatMad(1250, "en")).toBe("1.250 MAD");
    expect(formatMad(5000, "ar")).toBe("5.000 درهم");
    expect(formatMoney(5000, "en")).toBe("5.000 MAD");
    // The live defect: these two sat side by side on one English screen.
    expect(formatMad(1250, "en").split(" ")[0]).toBe(formatPriceAmount(1250, "en"));
  });

  it("keeps the currency word per language, from one place", () => {
    expect(formatMad(1000, "ar")).toContain("درهم");
    expect(formatMad(1000, "fr")).toContain("dh");
    expect(formatMad(1000, "en")).toContain("MAD");
  });

  it("leaves no page formatting money without a language", () => {
    for (const path of DETAIL_PAGES) {
      expect(code(path), `${path} calls toLocaleString()`).not.toMatch(/\.toLocaleString\(\)/);
    }
  });
});

describe("the search price filter speaks the same money language as the page", () => {
  /**
   * The sweep found one more separator: on an English page the /search max-price
   * filter read "4,000 MAD" while every other price on the site grouped with a
   * dot. It was formatting through `formatNumber`, which follows the page's
   * locale, instead of the money formatter, which does not change the digits with
   * the language.
   */
  const PRICE_FILTER_SURFACES = ["client/src/pages/Search.tsx", "client/src/components/FilterBottomSheet.tsx"];

  it("prints the cap the way every other price is printed", () => {
    expect(formatMad(4000, "en")).toBe("4.000 MAD");
    expect(formatMad(4000, "ar")).toBe("4.000 درهم");
    expect(formatMad(4000, "fr")).toBe("4.000 dh");
  });

  it.each(PRICE_FILTER_SURFACES)("%s formats the cap with the money formatter", (path) => {
    const source = code(path);
    expect(source, `${path} does not use the money formatter`).toContain("formatMad(maxPrice");
    // The locale number formatter is for counts and areas, not money.
    expect(source, `${path} still formats a price with formatNumber`).not.toMatch(/formatNumber\(\s*maxPrice/);
  });
});

describe("a stored value is labelled whichever way the language gap runs", () => {
  it("labels Arabic on a French or English page, as it always did", () => {
    expect(foreignLanguage("شقة مفروشة", "en")).toBe("ar");
    expect(foreignLanguage("شقة مفروشة", "fr")).toBe("ar");
  });

  it("labels English on the Arabic page too", () => {
    // /car/22: the agency's title is English, the page is Arabic.
    expect(foreignLanguage("Fiat 500 2019 — car for rent", "ar")).toBe("en");
  });

  it("labels nothing when the value is already in the page's language", () => {
    expect(foreignLanguage("شقة مفروشة", "ar")).toBeNull();
    expect(foreignLanguage("Fiat 500 2019", "en")).toBeNull();
    expect(foreignLanguage("Fiat 500 2019", "fr")).toBeNull();
    // A number or a model code is not a sentence in another language.
    expect(foreignLanguage("2019", "ar")).toBeNull();
  });

  it("keeps the label out of the heading", () => {
    for (const path of DETAIL_PAGES) {
      const source = code(path);
      const headings = source.match(/<h1[\s\S]*?<\/h1>/g) ?? [];
      expect(headings.length, `${path} has no h1`).toBeGreaterThan(0);
      for (const heading of headings) {
        if (!heading.includes("StoredValue")) continue;
        expect(heading, `${path}: the h1 must render the value without the chip`).toContain("withChip={false}");
        expect(heading, `${path}: the chip belongs outside the h1`).not.toContain("<StoredValueChip");
      }
      expect(source, `${path} does not render the chip beside the heading`).toContain("<StoredValueChip");
    }
  });

  it("gives the English-on-Arabic chip its own Arabic label", () => {
    const source = read("client/src/components/StoredValue.tsx");
    expect(source).toContain("بالإنجليزية");
    expect(source).toContain("En anglais");
  });
});

describe("the un-prefixed Arabic long-term-rental page keeps Arabic chrome", () => {
  /**
   * The sweep's second symptom: with the visitor's stored language set to French
   * and nobody signed in, `/long-term-rental` rendered an Arabic h1 and a French
   * header ("Voitures", "Immobilier") and footer. The page pinned `lang`/`dir` on
   * the document but not the UI language, so every shared component followed the
   * stored preference. Verified on the built output with a real browser: the
   * Arabic URL now renders Arabic chrome with a stored French preference, and the
   * French and English URLs render their own with a stored Arabic one.
   *
   * There is no DOM test environment in this repo (no jsdom, no testing-library),
   * so the chain is pinned at its two ends instead: the page pins the context, and
   * the chrome reads the context and nothing else.
   */
  it("pins the UI language to the page's locale, like the route pages", () => {
    const page = code("client/src/pages/LongTermRental.tsx");
    expect(page, "the chrome follows the visitor's saved language without this").toContain(
      "setLanguageForVisit(locale)",
    );
    // The same rule the route pages already apply, so the two cannot drift.
    expect(code("client/src/pages/RouteLanding.tsx")).toContain("setLanguageForVisit(locale)");
  });

  it("gives each URL its own locale, so the pin follows the URL", () => {
    const app = code("client/src/App.tsx");
    expect(app).toMatch(/path="\/long-term-rental"[\s\S]{0,200}locale="ar"/);
    expect(app).toMatch(/path="\/fr\/long-term-rental"[\s\S]{0,200}locale="fr"/);
    expect(app).toMatch(/path="\/en\/long-term-rental"[\s\S]{0,200}locale="en"/);
  });

  it("has a header and a footer that read the pinned language", () => {
    for (const path of ["client/src/components/Navbar.tsx", "client/src/components/Footer.tsx"]) {
      const source = code(path);
      expect(source, `${path} does not read the language context`).toContain("useLanguage()");
      // The failure mode: chrome that reads the stored preference directly, so it
      // ignores whatever the page pinned.
      expect(source, `${path} reads the stored language preference`).not.toMatch(
        /readBrandPreference\(\s*["']language["']/,
      );
    }
  });
});

describe("the Arabic title on a French or English page is still marked", () => {
  it("detects Arabic script in the stored title the property page shows", () => {
    expect(hasArabicScript("شقة مفروشة بغرفة واحدة، 62 م² — كليز")).toBe(true);
    expect(hasArabicScript("Fiat 500 2019 — car for rent")).toBe(false);
  });
});
