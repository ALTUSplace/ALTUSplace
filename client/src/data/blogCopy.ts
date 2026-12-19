/**
 * Blog copy, three languages: the index and the three articles.
 *
 * One file for the same reason `cityPageCopy.ts` is one file. The copy used to
 * live inside four page components, which meant the client page, the runtime
 * prerenderer and the build-time prerenderer each had their own title and their
 * own text for the same URL — and the two renderers served a crawler an empty
 * body while the browser rendered 2,951 characters.
 *
 * The page components import from here, and `scripts/prerender.mjs` reads
 * `blogCopy.json` directly, because it cannot import TypeScript.
 */
import BLOG_COPY_JSON from "./blogCopy.json";

export type BlogLanguage = "ar" | "fr" | "en";

export type BlogBlock = {
  /** `sections` and `blocks` name the heading `heading` or `title`. */
  heading?: string;
  title?: string;
  body: string;
  /** The question the section tells the reader to ask. */
  ask?: string;
  items?: readonly string[];
};

export type BlogPostCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  intro: string;
  sections?: readonly BlogBlock[];
  steps?: readonly BlogBlock[];
  blocks?: readonly BlogBlock[];
  checklistTitle?: string;
  checklist?: readonly string[];
  notesTitle?: string;
  notes?: readonly string[];
  askLabel?: string;
  termsLabel?: string;
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  backLabel: string;
  publishedLabel: string;
};

export type BlogIndexCopy = {
  title: string;
  description: string;
  h1: string;
  intro: string;
  cards: readonly { kicker: string; title: string; body: string }[];
  note: string;
};

export type BlogPost = { slug: string; path: string; publishedAt: string };

/** Every published article, in the order the index lists them. */
export const BLOG_POSTS: readonly BlogPost[] = [
  { slug: "conditions-location-voiture-maroc", path: "/blog/conditions-location-voiture-maroc", publishedAt: "2026-12-13" },
  { slug: "reserver-voiture-en-ligne-maroc", path: "/blog/reserver-voiture-en-ligne-maroc", publishedAt: "2026-12-15" },
  { slug: "preparer-agence-location-altusplace", path: "/blog/preparer-agence-location-altusplace", publishedAt: "2026-12-16" },
];

const COPY = BLOG_COPY_JSON as unknown as Record<string, Record<BlogLanguage, unknown>>;

export function blogIndexCopyFor(language: BlogLanguage = "ar"): BlogIndexCopy {
  return COPY.index[language] as BlogIndexCopy;
}

export function blogPostCopyFor(slug: string, language: BlogLanguage = "ar"): BlogPostCopy | undefined {
  const page = COPY[slug];
  return page ? (page[language] as BlogPostCopy) : undefined;
}

/** The blocks a post renders, whichever name that post uses for them. */
export function blogBlocks(copy: BlogPostCopy): readonly BlogBlock[] {
  return copy.sections ?? copy.steps ?? copy.blocks ?? [];
}
