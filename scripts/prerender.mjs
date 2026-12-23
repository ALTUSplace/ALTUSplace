/**
 * Build-time static prerenderer (runs after `vite build`).
 *
 * Writes a static HTML shell per marketing route into
 * `dist/public/<route>/index.html` (the home route overwrites
 * `dist/public/index.html`). Each shell keeps the exact SPA assets from the
 * built `index.html` so the client hydrates the same routes normally — but its
 * <head> is fully static and localized (Arabic default), so crawlers that do
 * not execute JavaScript see real metadata:
 *
 *   - <title>, meta description, canonical + x-default alternate, robots
 *   - Open Graph (og:title, og:description, og:image, og:type, og:url, …)
 *   - Twitter card tags
 *   - JSON-LD: WebSite on `/`, LocalBusiness per city page
 *
 * The inline anti-FOUC theme script and its surrounding CSS are preserved
 * byte-for-byte so the CSP sha256 guard (`scripts/verify-inline-script-hash.mjs`)
 * still passes. Only head metadata tags are swapped.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { transformSync } from "esbuild";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
// The route copy and its renderer, loaded straight from the shared TypeScript
// module the client and the runtime prerenderer use. Node strips the types, so
// there is no second copy of this text and no build step in between. The module
// imports nothing itself, which is what makes this work.
import {
  ROUTE_LOCALES,
  ROUTE_PAGES,
  renderRouteBody,
  routeAlternates,
  routeCopyFor,
  routePathFor,
} from "../shared/routes/routePages.ts";
// The three marketing routes' title and description, from the one module the
// client pages and the runtime prerenderer read too. No copy of them here.
import { SITE_ROUTE_COPY } from "../shared/siteRouteCopy.ts";
import { formatTitle } from "../shared/pageTitle.ts";
// The long-term rental page's words and URLs, from the module the client page
// and the runtime prerenderer read too. Like the two above it, it imports
// nothing itself, which is what lets Node load it directly.
import {
  LONG_TERM_RENTAL_COPY,
  LONG_TERM_RENTAL_LOCALES,
  longTermRentalAlternates,
  longTermRentalPath,
} from "../shared/longTermRental.ts";

const ROOT = resolve(import.meta.dirname, "..");
const PUBLIC_DIR = resolve(ROOT, "dist", "public");
const TEMPLATE_PATH = resolve(PUBLIC_DIR, "index.html");

function readEnvFile(name) {
  try {
    return readFileSync(resolve(ROOT, name), "utf8");
  } catch {
    return "";
  }
}

/** Resolves VITE_SITE_URL the same way client/src/lib/seo.ts does. */
function resolveSiteUrl() {
  if (process.env.VITE_SITE_URL) return process.env.VITE_SITE_URL.replace(/\/+$/, "");
  const combined = [".env", ".env.local", ".env.production.local"].map(readEnvFile).join("\n");
  const match = combined.match(/^VITE_SITE_URL=(.*)$/m);
  const raw = match ? match[1].trim().replace(/^["']|["']$/g, "") : "https://altusplace.vercel.app";
  return raw.replace(/\/+$/, "") || "https://altusplace.vercel.app";
}

const SITE_URL = resolveSiteUrl();
const LOGO_URL = `${SITE_URL}/images/logo.png`;
/**
 * The 1200x630 social card written by scripts/generate-og-image.mjs. LOGO_URL
 * stays the schema.org logo and the LocalBusiness image; logo.png is a
 * 1000x558 canvas that is 94.7% transparent padding around a small portrait
 * lockup, so it previews as a near-empty box.
 */
const OG_IMAGE_URL = `${SITE_URL}/images/og-default.png`;

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
  );
}

/**
 * Per-city copy, shared with the app: the same JSON `client/src/data/cityPageCopy.ts`
 * imports. This script is the renderer that actually serves `/city/<slug>` in
 * production, so the copy has to be written here as well as rendered by React —
 * the runtime renderer in `server/_core/prerender.ts` only answers the edge
 * crawler path, and a change to one of the two proves nothing about the other.
 */
const CITY_COPY = JSON.parse(readFileSync(resolve(ROOT, "client", "src", "data", "cityPageCopy.json"), "utf8"));
// The blog copy lives in a TypeScript module so the server bundle never has to
// resolve a JSON import. This script cannot import TypeScript, so it strips the
// types with esbuild (already a build dependency) and imports the result. Same
// file, same words, one source.
const TRANSLATIONS_TS_SOURCE = readFileSync(resolve(ROOT, "shared", "translations.ts"), "utf8");
const TRANSLATIONS_JS = transformSync(TRANSLATIONS_TS_SOURCE, { loader: "ts", format: "esm" }).code;
const { getTranslation } = await import(
  `data:text/javascript;base64,${Buffer.from(TRANSLATIONS_JS, "utf8").toString("base64")}`
);

const LEGAL_PENDING_JS = transformSync(
  readFileSync(resolve(ROOT, "shared", "legalPending.ts"), "utf8"),
  { loader: "ts", format: "esm" },
).code;
const { LEGAL_PENDING_TOKEN, LEGAL_STRAY_TOKEN, legalPendingNotice } = await import(
  `data:text/javascript;base64,${Buffer.from(LEGAL_PENDING_JS, "utf8").toString("base64")}`
);

// The partner pages' copy, from the two modules the pages themselves import.
const PARTNER_MODULES = await Promise.all(
  ["client/src/lib/partnerWithUsCopy.ts", "client/src/lib/partnerApplyCopy.ts"].map(async (relative) => {
    const code = transformSync(readFileSync(resolve(ROOT, relative), "utf8"), { loader: "ts", format: "esm" }).code;
    return import(`data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`);
  }),
);
const { partnerWithUsCopy } = PARTNER_MODULES[0];
const { partnerApplyCopy } = PARTNER_MODULES[1];

