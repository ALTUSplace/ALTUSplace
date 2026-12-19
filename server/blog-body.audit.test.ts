import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveRouteMetadata } from "./_core/prerender";
import { BLOG_POSTS, blogIndexCopyFor, blogPostCopyFor } from "../shared/blogCopy";
import { formatTitle } from "../shared/pageTitle";
// @ts-expect-error - plain .mjs build script, no types
import { PRERENDER_ROUTES, buildRouteShell } from "../scripts/prerender.mjs";

/**
 * The blog was the longest text on the site and the crawler saw none of it.
 *
 * Measured 2026-12-19 with a Googlebot user agent: /blog and
 * /blog/conditions-location-voiture-maroc both returned zero visible characters
 * inside `#root`, while the rendered article is 2,951 characters with ten h2
 * blocks. All three posts were already listed in sitemap-static.xml, so the
 * sitemap was pointing Google at empty pages.
 *
 * The text now lives in `shared/blogCopy.ts`, which the four page
 * components also read, and both renderers write a body from it.
 */
const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head></head><body><div id="root"></div></body></html>`;
const visible = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const staticRoute = (path: string) =>
  (PRERENDER_ROUTES as { path: string; bodyHtml?: string; title: string; description: string }[]).find(
    (route) => route.path === path,
  );

const PATHS = ["/blog", ...BLOG_POSTS.map((post) => post.path)];

describe("the blog renders for a crawler", () => {
  it("/blog carries the index copy", async () => {
    const copy = blogIndexCopyFor("ar");
    const metadata = await resolveRouteMetadata("/blog");
    expect(metadata.bodyHtml ?? "").toContain("<h1>");
    expect(visible(metadata.bodyHtml ?? "").length).toBeGreaterThan(400);
    expect(metadata.title).toBe(formatTitle(copy.title));
    expect(metadata.description).toBe(copy.description);
  });

  it.each(BLOG_POSTS.map((post) => [post.slug, post.path]))("%s carries the article", async (slug, path) => {
    const copy = blogPostCopyFor(slug, "ar");
    expect(copy, `${slug} has no copy`).toBeTruthy();
    const metadata = await resolveRouteMetadata(path);
    const body = metadata.bodyHtml ?? "";
    expect(body, `${path} has no body`).not.toBe("");
    expect(body).toContain("<h1>");
    expect((body.match(/<h2>/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(visible(body).length, `${path} body is too thin to be the article`).toBeGreaterThan(800);
    expect(metadata.title).toBe(formatTitle(copy!.title));
    expect(metadata.description).toBe(copy!.description);
  });

  it("the static file says the same thing as the crawler response", async () => {
    for (const path of PATHS) {
      const route = staticRoute(path);
      expect(route, `${path} has no static route`).toBeTruthy();
      expect(route!.bodyHtml, `${path} has no static body`).toBeTruthy();
      const shell = buildRouteShell(TEMPLATE, route);
      const metadata = await resolveRouteMetadata(path);
      expect(shell).toContain(`<title>${metadata.title}</title>`);
      expect(shell).toContain(`<meta name="description" content="${metadata.description}">`);
      expect(visible(route!.bodyHtml!).length).toBeGreaterThan(400);
    }
  });

  it("keeps no second hand-written blog title in either renderer", () => {
    const runtime = readFileSync(join(process.cwd(), "server/_core/prerender.ts"), "utf8");
    const build = readFileSync(join(process.cwd(), "scripts/prerender.mjs"), "utf8");
    for (const source of [runtime, build]) {
      expect(source).not.toContain('"/blog": { title:');
      expect(source).not.toContain("مدونة ALTUSplace | دليل كراء السيارات");
    }
  });
});

describe("the blog titles carry the brand once", () => {
  it.each(["ar", "fr", "en"] as const)("the index in %s", (language) => {
    const title = formatTitle(blogIndexCopyFor(language).title);
    expect((title.match(/ALTUSplace/g) ?? []).length).toBe(1);
    expect(title.endsWith("ALTUSplace")).toBe(true);
  });

  it.each(BLOG_POSTS.map((post) => [post.slug]))("%s", (slug) => {
    const copy = blogPostCopyFor(slug, "ar");
    expect(copy).toBeTruthy();
    const title = formatTitle(copy!.title);
    expect((title.match(/ALTUSplace/g) ?? []).length).toBe(1);
  });
});
