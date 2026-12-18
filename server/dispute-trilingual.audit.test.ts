import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DISPUTE_COPY, DISPUTE_TYPE_VALUES, disputeCopy, disputeTypeLabel } from "../client/src/lib/disputeCopy";

/**
 * /dispute-resolution was Arabic inside a translated frame: the heading, the
 * form labels, the status chips and the empty state all read Arabic on the
 * French and English site. Every visible string now comes from a copy map.
 * This test fails if an Arabic literal comes back into the page, if a key is
 * missing from one language, or if a French or English value carries Arabic.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const page = read("client/src/pages/DisputeResolution.tsx");
const copySource = read("client/src/lib/disputeCopy.ts");
const ARABIC = /[\u0600-\u06ff]/;

const stringKeys = (block: Record<string, unknown>) =>
  Object.keys(block)
    .filter((key) => typeof block[key] === "string")
    .sort();

describe("dispute resolution page is trilingual", () => {
  it("carries no Arabic literal in the page source", () => {
    const offenders = page
      .split("\n")
      .map((line, index) => ({ line: line.trim(), number: index + 1 }))
      .filter((entry) => ARABIC.test(entry.line))
      .map((entry) => `${entry.number}: ${entry.line.slice(0, 80)}`);
    expect(offenders).toEqual([]);
  });

  it("keeps the Arabic wire values out of the page and in the copy module", () => {
    expect(DISPUTE_TYPE_VALUES).toHaveLength(5);
    for (const value of DISPUTE_TYPE_VALUES) {
      expect(ARABIC.test(value)).toBe(true);
      expect(page.includes(value)).toBe(false);
    }
    expect(page).toContain("DISPUTE_TYPE_VALUES");
  });

  it("has the same string keys in all three languages", () => {
    const ar = stringKeys(DISPUTE_COPY.ar as unknown as Record<string, unknown>);
    expect(ar.length).toBeGreaterThan(35);
    // 38 plain strings plus ten keys that build text from a value.
    expect(Object.keys(DISPUTE_COPY.ar)).toHaveLength(51);
    expect(stringKeys(DISPUTE_COPY.fr as unknown as Record<string, unknown>)).toEqual(ar);
    expect(stringKeys(DISPUTE_COPY.en as unknown as Record<string, unknown>)).toEqual(ar);
  });

  it("has the same list lengths in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      expect(DISPUTE_COPY[language].stages).toHaveLength(4);
      expect(DISPUTE_COPY[language].types).toHaveLength(5);
      expect(DISPUTE_COPY[language].types).toEqual([...DISPUTE_TYPE_VALUES].map((_, index) => DISPUTE_COPY[language].types[index]));
      expect(Object.keys(DISPUTE_COPY[language].statusLabels).sort()).toEqual(["Open", "Rejected", "Resolved", "UnderReview"]);
    }
    expect(DISPUTE_COPY.ar.types).toEqual([...DISPUTE_TYPE_VALUES]);
  });

  it("carries no Arabic in the French or English copy", () => {
    for (const language of ["fr", "en"] as const) {
      const offenders = Object.entries(DISPUTE_COPY[language] as unknown as Record<string, unknown>)
        .flatMap(([key, value]) => {
          if (typeof value === "string") return ARABIC.test(value) ? [`${language}.${key}`] : [];
          if (Array.isArray(value)) {
            return value.some((item) => ARABIC.test(JSON.stringify(item))) ? [`${language}.${key}[]`] : [];
          }
          if (value && typeof value === "object") {
            return Object.entries(value as Record<string, string>).filter(([, item]) => ARABIC.test(item)).map(([itemKey]) => `${language}.${key}.${itemKey}`);
          }
          return [];
        });
      expect(offenders).toEqual([]);
    }
  });

  it("keeps the function keys returning text in every language", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const copy = DISPUTE_COPY[language];
      for (const output of [
        copy.stageOf(2),
        copy.detailsTitle("DSP-7"),
        copy.bookingLabel("42"),
        copy.lastUpdate("1 janv. 2027"),
        copy.removeFile("a.pdf"),
        copy.toastUnsupportedType("a.exe"),
        copy.errorFileRead("a.pdf"),
      ]) {
        expect(typeof output).toBe("string");
        expect(output.length).toBeGreaterThan(0);
      }
    }
  });

  it("shows a stored dispute type in the reader's language", () => {
    const canonical = DISPUTE_TYPE_VALUES[2];
    expect(disputeTypeLabel(canonical, "fr")).toBe(DISPUTE_COPY.fr.types[2]);
    expect(disputeTypeLabel(canonical, "en")).toBe(DISPUTE_COPY.en.types[2]);
    expect(disputeTypeLabel(canonical, "ar")).toBe(canonical);
    // A row saved with free text is shown as saved, never guessed at.
    expect(disputeTypeLabel("نوع قديم غير معروف", "fr")).toBe("نوع قديم غير معروف");
  });

  it("falls back to Arabic for an unknown or missing language", () => {
    expect(disputeCopy(undefined)).toBe(DISPUTE_COPY.ar);
    expect(disputeCopy(null)).toBe(DISPUTE_COPY.ar);
    expect(disputeCopy("de")).toBe(DISPUTE_COPY.ar);
    expect(disputeCopy("fr")).toBe(DISPUTE_COPY.fr);
  });

  it("does not hardcode the Arabic locale in date formatting", () => {
    expect(page).not.toContain("ar-MA");
    expect(page).toContain("getLocaleForLanguage");
    expect(page).toContain("language");
  });

  it("keeps the three language blocks defined in the copy module", () => {
    expect(copySource).toContain("const ar: Block");
    expect(copySource).toContain("const fr: Block");
    expect(copySource).toContain("const en: Block");
  });
});

describe("a signed-out visitor gets a sign-in prompt, not a load error", () => {
  const mainSource = readFileSync(resolve(__dirname, "..", "client/src/main.tsx"), "utf8");

  it("does not fire the disputes query without a session", () => {
    expect(page).toContain("enabled: isAuthenticated && !authLoading");
    expect(page).toContain("!isAuthenticated ?");
    expect(page).toContain("copy.signInTitle");
    expect(page).toContain("copy.signInButton");
  });

  it("never retries a 401", () => {
    expect(mainSource).toContain("error.message === UNAUTHED_ERR_MSG) return false");
    expect(mainSource).toContain("return failureCount < 3");
  });

  it("says the same thing in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const copy = DISPUTE_COPY[language];
      expect(copy.signInTitle.length).toBeGreaterThan(5);
      expect(copy.signInBody.length).toBeGreaterThan(10);
      expect(copy.signInButton.length).toBeGreaterThan(3);
    }
    expect(DISPUTE_COPY.fr.signInButton).toBe("Se connecter");
    expect(DISPUTE_COPY.en.signInButton).toBe("Sign in");
  });
});