/** The partner pages, rendered from those modules. */
function renderPartnerWithUsBody() {
  const copy = partnerWithUsCopy("ar");
  const list = (items) => `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  const paths = copy.paths
    .map(
      (path) =>
        `<h2>${escapeHtml(path.title)}</h2><p>${escapeHtml(path.subtitle)}</p>${list(path.points)}<p><a href="/become-partner">${escapeHtml(path.cta)}</a></p>`,
    )
    .join("");
  return [
    `<article><h1>${escapeHtml(copy.h1Line1)} ${escapeHtml(copy.h1Line2)}</h1><p>${escapeHtml(copy.intro)}</p>`,
    list(copy.chips),
    `<h2>${escapeHtml(copy.beforeAfterTitle)}</h2>`,
    `<h3>${escapeHtml(copy.beforeTitle)}</h3>${list(copy.before)}`,
    `<h3>${escapeHtml(copy.afterTitle)}</h3>${list(copy.after)}`,
    `<p>${escapeHtml(copy.feeLine)}</p>`,
    paths,
    `<p>${escapeHtml(copy.existingAgency)} <a href="/partner-login">${escapeHtml(copy.existingAgencyCta)}</a></p>`,
    `</article>`,
  ].join("");
}

function renderPartnerApplyBody(kind) {
  const copy = partnerApplyCopy("ar");
  const title = kind === "car" ? copy.seoTitleCar : copy.seoTitleProperty;
  return [
    `<article><h1>${escapeHtml(title)}</h1>`,
    `<h2>${escapeHtml(copy.introTitle)}</h2><p>${escapeHtml(copy.introBody)}</p>`,
    `<h2>${escapeHtml(copy.agencySection)}</h2><p>${escapeHtml(copy.requiredHint)}</p>`,
    `<h2>${escapeHtml(copy.fleetSection)}</h2><p>${escapeHtml(copy.fleetHint)}</p>`,
    `</article>`,
  ].join("");
}

const CITY_SLUGS_JS = transformSync(readFileSync(resolve(ROOT, "shared", "citySlugs.ts"), "utf8"), {
  loader: "ts",
  format: "esm",
}).code;
const { cityCopySlugFor } = await import(
  `data:text/javascript;base64,${Buffer.from(CITY_SLUGS_JS, "utf8").toString("base64")}`
);

const BLOG_TS_SOURCE = readFileSync(resolve(ROOT, "shared", "blogCopy.ts"), "utf8");
const BLOG_TS_JS = transformSync(BLOG_TS_SOURCE, { loader: "ts", format: "esm" }).code;
const { ORGANIZATION_ALTERNATE_NAMES, ORGANIZATION_CONTACT_EMAIL, ORGANIZATION_SOCIAL_PROFILES } =
  await import(pathToFileURL(resolve(import.meta.dirname, "..", "shared", "organization.ts")).href);
const BLOG = await import(
  `data:text/javascript;base64,${Buffer.from(BLOG_TS_JS, "utf8").toString("base64")}`
);

/**
 * /about and /contact, from the modules the pages themselves import.
 *
 * Both pages had a body in the runtime renderer (`server/_core/prerender.ts`)
 * and none in the static shell. A crawler whose user-agent the edge middleware
 * matches gets the runtime body, so Google already saw these pages; the static
 * file is what any other client receives, and there it was a title over an
 * empty `#root` - the same defect the legal and blog pages had, in the one
 * place nobody looked: the build script.
 */
const STATIC_PAGE_MODULES = await Promise.all(
  ["shared/aboutCopy.ts", "client/src/lib/contactCopy.ts"].map(async (relative) => {
    const code = transformSync(readFileSync(resolve(ROOT, relative), "utf8"), { loader: "ts", format: "esm" }).code;
    return import(`data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`);
  }),
);
const ABOUT_COPY_MODULE = STATIC_PAGE_MODULES[0];
const CONTACT_COPY_MODULE = STATIC_PAGE_MODULES[1];

function renderAboutBody() {
  const copy = ABOUT_COPY_MODULE.aboutCopy("ar");
  const cards = copy.cards
    .map((card) => `<h2>${escapeHtml(card.title)}</h2><p>${escapeHtml(card.body)}</p>`)
    .join("");
  return `<article><p>${escapeHtml(copy.kicker)}</p><h1>${escapeHtml(copy.heading)}</h1><p>${escapeHtml(copy.intro)}</p>${cards}</article>`;
}

function renderContactBody() {
  const copy = CONTACT_COPY_MODULE.contactCopy("ar");
  return [
    `<article><h1>${escapeHtml(copy.heading)}</h1><p>${escapeHtml(copy.intro)}</p>`,
    `<h2>${escapeHtml(copy.emailLabel)}</h2><p>${escapeHtml(copy.emailCta)}</p>`,
    `<h2>${escapeHtml(copy.formLead)}</h2><p>${escapeHtml(copy.formCta)}</p>`,
    `</article>`,
  ].join("");
}

/** The prerendered city marketing pages, Arabic-default copy. */
const CITIES = [
  { slug: "casablanca", ar: "الدار البيضاء" },
  { slug: "marrakech", ar: "مراكش" },
  { slug: "agadir", ar: "أغادير" },
  { slug: "rabat", ar: "الرباط" },
  // The copy file spells this one `tanger`, the site spells the page `tangier`.
  { slug: "tangier", ar: "طنجة" },
  { slug: "fes", ar: "فاس" },
  // Batch 1 wrote copy for these three and no shell was ever written for them,
  // so they served the generic SPA shell with the site-wide title.
  { slug: "deroua", ar: "الدروة" },
  { slug: "nouaceur", ar: "النواصر" },
  { slug: "berrechid", ar: "برشيد" },
];

/**
 * FAQPage structured data for `/faq`, derived from `legal/faq.md` — the same
 * file the page renders — so the crawler-visible questions cannot drift from
 * the visible ones. Arabic is the default locale of the static shell.
 */
function faqJsonLd() {
  let markdown = "";
  try {
    markdown = readFileSync(resolve(ROOT, "legal", "faq.md"), "utf8");
  } catch {
    return null;
  }
  const blocks = markdown.split(/<!--\s*lang:(\w+)\s*-->/);
  let body = "";
  for (let i = 1; i < blocks.length; i += 2) {
    if (blocks[i] === "ar") body = blocks[i + 1] ?? "";
  }
  if (!body) return null;
  const mainEntity = body
    .split(/^##\s+/m)
    .slice(1)
    .map((section) => {
      const [heading, ...rest] = section.split("\n");
      return {
        "@type": "Question",
        name: heading.trim(),
        acceptedAnswer: {
          "@type": "Answer",
          text: rest.join(" ").replace(/\s+/g, " ").trim(),
        },
      };
    })
    .filter((entry) => entry.name && entry.acceptedAnswer.text);
  if (mainEntity.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: "ar-MA",
    url: `${SITE_URL}/faq`,
    mainEntity,
  };
}

/**
 * The five social profiles as real anchors in the prerendered body.
 *
 * A crawler reads this HTML before hydration, so the React footer alone would not
 * put these links in front of it. `rel="me"` states that the accounts belong to
 * this organisation, the same claim the Organization node makes with `sameAs`.
 */
/** The Organization node, on every page: sameAs, alternate names, contact address. */
function organizationJsonLd() {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "ALTUSplace",
    alternateName: [...ORGANIZATION_ALTERNATE_NAMES],
    url: `${SITE_URL}/`,
    logo: LOGO_URL,
    areaServed: { "@type": "Country", name: "Morocco" },
    knowsLanguage: ["ar", "fr", "en"],
    sameAs: ORGANIZATION_SOCIAL_PROFILES.map((profile) => profile.url),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: ORGANIZATION_CONTACT_EMAIL,
      availableLanguage: ["ar", "fr", "en"],
    },
  };
}

