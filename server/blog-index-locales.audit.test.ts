import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { blogIndexAlternates, blogIndexCopyFor, blogIndexPath, localizedBlogPath } from "../shared/blogCopy";
import { SPA_STATIC_ROUTES } from "../shared/routes/spaPaths";
import { applyPrerenderMetadata, renderSiteLinks, resolveRouteMetadata } from "./_core/prerender";

/**
 * The blog index exists in three languages, at three URLs.
 *
 * Measured 2026-12-24 (auditor item 33): `/fr/blog` and `/en/blog` answered 404
 * even though every article existed in French and English, and the index cards
 * pointed at the Arabic article from every language, so a French reader who
 * followed one left the French site.
 *
 * The index had one route (`/blog`) and one prerender branch, both hardcoded to
 * Arabic. This test fails if either language loses its URL again.
 */
const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("the blog index has a URL per language", () => {
  it("declares all three routes in the router", () => {
    const app = read("client/src/App.tsx");
    for (const path of ['"/blog"', '"/fr/blog"', '"/en/blog"']) {
      expect(app, path).toContain(`<Route path={${path}}>`);
    }
    // Each route pins its language instead of inheriting the visitor's toggle.
    expect(app).toContain('<BlogPage locale="fr" />');
    expect(app).toContain('<BlogPage locale="en" />');
  });

  it("classifies all three as known SPA routes", () => {
    for (const path of ["/blog", "/fr/blog", "/en/blog"]) {
      expect(SPA_STATIC_ROUTES, path).toContain(path);
    }
  });

  it("serves a real page for each, in its own language", async () => {
    for (const [path, language] of [["/blog", "ar"], ["/fr/blog", "fr"], ["/en/blog", "en"]] as const) {
      const metadata = await resolveRouteMetadata(path, "https://altusplace.vercel.app");
      expect(metadata, path).not.toBeNull();
      expect(metadata!.notFound, path).toBeUndefined();
      const copy = blogIndexCopyFor(language);
      expect(metadata!.title, path).toContain(copy.title.split("|")[0].trim().slice(0, 20));
      expect(metadata!.canonical, path).toBe(`https://altusplace.vercel.app${blogIndexPath(language)}`);
      // Every language names its siblings, so a crawler can find the other two.
      const alternates = metadata!.alternates ?? [];
      expect(alternates.map((a) => a.hreflang), path).toEqual(["ar", "fr", "en", "x-default"]);
    }
  });

  it("writes the blog links of the raw HTML in the page's own language", () => {
    // The site-links block is appended to every prerendered page. It carried the
    // Arabic index and the Arabic article paths on every language, so the HTML a
    // crawler read for `/fr/blog` pointed at the Arabic blog.
    const french = renderSiteLinks("fr");
    expect(french).toContain('href="/fr/blog"');
    expect(french).toContain('href="/fr/blog/conditions-location-voiture-maroc"');
    expect(french).not.toContain('href="/blog/conditions-location-voiture-maroc"');
    const english = renderSiteLinks("en");
    expect(english).toContain('href="/en/blog"');
    expect(english).not.toContain('href="/blog"');
    // Arabic keeps the bare paths.
    expect(renderSiteLinks()).toContain('href="/blog"');

    // And the block a French page actually ships is the French one.
    const template = `<!doctype html><html lang="ar" dir="rtl"><head><title>shell</title><meta name="description" content="shell"><meta name="robots" content="index, follow"><link rel="canonical" href="https://altusplace.vercel.app/fr/blog"></head><body><div id="root"></div></body></html>`;
    const html = applyPrerenderMetadata(template, {
      title: "Blog",
      description: "d",
      lang: "fr",
      dir: "ltr",
      image: "https://altusplace.vercel.app/images/og-default.png",
      bodyHtml: "<article>x</article>",
    } as never);
    expect(html).toContain('href="/fr/blog/conditions-location-voiture-maroc"');
  });

  it("keeps a reader in their language inside the index and the articles", () => {
    // The cards and the article back-links are built from the same helper, so
    // this is the rule that stops a French card pointing at an Arabic article.
    expect(localizedBlogPath("/blog/conditions-location-voiture-maroc", "fr")).toBe("/fr/blog/conditions-location-voiture-maroc");
    expect(localizedBlogPath("/blog", "en")).toBe("/en/blog");
    expect(localizedBlogPath("/blog", "ar")).toBe("/blog");
    expect(blogIndexPath("fr")).toBe("/fr/blog");
    expect(blogIndexAlternates().map((a) => a.path)).toEqual(["/blog", "/fr/blog", "/en/blog", "/blog"]);

    const index = read("client/src/pages/BlogPage.tsx");
    expect(index).toContain("localizedBlogPath(RENTAL_TERMS_ARTICLE_PATH, lang)");
    expect(index).toContain("localizedBlogPath(path, lang)");
    // No card may link the Arabic path directly from a localised index.
    expect(index).not.toContain('href="/blog/');
    const article = read("client/src/pages/BlogArticleRentalTerms.tsx");
    expect(article).toContain('localizedBlogPath("/blog", lang)');
  });
});
