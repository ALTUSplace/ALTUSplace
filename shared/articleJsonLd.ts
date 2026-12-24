/**
 * The structured data for a blog article, in one place.
 *
 * Three renderers describe the same article: the build-time prerenderer
 * (`scripts/prerender.mjs`), the runtime one Googlebot actually reaches
 * (`server/_core/prerender.ts`), and the page itself after hydration. Each built
 * its own `Article` node, and they drifted the way hand-copied things do: on
 * 2026-12-23 a Googlebot request for any of the six article URLs came back with
 * `WebSite` and `Organization` and **no** `Article` node at all, because only the
 * build-time renderer had one and the edge never serves that file for these
 * paths. The headline, the date and the publisher were in the HTML for a browser
 * and missing for the crawler that reads them.
 *
 * So the node is built here, from the same copy and the same `BLOG_POSTS` dates
 * the pages and the sitemap use, and every renderer calls this.
 */
import { BLOG_POSTS, blogPostCopyFor, blogPostFromPath, blogPostPath, type BlogLanguage } from "./blogCopy.ts";

export type ArticleJsonLdInput = {
  /** The article's path, e.g. `/blog/conditions-location-voiture-maroc`. */
  path: string;
  /** Origin without a trailing slash, e.g. `https://altusplace.vercel.app`. */
  origin: string;
  language?: BlogLanguage;
};

const LANGUAGE_TAG: Record<BlogLanguage, string> = { ar: "ar-MA", fr: "fr", en: "en" };

/** The `Article` node, or `null` when the path is not a published article. */
export function articleNode(input: ArticleJsonLdInput): Record<string, unknown> | null {
  // The path names the article and, on /fr/blog/... and /en/blog/..., its
  // language. Reading only the Arabic path shape is why the French and English
  // pages shipped with no Article node at all.
  const resolved = blogPostFromPath(input.path);
  if (!resolved) return null;
  const post = BLOG_POSTS.find((entry) => entry.slug === resolved.slug);
  if (!post) return null;
  const language = input.language ?? resolved.language;
  const copy = blogPostCopyFor(resolved.slug, language);
  if (!copy) return null;
  const url = `${input.origin}${blogPostPath(resolved.slug, language)}`;
  return {
    "@type": "Article",
    headline: copy.heading,
    description: copy.description,
    inLanguage: LANGUAGE_TAG[language],
    datePublished: post.publishedAt,
    dateModified: post.publishedAt,
    author: { "@type": "Organization", name: "ALTUSplace", url: `${input.origin}/` },
    publisher: { "@id": `${input.origin}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
  };
}

/** The article's place in the site: home, blog index, then the article itself. */
export function articleBreadcrumbNode(input: ArticleJsonLdInput): Record<string, unknown> | null {
  const resolved = blogPostFromPath(input.path);
  const language = input.language ?? resolved?.language ?? "ar";
  const copy = resolved ? blogPostCopyFor(resolved.slug, language) : undefined;
  if (!resolved || !copy) return null;
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${input.origin}/` },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${input.origin}/blog` },
      { "@type": "ListItem", position: 3, name: copy.heading, item: `${input.origin}${blogPostPath(resolved.slug, language)}` },
    ],
  };
}

/** The payload's shape: a `@context` plus either a node or a `@graph`. */
export type ArticleJsonLdPayload = { "@context": "https://schema.org"; "@graph": Record<string, unknown>[] };

/** The whole `ld+json` payload for one article, ready to stringify. */
export function articleJsonLd(input: ArticleJsonLdInput): ArticleJsonLdPayload | null {
  const article = articleNode(input);
  if (!article) return null;
  const breadcrumb = articleBreadcrumbNode(input);
  return {
    "@context": "https://schema.org",
    "@graph": breadcrumb ? [article, breadcrumb] : [article],
  };
}
