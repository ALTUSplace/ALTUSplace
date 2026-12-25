/**
 * Crawler/social prerender metadata.
 *
 * The SPA is served from a static `index.html` on Vercel, so bots that do not
 * execute JavaScript would otherwise see the generic document. This module
 * resolves per-route metadata (title, description, Open Graph, canonical,
 * robots, JSON-LD) and injects it into the built HTML document.
 *
 * It is used by:
 *  - `serveStatic` (standalone Node runtime), injected in-process, and
 *  - `GET /api/prerender` (serverless), which fetches `/index.html` from the
 *    canonical origin and returns the enriched document to edge middleware.
 */
import { and, avg, count, eq, inArray } from "drizzle-orm";
import { getDb } from "../db";
import { listings, reviews, users } from "../../drizzle/schema";
import { isCarCategory } from "../../client/src/lib/categories";
import { filterMarketplaceListings } from "../../client/src/lib/listingFilters";
import { listingOwnerFlags } from "../listingOwnerFlags";
import { MOROCCO_REGIONS, POPULAR_MOROCCO_CITIES, cityFromSlug, cityLabelFr, matchListingCity, slugForCity } from "../../client/src/data/moroccoCities";
import { cityPageCopyFor } from "../../client/src/data/cityPageCopy";
import { ORGANIZATION_SOCIAL_PROFILES } from "../../shared/organization";
import { cityCopySlugFor } from "../../shared/citySlugs";
import { aboutCopy } from "../../shared/aboutCopy";
import { BLOG_POSTS, blogIndexCopyFor, blogIndexAlternates, blogIndexPath, localizedBlogPath, blogPostCopyFor, blogPostAlternates, blogBlocks, type BlogPostCopy, type BlogIndexCopy } from "../../shared/blogCopy";
import { articleJsonLd } from "../../shared/articleJsonLd";
import { getTranslation } from "../../shared/translations";
import { legalDocFor } from "../../shared/legalDocs";
import { LEGAL_PENDING_TOKEN, LEGAL_STRAY_TOKEN, legalPendingNotice } from "../../shared/legalPending";
import { partnerWithUsCopy } from "../../client/src/lib/partnerWithUsCopy";
import { partnerApplyCopy } from "../../client/src/lib/partnerApplyCopy";
import { cancellationRefundPolicy } from "../../client/src/lib/legalDisclosure";
import { agencyOnboardingCopy } from "../../client/src/lib/agencyOnboarding/copy";
import { contactCopy } from "../../client/src/lib/contactCopy";
import {
  longTermRentalAlternates,
  longTermRentalCopy,
  longTermRentalLocaleFromPath,
  longTermRentalPath,
  type LongTermRentalCopy,
  type LongTermRentalLocale,
} from "../../shared/longTermRental";
import { propertiesForRentCopy } from "../../client/src/lib/propertiesForRentCopy";
import { SITE_ROUTE_COPY } from "../../shared/siteRouteCopy";
import { disputeCopy } from "../../client/src/lib/disputeCopy";
import { searchCopy } from "../../client/src/lib/searchCopy";
import { SUPPORT_EMAIL } from "../../client/src/config/brand";
import { locationsHubCopy } from "../../client/src/lib/locationsHubCopy";
import { formatTitle } from "../../shared/pageTitle";
import type { PageCopyBlock } from "../../client/src/data/cityPageCopy";
import { classifySpaPath } from "../../shared/routes/spaPaths";
import { ROUTE_LOCALES, ROUTE_PAGES, routePathFor } from "../../shared/routes/routePages";
import { CITY_SITEMAP_SLUGS } from "../../shared/sitemap";
import {
  categoryCanonicalPath,
  categoryCopyFor,
  categoryKindFromType,
  isIndexableSearchView,
} from "../../shared/routes/categoryPages";
import type { CategoryKind } from "../../shared/routes/categoryPages";
import {
  parseRoutePath,
  renderRouteBody,
  routeAlternates,
  routeCopyFor,
  routePageFromSlug,
} from "../../shared/routes/routePages";
import { SEO_SITE_URL } from "./sitemap";
import { SEO_LISTING_STATUSES } from "../constants/listingStatuses";

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] as string,
  );
}

/**
 * Residential property types map to the concrete schema.org type Google
 * understands; everything else keeps `RealEstateListing`. Mirrors the client
 * (PropertyDetailWithVideo) so SSR and hydrated JSON-LD never disagree.
 */
const RESIDENTIAL_SCHEMA_TYPE: Record<string, string> = {
  apartment: "Apartment",
  apartment_share: "Apartment",
  studio: "Apartment",
  villa: "House",
  riad: "House",
};
function propertySchemaType(propertyType: string | null | undefined): string {
  return RESIDENTIAL_SCHEMA_TYPE[String(propertyType ?? "").toLowerCase()] ?? "RealEstateListing";
}


/**
 * The page's own copy as plain semantic HTML, for the prerendered body.
 *
 * No classes and no components: this is what a crawler reads, and it must be
 * this page's words, not the shell's.
 */
function renderCopyBody(block: PageCopyBlock): string {
  const esc = (value: string) => escapeHtml(value);
  const sections = block.sections
    .map((section) => `<h2>${esc(section.h)}</h2><p>${esc(section.p)}</p>`)
    .join("");
  const faq = block.faq
    .map((entry) => `<h3>${esc(entry.q)}</h3><p>${esc(entry.a)}</p>`)
    .join("");
  return `<article><h1>${esc(block.title)}</h1><p>${esc(block.intro)}</p>${sections}<section><h2>FAQ</h2>${faq}</section></article>`;
}

/**
 * The blog, rendered for a crawler.
 *
 * Measured 2026-12-19 with a Googlebot user agent: /blog and every article
 * returned zero visible characters while the rendered article was 2,951
 * characters with ten h2 blocks, and all three posts were already listed in
 * sitemap-static.xml. The text lives in `shared/blogCopy.ts`, the
 * same file the pages read, so this cannot drift from what a browser shows.
 */
/**
 * The long-term rental page for a crawler: the same words the page shows.
 *
 * The form itself is not reproduced - a crawler cannot submit it, and a list of
 * input labels is not content. What matters is what the page promises: the three
 * steps, what happens after sending, and the sentence that keeps it honest
 * about price.
 */
function renderLongTermRentalBody(copy: LongTermRentalCopy, locale: LongTermRentalLocale): string {
  const esc = escapeHtml;
  const steps = copy.howSteps.map((step) => `<li>${esc(step)}</li>`).join("");
  const fields: Array<[string, string]> = [
    [copy.kindLabel, `${copy.kindCar} / ${copy.kindProperty}`],
    [copy.cityLabel, copy.cityPlaceholder],
    [copy.startLabel, ""],
    [copy.monthsLabel, copy.monthsHint],
    [copy.budgetLabel, copy.budgetHint],
    [copy.nameLabel, copy.namePlaceholder],
    [copy.emailLabel, copy.emailPlaceholder],
    [copy.phoneLabel, copy.phoneHint],
  ];
  const labels = fields.map(([label, hint]) => `<dt>${esc(label)}</dt><dd>${esc(hint)}</dd>`).join("");
  return [
    `<article lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}">`,
    `<h1>${esc(copy.heading)}</h1><p>${esc(copy.intro)}</p>`,
    `<h2>${esc(copy.howHeading)}</h2><ol>${steps}</ol>`,
    `<h2>${esc(copy.afterHeading)}</h2><p>${esc(copy.afterBody)}</p>`,
    `<h2>${esc(copy.formHeading)}</h2><p>${esc(copy.formIntro)}</p><dl>${labels}</dl>`,
    `<p>${esc(copy.priceNote)}</p>`,
    `</article>`,
  ].join("");
}

function renderBlogBody(copy: BlogPostCopy, language: "ar" | "fr" | "en" = "ar"): string {
  const esc = escapeHtml;
  const blocks = blogBlocks(copy)
    .map((block) => {
      const heading = block.heading ?? block.title ?? "";
      const items = block.items?.length
        ? `<ul>${block.items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`
        : "";
      const ask = block.ask ? `<p>${esc(copy.askLabel ?? "")} ${esc(block.ask)}</p>` : "";
      // A section that points at a sibling article hands the crawler the same
      // link the page shows.
      // In the page's own language: a French section pointed at the Arabic
      // sibling, so one link on every localised article left the language.
      const related = block.related
        ? `<p><a href="${esc(localizedBlogPath(block.related.href, language))}">${esc(block.related.label)}</a></p>`
        : "";
      return `<h2>${esc(heading)}</h2><p>${esc(block.body)}</p>${items}${related}${ask}`;
    })
    .join("");
  const list = (title: string | undefined, items: readonly string[] | undefined) =>
    items?.length
      ? `<h2>${esc(title ?? "")}</h2><ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`
      : "";
  // An article that quotes a law has to hand the crawler the source it quotes,
  // and the caution the page prints under it. The client page rendered both and
  // this renderer dropped them, so every article with a legal claim arrived
  // without its source and without the "not legal advice" line.
  const sources =
    copy.sources?.length && copy.sourcesTitle
      ? `<h2>${esc(copy.sourcesTitle)}</h2><ul>${copy.sources
          .map((source) => `<li><a href="${esc(source.href)}">${esc(source.label)}</a></li>`)
          .join("")}</ul>`
      : "";
  const disclaimer = copy.disclaimer ? `<p>${esc(copy.disclaimer)}</p>` : "";
  return [
    `<article><h1>${esc(copy.heading)}</h1><p>${esc(copy.intro)}</p>`,
    blocks,
    list(copy.checklistTitle, copy.checklist),
    list(copy.notesTitle, copy.notes),
    sources,
    disclaimer,
    `<h2>${esc(copy.ctaTitle)}</h2><p>${esc(copy.ctaBody)}</p></article>`,
  ].join("");
}

function renderBlogIndexBody(copy: BlogIndexCopy, language: "ar" | "fr" | "en" = "ar"): string {
  const esc = escapeHtml;
  // Each card links its article, in the index's own language.
  const cards = copy.cards
    .map((card) => {
      const href = (card as { href?: string }).href;
      const title = href
        ? `<a href="${esc(localizedBlogPath(href, language))}">${esc(card.title)}</a>`
        : esc(card.title);
      return `<h2>${title}</h2><p>${esc(card.body)}</p>`;
    })
    .join("");
  return `<article><h1>${esc(copy.h1)}</h1><p>${esc(copy.intro)}</p>${cards}<p>${esc(copy.note)}</p></article>`;
}

