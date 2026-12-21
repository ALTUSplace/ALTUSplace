import { useEffect, useMemo, useRef } from "react";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { Link } from "wouter";
import { ArrowRight, Car, MapPin, Route as RouteIcon, ShieldCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useFavorites } from "@/hooks/useFavorites";
import { ListingCard } from "@/components/ui/ListingCard";
import { renderJsonLd, useSEO, BASE_URL } from "@/lib/seo";
import { isCarCategory } from "@/lib/categories";
import { filterMarketplaceListings, publicHostName } from "@/lib/listingFilters";
import { matchListingCity } from "@/data/moroccoCities";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  ROUTE_LOCALES,
  ROUTE_PAGES,
  routeAlternates,
  routeCopyFor,
  routePageFromSlug,
  routePathFor,
  type RouteLocale,
  type RoutePage,
} from "@shared/routes/routePages";
import NotFound from "@/pages/NotFound";

/**
 * Route landing page: /route/<origin>-<destination> in Arabic, /fr/route/... and
 * /en/route/... for the other two languages.
 *
 * Same design language as the city page (LocationLanding): dark hero, amber
 * accents, ListingCard grid, breadcrumb JSON-LD, ItemList JSON-LD.
 *
 * Three rules hold here and all three matter:
 *  - the cars shown are the ORIGIN city's real listings, filtered through
 *    filterMarketplaceListings so a demo or photo-less card never appears;
 *  - no price is ever printed unless it came from that query, and a route with
 *    no visible car is noindex instead of being a thin page;
 *  - every word of the copy comes from the approved text in
 *    shared/routes/routePages.ts, in the language of the URL. Nothing is
 *    translated on the fly, so a locale URL can never show mixed languages.
 */

type RouteUi = {
  dir: "rtl" | "ltr";
  distancePrefix: string;
  allCars: (city: string) => string;
  cityPage: (city: string) => string;
  count: (n: number) => string;
  loading: string;
  loadError: string;
  empty: (city: string) => string;
  allCities: string;
  heroPriceUnit: string;
  cardPriceUnit: string;
  noFee: string;
  otherRoutes: string;
  carRentalIn: (city: string) => string;
  allListings: string;
  switcherLabel: string;
  cards: ReadonlyArray<{ title: string; body: string }>;
};

/**
 * The one line that answers "I opened a link and it is not in my language".
 *
 * The URL decides the language of a route page: /route/x is Arabic,
 * /fr/route/x is French, /en/route/x is English. A visitor whose browser is set
 * to another language would otherwise be stranded on the Arabic page, which is
 * what a browser-language redirect was once used to fix - and a redirect hides
 * the Arabic from Googlebot, which browses as en-US.
 *
 * So: a real link, visible, near the top, only when the browser language has a
 * translation and the page is not already in it. No redirect, no interstitial,
 * no state toggle - the target is a URL the crawler can also follow.
 */
export function routeAffordance(
  browserLanguage: string | null | undefined,
  locale: RouteLocale,
  slug: string,
): { href: string; label: string } | null {
  const base = (browserLanguage || "").toLowerCase().split("-")[0];
  const target: RouteLocale | null = base === "fr" ? "fr" : base === "en" ? "en" : base === "ar" ? "ar" : null;
  if (!target || target === locale) return null;
  const label =
    target === "fr"
      ? "Lire cette page en français"
      : target === "en"
        ? "Read this page in English"
        : "اقرأ هذه الصفحة بالعربية";
  return { href: routePathFor(slug, target), label };
}

