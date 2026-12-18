import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MY_BOOKINGS_COPY, myBookingsCopy } from "../client/src/lib/myBookingsCopy";

/**
 * /my-bookings was Arabic end to end on the French and English site: heading,
 * buttons, signed-out block, status chips and footer note. Its dark cards also
 * used theme tokens, and in the light theme those are dark, so the primary
 * button measured 1.19:1 against its own card.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const page = read("client/src/pages/MyBookings.tsx");
const ARABIC = /[\u0600-\u06ff]/;

describe("my bookings is trilingual and readable on its dark cards", () => {
  it("carries no Arabic literal in the page source", () => {
    const offenders = page.split("\n").map((line, index) => ({ line: line.trim(), number: index + 1 }))
      .filter((entry) => ARABIC.test(entry.line))
      .map((entry) => `${entry.number}: ${entry.line.slice(0, 80)}`);
    expect(offenders).toEqual([]);
  });

  it("has the same keys in all three languages", () => {
    const keys = Object.keys(MY_BOOKINGS_COPY.ar).sort();
    expect(keys.length).toBeGreaterThan(25);
    expect(Object.keys(MY_BOOKINGS_COPY.fr).sort()).toEqual(keys);
    expect(Object.keys(MY_BOOKINGS_COPY.en).sort()).toEqual(keys);
  });

  it("carries no Arabic in the French or English copy", () => {
    for (const language of ["fr", "en"] as const) {
      const offenders = Object.entries(MY_BOOKINGS_COPY[language] as unknown as Record<string, unknown>).flatMap(([key, value]) => {
        if (typeof value === "string") return ARABIC.test(value) ? [`${language}.${key}`] : [];
        if (value && typeof value === "object") {
          return Object.entries(value as Record<string, string>).filter(([, item]) => ARABIC.test(item)).map(([itemKey]) => `${language}.${key}.${itemKey}`);
        }
        return [];
      });
      expect(offenders).toEqual([]);
    }
  });

  it("translates the four booking statuses", () => {
    for (const status of ["Pending", "Completed", "Cancelled", "Rejected"] as const) {
      for (const language of ["ar", "fr", "en"] as const) {
        expect(MY_BOOKINGS_COPY[language].statusLabels[status].length).toBeGreaterThan(0);
      }
    }
    expect(MY_BOOKINGS_COPY.fr.statusLabels.Pending).toBe("En attente");
    expect(MY_BOOKINGS_COPY.en.statusLabels.Cancelled).toBe("Cancelled");
  });

  it("keeps the locale from the language, not a hardcoded one", () => {
    expect(page).toContain("getLocaleForLanguage(language)");
    expect(page).not.toContain("fr-MA");
  });

  it("uses the on-dark utilities instead of theme tokens on its dark cards", () => {
    expect(page).toContain("on-dark-accent");
    expect(page).toContain("on-dark-primary");
    expect(page).toContain("on-dark-muted");
    expect(page).not.toContain("text-amber-400");
    expect(page).not.toContain("bg-amber-500");
    expect(page).not.toContain("text-ink-secondary");
    expect(myBookingsCopy("fr")).toBe(MY_BOOKINGS_COPY.fr);
    expect(myBookingsCopy(undefined)).toBe(MY_BOOKINGS_COPY.ar);
  });
});