/** A page's JSON-LD with the Organization node present, once. */
function withOrganizationNode(jsonLd) {
  const graph = jsonLd["@graph"];
  if (!Array.isArray(graph)) {
    return { "@context": "https://schema.org", "@graph": [organizationJsonLd(), jsonLd] };
  }
  const hasOrganization = graph.some((node) => node && node["@type"] === "Organization");
  return hasOrganization ? jsonLd : { ...jsonLd, "@graph": [organizationJsonLd(), ...graph] };
}

function renderSocialLinksHtml() {
  const items = ORGANIZATION_SOCIAL_PROFILES.map(
    (profile) => `<li><a href="${escapeHtml(profile.url)}" rel="me noopener" target="_blank">${escapeHtml(profile.network)}</a></li>`,
  ).join("");
  return `<nav aria-label="ALTUSplace on social platforms"><h2>ALTUSplace على الشبكات الاجتماعية</h2><ul>${items}</ul></nav>`;
}

function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "ALTUSplace",
        inLanguage: "ar-MA",
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
      organizationJsonLd(),
    ],
  };
}

/**
 * The city's own copy as plain semantic HTML, for the prerendered body.
 *
 * This is the file Google actually reads for `/city/<slug>`: the shell used to
 * ship `<div id="root"></div>`, so all 76 city URLs looked like one page.
 */
export function renderCityBody(block) {
  const sections = block.sections
    .map((section) => `<h2>${escapeHtml(section.h)}</h2><p>${escapeHtml(section.p)}</p>`)
    .join("");
  const faq = block.faq
    .map((entry) => `<h3>${escapeHtml(entry.q)}</h3><p>${escapeHtml(entry.a)}</p>`)
    .join("");
  return `<article><h1>${escapeHtml(block.title)}</h1><p>${escapeHtml(block.intro)}</p>${sections}<section><h2>FAQ</h2>${faq}</section></article>`;
}

/** One route's finished shell: head tags plus, when it has copy, the body. */
export function buildRouteShell(template, route) {
  // The file is what a browser receives before React runs, so it has to declare
  // the language of the URL it is served at: a French shell that says lang="ar"
  // is a French page announced as Arabic until hydration.
  const localized = route.lang
    ? template.replace(
        /<html[^>]*>/i,
        `<html lang="${escapeHtml(route.lang)}" dir="${escapeHtml(route.dir ?? "ltr")}">`,
      )
    : template;
  const withHead = localized.replace("</head>", `${renderHead(route)}</head>`);
  if (!route.bodyHtml) return withHead;
  return withHead.replace(
    /<div id="root"><\/div>/,
    `<div id="root">${route.bodyHtml}${renderSocialLinksHtml()}</div>`,
  );
}

function cityJsonLd(city) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: `ALTUSplace — ${city.ar}`,
    url: `${SITE_URL}/city/${city.slug}`,
    image: LOGO_URL,
    description:
      city.description ??
      `كراء السيارات والعقارات في ${city.ar} مع ALTUSplace: وكالات محلية، أسعار واضحة، وحجز سهل عبر الإنترنت.`,
    address: { "@type": "PostalAddress", addressLocality: city.locality ?? city.ar, addressCountry: "MA" },
    areaServed: { "@type": "City", name: city.locality ?? city.ar },
    priceRange: "MAD",
  };
}

