import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { PLATFORM_COMMISSION_ENABLED } from "./escrow";
import { partnerWithUsCopy } from "../client/src/lib/partnerWithUsCopy";

/**
 * Guard: the site says the platform is free, in one number and in all three
 * languages - and the code that decides it cannot disagree with the words.
 *
 * He settled the commission question himself on 19 Dec: zero. The legal pages
 * and the partner pages already said so; what was missing was anything that
 * would notice if they stopped agreeing. The real risk is not a stray "10%" in a
 * markdown file - it is `PLATFORM_COMMISSION_ENABLED` in `server/escrow.ts`,
 * which is the only thing standing between the published "0%" and the
 * commission tiers still sitting in the database (bronze 1000 bps, silver 800,
 * gold 600). Flipping that flag would charge every bronze vendor 10% and make
 * the terms false in the same deploy.
 *
 * So this asserts three things:
 *   1. no commission figure other than 0 appears in the published documents;
 *   2. the free wording is present, in all three languages, on the terms and on
 *      the partner page;
 *   3. the flag and the published wording agree - if the flag is ever turned on,
 *      this fails until the documents say what the platform actually charges.
 */
const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const legalDocs = readdirSync(resolve(root, "legal")).filter((file) => file.endsWith(".md"));

/** Every percentage in a document, as written. */
const percentages = (text: string) => (text.match(/\d+(?:[.,]\d+)?\s*%/g) ?? []).map((value) => value.replace(/\s+/g, ""));

describe("the commission is zero, in the documents and in the code", () => {
  it("publishes no commission figure other than 0%", () => {
    const offenders: string[] = [];
    for (const file of legalDocs) {
      for (const value of percentages(read(`legal/${file}`))) {
        if (value !== "0%" && value !== "0,0%") offenders.push(`legal/${file}: ${value}`);
      }
    }
    // The partner-facing copy is the other place a figure could appear.
    for (const language of ["ar", "fr", "en"] as const) {
      const fee = partnerWithUsCopy(language).feeLine;
      for (const value of percentages(fee)) {
        if (value !== "0%" && value !== "0,0%") offenders.push(`partnerWithUsCopy.${language}.feeLine: ${value}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("states the free offer on the terms page in all three languages", () => {
    const terms = read("legal/conditions-utilisation.md");
    // One assertion per language, on the words each language actually uses.
    expect(terms, "Arabic terms lost the free wording").toMatch(/العمولة 0%/);
    expect(terms, "French terms lost the free wording").toMatch(/commission de 0\s*%/);
    expect(terms, "English terms lost the free wording").toMatch(/0% commission/);
  });

  it("states the free offer on the partner page in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const fee = partnerWithUsCopy(language).feeLine;
      expect(fee, `partnerWithUsCopy.${language}.feeLine no longer says it is free`).toMatch(/0|gratuit|free|مجان/i);
      expect(fee, `partnerWithUsCopy.${language}.feeLine mentions a commission figure`).not.toMatch(/[1-9]\d*\s*%/);
    }
  });

  it("cannot charge a commission while the documents say zero", () => {
    // This is the assertion that matters. The tiers are still in the database,
    // so turning the flag on is a one-line change that would make every
    // published "0%" false. If someone does it, the documents must change in the
    // same commit - and this test is where they find out.
    expect(
      PLATFORM_COMMISSION_ENABLED,
      "commission was switched on: the terms and the partner pages still promise 0%, so they must change in the same commit",
    ).toBe(false);
  });
});
