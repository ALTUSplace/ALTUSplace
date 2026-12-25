/**
 * Pure sitemap builders shared by the build-time generator
 * (`scripts/generate-sitemap.ts`) and the runtime API routes
 * (`server/_core/sitemap.ts`). Keep this module dependency-free so it can be
 * imported from both a Node build script and the serverless bundle.
 */

// Explicit `.ts`: this module is also loaded directly by `scripts/sitemap.mjs`
// under Node's type stripping, which does not resolve an extensionless import.
import {
  LONG_TERM_RENTAL_LOCALES,
  longTermRentalAlternates,
  longTermRentalPath,
} from "./longTermRental.ts";
// The articles, one URL per language, from the module the pages and both
// prerenderers read. Same reason as the long-term rental block above: the map
// cannot advertise a sibling URL the site does not publish.
import { BLOG_LOCALES, BLOG_POSTS, blogPostAlternates, blogPostPath } from "./blogCopy.ts";
// One real content date per URL. Pure data, no `fs`, so the serverless bundle can
// import it: the runtime sitemap route emits the same dates the build does.
import { pageLastmod } from "./sitemapLastmod.ts";

/** A `hreflang` alternate for one URL: the language and the URL it lives at. */
export type SitemapAlternate = { hreflang: string; href: string };

export type SitemapEntry = {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: string;
  /** The same page in its other languages, declared so Google indexes them together. */
  alternates?: ReadonlyArray<SitemapAlternate>;
};

export const STATIC_SITEMAP_PATH = "/sitemap-static.xml";
export const CITIES_SITEMAP_PATH = "/sitemap-cities.xml";
/**
 * The sub-sitemaps that are built at runtime from the database.
 *
 * They existed and were unreferenced: the index listed only the two build-time
 * maps, so the moment a real agency published a listing its URL would have sat in
 * a sitemap no crawler had been told about. An unlinked sitemap is a file, not a
 * discovery path.
 */
export const LISTINGS_SITEMAP_PATH = "/api/sitemap-listings.xml";
export const COMPANIES_SITEMAP_PATH = "/api/sitemap-companies.xml";
/**
 * Category landing pages whose indexability depends on inventory: `/search?type=car`
 * answers index only while a car is live, and `/properties/for-rent/<city>` only
 * while that city has a property. Both are built from the database, so they are
 * listed only when they answer index at that moment — a sitemap entry pointing
 * at a noindex page is worse than no entry.
 */
export const CATEGORIES_SITEMAP_PATH = "/api/sitemap-categories.xml";

export type StaticPage = {
  path: string;
  changefreq: string;
  priority: string;
  alternates?: ReadonlyArray<{ hreflang: string; path: string }>;
};

/**
 * The route landing pages, one URL per language. They are generated from
 * `shared/routes/routePages.ts` so a route cannot exist as a page without being
 * in the sitemap, and each URL carries its three siblings as alternates: the
 * Arabic page is also the `x-default`.
 */
const ROUTE_SLUGS: readonly string[] = [
  "casablanca-marrakech",
  "casablanca-agadir",
  "casablanca-tangier",
  "marrakech-agadir",
  "marrakech-essaouira",
];

const ROUTE_LOCALES: readonly string[] = ["ar", "fr", "en"];

/**
 * The URLs of one route in its three languages. Arabic, the site default, has
 * no prefix. `routePages.ts` is the source of that shape and
 * `server/route-pages.test.ts` fails if this list and the catalog disagree.
 */
function routeUrls(slug: string): StaticPage[] {
  const paths = ROUTE_LOCALES.map((locale) => (locale === "ar" ? `/route/${slug}` : `/${locale}/route/${slug}`));
  const alternates = [
    ...paths.map((path, index) => ({ hreflang: ROUTE_LOCALES[index] as string, path })),
    { hreflang: "x-default", path: paths[0] },
  ];
  return paths.map((path) => ({
    path,
    changefreq: "monthly",
    priority: "0.7",
    alternates,
  }));
}

function buildRouteStaticPages(): StaticPage[] {
  const pages: StaticPage[] = [];
  for (const slug of ROUTE_SLUGS) pages.push(...routeUrls(slug));
  return pages;
}

/**
 * The long-term rental page in its three languages, each with its siblings as
 * alternates and the Arabic page as `x-default`.
 */
function buildLongTermRentalStaticPages(): StaticPage[] {
  const alternates = longTermRentalAlternates();
  return LONG_TERM_RENTAL_LOCALES.map((locale) => ({
    path: longTermRentalPath(locale),
    changefreq: "monthly",
    priority: "0.7",
    alternates,
  }));
}