const ROUTE_UI: Record<RouteLocale, RouteUi> = {
  ar: {
    dir: "rtl",
    distancePrefix: "المسافة",
    allCars: (city) => `شوف كل السيارات ف${city}`,
    cityPage: (city) => `صفحة ${city}`,
    count: (n) => `${n} سيارة متوفرة`,
    loading: "جاري تحميل السيارات...",
    loadError: "تعذر تحميل السيارات.",
    empty: (city) =>
      `ما كاينش سيارة متوفرة ف${city} دابا. شوف صفحة المدينة ولا تواصل مع وكالة محلية.`,
    allCities: "كل المدن",
    heroPriceUnit: "درهم / نهار",
    cardPriceUnit: "درهم / يوم",
    noFee:
      "المنصة ما كتحصلش أي مبلغ وما كتاخدش أي عمولة: الثمن والضمانة كيتخلصو مباشرة مع الوكالة، والعقد بينك وبينها.",
    otherRoutes: "طرق أخرى",
    carRentalIn: (city) => `كراء السيارات ف${city}`,
    allListings: "كل العروض",
    switcherLabel: "اللغة",
    cards: [
      {
        title: "وكالات محلية",
        body: "السيارة كتاخدها من وكالة مغربية، والعقد بينك وبينها.",
      },
      {
        title: "الطريق واضح",
        body: "المسافة والمدة تقريبية، وكتلقى كل التفاصيل قبل ما تحجز.",
      },
      {
        title: "الثمن بالدرهم",
        body: "الثمن لكل نهار كيبان فالإعلان، والمجموع كيبان فطلب الحجز.",
      },
    ],
  },
  fr: {
    dir: "ltr",
    distancePrefix: "Distance",
    allCars: (city) => `Toutes les voitures à ${city}`,
    cityPage: (city) => `Page ${city}`,
    count: (n) => `${n} voiture${n === 1 ? "" : "s"} disponible${n === 1 ? "" : "s"}`,
    loading: "Chargement des voitures...",
    loadError: "Impossible de charger les voitures.",
    empty: (city) =>
      `Aucune voiture disponible à ${city} pour le moment. Consultez la page de la ville ou contactez une agence locale.`,
    allCities: "Toutes les villes",
    heroPriceUnit: "dh / jour",
    cardPriceUnit: "dh / jour",
    noFee:
      "La plateforme n'encaisse aucun montant et ne prend aucune commission : le prix et le dépôt de garantie se règlent directement avec l'agence, et le contrat est entre vous et elle.",
    otherRoutes: "Autres trajets",
    carRentalIn: (city) => `Location de voitures à ${city}`,
    allListings: "Toutes les offres",
    switcherLabel: "Langue",
    cards: [
      {
        title: "Agences locales",
        body: "La voiture vient d'une agence marocaine, et le contrat est entre vous et elle.",
      },
      {
        title: "La route, en clair",
        body: "La distance et la durée sont approximatives, et tous les détails sont sur la page avant de réserver.",
      },
      {
        title: "Prix en dirhams",
        body: "Le prix par jour est sur l'annonce, et le total apparaît dans la demande de réservation.",
      },
    ],
  },
  en: {
    dir: "ltr",
    distancePrefix: "Distance",
    allCars: (city) => `See all cars in ${city}`,
    cityPage: (city) => `${city} page`,
    count: (n) => `${n} car${n === 1 ? "" : "s"} available`,
    loading: "Loading cars...",
    loadError: "Could not load the cars.",
    empty: (city) =>
      `No car is available in ${city} right now. See the city page or contact a local agency.`,
    allCities: "All cities",
    heroPriceUnit: "MAD / day",
    cardPriceUnit: "MAD / day",
    noFee:
      "The platform collects no money and takes no commission: the price and the deposit are settled directly with the agency, and the contract is between you and them.",
    otherRoutes: "Other routes",
    carRentalIn: (city) => `Car rental in ${city}`,
    allListings: "All listings",
    switcherLabel: "Language",
    cards: [
      {
        title: "Local agencies",
        body: "The car comes from a Moroccan agency, and the contract is between you and them.",
      },
      {
        title: "The road, clear",
        body: "Distance and drive time are approximate, and every detail is on the page before you book.",
      },
      {
        title: "Price in dirhams",
        body: "The daily price is on the listing, and the total shows in the booking request.",
      },
    ],
  },
};

const LANGUAGE_NAME: Record<RouteLocale, string> = {
  ar: "العربية",
  fr: "Français",
  en: "English",
};