/**
 * Structured data for the /properties/for-rent hub. Declared as a
 * `CollectionPage` with a nested breadcrumb (rather than a bare
 * `BreadcrumbList` like the city pages) because the hub is a real section of
 * the site, not a single city entity.
 */
function propertiesHubJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "شقق للكراء في المغرب",
    url: `${SITE_URL}/properties/for-rent`,
    inLanguage: "ar-MA",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#organization` },
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "شقق للكراء", item: `${SITE_URL}/properties/for-rent` },
      ],
    },
  };
}

/** Structured data for the agency-prep article (third post). */
/** Structured data for the foreign-licence article (fourth post). */
function foreignLicenceJsonLd() {
  const url = `${SITE_URL}/blog/permis-etranger-location-voiture-maroc`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "الرخصة الأجنبية وكراء السيارة فالمغرب",
    description:
      "المادة 2 من مدونة السير على الطرق (القانون 52.05): الرخصة الأجنبية السارية كتسمح بالسواقة حتى سنة، وشنو كتزيد الوكالة فوق القانون.",
    inLanguage: "ar-MA",
    datePublished: "2026-12-17",
    dateModified: "2026-12-18",
    author: { "@type": "Organization", name: "ALTUSplace", url: `${SITE_URL}/` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
  };
}

/** Structured data for the long-term lease article (fifth post). */
function longTermLeaseJsonLd() {
  const url = `${SITE_URL}/blog/location-longue-duree-maroc`;
  const copy = BLOG.blogPostCopyFor("location-longue-duree-maroc", "ar");
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: copy.heading,
    description: copy.description,
    inLanguage: "ar-MA",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    author: { "@type": "Organization", name: "ALTUSplace", url: `${SITE_URL}/` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
  };
}

/** Structured data for the no-deposit article (fifth post). */
function noDepositJsonLd() {
  const url = `${SITE_URL}/blog/location-voiture-sans-caution`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "كراء سيارة بلا ضمانة: كيفاش كتخدم الضمانة وشنو تسول",
    description:
      "الضمانة فكراء السيارة بالمغرب: شنو كيتم حبسه، امتى كتقدر الوكالة تنقصو ولا تسقطو، وشنو خاص يكون مكتوب فالعقد قبل ما تسيني.",
    inLanguage: "ar-MA",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    author: { "@type": "Organization", name: "ALTUSplace", url: `${SITE_URL}/` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
  };
}

function agencyPrepJsonLd() {
  const url = `${SITE_URL}/blog/preparer-agence-location-altusplace`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "شنو خاصك تحضر قبل ما تسجل وكالتك",
    description:
      "المعلومات اللي خاص الوكالة تحضرها قبل التسجيل: معلومات الوكالة، شروط كل سيارة، وأدوات لوحة الوكالة.",
    inLanguage: "ar-MA",
    datePublished: "2026-12-16",
    dateModified: "2026-12-16",
    author: { "@type": "Organization", name: "ALTUSplace", url: `${SITE_URL}/` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
  };
}

/** Structured data for the booking-steps article (second post). */
function bookingStepsJsonLd() {
  const url = `${SITE_URL}/blog/reserver-voiture-en-ligne-maroc`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "كيفاش كتحجز سيارة: الخطوات واحدة بواحدة",
    description:
      "خطوات الحجز فـ ALTUSplace: اختيار السيارة والتواريخ، الشروط، الوثائق، التأكيد، والضمان عند الوكالة.",
    inLanguage: "ar-MA",
    datePublished: "2026-12-15",
    dateModified: "2026-12-15",
    author: { "@type": "Organization", name: "ALTUSplace", url: `${SITE_URL}/` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
  };
}

/**
 * Structured data for the first blog article. A real `Article` (not a
 * `BlogPosting` stub) because the page has a body, a date and a publisher;
 * the author is the organization, since no individual byline is claimed.
 */
function articleJsonLd() {
  const url = `${SITE_URL}/blog/conditions-location-voiture-maroc`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "شنو تقرا فشروط الكراء قبل ما تحجز سيارة",
    description:
      "الضمان، الفرانشيز، الكيلومترات، الوقود، السن وسياسة الإلغاء: شنو كيعني كل بند فشروط كراء السيارة بالمغرب، وشنو خاصك تسول عليه قبل ما تحجز.",
    inLanguage: "ar-MA",
    datePublished: "2026-12-13",
    dateModified: "2026-12-13",
    author: { "@type": "Organization", name: "ALTUSplace", url: `${SITE_URL}/` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
  };
}