/** The nine cities the site publishes, in the order the home page lists them. */
const HOME_CITY_SLUGS = [
  "casablanca",
  "marrakech",
  "agadir",
  "rabat",
  "tangier",
  "fes",
  "deroua",
  "nouaceur",
  "berrechid",
] as const;

/**
 * The home page, rendered for a crawler.
 *
 * Measured 2026-12-19 with a Googlebot user agent: `/` returned 0 visible
 * characters inside `#root` while a browser rendered the whole front page. The
 * words already existed — in the client's three-language dictionary — but that
 * dictionary lived inside a React context module the server cannot import.
 *
 * Nothing here is new copy: the headline, the description, the three ways in,
 * the three trust points and the city names are the same strings the page
 * renders, read from `shared/translations.ts`.
 */
function renderHomeBody(): string {
  const t = (key: string) => getTranslation("ar", key);
  const esc = escapeHtml;
  const ways = [
    { heading: "heroCatLuxuryCars", body: "browseCarsAvailable", href: "/search?type=car" },
    { heading: "heroCatFurnishedApts", body: "browsePropertiesAvailable", href: "/search?type=property" },
    { heading: "heroCatFamilyVillas", body: "browsePropertiesAvailable", href: "/search?type=property" },
  ]
    .map(
      (way) =>
        `<h2>${esc(t(way.heading))}</h2><p><a href="${way.href}">${esc(t(way.body))}</a></p>`,
    )
    .join("");
  const trust = ["trustTitle1", "trustTitle2", "trustTitle3"]
    .map((key) => `<h2>${esc(t(key))}</h2>`)
    .join("");
  const cities = HOME_CITY_SLUGS.map((slug) => {
    const label = cityFromSlug(slug) ?? slug;
    return `<li><a href="/city/${slug}">${esc(label)}</a></li>`;
  }).join("");
  return [
    `<article><h1>${esc(t("heroHeadline"))}</h1><p>${esc(t("heroDescription"))}</p>`,
    ways,
    trust,
    `<ul>${cities}</ul>`,
    `<p><a href="/search">${esc(t("heroSearchCta"))}</a></p></article>`,
  ].join("");
}

/** The URL segments whose body is a markdown legal document. */
const LEGAL_DOC_SLUGS: Record<string, string> = {
  "/faq": "faq",
  "/conditions-utilisation": "conditions-utilisation",
  "/politique-confidentialite": "politique-confidentialite",
  "/mentions-legales": "mentions-legales",
};

/**
 * Markdown to the small amount of HTML these documents use: headings and
 * paragraphs, with `**bold**` inside a paragraph.
 *
 * The pages themselves render the same markdown through `LegalDocPage`; this is
 * the server's half of that, so a crawler reads the document instead of an empty
 * root. Nothing is reformatted, and no sentence is added.
 */
