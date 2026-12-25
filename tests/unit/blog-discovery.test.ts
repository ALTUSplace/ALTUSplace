/**
 * A visitor can find the blog, in their own language.
 *
 * Auditor item 34, measured 2026-12-25: the footer had no blog link at all, and
 * the home page's blog cards pointed at the Arabic `/blog` from every language,
 * so a French or English visitor had no way in except a direct URL.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { blogIndexPath } from "../../shared/blogCopy";

const root = resolve(import.meta.dirname, "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("the blog is reachable from the site, in the page's language", () => {
  it("links it from the footer with the page's own language", () => {
    const footer = read("client/src/components/Footer.tsx");
    expect(footer).toContain("blogIndexPath(language as BlogLanguage)");
    // The Arabic label on a French page would be the same defect in words.
    expect(footer).toContain('{language === "ar" ? "المدونة" : "Blog"}');
  });

  it("links the home page's blog cards with the page's own language", () => {
    const home = read("client/src/pages/Home.tsx");
    expect(home).toContain("blogIndexPath(language as BlogLanguage)");
    // No card may hardcode the Arabic index from a localised home.
    expect(home).not.toContain('<Link href="/blog"');
  });

  it("resolves to the three index URLs", () => {
    expect(blogIndexPath("ar")).toBe("/blog");
    expect(blogIndexPath("fr")).toBe("/fr/blog");
    expect(blogIndexPath("en")).toBe("/en/blog");
  });
});
