/**
 * The blog's French and English copy had no URL.
 *
 * Measured on the live site 2026-12-24 with a Googlebot user agent:
 * /blog/conditions-location-voiture-maroc returned `<html lang="ar">`, a
 * self-canonical and one `x-default` alternate pointing at itself. All seven
 * posts carried ar, fr and en copy in `shared/blogCopy.ts`, and the French text
 * was longer than the Arabic in every case, but a crawler could only ever reach
 * the Arabic page - so the translations could not appear in a French search.
 *
 * One URL per language now, the same shape the route pages and
 * /long-term-rental use. These tests hold the three halves together: the
 * build-time shell, the runtime renderer Googlebot actually reaches, and the
 * sitemap that advertises them.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveRouteMetadata } from "./_core/prerender";
import { BLOG_LOCALES, BLOG_POSTS, blogPostAlternates, blogPostPath } from "../shared/blogCopy";
import { STATIC_PAGES, buildStaticSitemap } from "../shared/sitemap";
import { PRERENDER_ROUTES } from "../scripts/prerender.mjs";

const ORIGIN = "https://altusplace.vercel.app";
const visible = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const staticRoute = (path: string) =>
  (PRERENDER_ROUTES as { path: string; bodyHtml?: string; lang?: string; alternates?: { hreflang: string; path: string }[] }[]).find(
    (route) => route.path === path,
  );

describe("every article has one URL per language", () => {
  it.each(BLOG_POSTS.map((post) => [post.slug]))("%s", async (slug) => {
    for (const language of BLOG_LOCALES) {
      const path = blogPostPath(slug, language);
      expect(path).toBe(language === "ar" ? `/blog/${slug}` : `/${language}/blog/${slug}`);

      // The build-time shell a client without the edge middleware receives.
      const route = staticRoute(path);
      expect(route, `${path} has no static shell`).toBeTruthy();
      expect(route?.lang, `${path} does not declare its language`).toBe(language);
      expect(visible(route?.bodyHtml ?? "").length, `${path} has no body`).toBeGreaterThan(1000);

      // The runtime renderer, which is what Googlebot gets.
      const metadata = await resolveRouteMetadata(path);
      expect(metadata.bodyHtml ?? "", `${path} has no runtime body`).not.toBe("");
      expect(metadata.title, `${path} has no title`).not.toBe("");
      expect(visible(metadata.bodyHtml ?? "").length).toBeGreaterThan(1000);
    }
  });

  it("the article's language follows the URL, not the stored preference", () => {
    const arabic = readFileSync(join(process.cwd(), "client", "src", "pages", "BlogArticleRentalTerms.tsx"), "utf8");
    expect(arabic).toContain("locale ?? (language ===");
    const app = readFileSync(join(process.cwd(), "client", "src", "App.tsx"), "utf8");
    for (const language of ["fr", "en"]) {
      expect(app, `App.tsx lost the ${language} article routes`).toContain(`path={"/${language}/blog/conditions-location-voiture-maroc"}`);
    }
  });
});

describe("the siblings name each other", () => {
  it.each(BLOG_POSTS.map((post) => [post.slug]))("%s carries ar, fr, en and x-default", (slug) => {
    const alternates = blogPostAlternates(slug);
    expect(alternates.map((alternate) => alternate.hreflang)).toEqual(["ar", "fr", "en", "x-default"]);
    // x-default is the Arabic page, the site's default language.
    expect(alternates.find((alternate) => alternate.hreflang === "x-default")?.path).toBe(`/blog/${slug}`);
    // Every URL is reachable, and every URL names the same set.
    for (const alternate of alternates) {
      const route = staticRoute(alternate.path);
      expect(route, `${alternate.path} is not a page`).toBeTruthy();
      expect(route?.alternates?.map((entry) => entry.hreflang)).toEqual(["ar", "fr", "en", "x-default"]);
    }
  });

  it("the sitemap advertises all 21 article URLs with their alternates", () => {
    const paths = STATIC_PAGES.map((page) => page.path);
    for (const post of BLOG_POSTS) {
      for (const language of BLOG_LOCALES) {
        expect(paths, `${blogPostPath(post.slug, language)} is not in the sitemap`).toContain(
          blogPostPath(post.slug, language),
        );
      }
    }
    const xml = buildStaticSitemap(ORIGIN, "2026-12-24");
    expect(xml).toContain(`<loc>${ORIGIN}/fr/blog/conditions-location-voiture-maroc</loc>`);
    expect(xml).toContain('hreflang="x-default"');
  });
});