export function renderLegalBody(source: string): string {
  const esc = escapeHtml;
  const inline = (text: string) =>
    esc(text).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const parts: string[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) {
      parts.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  // Maintainer notes are HTML comments in the markdown and the pending line is a
  // token. The browser page strips both; without this the crawler read the note
  // and the raw token instead of the sentence.
  const visible = source.replace(/<!--[\s\S]*?-->/g, "");
  for (const raw of visible.split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (trimmed === LEGAL_PENDING_TOKEN) {
      flush();
      parts.push(`<p>${inline(legalPendingNotice("ar"))}</p>`);
      continue;
    }
    const line = trimmed.replace(LEGAL_STRAY_TOKEN, "").trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flush();
      const level = heading[1].length;
      parts.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return `<article>${parts.join("")}</article>`;
}

/**
 * The partner pages, rendered for a crawler.
 *
 * Measured 2026-12-19: `/become-partner`, `/become-partner/car-rental` and
 * `/become-partner/real-estate` returned zero visible characters inside `#root`
 * while a browser rendered the whole page. Their copy already lived in two
 * import-free modules — `partnerWithUsCopy` and `partnerApplyCopy` — so the
 * server can read exactly what the page reads; nothing here is new text.
 */
const PARTNER_PAGE_BODIES: Record<string, () => string> = {
  "/become-partner": () => renderPartnerWithUsBody(),
  "/become-partner/car-rental": () => renderPartnerApplyBody("car"),
  "/become-partner/real-estate": () => renderPartnerApplyBody("property"),
};

function renderPartnerWithUsBody(): string {
  const esc = escapeHtml;
  const copy = partnerWithUsCopy("ar");
  const list = (items: readonly string[]) =>
    `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
  const paths = copy.paths
    .map(
      (path) =>
        `<h2>${esc(path.title)}</h2><p>${esc(path.subtitle)}</p>${list(path.points)}<p><a href="/become-partner">${esc(path.cta)}</a></p>`,
    )
    .join("");
  return [
    `<article><h1>${esc(copy.h1Line1)} ${esc(copy.h1Line2)}</h1><p>${esc(copy.intro)}</p>`,
    list(copy.chips),
    `<h2>${esc(copy.beforeAfterTitle)}</h2>`,
    `<h3>${esc(copy.beforeTitle)}</h3>${list(copy.before)}`,
    `<h3>${esc(copy.afterTitle)}</h3>${list(copy.after)}`,
    `<p>${esc(copy.feeLine)}</p>`,
    paths,
    `<p>${esc(copy.existingAgency)} <a href="/partner-login">${esc(copy.existingAgencyCta)}</a></p>`,
    `</article>`,
  ].join("");
}

function renderPartnerApplyBody(kind: "car" | "property"): string {
  const esc = escapeHtml;
  const copy = partnerApplyCopy("ar");
  const title = kind === "car" ? copy.seoTitleCar : copy.seoTitleProperty;
  return [
    `<article><h1>${esc(title)}</h1>`,
    `<h2>${esc(copy.introTitle)}</h2><p>${esc(copy.introBody)}</p>`,
    `<h2>${esc(copy.agencySection)}</h2><p>${esc(copy.requiredHint)}</p>`,
    `<h2>${esc(copy.fleetSection)}</h2><p>${esc(copy.fleetHint)}</p>`,
    `</article>`,
  ].join("");
}

export type RouteMetadata = {
  title: string;
  description: string;
  image: string;
  type: string;
  robots: string;
  canonical: string;
  /** The document language, when it is not the site default (Arabic). */
  lang?: string;
  /** `rtl` for Arabic, `ltr` for the locale URLs. */
  dir?: string;
  /** Sibling URLs of the same page in other languages, for `hreflang`. */
  alternates?: ReadonlyArray<{ hreflang: string; href: string }>;
  jsonLd?: Record<string, unknown>;
  /**
   * The page's own visible copy, injected inside `#root` so a crawler reads it
   * before hydration. Without this every city URL served the same shell, which
   * is why Google saw 76 copies of one page.
   */
  bodyHtml?: string;
  /** True when the URL is not a real document: rendered as HTTP 404 + noindex. */
  notFound?: boolean;
};

/**
 * What a declared page carries when no branch below describes it.
 *
 * Deliberately just the brand: it is true of every page, it claims nothing
 * about content, and it cannot collide with the home page's title.
 */
const BRAND_ONLY_TITLE = "ALTUSplace";

const DEFAULT_TITLE = formatTitle(SITE_ROUTE_COPY.home.ar.title);
// The home page's own description, from the module the browser and the
// build-time prerenderer read. A second copy here is how the crawler ended up
// with a sentence the page never showed.
const DEFAULT_DESCRIPTION = SITE_ROUTE_COPY.home.ar.description;

/**
 * Two hand-written city pages that are not cities: `/city/marrakech-car-rental`
 * and `/city/mohammed-v-airport-car-rental`.
 *
 * They carry their own copy blocks in `client/src/data/cityPageCopy.json`, the
 * same ones the client page and the build-time renderer read, so the URL
 * segment is all this list needs to hold. It used to hold a second title and a
 * second description written by hand here, which is how the crawler ended up
 * with a different title from the browser for the same page.
 */
const BESPOKE_CITY_SLUGS = new Set(["marrakech-car-rental", "mohammed-v-airport-car-rental"]);
/** The city each bespoke page belongs to, for its offer list and city links. */
const BESPOKE_CITY_NAME: Record<string, string> = {
  "marrakech-car-rental": "مراكش",
  "mohammed-v-airport-car-rental": "الدار البيضاء",
};
/** Public legal pages (French slugs, Arabic content) — crawlers get real metadata. */
const LEGAL_PAGES: Record<string, { title: string; description: string }> = {
  "/conditions-utilisation": {
    title: "شروط الاستخدام | ALTUSplace",
    description: "شروط وقواعد استخدام منصة ALTUSplace لكراء السيارات والعقارات في المغرب: الحجز، الدفع، الإلغاء، الضمان المالي والتعويضات.",
  },
  "/politique-confidentialite": {
    title: "سياسة الخصوصية | ALTUSplace",
    description: "كيفية جمع ومعالجة بياناتك الشخصية في ALTUSplace وحماية معلوماتك عند كراء السيارات والعقارات بالمغرب، وفق القانون رقم 09-08.",
  },
  "/mentions-legales": {
    title: "الإعلان القانوني | ALTUSplace",
    description: "المعلومات القانونية لمنصة ALTUSplace: الناشر، النشاط، الاستضافة، الملكية الفكرية والقانون المغربي المطبق.",
  },
  "/faq": {
    title: "الأسئلة الشائعة | ALTUSplace",
    description: "أجوبة عن شروط الكراء، تأكيد الحجز، الوكالات الشريكة والتواصل مع الدعم فـ ALTUSplace.",
  },
  "/contact": {
    title: "اتصل بنا | ALTUSplace",
    description: "كيفاش تتواصل مع ALTUSplace: البريد الإلكتروني للدعم ونموذج الدعم من حسابك.",
  },
  "/refunds-cancellations": {
    title: "سياسة الإلغاء والاسترداد | ALTUSplace",
    description: "يظهر مبلغ تأكيد الحجز باعتباره رسوماً للخدمة التقنية والربط. قبل الدفع، يجب على الزبون مراجعة شروط الإلغاء الخاصة بالحجز.",
  },
};

/** Canonical for a path that carries a query (`/search?type=car` keeps it). */
function canonicalWithQuery(pathAndQuery: string, origin: string): string {
  const [clean, query] = (pathAndQuery || "/").split("?");
  const normalized = clean === "/" ? "/" : clean.replace(/\/+$/, "");
  return `${origin}${normalized}${query ? `?${query}` : ""}`;
}

function canonicalFor(pathname: string, origin: string): string {
  const clean = (pathname || "/").split(/[?#]/)[0] || "/";
  const normalized = clean === "/" ? "/" : clean.replace(/\/+$/, "");
  return `${origin}${normalized}`;
}

/**
 * Ratings summary for a listing, or `null` when it has no usable reviews.
 *
 * The client pages already emit `aggregateRating` (CarDetails / PropertyDetail),
 * but Googlebot is proxied to the prerendered shell by `middleware.ts` and never
 * runs the SPA, so without this the rating never reached the crawler. A listing
 * with zero reviews must return `null` rather than a `ratingValue` of 0 —
 * Google treats a zero rating as a manual-action-grade rich-result error.
 */
async function ratingSummary(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  listingId: number,
): Promise<{ average: number; count: number } | null> {
  try {
    const [row] = await db
      .select({ average: avg(reviews.rating), total: count(reviews.id) })
      .from(reviews)
      .where(eq(reviews.listingId, listingId))
      .limit(1);
    const total = Number(row?.total ?? 0);
    if (total === 0) return null;
    // Postgres returns AVG() as a numeric string; Number() normalizes it.
    const average = Number(row?.average ?? 0);
    if (!Number.isFinite(average) || average <= 0) return null;
    // Round to 1dp so the structured value matches the figure the UI shows
    // instead of a 12-decimal float Google would round differently.
    return { average: Math.round(average * 10) / 10, count: total };
  } catch {
    return null;
  }
}

/**
 * How many cars the route page will actually show for `city`.
 *
 * The page hides a listing with no photo, no title, lorem copy or a demo/test
 * owner, so the crawler has to count with the SAME filter: otherwise a page that
 * renders empty (and marks itself noindex) is served to Googlebot as indexable.
 * Returns null when the database cannot answer, and the caller then keeps the
 * page indexable rather than deindexing it on a transient error.
 */
async function countVisibleCarsInCity(city: string): Promise<number | null> {
  try {
    const db = await getDb();
    if (!db) return null;
    const rows = await db
      .select({
        id: listings.id,
        title: listings.title,
        description: listings.description,
        imageUrl: listings.imageUrl,
        images: listings.images,
        category: listings.category,
        city: listings.city,
        ownerId: listings.ownerId,
        ownerName: users.name,
        // The demo flag is derived from the owner's openId everywhere else; the
        // card list needs it too or it cannot mark a seeded row.
        ownerOpenId: users.openId,
      })
      .from(listings)
      .leftJoin(users, eq(listings.ownerId, users.id))
      .where(inArray(listings.status, SEO_LISTING_STATUSES));
    const visible = filterMarketplaceListings(
      rows
        .filter((row) => isCarCategory(row.category ?? "") && matchListingCity(row.city, city))
        .map((row) => ({ ...row, image: row.imageUrl })),
    );
    return visible.length;
  } catch {
    return null;
  }
}

/**
 * The listing page, rendered for a crawler.
 *
 * Measured 2026-12-19: `/car/30` returned a complete listing head — its own
 * title, description, canonical, og:image and Vehicle JSON-LD with the 250 MAD
 * offer — and `<div id="root"></div>` as the body. Every listing an agency
 * publishes was invisible to search for the same reason.
 *
 * Everything here comes from the row the head already read; the labels are the
 * site's own dictionary keys.
 */
/**
 * A listing as a crawler sees it on a hub, a city page or a typed search page.
 * The row carries a real link, so the offer is reachable without JavaScript.
 */
type VisibleListingRow = {
  id: number;
  title: string;
  city: string | null;
  category: string | null;
  pricePerDay: number | string | null;
  pricePerMonth: number | string | null;
  imageUrl: string | null;
  images: string[] | null;
  /**
   * The owner's openId, which is how the demo flag is derived everywhere else
   * (`server/listingOwnerFlags.ts`). Without it the card a crawler reads could
   * not say what the browser says.
   */
  ownerOpenId?: string | null;
};

/**
 * The listings a page of `kind` shows, optionally limited to one city.
 *
 * Uses the SAME filter as the client (`filterMarketplaceListings` drops demo and
 * empty rows) so the HTML cannot show an offer the site hides, or hide one it
 * shows. Returns an empty array on a database error: an offer list is additive,
 * and losing it must not turn the page into a 500.
 */
async function visibleListings(kind: CategoryKind, city?: string | null): Promise<VisibleListingRow[]> {
  try {
    const db = await getDb();
    if (!db) return [];
    const rows = await db
      .select({
        id: listings.id,
        title: listings.title,
        description: listings.description,
        city: listings.city,
        category: listings.category,
        pricePerDay: listings.pricePerDay,
        pricePerMonth: listings.pricePerMonth,
        imageUrl: listings.imageUrl,
        images: listings.images,
        ownerId: listings.ownerId,
        ownerName: users.name,
        // The demo flag is derived from the owner's openId everywhere else; the
        // card list needs it too or it cannot mark a seeded row.
        ownerOpenId: users.openId,
      })
      .from(listings)
      .leftJoin(users, eq(listings.ownerId, users.id))
      .where(inArray(listings.status, SEO_LISTING_STATUSES));
    const filtered = filterMarketplaceListings(
      rows
        .filter((row) => (kind === "car" ? isCarCategory(row.category ?? "") : !isCarCategory(row.category ?? "")))
        .filter((row) => (city ? matchListingCity(row.city, city) : true))
        .map((row) => ({ ...row, image: row.imageUrl })),
    ) as unknown as VisibleListingRow[];
    // Cheapest first: a crawler and a reader both want the offer list ordered
    // the same way, and the client orders by price on these hubs.
    return filtered.sort((a, b) => listingPrice(a, kind) - listingPrice(b, kind));
  } catch {
    return [];
  }
}

function listingPrice(row: VisibleListingRow, kind: CategoryKind): number {
  const raw = kind === "car" ? row.pricePerDay : row.pricePerMonth ?? row.pricePerDay;
  const value = Number(raw);
  return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
}

/**
 * The offer list as plain HTML: one `<article>` per listing with its own link.
 * Without it a hub or a city page served copy and no inventory, so a crawler
 * read the words and never saw an offer.
 */
export function renderListingCards(
  rows: readonly VisibleListingRow[],
  kind: CategoryKind,
  heading?: string,
): string {
  if (rows.length === 0) return "";
  const cards = rows
    .map((row) => {
      const path = `/${kind === "car" ? "car" : "property"}/${row.id}`;
      const price = listingPrice(row, kind);
      const unit = kind === "car" ? "درهم / يوم" : "درهم / شهر";
      const priceLabel = price === Number.MAX_SAFE_INTEGER ? "" : `${price.toLocaleString("fr-MA")} ${unit}`;
      // The same warning the browser shows. The demo chip is a client
      // component, so a card in the server-rendered list carried none: a
      // crawler read a seeded sample listing exactly like a real agency's.
      const demo = listingOwnerFlags({ openId: row.ownerOpenId }).isDemo
        ? `<p><strong>${escapeHtml(getTranslation("ar", "demoListing"))}</strong>: ${escapeHtml(DEMO_CARD_NOTICE)}</p>`
        : "";
      return (
        `<article><h3><a href="${escapeHtml(path)}">${escapeHtml(row.title)}</a></h3>` +
        demo +
        `<p>${escapeHtml(row.city ?? "")}${priceLabel ? ` — ${escapeHtml(priceLabel)}` : ""}</p></article>`
      );
    })
    .join("");
  const title = heading ?? (kind === "car" ? "السيارات المتاحة" : "العقارات المتاحة");
  return `<section><h2>${escapeHtml(title)}</h2>${cards}</section>`;
}

/** `ItemList` for the same rows, so the offer list is machine-readable too. */
function listingItemListJsonLd(
  rows: readonly VisibleListingRow[],
  kind: CategoryKind,
  origin: string,
  name: string,
): Record<string, unknown> | null {
  if (rows.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: rows.length,
    itemListElement: rows.slice(0, 50).map((row, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: row.title,
      url: `${origin}/${kind === "car" ? "car" : "property"}/${row.id}`,
    })),
  };
}

/** `LocalBusiness` for a city page: the entity Google places on the map. */
function cityLocalBusinessJsonLd(city: string, cityLabel: string, path: string, origin: string): Record<string, unknown> {
  const url = canonicalFor(path, origin);
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${url}#business`,
    name: `ALTUSplace — ${cityLabel}`,
    url,
    image: `${origin}/images/logo.png`,
    description: `كراء السيارات والعقارات في ${cityLabel} مع ALTUSplace: وكالات محلية، أسعار واضحة، وحجز سهل عبر الإنترنت.`,
    address: { "@type": "PostalAddress", addressLocality: city, addressCountry: "MA" },
    areaServed: { "@type": "City", name: city },
    priceRange: "MAD",
  };
}

/** `FAQPage` built from the questions the city page already shows. */
function cityFaqJsonLd(block: PageCopyBlock): Record<string, unknown> | null {
  if (!block.faq?.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: block.faq.map((entry) => ({
      "@type": "Question",
      name: entry.q,
      acceptedAnswer: { "@type": "Answer", text: entry.a },
    })),
  };
}

/**
 * What a demo listing says about itself in the server-rendered body.
 *
 * One sentence, in the page's own language (the SSR body is Arabic, like the
 * rest of it), stating the two facts a visitor needs: the row is sample data,
 * and the agency behind it cannot be reached.
 */
/** The same fact, short enough to sit inside a card. */
const DEMO_CARD_NOTICE = "بيانات نموذجية وليست عرضاً حقيقياً من وكالة.";

const DEMO_BODY_NOTICE =
  "هذا الإعلان بيانات نموذجية وليس عرضاً حقيقياً من وكالة، والتواصل مع الوكالة غير مفعّل فيه.";

export function renderListingBody(facts: {
  id: number;
  title: string;
  description: string;
  city: string;
  cityFr: string | null;
  priceLabel: string;
  isCar: boolean;
  seats: number | null;
  rooms: number | null;
  area: number | null;
  year: number | null;
  fuelType: string | null;
  transmission: string | null;
  agency: string | null;
  url: string;
  /**
   * Seeded demo catalogue row. Decided by the caller from the owner's openId
   * (`server/listingOwnerFlags.ts`) so the head's robots rule and the body a
   * crawler reads cannot disagree about what this page is.
   */
  isDemo: boolean;
}): string {
  const esc = escapeHtml;
  const t = (key: string) => getTranslation("ar", key);
  const rows = [
    `<li>${esc(t("price"))}: ${esc(facts.priceLabel)}</li>`,
    `<li>${esc(facts.cityFr ? `${facts.city} (${facts.cityFr})` : facts.city)}</li>`,
    facts.seats ? `<li>${facts.seats} ${esc(t("seatsShort"))}</li>` : "",
    facts.rooms ? `<li>${facts.rooms} ${esc(t("roomsShort"))}</li>` : "",
    facts.area ? `<li>${esc(String(facts.area))}</li>` : "",
    facts.year ? `<li>${esc(String(facts.year))}</li>` : "",
    facts.fuelType ? `<li>${esc(facts.fuelType)}</li>` : "",
    facts.transmission ? `<li>${esc(facts.transmission)}</li>` : "",
    facts.agency ? `<li>${esc(facts.agency)}</li>` : "",
  ]
    .filter(Boolean)
    .join("");
  // The visible demo chip is a client component, so a crawler (and anyone with
  // JS off) saw an unlabelled page: measured 2026-12-24, `/car/9` and
  // `/property/13` served a full body with no word about the catalogue being
  // sample data. The notice lives in the body itself, before the description,
  // so the first thing read is what the page is.
  const demoNotice = facts.isDemo
    ? `<p><strong>${esc(t("demoListing"))}</strong>: ${esc(DEMO_BODY_NOTICE)}</p>`
    : "";
  return `<article><h1>${esc(facts.title)}</h1>${demoNotice}<p>${esc(facts.description)}</p><ul>${rows}</ul><p><a href="${esc(facts.url)}">${esc(facts.title)}</a></p></article>`;
}

export async function listingMetadata(id: number, origin: string): Promise<RouteMetadata | null> {
  try {
    const db = await getDb();
    if (!db) return null;
    const [listing] = await db
      .select({
        title: listings.title,
        description: listings.description,
        pricePerDay: listings.pricePerDay,
        pricePerMonth: listings.pricePerMonth,
        imageUrl: listings.imageUrl,
        images: listings.images,
        category: listings.category,
        city: listings.city,
        lat: listings.lat,
        lng: listings.lng,
        propertyType: listings.propertyType,
        rooms: listings.rooms,
        area: listings.area,
        year: listings.year,
        seats: listings.seats,
        fuelType: listings.fuelType,
        transmission: listings.transmission,
        // The owner's openId is how the demo flag is derived everywhere else
        // (server/listingOwnerFlags.ts); the sitemap and the page must agree.
        ownerOpenId: users.openId,
        // The agency's own name, for the body a crawler reads.
        ownerName: users.name,
      })
      .from(listings)
      .leftJoin(users, eq(listings.ownerId, users.id))
      .where(and(eq(listings.id, id), inArray(listings.status, SEO_LISTING_STATUSES)))
      .limit(1);
    if (!listing) return null;

    const isCar = isCarCategory(listing.category ?? "");
    // The owner's openId is how the demo flag is derived everywhere else
    // (server/listingOwnerFlags.ts); the sitemap, the robots rule and the body
    // must all read the same answer.
    const isDemo = listingOwnerFlags({ openId: listing.ownerOpenId }).isDemo;
    const url = canonicalFor(`/${isCar ? "car" : "property"}/${id}`, origin);
    // Properties are priced per month and cars per day. Emitting the daily
    // price in a RealEstateListing Offer put the wrong number in the money
    // field, not merely an imprecise one.
    const price = isCar ? Number(listing.pricePerDay) : Number(listing.pricePerMonth ?? listing.pricePerDay);
    const unit = isCar ? "درهم / يوم" : "درهم / شهر";
    const priceLabel = `${price.toLocaleString("fr-MA")} ${unit}`;
    const gallery = listing.images?.length ? listing.images : listing.imageUrl ? [listing.imageUrl] : [];
    const image = gallery[0] || `${origin}/images/og-default.png`;
    const title = `${listing.title} | ALTUSplace`;
    const description =
      listing.description ||
      (isCar
        ? `استأجر ${listing.title} في ${listing.city} بسعر ${priceLabel} عبر ALTUSplace، والدفع مباشرة مع الوكالة.`
        : `${listing.propertyType || "شقة"} للكراء في ${listing.city} بسعر ${priceLabel} عبر ALTUSplace، والدفع مباشرة مع الوكالة.`);
    const cityFr = cityLabelFr(listing.city);
    const ratings = await ratingSummary(db, id);

    const node: Record<string, unknown> = {
      "@type": isCar ? "Vehicle" : propertySchemaType(listing.propertyType),
      "@id": `${url}#listing`,
      name: listing.title,
      description,
      url,
      image: gallery.length ? gallery : [image],
      ...(isCar
        ? {
            sku: `car-${id}`,
            category: "Vehicles > Cars > Car Rentals",
            ...(listing.transmission ? { vehicleTransmission: listing.transmission } : {}),
            ...(listing.fuelType ? { fuelType: listing.fuelType } : {}),
            ...(listing.seats ? { vehicleSeatingCapacity: listing.seats } : {}),
            ...(listing.year ? { vehicleModelDate: String(listing.year) } : {}),
          }
        : {
            additionalType: "Residence",
            ...(listing.rooms ? { numberOfRooms: listing.rooms } : {}),
            ...(listing.area
              ? { floorSize: { "@type": "QuantitativeValue", value: listing.area, unitCode: "MTK" } }
              : {}),
            address: {
              "@type": "PostalAddress",
              addressLocality: listing.city,
              ...(cityFr ? { addressRegion: cityFr } : {}),
              addressCountry: "MA",
              // Local SEO: coordinates are what let Google place the pin and
              // qualify the listing for "near me" style queries.
              ...(listing.lat != null && listing.lng != null
                ? { geo: { "@type": "GeoCoordinates", latitude: listing.lat, longitude: listing.lng } }
                : {}),
            },
          }),
      offers: {
        "@type": "Offer",
        priceCurrency: "MAD",
        price,
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price,
          priceCurrency: "MAD",
          unitCode: isCar ? "DAY" : "MON",
        },
        availability: "https://schema.org/InStock",
        url,
        areaServed: { "@type": "City", name: listing.city },
        // Points at the Organization node declared in the document head, so the
        // offer is attributed to the site entity rather than a bare string.
        seller: { "@id": `${origin}/#organization` },
      },
      // Machine-readable too: a crawler that reads the structured data and not
      // the body still learns this row is sample data.
      ...(isDemo ? { disambiguatingDescription: DEMO_BODY_NOTICE } : {}),
      ...(ratings
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: ratings.average,
              reviewCount: ratings.count,
              bestRating: 5,
              worstRating: 1,
            },
          }
        : {}),
    };

    return {
      title,
      description,
      image,
      type: isCar ? "product" : "place",
      bodyHtml: renderListingBody({
        id,
        title: listing.title,
        description,
        city: listing.city,
        cityFr,
        priceLabel,
        isCar,
        seats: listing.seats,
        rooms: listing.rooms,
        area: listing.area,
        year: listing.year,
        fuelType: listing.fuelType,
        transmission: listing.transmission,
        agency: listing.ownerName ?? null,
        url,
        isDemo,
      }),
      // Demo inventory is seeded so the marketplace is not empty: it is not a
      // real offer and must not be indexed. Same flag the demo chip uses.
      robots: isDemo ? "noindex, follow" : "index, follow, max-image-preview:large",
      canonical: url,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          node,
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${origin}/` },
              {
                "@type": "ListItem",
                position: 2,
                name: isCar ? "سيارات للكراء في المغرب" : "عقارات للكراء في المغرب",
                item: `${origin}/search`,
              },
              { "@type": "ListItem", position: 3, name: listing.title, item: url },
            ],
          },
        ],
      },
    };
  } catch {
    return null;
  }
}

/**
 * Static pages that are in sitemap-static.xml but had no metadata branch, so
 * they served the homepage title and description to crawlers: Google filed
 * eight distinct URLs as duplicates of "/". Each entry here is the copy the
 * page itself renders.
 *
 * THIS MAP IS HAND-MAINTAINED, and it fails silently. A new page or blog
 * article that is added to shared/sitemap.ts and the router but not to this
 * object still returns 200 and still appears in the sitemap — it just hands
 * Googlebot the homepage title and description, which is how /blog/preparer-
 * agence-location-altusplace went out. Nothing in the build or the test suite
 * notices. When you add a page, add it here in the same change. If this is
 * missed twice, replace the map with a check that fails when the sitemap paths
 * and this object disagree (see the "lists the marketing routes" test in
 * server/sitemap.audit.test.ts).
 */
const STATIC_PAGE_METADATA: Record<string, { title: string; description: string }> = {
  "/become-partner": { title: "شركاء ALTUSplace: انشر سياراتك وعقاراتك مجانا", description: "وكالات كراء السيارات والعقارات: سجّل مجانا، انشر عروضك وأثمنتك، وتوصل بطلبات الحجز في لوحة التحكم. بلا اشتراك وبلا عمولة." },
  "/become-partner/car-rental": { title: "تسجيل وكالة كراء سيارات مجانا | ALTUSplace", description: "وكالة كراء سيارات؟ سجّل مجانا وانشر سياراتك وأثمنتك. طلبات الحجز كتوصلك في لوحة التحكم، والزبون كيتواصل معاك مباشرة بعد القبول." },
  "/become-partner/real-estate": { title: "تسجيل وكالة عقارية مجانا | ALTUSplace", description: "وكالة عقارية؟ انشر الشقق والفيلات والمكاتب للكراء مجانا، وتوصل بطلبات الحجز مع اسم وإيميل الزبون." },
  "/about": { title: "عن ALTUSplace: منصة كراء السيارات والعقارات في المغرب", description: "ALTUSplace كتجمع وكالات كراء السيارات والعقارات في المغرب في مكان واحد: أسعار واضحة، وكالات محلية، وتواصل مباشر بلا عمولة." },
  "/dispute-resolution": { title: "حل الخلافات | ALTUSplace", description: "كيفاش كتتعامل ALTUSplace مع خلاف بين الزبون والوكالة: الخطوات، المدة، والوثائق المطلوبة." },
};

/**
 * The metadata a crawler gets for a path.
 *
 * Every branch below starts from `base`, which carries the home page's title,
 * description and OG image, and most branches override only some of them. So a
 * declared page could wear the home identity in one field while showing its own
 * title in another - `/locations` and `/dispute-resolution` did exactly that,
 * and `/become-agency` and `/search` wore all of it.
 *
 * The rule this enforces: only "/" may describe itself as the home page. Any
 * other path that would inherit a home field gets the brand alone instead. It
 * claims nothing about the page's content, so it cannot be wrong, and it cannot
 * collide with another page.
 *
 * This is the identity half. A path with no body renderer still has an empty
 * root - the missing-copy half - which `server/prerender-identity.audit.test.ts`
 * tracks page by page.
 */
export async function resolveRouteMetadata(
  pathname: string,
  origin: string = SEO_SITE_URL,
  search: string = "",
): Promise<RouteMetadata> {
  // A caller that passes `/search?type=car` inline (tests, the standalone
  // serveStatic path) still gets the typed view: derive the query when the
  // separate argument is empty.
  const inlineQuery = pathname.includes("?") ? `?${pathname.split("?").slice(1).join("?")}` : "";
  const metadata = await resolveRouteMetadataForPath(pathname, origin, search || inlineQuery);
  // Strip a trailing slash before matching: `/owner-login/` is the same page as
  // `/owner-login`, and matching it as an unknown-but-known SPA path served the
  // shell with no robots directive at all - an indexable copy of a login page.
  const path = (pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (path === "/") return metadata;
  if (metadata.title !== DEFAULT_TITLE && metadata.description !== DEFAULT_DESCRIPTION) return metadata;
  return {
    ...metadata,
    ...(metadata.title === DEFAULT_TITLE ? { title: BRAND_ONLY_TITLE } : {}),
    ...(metadata.description === DEFAULT_DESCRIPTION ? { description: "" } : {}),
  };
}

async function resolveRouteMetadataForPath(
  pathname: string,
  origin: string = SEO_SITE_URL,
  search: string = "",
): Promise<RouteMetadata> {
  // The query string is what tells `/search` which category it is showing. It
  // arrives from the edge middleware, which used to drop it.
  const searchParams = new URLSearchParams((search || "").replace(/^\?/, ""));
  const base: RouteMetadata = {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    image: `${origin}/images/og-default.png`,
    type: "website",
    robots: "index, follow, max-image-preview:large",
    canonical: canonicalFor(pathname, origin),
  };

  // Strip a trailing slash before matching: `/owner-login/` is the same page as
  // `/owner-login`, and matching it as an unknown-but-known SPA path served the
  // shell with no robots directive at all - an indexable copy of a login page.
  const path = (pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const listingMatch = path.match(/^\/(car|property)\/(\d+)/);
  if (listingMatch) {
    const metadata = await listingMetadata(Number(listingMatch[2]), origin);
    if (metadata) return metadata;
    return {
      ...base,
      title: "الإعلان غير متاح | ALTUSplace",
      robots: "noindex, follow",
      notFound: true,
    };
  }

  // Real links and the sitemap use /city/<slug>; /locations/<slug> survives as a
  // permanent redirect. Matching only /locations/ meant every city page was
  // served to Googlebot with the homepage title.
  // SEO route pages: /route/<origin>-<destination>. One page per query a person
  // types ("renting a car from Casablanca to Marrakech"). The copy is shared
  // with the client page through shared/routes/routePages.ts, so the metadata a
  // crawler receives and the metadata the page sets cannot drift.
  const routePath = parseRoutePath(path);
  if (routePath) {
    const routePage = routePageFromSlug(routePath.slug);
    if (routePage) {
      const copy = routeCopyFor(routePage, routePath.locale);
      // No copy in this language means no page: a 404, never Arabic text under
      // a French lang attribute.
      if (!copy) {
        return {
          ...base,
          canonical: `${origin}/`,
          robots: "noindex, follow",
          notFound: true,
        };
      }
      const labels = routePage.labels[routePath.locale];
      const visibleCars = await countVisibleCarsInCity(routePage.originCity);
      return {
        ...base,
        title: copy.title,
        description: copy.description,
        robots:
          visibleCars === null || visibleCars > 0
            ? "index, follow, max-image-preview:large"
            : "noindex, follow",
        lang: routePath.locale,
        dir: routePath.locale === "ar" ? "rtl" : "ltr",
        // The page's own words, inside #root. Without this the route branch
        // served a correct head and an empty document: the copy existed only in
        // the page component, so a crawler got a title and nothing to index.
        bodyHtml: renderRouteBody(routePage, routePath.locale),
        alternates: routeAlternates(routePage.slug).map((alternate) => ({
          hreflang: alternate.hreflang,
          href: `${origin}${alternate.path}`,
        })),
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${origin}/` },
            { "@type": "ListItem", position: 2, name: labels.origin, item: `${origin}/city/${routePage.originSlug}` },
            { "@type": "ListItem", position: 3, name: labels.destination, item: canonicalFor(path, origin) },
          ],
        },
      };
    }
    // /route/<anything-else> is declared by the router pattern, so the
    // unknown-path 404 below never sees it. It has no page and no copy: answer
    // it as a soft-404 instead of serving the homepage metadata.
    return {
      ...base,
      canonical: `${origin}/`,
      robots: "noindex, follow",
      notFound: true,
    };
  }

  const cityMatch = path.match(/^\/(?:city|locations)\/([^/]+)$/);
  if (cityMatch) {
    if (BESPOKE_CITY_SLUGS.has(cityMatch[1])) {
      // The copy block writes this page: the same title, description and body
      // the client page and the build-time renderer use, so a browser and a
      // crawler cannot disagree about it.
      const bespokeBlock = cityPageCopyFor(cityMatch[1])?.ar;
      const bespokeCity = BESPOKE_CITY_NAME[cityMatch[1]] ?? null;
      const bespokeCars = bespokeCity ? await visibleListings("car", bespokeCity) : [];
      return {
        ...base,
        ...(bespokeBlock
          ? {
              // The title already carries the brand, and `metaDescription` is
              // the authored description; the intro opens the body instead.
              title: bespokeBlock.title,
              description: bespokeBlock.description ?? bespokeBlock.intro,
              bodyHtml: `${renderCopyBody(bespokeBlock)}${renderListingCards(
                bespokeCars,
                "car",
                bespokeCity ? `السيارات المتوفرة في ${bespokeCity}` : undefined,
              )}`,
              // These two pages carried no breadcrumb, no business entity and no
              // FAQ markup at all: they fell through to the bare default.
              jsonLd: {
                "@context": "https://schema.org",
                "@graph": [
                  bespokeCity ? cityLocalBusinessJsonLd(bespokeCity, cityLabelFr(bespokeCity), path, origin) : null,
                  {
                    "@type": "BreadcrumbList",
                    itemListElement: [
                      { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${origin}/` },
                      {
                        "@type": "ListItem",
                        position: 2,
                        name: bespokeCity ? cityLabelFr(bespokeCity) : cityMatch[1],
                        item: canonicalFor(path, origin),
                      },
                    ],
                  },
                  cityFaqJsonLd(bespokeBlock),
                  listingItemListJsonLd(bespokeCars, "car", origin, `سيارات للكراء في ${bespokeCity ?? ""}`),
                ].filter(Boolean),
              },
            }
          : {}),
      };
    }
    const city = cityFromSlug(cityMatch[1]);
    if (city) {
      const cityFr = cityLabelFr(city);
      // The URL segment is not the copy key: /city/tangier is stored as
      // `tanger`. Resolving it here is what made the crawler view of Tangier the
      // fallback title with no body while the browser got the real page.
      const copySlug = cityCopySlugFor(cityMatch[1]);
      const copy = copySlug ? cityPageCopyFor(copySlug) : undefined;
      const block = copy?.ar;
      // The offers this page shows, as HTML. The copy was indexed and the
      // inventory was invisible to every crawler without this.
      const cars = await visibleListings("car", city);
      const properties = await visibleListings("property", city);
      const propertySlug = slugForCity(city);
      const stock = await citiesWithStock();
      // One block, one link: the car page stays honest about being about cars,
      // and a property visitor still has somewhere to go from here.
      const propertyBlock =
        propertySlug && properties.length > 0
          ? `<section><h2>${escapeHtml(`العقارات في ${city}`)}</h2>` +
            `<p><a href="${escapeHtml(`/properties/for-rent/${propertySlug}`)}">${escapeHtml(
              `شوف شقق وفلل للكراء في ${city}`,
            )}</a></p></section>`
          : "";
      const graph = [
        cityLocalBusinessJsonLd(city, cityFr, path, origin),
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${origin}/` },
            { "@type": "ListItem", position: 2, name: cityFr, item: canonicalFor(path, origin) },
          ],
        },
        block ? cityFaqJsonLd(block) : null,
        listingItemListJsonLd(cars, "car", origin, `سيارات للكراء في ${city}`),
      ].filter(Boolean);
      return {
        ...base,
        title: block ? `${block.title} | ALTUSplace` : `كراء السيارات والعقارات في ${city} | ALTUSplace`,
        description: block
          ? block.intro
          : `اكتشف سيارات وعقارات للكراء في ${city} (${cityFr}) مع ALTUSplace: وكالات محلية، أسعار واضحة، وحجز سهل.`,
        bodyHtml: `${block ? renderCopyBody(block) : ""}${renderListingCards(cars, "car", `السيارات المتوفرة في ${city}`)}${propertyBlock}${renderSiblingCities(
          propertySlug || "",
          properties.length > 0,
          stock,
        )}`,
        jsonLd: { "@context": "https://schema.org", "@graph": graph },
      };
    }
    return { ...base, title: "مدن المغرب | ALTUSplace" };
  }

  if (path === "/properties/for-rent") {
    // Dedicated hub for the "شقق للكراء" head term. Without a branch here the
    // prerender would fall through to `base` and serve the homepage title and
    // description to Googlebot for this URL.
    const hubProperties = await visibleListings("property");
    return {
      ...base,
      // The module stores titles without the brand; every renderer adds it once.
      title: formatTitle(propertiesForRentCopy("ar").title),
      description: propertiesForRentCopy("ar").description,
      // The hub served its copy and no inventory: a crawler read the words and
      // never saw an offer. The cards go after the copy, before the links.
      bodyHtml: `${renderPropertiesForRentBody()}${renderListingCards(hubProperties, "property")}`,
      image: `${origin}/images/og-default.png`,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            name: "شقق للكراء في المغرب",
            url: canonicalFor(path, origin),
            inLanguage: "ar-MA",
            isPartOf: { "@id": `${origin}/#website` },
            about: { "@id": `${origin}/#organization` },
            breadcrumb: {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${origin}/` },
                { "@type": "ListItem", position: 2, name: "شقق للكراء", item: canonicalFor(path, origin) },
              ],
            },
          },
          listingItemListJsonLd(hubProperties, "property", origin, "شقق وفلل للكراء في المغرب"),
        ].filter(Boolean),
      },
    };
  }

  // A property landing page per city, so a visitor looking for a flat in
  // Casablanca does not land on the car page — the only city URL the site had.
  // Built for every city in the catalogue; a city with no live property is
  // noindex rather than absent, because the build cannot know the inventory.
  const propertyCityMatch = path.match(/^\/properties\/for-rent\/([^/]+)$/);
  if (propertyCityMatch) {
    const city = cityFromSlug(propertyCityMatch[1]);
    if (!city) return { ...base, robots: "noindex, follow", notFound: true };
    const cityProperties = await visibleListings("property", city);
    return {
      ...base,
      title: `شقق للكراء في ${city}: أسعار شهرية وحجز آمن | ALTUSplace`,
      description: `شقق وفلل ومكاتب للكراء الشهري في ${city}: المساحة، عدد الغرف، السعر الشهري، والصور، مع وكالات محلية والدفع مباشرة مع الوكالة.`,
      robots: cityProperties.length > 0 ? "index, follow, max-image-preview:large" : "noindex, follow",
      bodyHtml: `<article><h1>${escapeHtml(`شقق وفلل للكراء في ${city}`)}</h1>${renderListingCards(
        cityProperties,
        "property",
      )}</article>`,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            name: `شقق وفلل للكراء في ${city}`,
            url: canonicalFor(path, origin),
            inLanguage: "ar-MA",
            isPartOf: { "@id": `${origin}/#website` },
            breadcrumb: {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${origin}/` },
                { "@type": "ListItem", position: 2, name: "شقق للكراء", item: `${origin}/properties/for-rent` },
                { "@type": "ListItem", position: 3, name: city, item: canonicalFor(path, origin) },
              ],
            },
          },
          listingItemListJsonLd(cityProperties, "property", origin, `عقارات للكراء في ${city}`),
        ].filter(Boolean),
      },
    };
  }

  if (path === "/search") {
    // One page per category. Before this, every typed view answered with the
    // same combined title and a canonical of `/search`, so the two categories
    // and the property hub competed with each other.
    const kind = categoryKindFromType(searchParams.get("type"));
    if (!kind) {
      const copy = searchCopy("ar");
      // The search tool itself is not a landing page.
      return {
        ...base,
        title: formatTitle(copy.title),
        description: copy.description,
        bodyHtml: renderSearchBody(),
        robots: "noindex, follow",
        canonical: canonicalFor("/search", origin),
      };
    }
    const category = categoryCopyFor(kind, "ar");
    const rows = await visibleListings(kind);
    const indexable = isIndexableSearchView(kind) && rows.length > 0;
    return {
      ...base,
      title: formatTitle(category.title),
      description: category.description,
      canonical: canonicalWithQuery(categoryCanonicalPath(kind), origin),
      robots: indexable ? "index, follow, max-image-preview:large" : "noindex, follow",
      bodyHtml: `<article><h1>${escapeHtml(category.h1)}</h1><p>${escapeHtml(
        category.description,
      )}</p>${renderListingCards(rows, kind)}</article>`,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            name: category.h1,
            url: canonicalWithQuery(categoryCanonicalPath(kind), origin),
            inLanguage: "ar-MA",
            isPartOf: { "@id": `${origin}/#website` },
          },
          listingItemListJsonLd(rows, kind, origin, category.h1),
        ].filter(Boolean),
      },
    };
  }

  if (path === "/locations") {
    const hub = locationsHubCopy("ar");
    return {
      ...base,
      title: formatTitle(hub.seoTitle),
      description: hub.seoDescription,
      bodyHtml: renderLocationsBody(),
    };
  }

  // /refunds-cancellations: legal's own strings, from the module the page reads.
  // Must come before LEGAL_PAGES, which carries a title-only entry for this path.
  if (path === "/refunds-cancellations") {
    const policy = cancellationRefundPolicy.ar;
    return {
      ...base,
      title: formatTitle(policy.title),
      description: policy.summary,
      bodyHtml: renderRefundsBody(),
    };
  }

  // Long-term rental: a lead form with its own section, one URL per language.
  // The copy comes from `shared/longTermRental.ts`, the same module the page
  // reads, so a crawler cannot be served a different sentence from a browser.
  const longTermLocale = longTermRentalLocaleFromPath(path);
  if (longTermLocale) {
    const copy = longTermRentalCopy(longTermLocale);
    return {
      ...base,
      title: formatTitle(copy.title),
      description: copy.description,
      lang: longTermLocale,
      dir: longTermLocale === "ar" ? "rtl" : "ltr",
      canonical: `${origin}${longTermRentalPath(longTermLocale)}`,
      bodyHtml: renderLongTermRentalBody(copy, longTermLocale),
      alternates: longTermRentalAlternates().map((alternate) => ({
        hreflang: alternate.hreflang,
        href: `${origin}${alternate.path}`,
      })),
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: copy.heading, item: `${origin}${longTermRentalPath(longTermLocale)}` },
        ],
      },
    };
  }

  // /contact: the two channels the page offers, in the page's own words.
  // Before LEGAL_PAGES: that map carries a /contact entry, so the generic legal
  // branch would answer first and the page kept an empty root.
  if (path === "/contact") {
    const copy = contactCopy("ar");
    return {
      ...base,
      title: formatTitle(copy.title),
      description: copy.description,
      bodyHtml: renderContactBody(),
    };
  }

  const legalPage = LEGAL_PAGES[path];
  if (legalPage) {
    const slug = LEGAL_DOC_SLUGS[path];
    const document = slug ? legalDocFor(slug, "ar") : undefined;
    return { ...base, ...legalPage, ...(document ? { bodyHtml: renderLegalBody(document) } : {}) };
  }

  // /become-agency: the page an agency lands on from the nav. The French and
  // English URLs are the same page under the language prefix, so an agency that
  // shares or finds one of them gets that language rather than a 404.
  const agencyLocale = path.match(/^\/(fr|en)\/become-agency$/);
  if (path === "/become-agency" || agencyLocale) {
    const lang = (agencyLocale ? agencyLocale[1] : "ar") as "ar" | "fr" | "en";
    return {
      ...base,
      title: formatTitle(getTranslation(lang, "partnerSeoTitle")),
      description: getTranslation(lang, "partnerSeoDescription"),
      bodyHtml: renderAgencyBody(lang),
    };
  }

  // The partner pages keep the titles and descriptions they already had in
  // STATIC_PAGE_METADATA; only the body is new.
  const partnerPage = PARTNER_PAGE_BODIES[path];
  if (partnerPage) {
    return { ...base, ...(STATIC_PAGE_METADATA[path] ?? {}), bodyHtml: partnerPage() };
  }

  if (path === "/" || path === "") {
    return { ...base, bodyHtml: renderHomeBody() };
  }

  if (path === "/blog" || path === "/fr/blog" || path === "/en/blog") {
    const language = path === "/blog" ? "ar" : (path === "/fr/blog" ? "fr" : "en");
    const index = blogIndexCopyFor(language);
    return {
      ...base,
      title: formatTitle(index.title),
      description: index.description,
      ...(language === "ar" ? {} : { lang: language, dir: "ltr" }),
      bodyHtml: renderBlogIndexBody(index, language),
      alternates: blogIndexAlternates().map((alternate) => ({
        hreflang: alternate.hreflang,
        href: `${origin}${alternate.path}`,
      })),
    };
  }

  // The French and English articles, at their own URLs. Before this they had no
  // URL at all: the copy was in the module and a crawler only ever saw the
  // Arabic page, so the translations could not be found in a search.
  const localizedBlogMatch = path.match(/^\/(fr|en)\/blog\/([^/]+)$/);
  if (localizedBlogMatch) {
    const language = localizedBlogMatch[1] as "fr" | "en";
    const slug = localizedBlogMatch[2];
    const copy = blogPostCopyFor(slug, language);
    if (!copy) {
      return { ...base, canonical: `${origin}/`, robots: "noindex, follow", notFound: true };
    }
    return {
      ...base,
      title: formatTitle(copy.title),
      description: copy.description,
      lang: language,
      dir: "ltr",
      bodyHtml: renderBlogBody(copy, language),
      alternates: blogPostAlternates(slug).map((alternate) => ({
        hreflang: alternate.hreflang,
        href: `${origin}${alternate.path}`,
      })),
      jsonLd: articleJsonLd({ path, origin, language }) ?? undefined,
    };
  }

  const blogPostMatch = path.match(/^\/blog\/([^/]+)$/);
  if (blogPostMatch) {
    const copy = blogPostCopyFor(blogPostMatch[1], "ar");
    if (!copy) {
      return { ...base, canonical: `${origin}/`, robots: "noindex, follow", notFound: true };
    }
    return {
      ...base,
      title: formatTitle(copy.title),
      description: copy.description,
      bodyHtml: renderBlogBody(copy, "ar"),
      // The article's siblings: without them the Arabic page was the only URL a
      // crawler knew about and the French and English pages could not be found.
      alternates: blogPostAlternates(blogPostMatch[1]).map((alternate) => ({
        hreflang: alternate.hreflang,
        href: `${origin}${alternate.path}`,
      })),
      // The article's own structured data. Without it a crawler got the site's
      // WebSite and Organization nodes and nothing that says this URL is an
      // article, with a headline, a date and a publisher.
      jsonLd: articleJsonLd({ path, origin }) ?? undefined,
    };
  }

  // /dispute-resolution: the page's own words.
  if (path === "/dispute-resolution") {
    const copy = disputeCopy("ar");
    return {
      ...base,
      title: formatTitle(copy.seoTitle),
      description: copy.seoDescription,
      bodyHtml: renderDisputeBody(),
    };
  }

  const staticPage = STATIC_PAGE_METADATA[path];
  if (staticPage) {
    // /about has its own copy module; the rest of these are head-only.
    return { ...base, ...staticPage, ...(path === "/about" ? { bodyHtml: renderAboutBody() } : {}) };
  }

  // The owner/admin login is auth-flow-only: noindex it in the prerendered
  // shell so crawlers never discover or index it (robots.txt also disallows
  // it, and the route guard redirects anonymous visitors to "/"). The renter
  // login, signup and terms pages are PUBLIC but still noindexed — they are
  // app surfaces, not SEO landing pages.
  const AUTH_ONLY_METADATA: Record<string, { title: string }> = {
    "/owner-login": { title: "دخول المالكين | ALTUSplace" },
    "/login": { title: "دخول المستأجرين | ALTUSplace" },
    "/register": { title: "إنشاء حساب | ALTUSplace" },
    "/terms": { title: "شروط الاستخدام | ALTUSplace" },
  };
  const authOnly = AUTH_ONLY_METADATA[path];
  if (authOnly) {
    return { ...base, title: authOnly.title, robots: "noindex, follow" };
  }

  // Undeclared URLs are NOT the SPA shell: the client router has no route for
  // them, so serving 200 + index, follow canonicalized this path was the
  // soft-404 hole Google flagged. Unknown paths now render a real 404 with
  // noindex and the homepage canonical so crawlers stop treating them as
  // distinct indexable documents.
  if (classifySpaPath(path) === "unknown") {
    return {
      ...base,
      canonical: `${origin}/`,
      robots: "noindex, follow",
      notFound: true,
    };
  }

  return base;
}

