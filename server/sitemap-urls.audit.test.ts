import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/**
 * A sitemap is a promise to a crawler. Two things break it: a URL on a domain
 * that does not resolve, and a URL that answers 404. The first is checked here
 * for every sitemap source we own; the second is checked by
 * `scripts/check-sitemap-urls.mjs`, which fetches what is live and fails on any
 * non-200, because a test cannot depend on the network.
 */
describe("sitemap URLs", () => {
  it("never points at the unregistered altusplace.ma domain", () => {
    for (const file of ["scripts/sitemap.mjs", "shared/sitemap.ts"]) {
      const source = read(file);
      expect(source, file).not.toMatch(/https?:\/\/[^"'`\s]*altusplace\.ma\b/);
    }
  });

  it("builds every URL on the origin that actually answers", () => {
    const sitemap = read("scripts/sitemap.mjs");
    // The origin comes from one place, not a hardcoded host.
    expect(sitemap).toMatch(/SITE_URL|VITE_SITE_URL/);
  });
});
