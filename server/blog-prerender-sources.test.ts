import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * A crawler must receive an article's sources and its disclaimer.
 *
 * `server/_core/prerender.ts` has its own `renderBlogBody`, and it rendered the
 * blocks, the checklist and the call to action but dropped `copy.sources`,
 * `copy.sourcesTitle` and `copy.disclaimer`. Measured on the live site on
 * 2026-12-22: every legal article reached a crawler with the claim and without
 * the law it comes from, and without the line saying the page is information
 * and not legal advice - on all four articles, including the two that had
 * shipped earlier.
 *
 * The page and the prerenderer must carry the same article: this guards the
 * prerenderer half, which no browser check reaches.
 */
const ROOT = process.cwd();
const source = readFileSync(resolve(ROOT, "server/_core/prerender.ts"), "utf8");
const blogCopy = readFileSync(resolve(ROOT, "shared/blogCopy.ts"), "utf8");

describe("the prerendered article carries its sources and disclaimer", () => {
  it("renders the sources heading, the source links and the disclaimer", () => {
    const body = source.slice(source.indexOf("function renderBlogBody"), source.indexOf("function renderBlogIndexBody"));
    expect(body).toContain("copy.sourcesTitle");
    expect(body).toContain("copy.sources");
    expect(body).toContain("copy.disclaimer");
    // The source list must carry its links, not only the labels.
    expect(body).toMatch(/<a href="\$\{esc\(source\.href\)\}"/);
  });

  it("renders a section's related link too", () => {
    const body = source.slice(source.indexOf("function renderBlogBody"), source.indexOf("function renderBlogIndexBody"));
    expect(body).toContain("block.related");
  });

  it("every legal article has copy to render", () => {
    for (const slug of [
      "location-voiture-sans-caution",
      "permis-etranger-location-voiture-maroc",
      "location-longue-duree-maroc",
      "conditions-location-voiture-maroc",
    ]) {
      expect(blogCopy, slug).toContain(`"${slug}"`);
    }
    // And the copy declares sources and a disclaimer (the literals are quoted
    // keys in the copy object, one set per language).
    expect((blogCopy.match(/"sourcesTitle":/g) ?? []).length).toBeGreaterThanOrEqual(4);
    expect((blogCopy.match(/"disclaimer":/g) ?? []).length).toBeGreaterThanOrEqual(4);
  });
});
