/**
 * A related link inside an article points somewhere real, in every language.
 *
 * The terms article explains the deposit; the no-deposit article answers the
 * search for renting without one. The link between them existed nowhere: the
 * two pages were written on the same day and neither mentioned the other, which
 * is how a site ends up with two articles competing for the same question.
 *
 * The link lives on the section it belongs to (`related` on a block) so it is
 * rendered under the deposit paragraph, not in a generic footer, and it has to
 * exist twice: in the page and in the prerendered shell a crawler reads before
 * JavaScript runs. Both are checked here, plus the invariant that matters most:
 * a related link must point at a published article, or the page links to a 404.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BLOG_POSTS, blogBlocks, blogPostCopyFor } from "../shared/blogCopy";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

const LANGUAGES = ["ar", "fr", "en"] as const;
const TERMS = "conditions-location-voiture-maroc";
const NO_DEPOSIT = "/blog/location-voiture-sans-caution";

describe("the deposit section links to the no-deposit article", () => {
  it.each(LANGUAGES)("in %s, exactly once", (language) => {
    const copy = blogPostCopyFor(TERMS, language);
    expect(copy, `${TERMS} has no ${language} copy`).toBeTruthy();
    const blocks = blogBlocks(copy!);
    const linked = blocks.filter((block) => block.related);
    expect(linked.length, `${language}: expected one related link`).toBe(1);
    expect(linked[0].related!.href).toBe(NO_DEPOSIT);
    expect(linked[0].related!.label.trim().length).toBeGreaterThan(0);
    // The link belongs to the deposit section, not to whichever block was first.
    expect(linked[0].heading).toMatch(/ضمان|caution|deposit/i);
  });

  it("only the two articles written to carry one do, so a link cannot appear by accident", () => {
    // The deposit section points at the no-deposit article, and the payment
    // article points at the deposit one. Both are deliberate; a third would be
    // an accident, which is what this list is here to catch.
    const carriers: string[] = [];
    for (const post of BLOG_POSTS) {
      for (const language of LANGUAGES) {
        const copy = blogPostCopyFor(post.slug, language);
        if (!copy) continue;
        if (blogBlocks(copy).some((block) => block.related)) carriers.push(`${post.slug}/${language}`);
      }
    }
    const expected = [...LANGUAGES.map((language) => `${TERMS}/${language}`), ...LANGUAGES.map((language) => `location-voiture-sans-carte-credit/${language}`)];
    expect(carriers.sort()).toEqual(expected.sort());
  });

  it("points only at a published article", () => {
    const published = new Set(BLOG_POSTS.map((post) => post.path));
    for (const post of BLOG_POSTS) {
      for (const language of LANGUAGES) {
        const copy = blogPostCopyFor(post.slug, language);
        if (!copy) continue;
        for (const block of blogBlocks(copy)) {
          if (!block.related) continue;
          expect(published.has(block.related.href), `${post.slug} links to ${block.related.href}, which is not published`).toBe(
            true,
          );
        }
      }
    }
  });
});

describe("the link is rendered on both paths", () => {
  it("the page renders it under the section, in the page's language", () => {
    const page = read("client/src/pages/BlogArticleRentalTerms.tsx");
    expect(page).toContain("section.related");
    // A French section used to link the Arabic sibling, so one link on every
    // localised article left the language (measured 2026-12-25).
    expect(page).toMatch(/href=\{localizedBlogPath\(section\.related\.href, lang\)\}/);
  });

  it("the prerendered shell renders it too, so a crawler sees the link", () => {
    const prerender = read("scripts/prerender.mjs");
    expect(prerender, "the static shell does not render a related link").toContain("block.related");
    expect(prerender).toMatch(/<a href="\$\{escapeHtml\(BLOG\.localizedBlogPath\(block\.related\.href, language\)\)\}"/);
  });

  it("the copy type allows it, so a new article can carry one", () => {
    expect(read("shared/blogCopy.ts")).toMatch(/related\?:\s*\{\s*label: string; href: string\s*\}/);
  });
});