export type RenderedSpaDocument = {
  html: string;
  status: number;
  metadata: RouteMetadata;
};

/** Build the document head from resolved metadata (pure string transform). */
/**
 * The About page, written from the same copy the page renders.
 *
 * It answered a crawler with a title and an empty root - the last page of that
 * kind. Nothing here is new copy: the heading, the intro and the three cards are
 * the page's own strings.
 */
export function renderAboutBody(): string {
  const copy = aboutCopy("ar");
  const cards = copy.cards
    .map((card) => `<h2>${escapeHtml(card.title)}</h2><p>${escapeHtml(card.body)}</p>`)
    .join("");
  return `<article><p>${escapeHtml(copy.kicker)}</p><h1>${escapeHtml(copy.heading)}</h1><p>${escapeHtml(copy.intro)}</p>${cards}</article>`;
}

/**
 * /locations, from the copy the hub renders plus the region list it shows.
 *
 * The region names and city names come from `MOROCCO_REGIONS`, the same data
 * the page maps over, and each city links to its own page - which is also how a
 * crawler finds them from here rather than only from the sitemap.
 */
export function renderLocationsBody(): string {
  const esc = escapeHtml;
  const hub = locationsHubCopy("ar");
  const regions = MOROCCO_REGIONS.map((region) => {
    const cities = region.cities
      .map((city) => `<li><a href="/city/${esc(slugForCity(city))}">${esc(city)}</a></li>`)
      .join("");
    return `<h2>${esc(region.name)}</h2><ul>${cities}</ul>`;
  }).join("");
  return `<article><h1>${esc(hub.heading)}</h1><p>${esc(hub.intro)}</p>${regions}</article>`;
}

