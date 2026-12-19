/**
 * Lightweight client-side SEO manager.
 *
 * Updates the document title plus description/Open Graph/Twitter meta tags and
 * the canonical link on every route, then (re)renders JSON-LD script blocks so
 * shared listings stay indexable without a server-side rendering step.
 *
 * Single-language-per-URL model: until locale subpaths ship (see
 * docs/SEO_PLAN.md, Phase 1) each URL is canonical to itself and exposes a
 * single `x-default` alternate. We intentionally never emit `hreflang` for
 * `/ar`, `/fr` or `/en` because those routes do not exist yet.
 */

type SeoLanguage = "ar" | "fr" | "en";

/** The language x-default points at when a page has siblings: Arabic is unprefixed. */
const DEFAULT_SEO_LANGUAGE = "ar";

function readEnvSiteUrl(): string | undefined {
  // Static property access on purpose. Reading the whole `import.meta.env`
  // object makes Vite inline EVERY VITE_* variable into the public bundle,
  // which is exactly how a private phone number once shipped to visitors.
  const raw = import.meta.env.VITE_SITE_URL;
  return typeof raw === "string" && raw.length > 0 ? raw : undefined;
}

// There is no custom domain: the site answers on the vercel.app origin and the
// owner has decided to buy a .com later, not a .ma. So every canonical, og:url
// and og:image points at the origin that actually answers. VITE_SITE_URL
// overrides this in one pass the day the .com is bought.
export const SITE_URL = (readEnvSiteUrl() || "https://altusplace.vercel.app").replace(/\/+$/, "");

/** @deprecated Use `SITE_URL`. Kept for existing imports. */
export const BASE_URL = SITE_URL;

export const DEFAULT_TITLE = "كراء السيارات والعقارات في المغرب | ALTUSplace";

/** Brand suffix appended to every document title. */
export const TITLE_SUFFIX = " | ALTUSplace";

/** Default Open Graph/Twitter card, used when a route has no image of its own. */
export const DEFAULT_OG_IMAGE = "/images/og-default.png";

const OPEN_GRAPH_LOCALES: Record<SeoLanguage, string> = {
  ar: "ar_MA",
  fr: "fr_MA",
  en: "en_GB",
};

