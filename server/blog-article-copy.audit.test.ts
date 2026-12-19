/**
 * The blog article pages read their copy from `shared/blogCopy.ts`, and the
 * contract is easy to get wrong in a way that type-checks: the pages used to
 * call `blogPostCopyFor(slug)` and index the result by language, but that
 * function returns ONE language, not a map of three. The cast hid it, and every
 * article crashed in the browser on `copy.title` in all three languages.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { BLOG_POSTS, blogBlocks, blogPostCopyFor } from "../shared/blogCopy";

const LANGUAGES = ["ar", "fr", "en"] as const;
const PAGES = {
  "conditions-location-voiture-maroc": "client/src/pages/BlogArticleRentalTerms.tsx",
  "reserver-voiture-en-ligne-maroc": "client/src/pages/BlogArticleBookingSteps.tsx",
  "preparer-agence-location-altusplace": "client/src/pages/BlogArticleAgencyPrep.tsx",
} as const;

describe("every article has its copy in all three languages", () => {
  for (const post of BLOG_POSTS) {
    for (const language of LANGUAGES) {
      it(`${post.slug} (${language}) has a title, a heading and blocks`, () => {
        const copy = blogPostCopyFor(post.slug, language);
        expect(copy, `${post.slug} has no ${language} copy`).toBeTruthy();
        expect(copy?.title?.trim()).toBeTruthy();
        expect(copy?.description?.trim()).toBeTruthy();
        expect(copy?.heading?.trim()).toBeTruthy();
        // The body a crawler reads and a browser renders comes from these.
        expect(blogBlocks(copy!).length).toBeGreaterThan(0);
      });
    }
  }
});

describe("the article pages call the copy module with its real contract", () => {
  for (const [slug, file] of Object.entries(PAGES)) {
    it(`${file} asks for one language, and does not index the result`, () => {
      const source = readFileSync(resolve(__dirname, "..", file), "utf8");
      // The old shape: a single copy cast to a language map, then indexed.
      expect(source).not.toMatch(/blogPostCopyFor\([^)]*\)\s*as unknown as Record/);
      expect(source).not.toContain("COPY[lang]");
      // The contract: a per-language lookup that falls back to Arabic.
      expect(source).toContain("copyFor(lang)");
      expect(source).toContain(`"${slug}"`);
    });
  }
});

describe("the three articles are not the same article", () => {
  it("no two slugs share their Arabic body", () => {
    const bodies = BLOG_POSTS.map((post) => {
      const copy = blogPostCopyFor(post.slug, "ar")!;
      return blogBlocks(copy).map((block) => block.body).join(" ");
    });
    expect(new Set(bodies).size).toBe(bodies.length);
  });
});