/**
 * /refunds-cancellations, from the policy the page renders.
 *
 * The page reads `cancellationRefundPolicy` - the same legal strings the
 * platform-protection terms reference - so this writes legal's words, not mine.
 */
export function renderRefundsBody(): string {
  const esc = escapeHtml;
  const policy = cancellationRefundPolicy.ar;
  const points = policy.points.map((point) => `<li>${esc(point)}</li>`).join("");
  return `<article><h1>${esc(policy.title)}</h1><p>${esc(policy.summary)}</p><ul>${points}</ul></article>`;
}

/**
 * /become-agency, from the copy the page itself renders.
 */
export function renderAgencyBody(lang: "ar" | "fr" | "en" = "ar"): string {
  const esc = escapeHtml;
  const copy = agencyOnboardingCopy(lang);
  const bullets = `<ul>${copy.heroBullets.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
  const benefits = copy.benefits
    .map(
      (benefit) =>
        `<h2>${esc(benefit.title)}</h2><p>${esc(benefit.description)}</p>` +
        `<ul>${benefit.points.map((point) => `<li>${esc(point)}</li>`).join("")}</ul>`,
    )
    .join("");
  return [
    `<article><p>${esc(copy.badge)}</p>`,
    `<h1>${esc(copy.heroTitleRegister)}</h1>`,
    `<p>${esc(copy.heroSubRegister)}</p>`,
    bullets,
    `<h2>${esc(copy.whyTitle)}</h2><p>${esc(copy.whySub)}</p>`,
    benefits,
    `</article>`,
  ].join("");
}

/**
 * /contact, from the copy the page renders. The e-mail is the primary action
 * and the only channel a signed-out visitor can use, so that is what the
 * prerendered body carries: the support form sits behind the login guard and is
 * offered to a signed-in visitor only. No phone number is published here or
 * anywhere else on the site.
 */
export function renderContactBody(): string {
  const esc = escapeHtml;
  const copy = contactCopy("ar");
  return [
    `<article><h1>${esc(copy.heading)}</h1><p>${esc(copy.intro)}</p>`,
    `<h2>${esc(copy.emailLabel)}</h2>`,
    `<p><a href="mailto:${esc(SUPPORT_EMAIL)}">${esc(copy.emailCta)}</a></p>`,
    `<p dir="ltr"><a href="mailto:${esc(SUPPORT_EMAIL)}">${esc(SUPPORT_EMAIL)}</a></p>`,
    `</article>`,
  ].join("");
}

/** /properties/for-rent, from the copy the page renders. */
export function renderPropertiesForRentBody(): string {
  const esc = escapeHtml;
  const copy = propertiesForRentCopy("ar");
  const types = `<ul>${copy.propertyTypes.map((type) => `<li>${esc(type)}</li>`).join("")}</ul>`;
  // The city link goes to the property city page, not `/city/<slug>`: that URL
  // is the car page, and it is what sent a property visitor to "كراء سيارة".
  const cities = `<ul>${POPULAR_MOROCCO_CITIES.map(
    (city) => `<li><a href="/properties/for-rent/${esc(slugForCity(city))}">${esc(city)}</a></li>`,
  ).join("")}</ul>`;
  return [
    `<article><h1>${esc(copy.h1)}</h1><p>${esc(copy.intro)}</p>`,
    `<h2>${esc(copy.typesTitle)}</h2>${types}`,
    `<h2>${esc(copy.citiesTitle)}</h2>${cities}`,
    `<p><a href="/search">${esc(copy.browseAll)}</a></p>`,
    `</article>`,
  ].join("");
}

/**
 * /dispute-resolution, from the copy the page renders. Short on purpose: the
 * page is a stub in the browser too.
 */
export function renderDisputeBody(): string {
  const esc = escapeHtml;
  const copy = disputeCopy("ar");
  const stages = copy.stages
    .map((stage) => `<li><strong>${esc(stage.label)}</strong> — ${esc(stage.desc)}</li>`)
    .join("");
  return [
    `<article><p>${esc(copy.kicker)}</p>`,
    `<h1>${esc(copy.title)}</h1>`,
    `<p>${esc(copy.lead)}</p>`,
    `<h2>${esc(copy.stagesTitle)}</h2><ol>${stages}</ol>`,
    `</article>`,
  ].join("");
}

/** /search, from the copy the page sets. */
export function renderSearchBody(): string {
  const esc = escapeHtml;
  const copy = searchCopy("ar");
  const heading = getTranslation("ar", "searchHubTitle");
  return [
    `<article><h1>${esc(heading)}</h1><p>${esc(copy.description)}</p>`,
    `<ul><li><a href="/search?type=car">${esc(getTranslation("ar", "searchHubTitleCars"))}</a></li>`,
    `<li><a href="/properties/for-rent">${esc(getTranslation("ar", "searchHubTitleProperties"))}</a></li></ul>`,
    `</article>`,
  ].join("");
}

/**
 * The site's own link block, written into the raw HTML of every page.
 *
 * A crawler that does not run JavaScript saw almost no internal links: the
 * homepage listed the city pages, a city page listed three noindexed demo cars,
 * `/city/deroua` and `/blog` listed nothing at all, and the route pages, the blog
 * posts and `/become-partner/car-rental` were reachable only through the sitemap.
 * The rendered app has a footer; the bytes a crawler reads did not.
 *
 * The lists are the ones the sitemaps already use, so a page cannot be in one and
 * missing from the other: `CITY_SITEMAP_SLUGS`, the route pages in their three
 * locales, the blog index and its posts, and the static marketing pages.
 */
/**
 * The five social profiles as real anchors, in the prerendered body.
 *
 * They are `rel="me"` links: the link-side half of "these accounts are this
 * organisation", which the Organization node's `sameAs` states in structured
 * data. Injected here rather than only in the React footer because a crawler
 * reads this HTML before hydration.
 */
export function renderSocialLinks(): string {
  const esc = escapeHtml;
  const items = ORGANIZATION_SOCIAL_PROFILES.map(
    (profile) => `<li><a href="${esc(profile.url)}" rel="me noopener" target="_blank">${esc(profile.network)}</a></li>`,
  ).join("");
  return `<nav aria-label="ALTUSplace on social platforms"><h2>ALTUSplace على الشبكات الاجتماعية</h2><ul>${items}</ul></nav>`;
}

export function renderSiteLinks(language: "ar" | "fr" | "en" = "ar"): string {
  const esc = escapeHtml;
  const cityLinks = CITY_SITEMAP_SLUGS.map((slug) => {
    const label = cityFromSlug(slug) ?? slug;
    return `<li><a href="/city/${esc(slug)}">${esc(`كراء في ${label}`)}</a></li>`;
  }).join("");
  const routeLinks = ROUTE_PAGES.flatMap((page) =>
    ROUTE_LOCALES.map((locale) => {
      const path = routePathFor(page.slug, locale);
      const { origin, destination } = page.labels[locale];
      // No hreflang on the anchor: the language relationship belongs in the
      // head alternates, and a body attribute here read as a second, conflicting
      // declaration to anything scanning the document.
      return `<li><a href="${esc(path)}">${esc(`${origin} — ${destination}`)}</a></li>`;
    }),
  ).join("");
  // The blog links follow the page's language. Every page used to carry the
  // Arabic index and the Arabic article paths, so the raw HTML of `/fr/blog`
  // sent a crawler to the Arabic site even after the page itself was French.
  const postLinks = BLOG_POSTS.map((post) => {
    const title = blogPostCopyFor(post.slug, language)?.title ?? post.slug;
    return `<li><a href="${esc(localizedBlogPath(post.path, language))}">${esc(title)}</a></li>`;
  }).join("");
  const blogHeading = language === "ar" ? "المدونة" : "Blog";

  return [
    `<nav aria-label="خريطة الموقع">`,
    `<section><h2>المدن</h2><ul>${cityLinks}</ul></section>`,
    `<section><h2>الطرق بين المدن</h2><ul>${routeLinks}</ul></section>`,
    `<section><h2>${esc(blogHeading)}</h2><ul><li><a href="${esc(blogIndexPath(language))}">${esc(blogHeading)}</a></li>${postLinks}</ul></section>`,
    `<section><h2>صفحات أخرى</h2><ul>`,
    `<li><a href="/search?type=car">كراء السيارات</a></li>`,
    `<li><a href="/properties/for-rent">شقق وفلل للكراء</a></li>`,
    `<li><a href="/become-partner/car-rental">سجّل وكالتك</a></li>`,
    `<li><a href="/about">عن ALTUSplace</a></li>`,
    `<li><a href="/faq">الأسئلة الشائعة</a></li>`,
    `</ul></section>`,
    `</nav>`,
  ].join("");
}

/** Cities that have at least one visible listing, split by category. */
async function citiesWithStock(): Promise<{ cars: Set<string>; properties: Set<string> }> {
  const [cars, properties] = await Promise.all([visibleListings("car"), visibleListings("property")]);
  const slugsOf = (rows: VisibleListingRow[]) => {
    const out = new Set<string>();
    for (const row of rows) {
      const slug = slugForCity(row.city ?? "");
      if (slug) out.add(slug);
    }
    return out;
  };
  return { cars: slugsOf(cars), properties: slugsOf(properties) };
}

/**
 * Sibling cities that actually have stock, plus the two category pages.
 *
 * A city page used to spend its outgoing links on demo cars that answer noindex.
 * These links go to pages that can use them: the car landing page, that city's
 * property page when it has properties, and the cities that have something live.
 */
export function renderSiblingCities(
  currentSlug: string,
  hasProperties: boolean,
  stock: { cars: Set<string>; properties: Set<string> },
): string {
  const esc = escapeHtml;
  const siblings = CITY_SITEMAP_SLUGS.filter(
    (slug) => slug !== currentSlug && (stock.cars.has(slug) || stock.properties.has(slug)),
  );
  const siblingLinks = siblings
    .map((slug) => `<li><a href="/city/${esc(slug)}">${esc(cityFromSlug(slug) ?? slug)}</a></li>`)
    .join("");
  return [
    // No siblings, no heading: an empty list under a heading is noise for a
    // reader and a dead end for a crawler.
    siblingLinks ? `<section><h2>مدن أخرى فيها عروض</h2><ul>${siblingLinks}</ul></section>` : "",
    `<section><h2>شوف كذلك</h2><ul>`,
    `<li><a href="/search?type=car">كل السيارات المتاحة</a></li>`,
    hasProperties
      ? `<li><a href="/properties/for-rent/${esc(currentSlug)}">العقارات في هذه المدينة</a></li>`
      : `<li><a href="/properties/for-rent">شقق وفلل للكراء في المغرب</a></li>`,
    `</ul></section>`,
  ].join("");
}

/** The one share card the site serves; its size and type are known. */
const SITE_CARD_PATH = "/images/og-default.png";

export function applyPrerenderMetadata(template: string, metadata: RouteMetadata): string {
  const tags = [
    `<title>${escapeHtml(metadata.title)}</title>`,
    `<meta name="description" content="${escapeHtml(metadata.description)}">`,
    `<meta name="robots" content="${escapeHtml(metadata.robots)}">`,
    `<link rel="canonical" href="${escapeHtml(metadata.canonical)}">`,
    ...(metadata.alternates && metadata.alternates.length > 0
      ? metadata.alternates.map(
          (alternate) =>
            `<link rel="alternate" hreflang="${escapeHtml(alternate.hreflang)}" href="${escapeHtml(alternate.href)}">`,
        )
      : [`<link rel="alternate" hreflang="x-default" href="${escapeHtml(metadata.canonical)}">`]),
    `<meta property="og:type" content="${escapeHtml(metadata.type)}">`,
    `<meta property="og:site_name" content="ALTUSplace">`,
    `<meta property="og:title" content="${escapeHtml(metadata.title)}">`,
    `<meta property="og:description" content="${escapeHtml(metadata.description)}">`,
    `<meta property="og:image" content="${escapeHtml(metadata.image)}">`,
    // The shell's own og:image:* tags are stripped above, and most pages share
    // the site card, so the card's size and type have to be written back. They
    // are declared only for that card: a listing shares its own photo, and
    // claiming 1200x630 PNG for an arbitrary gallery image would be a lie.
    ...(metadata.image.endsWith(SITE_CARD_PATH)
      ? [
          `<meta property="og:image:width" content="1200">`,
          `<meta property="og:image:height" content="630">`,
          `<meta property="og:image:type" content="image/png">`,
        ]
      : []),
    `<meta property="og:image:alt" content="${escapeHtml(metadata.title)}">`,
    `<meta property="og:url" content="${escapeHtml(metadata.canonical)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(metadata.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(metadata.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(metadata.image)}">`,
    metadata.jsonLd
      ? `<script type="application/ld+json">${JSON.stringify(metadata.jsonLd).replace(/</g, "\\u003c")}</script>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  // Every route-level head tag is removed before the route's own are written,
  // social tags included. The template is the home shell, so a page that only
  // stripped title/description/canonical kept the HOME page's og:title, og:url
  // and description in front of its own — and a crawler takes the first. Measured
  // on /properties/for-rent served to a Googlebot user agent: two complete sets,
  // the home page's first, still promising what the home page promised.
  const stripped = template
    .replace(/<title[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(/<meta\s+name="description"[^>]*>/gi, "")
    .replace(/<meta\s+name="robots"[^>]*>/gi, "")
    .replace(/<link\s+rel="(?:canonical|alternate)"[^>]*>/gi, "")
    .replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, "")
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>/gi, "");

  const withLang =
    metadata.lang && metadata.dir
      ? stripped.replace(
          /<html[^>]*>/i,
          `<html lang="${escapeHtml(metadata.lang)}" dir="${escapeHtml(metadata.dir)}">`,
        )
      : stripped;

  const withHead = withLang.replace("</head>", `${tags}</head>`);
  // The site's own links, in the raw HTML, on every page that is a real document.
  // A 404 has nothing to navigate to and must not gain a sitemap-shaped block.
  const siteLinks = metadata.notFound
    ? ""
    : `${renderSiteLinks((metadata.lang as "ar" | "fr" | "en" | undefined) ?? "ar")}${renderSocialLinks()}`;
  return setRootContent(withHead, `${metadata.bodyHtml ?? ""}${siteLinks}`);
}

