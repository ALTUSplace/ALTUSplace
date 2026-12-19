/**
 * City links point at the canonical URL, not through a redirect.
 *
 * /locations/<city> answers with a 308 to /city/<city>. The links work, but every
 * one of them costs a redirect - 63 of them in the auditor's pass, all generated
 * by the same component. The redirect stays for old links and search results; the
 * site's own links go straight to /city.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("the city links are canonical", () => {
  it("LocationLanding links to /city/<slug>", () => {
    const source = read("client/src/pages/LocationLanding.tsx");
    expect(source).toContain("`/city/${slugForCity(city)}`");
    expect(source).not.toContain("`/locations/${slugForCity(city)}`");
  });

  it("the old URL still redirects, so existing links keep working", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/locations/:slug"');
    expect(app).toContain("`/city/${slug}`");
  });
});