/** Static + city routes in a stable order. `file` is relative to dist/public. */
const STATIC_ROUTES = [
  {
    path: "/",
    file: "index.html",
    title: withBrand(SITE_ROUTE_COPY.home.ar.title),
    description: SITE_ROUTE_COPY.home.ar.description,
    bodyHtml: renderHomeBody(),
    jsonLd: websiteJsonLd(),
  },
  {
    path: "/search",
    file: "search/index.html",
    title: withBrand(SITE_ROUTE_COPY.search.ar.title),
    description: SITE_ROUTE_COPY.search.ar.description,
  },
  {
    path: "/properties/for-rent",
    file: "properties/for-rent/index.html",
    title: withBrand(SITE_ROUTE_COPY.propertiesForRent.ar.title),
    description: SITE_ROUTE_COPY.propertiesForRent.ar.description,
    jsonLd: propertiesHubJsonLd(),
  },
  {
    path: "/privacy",
    file: "privacy/index.html",
    title: "سياسة الخصوصية | ALTUSplace",
    description: "كيفية جمع ومعالجة بياناتك الشخصية في ALTUSplace وحماية معلوماتك عند كراء السيارات والعقارات بالمغرب.",
  },
  {
    path: "/conditions-utilisation",
    file: "conditions-utilisation/index.html",
    title: "شروط الاستخدام | ALTUSplace",
    description: "شروط وقواعد استخدام منصة ALTUSplace لكراء السيارات والعقارات في المغرب: الحجز، الدفع، الإلغاء، الضمان المالي والتعويضات.",
    bodyHtml: renderLegalBody(legalDocSource("/conditions-utilisation")),
  },
  {
    path: "/politique-confidentialite",
    file: "politique-confidentialite/index.html",
    title: "سياسة الخصوصية | ALTUSplace",
    description: "كيفية جمع ومعالجة بياناتك الشخصية في ALTUSplace وحماية معلوماتك عند كراء السيارات والعقارات بالمغرب، وفق القانون رقم 09-08.",
    bodyHtml: renderLegalBody(legalDocSource("/politique-confidentialite")),
  },
  {
    path: "/mentions-legales",
    file: "mentions-legales/index.html",
    title: "الإعلان القانوني | ALTUSplace",
    description: "المعلومات القانونية لمنصة ALTUSplace: الناشر، النشاط، الاستضافة، الملكية الفكرية والقانون المغربي المطبق.",
    bodyHtml: renderLegalBody(legalDocSource("/mentions-legales")),
  },
  {
    path: "/faq",
    file: "faq/index.html",
    title: "الأسئلة الشائعة | ALTUSplace",
    description: "أجوبة عن شروط الكراء، تأكيد الحجز، الوكالات الشريكة والتواصل مع الدعم فـ ALTUSplace.",
    bodyHtml: renderLegalBody(legalDocSource("/faq")),
    jsonLd: faqJsonLd(),
  },
  {
    path: "/become-partner",
    file: "become-partner/index.html",
    title: withBrand(partnerWithUsCopy("ar").seoTitle),
    description: partnerWithUsCopy("ar").seoDescription,
    bodyHtml: renderPartnerWithUsBody(),
  },
  {
    path: "/become-partner/car-rental",
    file: "become-partner/car-rental/index.html",
    title: withBrand(partnerApplyCopy("ar").seoTitleCar),
    description: partnerApplyCopy("ar").seoDescription,
    bodyHtml: renderPartnerApplyBody("car"),
  },
  {
    path: "/become-partner/real-estate",
    file: "become-partner/real-estate/index.html",
    title: withBrand(partnerApplyCopy("ar").seoTitleProperty),
    description: partnerApplyCopy("ar").seoDescription,
    bodyHtml: renderPartnerApplyBody("property"),
  },
  {
    path: "/contact",
    file: "contact/index.html",
    title: "اتصل بنا | ALTUSplace",
    description: "كيفاش تتواصل مع ALTUSplace: البريد الإلكتروني للدعم ونموذج الدعم من حسابك.",
    bodyHtml: renderContactBody(),
  },
  {
    path: "/refunds-cancellations",
    file: "refunds-cancellations/index.html",
    title: "سياسة الإلغاء والاسترداد | ALTUSplace",
    description: "يظهر مبلغ تأكيد الحجز باعتباره رسوماً للخدمة التقنية والربط. قبل الدفع، يجب على الزبون مراجعة شروط الإلغاء الخاصة بالحجز.",
  },
  {
    path: "/blog",
    file: "blog/index.html",
    title: withBrand(BLOG.blogIndexCopyFor("ar").title),
    description: BLOG.blogIndexCopyFor("ar").description,
    bodyHtml: renderBlogIndexBody(BLOG.blogIndexCopyFor("ar")),
  },
  {
    path: "/blog/conditions-location-voiture-maroc",
    file: "blog/conditions-location-voiture-maroc/index.html",
    title: withBrand(BLOG.blogPostCopyFor("conditions-location-voiture-maroc", "ar").title),
    description: BLOG.blogPostCopyFor("conditions-location-voiture-maroc", "ar").description,
    bodyHtml: renderBlogBody(BLOG.blogPostCopyFor("conditions-location-voiture-maroc", "ar")),
    jsonLd: articleJsonLd(),
  },
  {
    path: "/blog/reserver-voiture-en-ligne-maroc",
    file: "blog/reserver-voiture-en-ligne-maroc/index.html",
    title: withBrand(BLOG.blogPostCopyFor("reserver-voiture-en-ligne-maroc", "ar").title),
    description: BLOG.blogPostCopyFor("reserver-voiture-en-ligne-maroc", "ar").description,
    bodyHtml: renderBlogBody(BLOG.blogPostCopyFor("reserver-voiture-en-ligne-maroc", "ar")),
    jsonLd: bookingStepsJsonLd(),
  },
  {
    path: "/blog/permis-etranger-location-voiture-maroc",
    file: "blog/permis-etranger-location-voiture-maroc/index.html",
    title: withBrand(BLOG.blogPostCopyFor("permis-etranger-location-voiture-maroc", "ar").title),
    description: BLOG.blogPostCopyFor("permis-etranger-location-voiture-maroc", "ar").description,
    bodyHtml: renderBlogBody(BLOG.blogPostCopyFor("permis-etranger-location-voiture-maroc", "ar")),
    jsonLd: foreignLicenceJsonLd(),
  },
  {
    path: "/blog/location-longue-duree-maroc",
    file: "blog/location-longue-duree-maroc/index.html",
    title: withBrand(BLOG.blogPostCopyFor("location-longue-duree-maroc", "ar").title),
    description: BLOG.blogPostCopyFor("location-longue-duree-maroc", "ar").description,
    bodyHtml: renderBlogBody(BLOG.blogPostCopyFor("location-longue-duree-maroc", "ar")),
    jsonLd: longTermLeaseJsonLd(),
  },
  {
    path: "/blog/location-voiture-sans-caution",
    file: "blog/location-voiture-sans-caution/index.html",
    title: withBrand(BLOG.blogPostCopyFor("location-voiture-sans-caution", "ar").title),
    description: BLOG.blogPostCopyFor("location-voiture-sans-caution", "ar").description,
    bodyHtml: renderBlogBody(BLOG.blogPostCopyFor("location-voiture-sans-caution", "ar")),
    jsonLd: noDepositJsonLd(),
  },
  {
    path: "/blog/preparer-agence-location-altusplace",
    file: "blog/preparer-agence-location-altusplace/index.html",
    title: withBrand(BLOG.blogPostCopyFor("preparer-agence-location-altusplace", "ar").title),
    description: BLOG.blogPostCopyFor("preparer-agence-location-altusplace", "ar").description,
    bodyHtml: renderBlogBody(BLOG.blogPostCopyFor("preparer-agence-location-altusplace", "ar")),
    jsonLd: agencyPrepJsonLd(),
  },
  {
    // A browser used to get the homepage title on /about because no shell
    // existed for it; the crawler path already served this page's own title and
    // description, and they are copied from there character for character.
    path: "/about",
    file: "about/index.html",
    title: "عن ALTUSplace: منصة كراء السيارات والعقارات في المغرب",
    description:
      "ALTUSplace كتجمع وكالات كراء السيارات والعقارات في المغرب في مكان واحد: أسعار واضحة، وكالات محلية، وتواصل مباشر بلا عمولة.",
    bodyHtml: renderAboutBody(),
  },
];

