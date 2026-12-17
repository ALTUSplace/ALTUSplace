import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Every published legal document must carry all three languages.
 *
 * On 2026-12-17 the pre-launch audit found the privacy policy and the legal
 * notice rendering Arabic-only: the renderer splits `<!-- lang:xx -->` blocks
 * and simply had no French or English blocks to find, while the terms page,
 * which has all three, rendered correctly.
 */

const legalDir = new URL("../legal/", import.meta.url).pathname;
const LANGS = ["ar", "fr", "en"] as const;

describe("legal documents are trilingual", () => {
  for (const file of readdirSync(legalDir).filter((name) => name.endsWith(".md"))) {
    it(`${file} carries ar, fr and en sections`, () => {
      const source = readFileSync(join(legalDir, file), "utf8");
      for (const lang of LANGS) {
        expect(source, `${file} is missing lang:${lang}`).toContain(`<!-- lang:${lang} -->`);
      }
      // No publisher identity, company, address or CNDP number is published:
      // the owner decided on 2026-12-17 that none of these go out yet. The
      // terms file is exempt from the placeholder rule because its
      // {{legal-pending}} token is the deliberate, approved gap there.
      if (file !== "conditions-utilisation.md") {
        expect(source).not.toContain("{{legal-pending}}");
      }
      expect(source).not.toMatch(/CNDP\s*[:#]?\s*\d/);
    });
  }

  it("each language block has real body text, not just a heading", () => {
    for (const file of readdirSync(legalDir).filter((name) => name.endsWith(".md"))) {
      const source = readFileSync(join(legalDir, file), "utf8");
      const parts = source.split(/<!--\s*lang:([a-z]{2})\s*-->/);
      for (let i = 1; i < parts.length; i += 2) {
        const lang = parts[i];
        const body = (parts[i + 1] ?? "").trim();
        expect(LANGS).toContain(lang as (typeof LANGS)[number]);
        expect(body.length, `${file} ${lang} body is too short`).toBeGreaterThan(200);
      }
    }
  });
});
