import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PROFILE_COPY } from "../client/src/lib/profileCopy";

/**
 * Guard: the account panel is translated, and it stays that way.
 *
 * /profile was the last page that stayed entirely Arabic on the French and
 * English site - the verification chip, the tabs, every label, both hints, the
 * save button, the theme block and the document title. A signed-in customer
 * lands there, so it was the most visible gap in the three-language promise.
 *
 * Two assertions: the page carries no Arabic literal of its own (it reads the
 * copy module), and every key exists in all three languages with a non-empty
 * string, so a language can never be half-filled.
 */
const root = resolve(import.meta.dirname, "..");
const page = readFileSync(resolve(root, "client/src/pages/Profile.tsx"), "utf8");

describe("/profile is trilingual", () => {
  it("has no hardcoded Arabic left in the page", () => {
    expect(page.match(/[\u0600-\u06FF]/g) ?? []).toEqual([]);
  });

  it("renders the copy module", () => {
    expect(page).toContain("profileCopy(language)");
  });

  it("has every key in ar, fr and en", () => {
    const languages = ["ar", "fr", "en"] as const;
    const keys = Object.keys(PROFILE_COPY.ar) as (keyof typeof PROFILE_COPY.ar)[];
    for (const language of languages) {
      for (const key of keys) {
        const value = PROFILE_COPY[language][key];
        if (typeof value === "function") {
          expect(String((value as (n: number) => string)(1)).length, `${language}.${key}`).toBeGreaterThan(0);
        } else if (key === "status") {
          for (const status of Object.keys(PROFILE_COPY.ar.status)) {
            expect((value as Record<string, string>)[status], `${language}.status.${status}`).toBeTruthy();
          }
        } else {
          expect(String(value), `${language}.${key}`).toBeTruthy();
        }
      }
    }
  });

  it("does not reuse the Arabic strings for French and English", () => {
    // A copy-paste that leaves the Arabic in place would pass the test above.
    const arabic = /[\u0600-\u06FF]/;
    for (const key of ["docTitle", "authTitle", "accountTitle", "save", "logout"] as const) {
      expect(arabic.test(PROFILE_COPY.fr[key] as string), `fr.${key} is still Arabic`).toBe(false);
      expect(arabic.test(PROFILE_COPY.en[key] as string), `en.${key} is still Arabic`).toBe(false);
    }
  });
});