/**
 * Two hand-written car-rental landing pages that used to be published under
 * `/locations/`. They now live under `/city/` so the client router and the
 * sitemap's `BESPOKE_LOCATION_PAGES` (shared/sitemap.ts) agree, and so each
 * gets a fully static, crawlable <head> instead of the generic `/city/:slug`
 * shell (which renders the unknown-city hub with a noindex).
 */
const BESPOKE_CITY_ROUTES = [
  {
    path: "/city/marrakech-car-rental",
    file: "city/marrakech-car-rental/index.html",
    // The copy file writes this page. A title written here as well is how the
    // static file and the runtime response ended up disagreeing about it.
    title: CITY_COPY["marrakech-car-rental"].ar.title,
    description: CITY_COPY["marrakech-car-rental"].ar.description ?? CITY_COPY["marrakech-car-rental"].ar.intro,
    bodyHtml: renderCityBody(CITY_COPY["marrakech-car-rental"].ar),
    jsonLd: cityJsonLd({
      slug: "marrakech-car-rental",
      ar: "مراكش",
      description: "كراء السيارات في مراكش مع ALTUSplace: وكالات محلية، أسعار واضحة، وحجز سهل عبر الإنترنت.",
    }),
  },
  {
    path: "/city/mohammed-v-airport-car-rental",
    file: "city/mohammed-v-airport-car-rental/index.html",
    title: CITY_COPY["mohammed-v-airport-car-rental"].ar.title,
    description: CITY_COPY["mohammed-v-airport-car-rental"].ar.description ?? CITY_COPY["mohammed-v-airport-car-rental"].ar.intro,
    bodyHtml: renderCityBody(CITY_COPY["mohammed-v-airport-car-rental"].ar),
    jsonLd: cityJsonLd({
      slug: "mohammed-v-airport-car-rental",
      ar: "مطار محمد الخامس",
      locality: "الدار البيضاء",
      description: "كراء السيارات عند الوصول إلى مطار محمد الخامس في الدار البيضاء مع شركاء ALTUSplace.",
    }),
  },
];

/**
 * The fifteen route landing pages, one file per language.
 *
 * `/route/*` had no shell, so a browser got the generic SPA shell until
 * hydration and a crawler got the head the edge renderer wrote and an empty
 * #root. The copy and the body come from the shared module, the same strings
 * the client page renders and the same renderer the edge path uses.
 */
/**
 * The long-term rental page for a crawler: the page's own sentences, in the
 * language of the URL. The form is not reproduced (a crawler cannot submit it);
 * what matters is what the page says happens next, and the sentence that keeps
 * it honest about price.
 */
