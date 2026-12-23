/**
 * Every article URL a crawler reaches carries its own `Article` node.
 *
 * Measured 2026-12-23 on the live domain with a Googlebot user agent: every
 * article returned `WebSite` and `Organization` and no `Article` at all. The
 * build-time prerenderer wrote one into the static file, but the edge never
 * serves that file for these paths — it serves `server/_core/prerender.ts`,
 * which had no article branch for structured data. The headline, the date and
 * the publisher were in the HTML for a browser and missing for the crawler that
 * reads them, on all six articles, three of which had been live for a week.
 *
 * The node is built once, in `shared/articleJsonLd.ts`, and all three renderers
 * call it. This test checks the runtime one end to end for every published
 * article, and checks that nobody builds a fourth variant by hand.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BLOG_POSTS, blogPostCopyFor } from "../shared/blogCopy";
import { articleJsonLd } from "../shared/articleJsonLd";
import { resolveRouteMetadata } from "./_core/prerender";
import { STATIC_PAGES } from "../shared/sitemap";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const ORIGIN = "https://altusplace.vercel.app";

type Node = Record<string, unknown>;
const graphOf = (payload: unknown): Node[] => {
  const record = payload as Node;
  const graph = record["@graph"];
  return Array.isArray(graph) ? (graph as Node[]) : [record];
};

describe("the runtime prerenderer gives every article its Article node", () => {
  it.each(BLOG_POSTS.map((post) => [post.slug, post.path, post.publishedAt]))(
    "%s",
    async (_slug, path, publishedAt) => {
      const metadata = await resolveRouteMetadata(path as string, ORIGIN);
      expect(metadata.jsonLd, `${path} carries no structured data`).toBeTruthy();
      const article = graphOf(metadata.jsonLd).find((node) => node["@type"] === "Article");
      expect(article, `${path} has no Article node`).toBeTruthy();
      expect(article!.url).toBe(`${ORIGIN}${path}`);
      expect(article!.datePublished).toBe(publishedAt);
      expect(String(article!.headline ?? "").length).toBeGreaterThan(0);
      expect(article!.publisher).toEqual({ "@id": `${ORIGIN}/#organization` });
      // The trail belongs with it: the article is three levels down.
      const breadcrumb = graphOf(metadata.jsonLd).find((node) => node["@type"] === "BreadcrumbList");
      expect(breadcrumb, `${path} has no BreadcrumbList`).toBeTruthy();
    },
  );

  it("keeps the article's headline and description from the copy the page shows", () => {
    const path = "/blog/location-voiture-sans-caution";
    const copy = blogPostCopyFor("location-voiture-sans-caution", "ar");
    const node = graphOf(articleJsonLd({ path, origin: ORIGIN })).find((n) => n["@type"] === "Article");
    expect(node!.headline).toBe(copy!.heading);
    expect(node!.description).toBe(copy!.description);
  });

  it("lists every published article in the sitemap, so discovery matches", () => {
    const paths = new Set(STATIC_PAGES.map((page) => page.path));
    const missing = BLOG_POSTS.map((post) => post.path).filter((path) => !paths.has(path));
    expect(missing, `articles in no sitemap: ${missing.join(", ")}`).toEqual([]);
  });
});

describe("there is one builder, not three", () => {
  it("both prerenderers import it", () => {
    expect(read("scripts/prerender.mjs")).toContain('from "../shared/articleJsonLd.ts"');
    expect(read("server/_core/prerender.ts")).toContain('from "../../shared/articleJsonLd"');
  });

  it("no renderer writes an Article node by hand any more", () => {
    for (const path of ["scripts/prerender.mjs", "server/_core/prerender.ts"]) {
      const source = read(path);
      const handWritten = [...source.matchAll(/"@type":\s*"Article"/g)];
      expect(handWritten.length, `${path} still builds an Article node itself`).toBe(0);
    }
    // The pages used to build their own too, which is how the browser and the
    // crawler could disagree about the same article.
    for (const page of [
      "BlogArticleRentalTerms",
      "BlogArticleBookingSteps",
      "BlogArticleForeignLicence",
      "BlogArticleAgencyPrep",
      "BlogArticleLongTermLease",
      "BlogArticleNoDeposit",
    ]) {
      const source = read(`client/src/pages/${page}.tsx`);
      expect(source, `${page} builds its own Article node`).not.toMatch(/"@type":\s*"Article"/);
      expect(source, `${page} does not use the shared builder`).toContain("articleJsonLd(");
    }
  });
});