/** Normalizes a route path into an absolute canonical URL (no query/hash). */
export function canonicalUrl(path = "/"): string {
  const withoutQuery = (path || "/").split(/[?#]/)[0] || "/";
  const withLeadingSlash = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  const trimmed = withLeadingSlash === "/" ? "/" : withLeadingSlash.replace(/\/+$/, "");
  return `${SITE_URL}${trimmed}`;
}

function toAbsoluteUrl(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return `${SITE_URL}${value.startsWith("/") ? value : `/${value}`}`;
}

/**
 * Resolves the social-card image for a route: the page's own image when it has
 * one, otherwise the site default. Always absolute, so client-side navigation
 * can never leave a stale (or absent) `og:image` behind.
 */
export function resolveSocialImage(image?: string): string {
  return toAbsoluteUrl(image || DEFAULT_OG_IMAGE);
}

function upsertMeta(attr: "name" | "property", key: string, content: string): void {
  if (typeof document === "undefined" || !content) return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertLink(rel: string, href: string, hreflang?: string): void {
  if (typeof document === "undefined") return;
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement("link");
    el.rel = rel;
    if (hreflang) el.hreflang = hreflang;
    document.head.appendChild(el);
  }
  el.href = href;
}

/** One `hreflang` alternate: the language and the path it lives at. */
export type SeoAlternate = { hreflang: string; path: string };

/**
 * Keeps canonical + localized alternates pointing at the same resource so the
 * language toggle does not fragment search ranking. Pages that exist in more
 * than one language pass their sibling paths in `alternates`; everything else
 * emits `x-default` alone, which is what a single-language URL should say.
 */
export function applyLocales(
  language: SeoLanguage = "ar",
  path = "/",
  alternates: readonly SeoAlternate[] = [],
): void {
  if (typeof document === "undefined") return;
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')
    .forEach((node) => node.remove());
  const canonical = canonicalUrl(path);
  upsertLink("canonical", canonical);
  // x-default names the page Google serves when no language matches, and on a
  // page with siblings that is the site's default language, not this page.
  // Setting it to the current canonical made /fr/route/x declare the French URL
  // as the default, contradicting the prerendered HTML for the same URL. With no
  // siblings the page is its own default, which is the old behaviour.
  const declaredDefault = alternates.find((alternate) => alternate.hreflang === "x-default");
  const arabicSibling = alternates.find((alternate) => alternate.hreflang === DEFAULT_SEO_LANGUAGE);
  const defaultPath = declaredDefault?.path ?? arabicSibling?.path;
  upsertLink("alternate", defaultPath ? canonicalUrl(defaultPath) : canonical, "x-default");
  for (const alternate of alternates) {
    if (!alternate.hreflang || alternate.hreflang === "x-default") continue;
    upsertLink("alternate", canonicalUrl(alternate.path), alternate.hreflang);
  }
  upsertMeta("property", "og:locale", OPEN_GRAPH_LOCALES[language] ?? OPEN_GRAPH_LOCALES.ar);
}

export type SeoInput = {
  title: string;
  description: string;
  path?: string;
  language?: SeoLanguage;
  /** Absolute or root-relative social image. */
  image?: string;
  /** Open Graph type, e.g. "website" | "product" | "article" | "place". */
  type?: string;
  /** Full robots directive, e.g. "noindex, follow". */
  robots?: string;
  /** Override the canonical path when the visible URL contains filters. */
  canonicalPath?: string;
  /** Sibling URLs of the same page in other languages, for `hreflang`. */
  alternates?: readonly SeoAlternate[];
};

const DEFAULT_ROBOTS = "index, follow, max-image-preview:large";

/**
 * Normalizes a page title: trims it, falls back to the site default when empty
 * or missing, and appends the brand suffix exactly once (callers may pass
 * either a bare title or one that already carries the suffix).
 */
export function formatTitle(title?: string | null, suffix: string = TITLE_SUFFIX): string {
  const raw = (title ?? "").trim() || DEFAULT_TITLE;
  // Collapse a suffix the caller wrote more than once ("… | ALTUSplace |
  // ALTUSplace"), then append it exactly once. Two callers can build the same
  // title — the page and the route fallback — and a doubled brand suffix is
  // the visible result.
  const brand = suffix.trim();
  const doubled = new RegExp(`(?:\\s*\\|\\s*${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})+\\s*$`);
  const base = raw.replace(doubled, "").trim() || DEFAULT_TITLE;
  if (base === brand) return brand;
  return base.endsWith(suffix) ? base : `${base}${suffix}`;
}

/**
 * Sets `document.title` for the current route. Call from a page component body
 * (same render-time pattern as `useSEO`) or from a route-level fallback that
 * renders before the page so pages without an explicit title never inherit the
 * previous page's title. No-ops outside the browser.
 */
export function useDocumentTitle(title?: string | null, suffix: string = TITLE_SUFFIX): void {
  if (typeof document === "undefined") return;
  document.title = formatTitle(title, suffix);
}

/** Set the page title + description and mirror them into social cards. */
export function useSEO({
  title,
  description,
  path,
  language = "ar",
  image,
  type = "website",
  robots = DEFAULT_ROBOTS,
  canonicalPath,
  alternates = [],
}: SeoInput): void {
  if (typeof document === "undefined") return;

  const resolvedPath = canonicalPath ?? path ?? "/";
  const url = canonicalUrl(resolvedPath);

  // formatTitle keeps the "| ALTUSplace" suffix single even when a caller
  // already wrote it into the title, and falls back to the site default.
  const fullTitle = formatTitle(title);
  document.title = fullTitle;
  upsertMeta("name", "description", description);
  upsertMeta("property", "og:type", type);
  upsertMeta("property", "og:site_name", "ALTUSplace");
  upsertMeta("property", "og:title", fullTitle);
  upsertMeta("property", "og:description", description);
  upsertMeta("property", "og:url", url);
  upsertMeta("name", "twitter:title", fullTitle);
  upsertMeta("name", "twitter:description", description);

  // Always emit a social image so client-side navigation can never leave a
  // previous page's listing photo (or a downgraded twitter card) behind.
  const absoluteImage = resolveSocialImage(image);
  upsertMeta("property", "og:image", absoluteImage);
  upsertMeta("name", "twitter:image", absoluteImage);
  upsertMeta("name", "twitter:card", "summary_large_image");

  upsertMeta("name", "robots", robots);
  applyLocales(language, resolvedPath, alternates);
}

type JsonLdEntry = { "@context": string } & Record<string, unknown>;

/**
 * Serializes a JSON-LD entry for inline `<script type="application/ld+json">`
 * embedding. Escaping `<` prevents a dynamic value containing `</script>`
 * (listing titles, descriptions) from breaking out of the script context.
 * Mirrors the server prerender, which already escapes the same way.
 */
export function serializeJsonLd(entry: JsonLdEntry): string {
  return JSON.stringify(entry).replace(/</g, "\\u003c");
}

/**
 * (Re)mounts a JSON-LD script given a stable id. Call from component effects
 * once data is available (listings, blog articles, breadcrumbs).
 */
export function renderJsonLd<T extends JsonLdEntry>(id: string, entry: T): void {
  if (typeof document === "undefined") return;
  const existing = document.getElementById(id);
  if (existing) existing.remove();
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = id;
  script.textContent = serializeJsonLd(entry);
  document.head.appendChild(script);
}

/**
 * Marks a page as private for search engines. Used on auth funnels and
 * dashboard areas that must never be indexed.
 */
export function useNoIndex(): void {
  if (typeof document === "undefined") return;
  upsertMeta("name", "robots", "noindex, follow");
  upsertMeta("property", "og:robots", "noindex, follow");
}