function renderLongTermRentalBody(copy, locale) {
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
    );
  const steps = copy.howSteps.map((step) => `<li>${esc(step)}</li>`).join("");
  const fields = [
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

const LONG_TERM_RENTAL_ROUTES = LONG_TERM_RENTAL_LOCALES.map((locale) => {
  const copy = LONG_TERM_RENTAL_COPY[locale];
  const path = longTermRentalPath(locale);
  const alternates = longTermRentalAlternates();
  return {
    path,
    file: `${path.slice(1)}/index.html`,
    // Same rule as the runtime prerenderer and the page: the brand suffix is
    // appended once, so the crawler and the browser see one title, not two.
    title: formatTitle(copy.title),
    description: copy.description,
    lang: locale,
    dir: locale === "ar" ? "rtl" : "ltr",
    alternates,
    xDefault: alternates.find((alternate) => alternate.hreflang === "x-default")?.path,
    bodyHtml: renderLongTermRentalBody(copy, locale),
  };
});

const ROUTE_PAGE_ROUTES = ROUTE_PAGES.flatMap((page) =>
  ROUTE_LOCALES.map((locale) => {
    const copy = routeCopyFor(page, locale);
    // A language with no copy has no page: no shell, no sitemap entry, no
    // hreflang. The runtime renderer answers it as a 404.
    if (!copy) return null;
    const path = routePathFor(page.slug, locale);
    const alternates = routeAlternates(page.slug);
    return {
      path,
      file: `${path.slice(1)}/index.html`,
      title: copy.title,
      description: copy.description,
      lang: locale,
      dir: locale === "ar" ? "rtl" : "ltr",
      alternates,
      // x-default points at the Arabic page: a visitor with no matching
      // language lands on the site default, not on whichever URL this is.
      xDefault: alternates.find((alternate) => alternate.hreflang === "x-default")?.path,
      bodyHtml: renderRouteBody(page, locale),
    };
  }),
).filter(Boolean);

const ROUTES = [
  ...STATIC_ROUTES,
  ...BESPOKE_CITY_ROUTES,
  ...ROUTE_PAGE_ROUTES,
  ...LONG_TERM_RENTAL_ROUTES,
  ...CITIES.map((city) => {
    const copy = CITY_COPY[cityCopySlugFor(city.slug) ?? city.slug]?.ar;
    return {
    path: `/city/${city.slug}`,
    file: `city/${city.slug}/index.html`,
    title: copy ? `${copy.title} | ALTUSplace` : `كراء السيارات والعقارات في ${city.ar} | ALTUSplace`,
    description: copy
      ? copy.intro
      : `اكتشف سيارات وعقارات للكراء في ${city.ar} مع ALTUSplace: وكالات محلية، أسعار واضحة، وحجز سهل عبر الإنترنت.`,
    ...(copy ? { bodyHtml: renderCityBody(copy) } : {}),
    jsonLd: cityJsonLd(city),
    };
  }),
];

/** Open Graph locale for a page's language; the site is Moroccan in all three. */
const OG_LOCALE = { ar: "ar_MA", fr: "fr_MA", en: "en_MA" };


/**
 * The blog, written the same way the runtime renderer writes it.
 *
 * Both read `client/src/data/blogCopy.json`, which is the file the pages read,
 * so a crawler, a browser and the static file show one text.
 */
function withBrand(title) {
  const base = String(title ?? "").trim();
  const stripped = base.replace(/(?:\s*\|\s*ALTUSplace)+\s*$/, "").trim();
  return stripped ? `${stripped} | ALTUSplace` : base;
}

function renderBlogBody(copy) {
  const blocks = (copy.sections ?? copy.steps ?? copy.blocks ?? [])
    .map((block) => {
      const heading = block.heading ?? block.title ?? "";
      const items = block.items?.length
        ? `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
        : "";
      const ask = block.ask ? `<p>${escapeHtml(copy.askLabel ?? "")} ${escapeHtml(block.ask)}</p>` : "";
      return `<h2>${escapeHtml(heading)}</h2><p>${escapeHtml(block.body)}</p>${items}${ask}`;
    })
    .join("");
  const list = (title, items) =>
    items?.length
      ? `<h2>${escapeHtml(title ?? "")}</h2><ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
      : "";
  // An article that quotes a law has to hand the crawler the same link the page
  // shows, or the quote arrives without its source.
  const sources =
    copy.sources?.length && copy.sourcesTitle
      ? `<h2>${escapeHtml(copy.sourcesTitle)}</h2><ul>${copy.sources
          .map((source) => `<li><a href="${escapeHtml(source.href)}">${escapeHtml(source.label)}</a></li>`)
          .join("")}</ul>`
      : "";
  const disclaimer = copy.disclaimer ? `<p>${escapeHtml(copy.disclaimer)}</p>` : "";
  return [
    `<article><h1>${escapeHtml(copy.heading)}</h1><p>${escapeHtml(copy.intro)}</p>`,
    blocks,
    list(copy.checklistTitle, copy.checklist),
    list(copy.notesTitle, copy.notes),
    sources,
    disclaimer,
    `<h2>${escapeHtml(copy.ctaTitle)}</h2><p>${escapeHtml(copy.ctaBody)}</p></article>`,
  ].join("");
}

/**
 * The home page, written from the same dictionary the client renders from.
 *
 * It served a crawler an empty `#root` until 2026-12-19. Nothing here is new
 * copy: the headline, the description, the three ways in, the three trust
 * points and the city names are the page's own strings.
 */
/** The markdown legal documents, read from `legal/*.md` directly. */
function legalDocSource(path) {
  // Kept inside the function: `STATIC_ROUTES` is evaluated at module load, and a
  // `const` map declared after it would be in its temporal dead zone.
  const LEGAL_DOC_FILES = {
    "/faq": "legal/faq.md",
    "/conditions-utilisation": "legal/conditions-utilisation.md",
    "/politique-confidentialite": "legal/politique-confidentialite.md",
    "/mentions-legales": "legal/mentions-legales.md",
  };
  const source = readFileSync(resolve(ROOT, LEGAL_DOC_FILES[path]), "utf8");
  const parts = source.split(/<!--\s*lang:([a-z]{2})\s*-->/);
  for (let i = 1; i < parts.length; i += 2) {
    if (parts[i] === "ar") return parts[i + 1].trim();
  }
  throw new Error(`${path}: no Arabic section in ${LEGAL_DOC_FILES[path]}`);
}

/** The same markdown-to-HTML rule the runtime renderer applies. */
function renderLegalBody(source) {
  const inline = (text) =>
    escapeHtml(text).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const parts = [];
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) {
      parts.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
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
      parts.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return `<article>${parts.join("")}</article>`;
}

function renderHomeBody() {
  const t = (key) => getTranslation("ar", key);
  const ways = [
    { heading: "heroCatLuxuryCars", body: "browseCarsAvailable", href: "/search?type=car" },
    { heading: "heroCatFurnishedApts", body: "browsePropertiesAvailable", href: "/search?type=property" },
    { heading: "heroCatFamilyVillas", body: "browsePropertiesAvailable", href: "/search?type=property" },
  ]
    .map(
      (way) =>
        `<h2>${escapeHtml(t(way.heading))}</h2><p><a href="${way.href}">${escapeHtml(t(way.body))}</a></p>`,
    )
    .join("");
  const trust = ["trustTitle1", "trustTitle2", "trustTitle3"]
    .map((key) => `<h2>${escapeHtml(t(key))}</h2>`)
    .join("");
  const cities = CITIES.map(
    (city) => `<li><a href="/city/${city.slug}">${escapeHtml(city.ar)}</a></li>`,
  ).join("");
  return [
    `<article><h1>${escapeHtml(t("heroHeadline"))}</h1><p>${escapeHtml(t("heroDescription"))}</p>`,
    ways,
    trust,
    `<ul>${cities}</ul>`,
    `<p><a href="/search">${escapeHtml(t("heroSearchCta"))}</a></p></article>`,
  ].join("");
}

function renderBlogIndexBody(copy) {
  // Each card carries its article's URL: without the anchor the index handed a
  // crawler four headings and no way to reach a single post.
  const cards = copy.cards
    .map(
      (card) =>
        `<h2><a href="${escapeHtml(card.href)}">${escapeHtml(card.title)}</a></h2><p>${escapeHtml(card.body)}</p>`,
    )
    .join("");
  return `<article><h1>${escapeHtml(copy.h1)}</h1><p>${escapeHtml(copy.intro)}</p>${cards}<p>${escapeHtml(copy.note)}</p></article>`;
}

function link(rel, href, hreflang) {
  return `<link rel="${rel}"${hreflang ? ` hreflang="${hreflang}"` : ""} href="${escapeHtml(href)}">`;
}

function meta(name, content) {
  return `<meta name="${name}" content="${escapeHtml(content)}">`;
}

function og(property, content) {
  return `<meta property="${property}" content="${escapeHtml(content)}">`;
}

/**
 * `route.xDefault` and `route.alternates` are how a page with siblings says
 * which URL is the default. Without them x-default falls back to the canonical,
 * which is right for a single-language page and wrong for /fr/... — that URL
 * would declare itself the default in the static HTML while the client declares
 * the Arabic one. No route passes them yet; the route-page entries will.
 */
export function renderHead(route) {
  const canonical = `${SITE_URL}${route.path === "/" ? "/" : route.path}`;
  const xDefault = route.xDefault ? `${SITE_URL}${route.xDefault}` : canonical;
  const alternates = (route.alternates ?? [])
    .filter((alternate) => alternate.hreflang && alternate.hreflang !== "x-default")
    .map((alternate) => link("alternate", `${SITE_URL}${alternate.path}`, alternate.hreflang));
  const tags = [
    `<title>${escapeHtml(route.title)}</title>`,
    meta("description", route.description),
    meta("robots", "index, follow, max-image-preview:large"),
    link("canonical", canonical),
    link("alternate", xDefault, "x-default"),
    ...alternates,
    og("og:type", "website"),
    og("og:site_name", "ALTUSplace"),
    og("og:title", route.title),
    og("og:description", route.description),
    og("og:image", OG_IMAGE_URL),
    og("og:image:width", "1200"),
    og("og:image:height", "630"),
    // The card is a PNG. Without the type a crawler sniffs it and WhatsApp,
    // which refuses WebP, is the client that matters most here.
    og("og:image:type", "image/png"),
    // The title already ends with the brand, so prefixing it again read
    // "ALTUSplace — … | ALTUSplace" to a screen reader.
    og("og:image:alt", `ALTUSplace — ${route.title.replace(/\s*\|\s*ALTUSplace\s*$/, "")}`),
    og("og:url", canonical),
    og("og:locale", OG_LOCALE[route.lang] ?? OG_LOCALE.ar),
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(route.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(route.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(OG_IMAGE_URL)}">`,
    route.jsonLd
      ? `<script type="application/ld+json">${JSON.stringify(withOrganizationNode(route.jsonLd)).replace(/</g, "\\u003c")}</script>`
      : "",
  ].filter(Boolean);
  return tags.join("");
}

/** Removes every per-route head tag; everything else (fonts, theme script) survives. */
export function stripRouteHeadTemplate(template) {
  return template
    .replace(/<title[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(/<meta\s+name="description"[^>]*>/gi, "")
    .replace(/<meta\s+name="robots"[^>]*>/gi, "")
    .replace(/<link\s+rel="(?:canonical|alternate)"[^>]*>/gi, "")
    .replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, "")
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>/gi, "")
    .replace(/<meta\s+name="(?:geo\.[^"]*|keywords)"[^>]*>/gi, "")
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
}

function main() {
  const template = readFileSync(TEMPLATE_PATH, "utf8");
  const stripped = stripRouteHeadTemplate(template);

  for (const route of ROUTES) {
    const html = buildRouteShell(stripped, route);
    const output = resolve(PUBLIC_DIR, route.file);
    mkdirSync(resolve(output, ".."), { recursive: true });
    writeFileSync(output, html, "utf8");
    console.log(`[prerender] ${route.path} -> dist/public/${route.file}`);
  }
}

export const PRERENDER_ROUTES = ROUTES;

// Only build when this file is run, so a test can import the builders.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