/**
 * Every article in its three languages.
 *
 * Until 2026-12-24 the blog had one Arabic URL per post and the French and
 * English versions existed only inside the app, so a French search had nothing
 * to rank. Each localized URL carries its three siblings as alternates and the
 * Arabic page as `x-default`.
 */
function buildBlogStaticPages(): StaticPage[] {
  return BLOG_POSTS.flatMap((post) => {
    const alternates = blogPostAlternates(post.slug);
    return BLOG_LOCALES.map((locale) => ({
      path: blogPostPath(post.slug, locale),
      changefreq: "monthly",
      priority: "0.6",
      alternates,
    }));
  });
}

/** Public, canonical, 200-status pages that are not city/entity pages. */
export const STATIC_PAGES: ReadonlyArray<StaticPage> = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/properties/for-rent", changefreq: "weekly", priority: "0.8" },
  // Long-term rental, in its three languages. The alternates come from the same
  // module the page and the prerenderer read, so the sitemap cannot advertise a
  // sibling URL that does not exist.
  ...buildLongTermRentalStaticPages(),
  { path: "/locations", changefreq: "weekly", priority: "0.8" },
  ...buildRouteStaticPages(),
  { path: "/blog", changefreq: "weekly", priority: "0.6" },
  { path: "/fr/blog", changefreq: "weekly", priority: "0.6" },
  { path: "/en/blog", changefreq: "weekly", priority: "0.6" },
  ...buildBlogStaticPages(),
  { path: "/become-partner", changefreq: "monthly", priority: "0.6" },
  { path: "/become-partner/car-rental", changefreq: "monthly", priority: "0.6" },
  { path: "/become-partner/real-estate", changefreq: "monthly", priority: "0.6" },
  { path: "/become-agency", changefreq: "monthly", priority: "0.6" },
  { path: "/about", changefreq: "monthly", priority: "0.5" },
  { path: "/dispute-resolution", changefreq: "monthly", priority: "0.4" },
  // 2026-12-25: a real 200 page with its own canonical since the 2026-12-15
  // legal-page split (it stopped being a redirect to the terms text then), so
  // it belongs in the map like the other legal pages.
  { path: "/refunds-cancellations", changefreq: "yearly", priority: "0.3" },
  { path: "/conditions-utilisation", changefreq: "yearly", priority: "0.3" },
  { path: "/politique-confidentialite", changefreq: "yearly", priority: "0.3" },
  { path: "/mentions-legales", changefreq: "yearly", priority: "0.3" },
  { path: "/faq", changefreq: "monthly", priority: "0.5" },
  { path: "/contact", changefreq: "yearly", priority: "0.5" },
];

/** Hand-maintained landing pages with their own copy. */
export const BESPOKE_LOCATION_PAGES: readonly string[] = [
  "/city/marrakech-car-rental",
  "/city/mohammed-v-airport-car-rental",
];

export function escapeXml(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character] as string,
  );
}

export function buildUrlset(entries: SitemapEntry[]): string {
  const urls = entries
    .map((entry) => {
      const lines = [`    <loc>${escapeXml(entry.loc)}</loc>`];
      for (const alternate of entry.alternates ?? []) {
        lines.push(
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(alternate.hreflang)}" href="${escapeXml(alternate.href)}"/>`,
        );
      }
      if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
      if (entry.changefreq) lines.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
      if (entry.priority) lines.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
      return `  <url>\n${lines.join("\n")}\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}

export function buildSitemapIndex(sitemapUrls: string[]): string {
  const entries = sitemapUrls
    .map((loc) => `  <sitemap>\n    <loc>${escapeXml(loc)}</loc>\n  </sitemap>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>\n`;
}

export function normalizeSiteUrl(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, "");
}

/**
 * The `lastmod` for one page: its own content date, never the build time.
 *
 * A blanket `lastmod` for every URL is what a build timestamp looks like from
 * the outside, and a timestamp that moves on every deploy teaches Google to
 * ignore the element. A page with no date in `SITEMAP_LASTMOD` throws instead of
 * being published undated: an entry with no lastmod is the state this replaced.
 */
function lastmodFor(path: string, override?: string): string {
  if (override) return override;
  const date = pageLastmod(path);
  if (!date) {
    throw new Error(
      `[sitemap] no lastmod for ${path}: add it to shared/sitemapLastmod.ts and run \`node scripts/sitemap.mjs --refresh-lastmod\``,
    );
  }
  return date;
}

