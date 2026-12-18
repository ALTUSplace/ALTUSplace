import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PARTNER_WITH_US_COPY, partnerWithUsCopy } from "./partnerWithUsCopy";

const ARABIC = /[\u0600-\u06FF]/;
const LANGS = ["ar", "fr", "en"] as const;

describe("partner page copy", () => {
  it("has every key in every language", () => {
    const arKeys = Object.keys(PARTNER_WITH_US_COPY.ar).sort();
    for (const lang of LANGS) {
      expect(Object.keys(PARTNER_WITH_US_COPY[lang]).sort()).toEqual(arKeys);
    }
  });

  it("keeps Arabic out of the French and English copy", () => {
    for (const lang of ["fr", "en"] as const) {
      expect(ARABIC.test(JSON.stringify(partnerWithUsCopy(lang))), lang).toBe(false);
    }
  });

  it("carries both agency paths, translated", () => {
    for (const lang of LANGS) {
      const copy = partnerWithUsCopy(lang);
      expect(copy.paths.length).toBe(2);
      for (const path of copy.paths) {
        expect(path.title.trim()).not.toBe("");
        expect(path.points.length).toBe(3);
        expect(path.cta.trim()).not.toBe("");
      }
      expect(copy.chips.length).toBe(3);
      expect(copy.before.length).toBe(4);
      expect(copy.after.length).toBe(4);
    }
    expect(partnerWithUsCopy("fr").paths[0].title).not.toBe(partnerWithUsCopy("ar").paths[0].title);
  });

  it("leaves no hardcoded Arabic in the page itself", () => {
    // The defect this page shipped with: an Arabic hero inside a translated
    // frame. This is the guard that stops it coming back.
    const page = readFileSync(resolve(process.cwd(), "client/src/pages/PartnerWithUs.tsx"), "utf8");
    expect(ARABIC.test(page)).toBe(false);
  });
});