function FeatureCards({ ui }: { ui: RouteUi }) {
  const icons = [ShieldCheck, RouteIcon, Car];
  const tones = ["text-accent-green", "text-accent-amber", "text-accent-clay"];
  return (
    <section className="grid gap-5 md:grid-cols-3">
      {ui.cards.map(({ title, body }, index) => {
        const Icon = icons[index] ?? Car;
        return (
          <div key={title} className="rounded-2xl bg-bg-surface p-6 shadow-sm">
            <Icon className={`mb-3 h-6 w-6 ${tones[index] ?? ""}`} />
            <h2 className="font-bold">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
          </div>
        );
      })}
    </section>
  );
}

/** Renders the approved conditions sentence with its link on the path. */
function ConditionsLine({ text, path }: { text: string; path: string }) {
  const at = text.indexOf(path);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <Link href={path} className="text-ink-primary underline">
        {path}
      </Link>
      {text.slice(at + path.length)}
    </>
  );
}

function RoutePageView({ page, locale }: { page: RoutePage; locale: RouteLocale }) {
  const ui = ROUTE_UI[locale];
  const copy = routeCopyFor(page, locale);
  if (!copy) return null;
  const favorites = useFavorites();
  const path = routePathFor(page.slug, locale);
  const labels = page.labels[locale];

  const { data: listings = [], isLoading, isError } = trpc.listings.list.useQuery();

  const cars = useMemo(
    () =>
      filterMarketplaceListings(
        listings
          .filter(
            (item) =>
              isCarCategory(item.category) && matchListingCity(item.city, page.originCity),
          )
          .map((item) => ({ ...item, image: item.imageUrl ?? null })),
      ),
    [listings, page.originCity],
  );

  const priceRange = useMemo(() => {
    const prices = cars
      .map((car) => car.pricePerDay)
      .filter((price): price is number => typeof price === "number" && price > 0);
    if (prices.length === 0) return null;
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [cars]);

  const isEmpty = !isLoading && !isError && cars.length === 0;

  // The trail ends with this route's own name, not the humanised slug.
  useBreadcrumbLabel(copy.title);

  useSEO({
    title: copy.title,
    description: copy.description,
    path,
    canonicalPath: path,
    language: locale,
    alternates: routeAlternates(page.slug),
    robots: isEmpty ? "noindex, follow" : "index, follow, max-image-preview:large",
  });

  useEffect(() => {
    renderJsonLd("route-breadcrumb-jsonld", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${BASE_URL}/` },
        {
          "@type": "ListItem",
          position: 2,
          name: labels.origin,
          item: `${BASE_URL}/city/${page.originSlug}`,
        },
        { "@type": "ListItem", position: 3, name: labels.destination, item: `${BASE_URL}${path}` },
      ],
    });

    renderJsonLd("route-faq-jsonld", {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: copy.faq.map((entry) => ({
        "@type": "Question",
        name: entry.q,
        acceptedAnswer: { "@type": "Answer", text: entry.a },
      })),
    });
  }, [copy, labels.destination, labels.origin, page.originSlug, path]);

  useEffect(() => {
    if (cars.length === 0) return;
    renderJsonLd("route-listing-jsonld", {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: copy.title,
      itemListElement: cars.slice(0, 20).map((car, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: car.title,
        url: `${BASE_URL}/car/${car.id}`,
      })),
    });
  }, [cars, copy.title]);

  // The URL is the language of this page. Without this the route copy was French
  // while the navbar, footer and every shared component stayed Arabic, because
  // the app context never heard about the locale in the path. Runs once per
  // mount: the switcher navigates to the sibling URL rather than flipping the
  // context under the same URL, so this must not fight it.
  const { language, setLanguageForVisit } = useLanguage();
  const languageApplied = useRef(false);
  useEffect(() => {
    if (languageApplied.current) return;
    languageApplied.current = true;
    if (language !== locale) setLanguageForVisit(locale);
  }, [language, locale, setLanguageForVisit]);

  // Read the browser's own language, not the app context: this page syncs the
  // context to `locale` on mount, so the context would always agree with the URL
  // and the affordance would never show.
  const affordance = useMemo(
    () => routeAffordance(typeof navigator === "undefined" ? null : navigator.language, locale, page.slug),
    [locale, page.slug],
  );

  const otherRoutes = ROUTE_PAGES.filter((entry) => entry.slug !== page.slug).slice(0, 4);

  return (
    <div className="min-h-screen bg-bg-muted px-4 py-12" dir={ui.dir} lang={locale}>
      <div className="mx-auto max-w-5xl space-y-8">
        <section className="rounded-3xl bg-ink-primary p-8 text-bg-surface shadow-xl md:p-12">
          {affordance && (
            <p className="mb-4 text-sm">
              <a href={affordance.href} className="text-accent-amber underline underline-offset-4 hover:text-accent-amber">
                {affordance.label}
              </a>
            </p>
          )}
          <div className="mb-4 flex flex-wrap items-center gap-2 text-accent-amber">
            <MapPin className="h-5 w-5" />
            <span>ALTUSplace Morocco</span>
            <span className="text-ink-primary/60">·</span>
            <span>
              {labels.origin} ← {labels.destination}
            </span>
          </div>
          <h1
            className="max-w-3xl text-3xl font-black leading-tight md:text-5xl"
            style={{ color: "var(--brand-panel-ink)" }}
          >
            {copy.h1}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-ink-primary">{copy.intro}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-accent-amber">
            <span className="rounded-xl bg-bg-surface/10 px-4 py-2 font-bold">
              {ui.distancePrefix} {page.distanceLabel[locale]}
            </span>
            <span className="rounded-xl bg-bg-surface/10 px-4 py-2 font-bold">
              {page.driveTimeLabel[locale]}
            </span>
            {priceRange && (
              <span className="rounded-xl bg-bg-surface/10 px-4 py-2 font-bold">
                {priceRange.min === priceRange.max
                  ? `${priceRange.min} ${ui.heroPriceUnit}`
                  : `${priceRange.min} – ${priceRange.max} ${ui.heroPriceUnit}`}
              </span>
            )}
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href={`/search?city=${encodeURIComponent(page.originSlug)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-ink-primary px-5 py-3 font-bold text-bg-surface hover:bg-ink-primary/90"
            >
              {ui.allCars(labels.origin)}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={`/city/${page.originSlug}`}
              className="inline-flex items-center gap-2 rounded-xl border border-border-subtle px-5 py-3 font-bold text-ink-primary hover:bg-bg-surface/10"
            >
              {ui.cityPage(labels.origin)}
            </Link>
          </div>
          <nav className="mt-6 flex flex-wrap items-center gap-2 text-xs text-ink-primary/70">
            <span>{ui.switcherLabel}:</span>
            {ROUTE_LOCALES.map((entry) =>
              entry === locale ? (
                <span key={entry} className="rounded-lg bg-bg-surface/15 px-3 py-1 font-bold text-ink-primary">
                  {LANGUAGE_NAME[entry]}
                </span>
              ) : (
                <Link
                  key={entry}
                  href={routePathFor(page.slug, entry)}
                  hrefLang={entry}
                  className="rounded-lg border border-border-subtle px-3 py-1 font-bold text-ink-primary hover:bg-bg-surface/10"
                >
                  {LANGUAGE_NAME[entry]}
                </Link>
              ),
            )}
          </nav>
        </section>

        <FeatureCards ui={ui} />

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-black">{copy.availableHeading}</h2>
            {cars.length > 0 && (
              <span className="text-sm text-muted-foreground">{ui.count(cars.length)}</span>
            )}
          </div>
          <p className="text-sm leading-7 text-ink-secondary">{copy.availableBody}</p>

          {isLoading ? (
            <div className="rounded-2xl bg-bg-surface p-10 text-center text-sm text-muted-foreground">
              {ui.loading}
            </div>
          ) : isError ? (
            <div className="rounded-2xl bg-bg-surface p-10 text-center text-sm text-accent-red">
              {ui.loadError}
            </div>
          ) : cars.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {cars.map((car) => (
                <ListingCard
                  key={car.id}
                  id={String(car.id)}
                  title={car.title}
                  city={labels.origin}
                  pricePerDay={car.pricePerDay}
                  unitLabel={ui.cardPriceUnit}
                  images={car.imageUrl ? [car.imageUrl] : []}
                  type="car"
                  isDemo={car.isDemo === true}
                  hostName={publicHostName(car.ownerName)}
                  isFavorite={favorites.isFavorite(car.id)}
                  onToggleFavorite={() => favorites.toggleFavorite(car.id)}
                  specs={{
                    transmission: car.transmission || undefined,
                    fuel: car.fuelType || undefined,
                    rooms: car.rooms ?? 0,
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-bg-surface p-10 text-center shadow-sm">
              <Car className="mx-auto mb-3 h-8 w-8 text-ink-secondary" />
              <p className="text-muted-foreground">{ui.empty(labels.origin)}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={`/city/${page.originSlug}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-ink-primary px-5 py-3 text-sm font-bold text-bg-surface hover:opacity-90"
                >
                  {ui.cityPage(labels.origin)}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/locations"
                  className="inline-flex items-center gap-2 rounded-xl border border-border-subtle px-5 py-3 text-sm font-bold text-ink-primary"
                >
                  {ui.allCities}
                </Link>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-bg-surface p-6 shadow-sm">
          <h2 className="text-xl font-black">{copy.returnHeading}</h2>
          <p className="mt-3 text-sm leading-7 text-ink-secondary">{copy.returnBody}</p>
        </section>

        <section className="rounded-2xl bg-bg-surface p-6 shadow-sm">
          <h2 className="text-xl font-black">{copy.roadHeading}</h2>
          <p className="mt-3 text-sm leading-7 text-ink-secondary">{copy.roadBody}</p>
        </section>

        <section className="rounded-2xl bg-bg-surface p-6 shadow-sm">
          <h2 className="text-xl font-black">{copy.howHeading}</h2>
          <ol className="mt-4 space-y-3 text-sm leading-7 text-ink-secondary">
            {copy.howSteps.map((step, index) => (
              <li key={step}>
                {index + 1}. {step}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs leading-6 text-muted-foreground">{ui.noFee}</p>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            <ConditionsLine text={copy.conditionsText} path={copy.conditionsPath} />
          </p>
        </section>

        <section className="rounded-2xl bg-bg-surface p-6 shadow-sm">
          <h2 className="text-xl font-black">{copy.faqHeading}</h2>
          <dl className="mt-4 space-y-4">
            {copy.faq.map((entry) => (
              <div key={entry.q}>
                <dt className="font-bold text-ink-primary">{entry.q}</dt>
                <dd className="mt-1 text-sm leading-7 text-ink-secondary">{entry.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav className="space-y-3">
          <h2 className="text-lg font-black">{ui.otherRoutes}</h2>
          <div className="flex flex-wrap gap-3 text-sm">
            {otherRoutes.map((entry) => (
              <Link
                key={entry.slug}
                href={routePathFor(entry.slug, locale)}
                className="text-ink-primary underline"
              >
                {entry.labels[locale].origin} ← {entry.labels[locale].destination}
              </Link>
            ))}
            <Link href={`/city/${page.originSlug}`} className="text-ink-primary underline">
              {ui.carRentalIn(labels.origin)}
            </Link>
            <Link href="/search" className="text-ink-primary underline">
              {ui.allListings}
            </Link>
          </div>
        </nav>
      </div>
    </div>
  );
}

export default function RouteLanding({
  slug,
  locale = "ar",
}: {
  slug?: string;
  locale?: RouteLocale;
}) {
  const page = routePageFromSlug(slug);
  // A language without copy is a 404, matching what the prerenderer serves for
  // the same URL: never Arabic text under lang="fr".
  if (!page || !routeCopyFor(page, locale)) return <NotFound />;
  return <RoutePageView page={page} locale={locale} />;
}
