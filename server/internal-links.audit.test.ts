import { describe, expect, it } from "vitest";
import { applyPrerenderMetadata, renderSiteLinks } from "./_core/prerender";
import { buildCitiesSitemap, buildStaticSitemap, CITY_SITEMAP_SLUGS } from "../shared/sitemap";
import { ROUTE_LOCALES, ROUTE_PAGES, routePathFor } from "../shared/routes/routePages";
import { BLOG_POSTS } from "../shared/blogCopy";

/**
 * The link block every prerendered page carries.
 *
 * A crawler that does not run JavaScript used to see almost no internal links:
 * the homepage listed the city pages, a city page listed three noindexed demo
 * cars, and `/city/deroua`, `/blog` and the blog posts listed nothing. The route
 * pages and the posts were reachable only through the sitemap.
 */
const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head><title>shell</title>
<meta name="description" content="shell">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://altusplace.vercel.app/">
</head><body><div id="root"></div></body></html>`;

const hrefs = (html: string) =>
  Array.from(new Set((html.match(/href="(\/[^"]*)"/g) ?? []).map((tag) => tag.slice(6, -1))));

describe("internal links in the raw HTML", () => {
  const block = renderSiteLinks();
  const linked = hrefs(block);

  it("links every city page the cities sitemap lists", () => {
    for (const slug of CITY_SITEMAP_SLUGS) expect(linked).toContain(`/city/${slug}`);
  });

  it("links the five route pages in all three languages", () => {
    for (const page of ROUTE_PAGES) {
      for (const locale of ROUTE_LOCALES) {
        expect(linked).toContain(routePathFor(page.slug, locale));
      }
    }
  });

  it("links the blog index and its posts", () => {
    expect(linked).toContain("/blog");
    for (const post of BLOG_POSTS) expect(linked).toContain(post.path);
  });

  it("links the marketing pages that had no inbound link but the sitemap", () => {
    for (const path of ["/become-partner/car-rental", "/about", "/faq", "/search?type=car", "/properties/for-rent"]) {
      expect(linked).toContain(path);
    }
  });

  it("links nothing that is not a real page", () => {
    // Every href is either in a sitemap, a route page, a category page, or the
    // blog. A link to a page nobody can reach is worse than no link.
    const sitemap = `${buildStaticSitemap("https://altusplace.vercel.app")}${buildCitiesSitemap(
      "https://altusplace.vercel.app",
      CITY_SITEMAP_SLUGS,
    )}`;
    const known = new Set<string>([
      ...Array.from(sitemap.matchAll(/<loc>https:\/\/altusplace\.vercel\.app(\/[^<]*)<\/loc>/g)).map((m) => m[1]),
      ...ROUTE_PAGES.flatMap((page) => ROUTE_LOCALES.map((locale) => routePathFor(page.slug, locale))),
      "/search?type=car",
      "/blog",
    ]);
    for (const path of linked) {
      expect(known.has(path), `${path} is not a page the site publishes`).toBe(true);
    }
  });

  it("appears on a normal page and not on a 404", async () => {
    const about = applyPrerenderMetadata(TEMPLATE, {
      title: "عن ALTUSplace",
      description: "منصة كراء السيارات والعقارات في المغرب.",
      image: "https://altusplace.vercel.app/images/og-default.png",
      type: "website",
      robots: "index, follow, max-image-preview:large",
      canonical: "https://altusplace.vercel.app/about",
    });
    expect(about).toContain('aria-label="خريطة الموقع"');
    expect(about).toContain("/become-partner/car-rental");

    const missing = applyPrerenderMetadata(TEMPLATE, {
      title: "ALTUSplace",
      description: "",
      image: "https://altusplace.vercel.app/images/og-default.png",
      type: "website",
      robots: "noindex, follow",
      canonical: "https://altusplace.vercel.app/nope",
      notFound: true,
    });
    expect(missing).not.toContain('aria-label="خريطة الموقع"');
  });
});
