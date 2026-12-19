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
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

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

/** The prerendered city marketing pages, Arabic-default copy. */
const CITIES = [
  { slug: "casablanca", ar: "الدار البيضاء" },
  { slug: "marrakech", ar: "مراكش" },
  { slug: "agadir", ar: "أغادير" },
  { slug: "rabat", ar: "الرباط" },
  // The copy file spells this one `tanger`, the site spells the page `tangier`.
  { slug: "tangier", ar: "طنجة", copySlug: "tanger" },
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
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
        logo: LOGO_URL,
        areaServed: { "@type": "Country", name: "Morocco" },
        knowsLanguage: ["ar", "fr", "en"],
      },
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
  const withHead = template.replace("</head>", `${renderHead(route)}</head>`);
  if (!route.bodyHtml) return withHead;
  return withHead.replace(/<div id="root"><\/div>/, `<div id="root">${route.bodyHtml}</div>`);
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
    title: "كراء السيارات والعقارات في المغرب | ALTUSplace",
    description: "احجز سيارات وعقارات للكراء في المغرب بضمان المنصة ودفع آمن: أسعار واضحة ووكالات محلية موثوقة.",
    jsonLd: websiteJsonLd(),
  },
  {
    path: "/search",
    file: "search/index.html",
    title: "كراء السيارات والعقارات في المغرب | ALTUSplace",
    description: "قارن عروض كراء السيارات والعقارات في جميع مدن المغرب بأسعار واضحة وحجز آمن عبر الإنترنت.",
  },
  {
    path: "/properties/for-rent",
    file: "properties/for-rent/index.html",
    title: "شقق للكراء في المغرب: أسعار واضحة وحجز آمن | ALTUSplace",
    description:
      "اكتشف شقق للكراء في المغرب: شقق مؤثثة وفلل ومكاتب للكراء الشهري في الدار البيضاء ومراكش وأغادير، مع وكالات محلية ودفع آمن عبر ALTUSplace.",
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
  },
  {
    path: "/politique-confidentialite",
    file: "politique-confidentialite/index.html",
    title: "سياسة الخصوصية | ALTUSplace",
    description: "كيفية جمع ومعالجة بياناتك الشخصية في ALTUSplace وحماية معلوماتك عند كراء السيارات والعقارات بالمغرب، وفق القانون رقم 09-08.",
  },
  {
    path: "/mentions-legales",
    file: "mentions-legales/index.html",
    title: "الإعلان القانوني | ALTUSplace",
    description: "المعلومات القانونية لمنصة ALTUSplace: الناشر، النشاط، الاستضافة، الملكية الفكرية والقانون المغربي المطبق.",
  },
  {
    path: "/faq",
    file: "faq/index.html",
    title: "الأسئلة الشائعة | ALTUSplace",
    description: "أجوبة عن شروط الكراء، تأكيد الحجز، الوكالات الشريكة والتواصل مع الدعم فـ ALTUSplace.",
    jsonLd: faqJsonLd(),
  },
  {
    path: "/contact",
    file: "contact/index.html",
    title: "اتصل بنا | ALTUSplace",
    description: "كيفاش تتواصل مع ALTUSplace: البريد الإلكتروني للدعم ونموذج الدعم من حسابك.",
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
    title: "مدونة ALTUSplace | دليل كراء السيارات والاستثمار العقاري في المغرب",
    description: "أدلة وافية حول كراء السيارات في الدار البيضاء ومراكش وأكادير، نصائح القيادة الآمنة، وفرص الاستثمار العقاري في طنجة.",
  },
  {
    path: "/blog/conditions-location-voiture-maroc",
    file: "blog/conditions-location-voiture-maroc/index.html",
    title: "شروط كراء السيارة فالمغرب: شنو تقرا قبل ما تحجز | ALTUSplace",
    description:
      "الضمان، الفرانشيز، الكيلومترات، الوقود، السن وسياسة الإلغاء: شرح بسيط لكل بند فشروط كراء السيارة بالمغرب، وكيفاش تقراه فكل عرض فـ ALTUSplace قبل ما تحجز.",
    jsonLd: articleJsonLd(),
  },
  {
    path: "/blog/reserver-voiture-en-ligne-maroc",
    file: "blog/reserver-voiture-en-ligne-maroc/index.html",
    title: "كيفاش تحجز سيارة أونلاين فالمغرب: الخطوات | ALTUSplace",
    description:
      "دليل عملي لخطوات الحجز فـ ALTUSplace: اختيار السيارة والتواريخ، قراية الشروط، رفع الوثائق، التأكيد الفوري ولا طلب الحجز، والضمان اللي كيتخلص عند الوكالة.",
    jsonLd: bookingStepsJsonLd(),
  },
  {
    path: "/blog/preparer-agence-location-altusplace",
    file: "blog/preparer-agence-location-altusplace/index.html",
    title: "شنو خاصك تحضر قبل ما تسجل وكالتك | ALTUSplace",
    description:
      "لائحة عملية للوكالة: المعلومات ديال الوكالة، وشنو خاصك لكل سيارة (الثمن، الضمان، الكيلومترات، الوقود، السن، الإلغاء)، وشنو كتلقى فلوحة الوكالة.",
    jsonLd: agencyPrepJsonLd(),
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
    title: "كراء السيارات في مراكش: أسعار واضحة وحجز آمن | ALTUSplace",
    description:
      "اكتشف سيارات موثوقة للكراء في مراكش، قرب المدينة القديمة، كليز والمطار، مع وكالات محلية وأسعار واضحة عبر ALTUSplace.",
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
    title: "كراء السيارات في مطار محمد الخامس: استلام سهل | ALTUSplace",
    description:
      "احجز سيارة عند الوصول إلى مطار محمد الخامس واستلمها بسهولة من شركاء ALTUSplace، مع أسعار واضحة وحجز آمن.",
    bodyHtml: renderCityBody(CITY_COPY["mohammed-v-airport-car-rental"].ar),
    jsonLd: cityJsonLd({
      slug: "mohammed-v-airport-car-rental",
      ar: "مطار محمد الخامس",
      locality: "الدار البيضاء",
      description: "كراء السيارات عند الوصول إلى مطار محمد الخامس في الدار البيضاء مع شركاء ALTUSplace.",
    }),
  },
];

const ROUTES = [
  ...STATIC_ROUTES,
  ...BESPOKE_CITY_ROUTES,
  ...CITIES.map((city) => {
    const copy = CITY_COPY[city.copySlug ?? city.slug]?.ar;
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
    og("og:image:alt", `ALTUSplace — ${route.title}`),
    og("og:url", canonical),
    og("og:locale", "ar_MA"),
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(route.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(route.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(OG_IMAGE_URL)}">`,
    route.jsonLd
      ? `<script type="application/ld+json">${JSON.stringify(route.jsonLd).replace(/</g, "\\u003c")}</script>`
      : "",
  ].filter(Boolean);
  return tags.join("");
}

/** Removes every per-route head tag; everything else (fonts, theme script) survives. */
function stripRouteHeadTemplate(template) {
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