/**
 * Puts a page's own body inside `#root`, and empties the root when it has none.
 *
 * The template is `dist/public/index.html`, and since the home page got a body
 * that file carries it inside `#root`. Matching an *empty* `<div id="root"></div>`
 * therefore stopped working the moment the home body shipped, and every page
 * without a body of its own served the home page's words to a crawler — measured
 * on 2026-12-19: `/about` returned the home page's 450 characters. The root is
 * now replaced by position, not by emptiness, and an empty `bodyHtml` clears it.
 */
const ROOT_CONTENT = /<div id="root">[\s\S]*<\/div>(\s*<script)/;

function setRootContent(html: string, content: string): string {
  if (ROOT_CONTENT.test(html)) {
    return html.replace(ROOT_CONTENT, (_match, tail: string) => `<div id="root">${content}</div>${tail}`);
  }
  // A template with no script tag after the root: fall back to the first
  // closing div, which is the root's own.
  return html.replace(/<div id="root">[\s\S]*?<\/div>/, `<div id="root">${content}</div>`);
}

/**
 * Render the SPA shell for `url`, returning the HTML plus the HTTP status the
 * document merits (404 for undeclared/not-found URLs, 200 otherwise). Both
 * `serveStatic`/Vite fallbacks and the `/api/prerender` edge target use this so
 * crawlers and real users see the same status for the same URL.
 */
export async function renderSpaDocument(
  template: string,
  url: string,
  origin: string = SEO_SITE_URL,
  search: string = ""
): Promise<RenderedSpaDocument> {
  const metadata = await resolveRouteMetadata(url, origin, search);
  return {
    html: applyPrerenderMetadata(template, metadata),
    status: metadata.notFound ? 404 : 200,
    metadata,
  };
}

/** Prerender target used by tests that only need the enriched HTML. */
export async function injectPrerenderMetadata(
  template: string,
  url: string,
  origin: string = SEO_SITE_URL
): Promise<string> {
  return (await renderSpaDocument(template, url, origin)).html;
}