export function buildStaticSitemap(siteUrl: string, lastmod?: string): string {
  const base = normalizeSiteUrl(siteUrl);
  return buildUrlset(
    STATIC_PAGES.map((page) => ({
      loc: `${base}${page.path}`,
      alternates: page.alternates?.map((alternate) => ({
        hreflang: alternate.hreflang,
        href: `${base}${alternate.path}`,
      })),
      lastmod: lastmodFor(page.path, lastmod),
      changefreq: page.changefreq,
      priority: page.priority,
    })),
  );
}

/**
 * The city pages the sitemap advertises, in one place.
 *
 * It used to be a hand-kept array inside `scripts/sitemap.mjs` holding six slugs,
 * while the site rendered eleven city pages. Berrechid, Deroua and Nouaceur were
 * published with real copy and appeared in no sitemap at all, and `/city/tanger`
 * was listed instead of the canonical `/city/tangier`. A list that has to be kept
 * in step with the catalogue by hand drifts; this one is checked against the copy
 * keys by `server/city-sitemap.audit.test.ts`, which fails when the two disagree.
 *
 * `tanger` is deliberately absent: it is an alias that resolves through
 * `cityFromSlug`, and its canonical address is `/city/tangier`.
 */
export const CITY_SITEMAP_SLUGS: readonly string[] = [
  "agadir",
  "berrechid",
  "casablanca",
  "deroua",
  "fes",
  "marrakech",
  "nouaceur",
  "rabat",
  "tangier",
];

export function buildCitiesSitemap(siteUrl: string, citySlugs: readonly string[], lastmod?: string): string {
  const base = normalizeSiteUrl(siteUrl);
  const paths = [...BESPOKE_LOCATION_PAGES, ...citySlugs.map((slug) => `/city/${slug}`)];
  return buildUrlset(
    paths.map((path) => ({
      loc: `${base}${path}`,
      lastmod: lastmodFor(path, lastmod),
      changefreq: "weekly",
      priority: "0.7",
    })),
  );
}

/**
 * `robots.txt` is a build artifact for the same reason the sitemaps are: its
 * `Sitemap:` line has to name the origin that actually answers. It used to be
 * a tracked static file hard-coded to a domain that was never registered, so
 * every crawler was sent to a host that does not resolve. Generating it here
 * keeps it in step with VITE_SITE_URL and with the sitemap index it points at.
 */
export function buildRobotsTxt(siteUrl: string): string {
  const base = normalizeSiteUrl(siteUrl);
  const disallow = [
    "/api/",
    "/admin",
    "/super",
    "/dashboard",
    "/favorites",
    "/checkout",
    "/success",
    "/voucher",
    "/messages",
    "/my-bookings",
    "/notifications",
    "/kyc",
    "/profile",
    "/add-car",
    "/agency/register",
    "/partner",
    "/host/",
    "/owner-login",
    "/register",
  ];
  // /terms, /privacy and the refunds page are deliberately NOT here: they are
  // the pages that show the platform is operating lawfully, so a crawler must
  // be able to read them. Account and staff surfaces are a different case.
  // The comment lines are part of the answer to "a customer must not find the
  // door by reading the site's own map": the staff and account surfaces are
  // disallowed here AND absent from every sitemap and prerender entry, and the
  // real protection is the role check behind them, not this file. A hidden
  // address is one leaked link away; a 403 is not.
  return [
    "User-agent: *",
    "# Staff and account surfaces are not for customers: they are refused by a",
    "# role check on the server. They are disallowed here only so they are not",
    "# crawled, and they never appear in any sitemap.",
    "Allow: /",
    "Allow: /api/sitemap",
    ...disallow.map((path) => `Disallow: ${path}`),
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");
}

/** One child sitemap and how many URLs it carries right now. */
export type SitemapChildCount = { path: string; urlCount: number };

/**
 * The index advertises only the sitemaps that can carry URLs today.
 *
 * The listing and company sitemaps are built from the database, so whether they
 * have anything in them is a fact about the inventory, not about the build. The
 * index used to be written at build time and always named all four children,
 * which advertised two empty maps - and a build-time index cannot know that the
 * first real listing will make one of them non-empty. The decision therefore
 * lives here, takes the counts as input, and is used by the runtime index and by
 * the guard that compares the index with what the children actually answer.
 */
export function sitemapChildrenWithEntries(
  children: readonly SitemapChildCount[],
): string[] {
  return children.filter((child) => child.urlCount > 0).map((child) => child.path);
}

export function buildSitemapIndexFromChildren(
  siteUrl: string,
  children: readonly SitemapChildCount[],
): string {
  const base = normalizeSiteUrl(siteUrl);
  return buildSitemapIndex(
    sitemapChildrenWithEntries(children).map((path) => `${base}${path}`),
  );
}
