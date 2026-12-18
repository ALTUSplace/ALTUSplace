import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SUPPORT_TICKETS_COPY, TICKET_CATEGORY_VALUES, supportTicketsCopy, ticketCategoryLabel } from "../client/src/lib/supportTicketsCopy";

/**
 * /support-tickets was Arabic inside a translated frame: the heading, the form,
 * the status chips and the empty state all read Arabic on the French and
 * English site. Every visible string now comes from a copy map. This test fails
 * if an Arabic literal comes back into the page, if a key is missing from one
 * language, or if a French or English value carries Arabic.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const page = read("client/src/pages/SupportTickets.tsx");
const ARABIC = /[\u0600-\u06ff]/;

const stringKeys = (block: Record<string, unknown>) =>
  Object.keys(block)
    .filter((key) => typeof block[key] === "string")
    .sort();

describe("support tickets page is trilingual", () => {
  it("carries no Arabic literal in the page source", () => {
    const offenders = page
      .split("\n")
      .map((line, index) => ({ line: line.trim(), number: index + 1 }))
      .filter((entry) => ARABIC.test(entry.line))
      .map((entry) => `${entry.number}: ${entry.line.slice(0, 80)}`);
    expect(offenders).toEqual([]);
  });

  it("keeps the Arabic category wire values out of the page", () => {
    expect(TICKET_CATEGORY_VALUES).toHaveLength(4);
    for (const value of TICKET_CATEGORY_VALUES) {
      expect(ARABIC.test(value)).toBe(true);
      expect(page.includes(value)).toBe(false);
    }
    expect(page).toContain("TICKET_CATEGORY_VALUES");
  });

  it("has the same string keys in all three languages", () => {
    const ar = stringKeys(SUPPORT_TICKETS_COPY.ar as unknown as Record<string, unknown>);
    expect(ar.length).toBeGreaterThan(20);
    expect(stringKeys(SUPPORT_TICKETS_COPY.fr as unknown as Record<string, unknown>)).toEqual(ar);
    expect(stringKeys(SUPPORT_TICKETS_COPY.en as unknown as Record<string, unknown>)).toEqual(ar);
    // The nine keys that build text from a value must exist everywhere too.
    for (const key of ["logTitle", "lastResponseLabel", "openedLabel"]) {
      for (const language of ["ar", "fr", "en"] as const) {
        expect(typeof (SUPPORT_TICKETS_COPY[language] as unknown as Record<string, unknown>)[key]).toBe("function");
      }
    }
  });

  it("has the same category and status lists in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      expect(SUPPORT_TICKETS_COPY[language].categories).toHaveLength(4);
      expect(Object.keys(SUPPORT_TICKETS_COPY[language].statusLabels).sort()).toEqual(["InProgress", "Open", "Resolved"]);
    }
    expect(SUPPORT_TICKETS_COPY.ar.categories).toEqual([...TICKET_CATEGORY_VALUES]);
  });

  it("carries no Arabic in the French or English copy", () => {
    for (const language of ["fr", "en"] as const) {
      const offenders = Object.entries(SUPPORT_TICKETS_COPY[language] as unknown as Record<string, unknown>)
        .flatMap(([key, value]) => {
          if (typeof value === "string") return ARABIC.test(value) ? [`${language}.${key}`] : [];
          if (Array.isArray(value)) return value.some((item) => ARABIC.test(String(item))) ? [`${language}.${key}[]`] : [];
          if (value && typeof value === "object") {
            return Object.entries(value as Record<string, string>).filter(([, item]) => ARABIC.test(item)).map(([itemKey]) => `${language}.${key}.${itemKey}`);
          }
          return [];
        });
      expect(offenders).toEqual([]);
    }
  });

  it("builds the labels that take a value in every language", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const copy = SUPPORT_TICKETS_COPY[language];
      for (const output of [copy.logTitle(3), copy.lastResponseLabel("1 janv. 2027"), copy.openedLabel("1 janv. 2027")]) {
        expect(typeof output).toBe("string");
        expect(output.length).toBeGreaterThan(0);
      }
    }
    expect(SUPPORT_TICKETS_COPY.fr.logTitle(3)).toContain("3");
    expect(SUPPORT_TICKETS_COPY.en.logTitle(0)).toContain("0");
  });

  it("shows a stored category in the reader's language", () => {
    const canonical = TICKET_CATEGORY_VALUES[1];
    expect(ticketCategoryLabel(canonical, "fr")).toBe(SUPPORT_TICKETS_COPY.fr.categories[1]);
    expect(ticketCategoryLabel(canonical, "en")).toBe(SUPPORT_TICKETS_COPY.en.categories[1]);
    expect(ticketCategoryLabel(canonical, "ar")).toBe(canonical);
    expect(ticketCategoryLabel("قسم قديم غير معروف", "fr")).toBe("قسم قديم غير معروف");
  });

  it("falls back to Arabic for an unknown or missing language", () => {
    expect(supportTicketsCopy(undefined)).toBe(SUPPORT_TICKETS_COPY.ar);
    expect(supportTicketsCopy(null)).toBe(SUPPORT_TICKETS_COPY.ar);
    expect(supportTicketsCopy("de")).toBe(SUPPORT_TICKETS_COPY.ar);
    expect(supportTicketsCopy("en")).toBe(SUPPORT_TICKETS_COPY.en);
  });

  it("does not hardcode the Arabic locale in date formatting", () => {
    expect(page).not.toContain("ar-MA");
    expect(page).toContain("getLocaleForLanguage");
    expect(page).toContain("useLanguage");
  });
});
