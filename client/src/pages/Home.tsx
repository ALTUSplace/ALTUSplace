import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { trpc } from '@/lib/trpc';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { OptimizedImage } from '@/components/OptimizedImage';
import { Search, Car, Building2, ShieldCheck, ArrowRight, CheckCircle2, Award, Clock, Lock, MapPin, Phone, Star } from 'lucide-react';
import { SmartRecommendations } from '@/components/SmartRecommendations';
import { FAQSection } from '@/components/FAQSection';
import { ListingCard } from '@/components/ui/ListingCard';
import { DemoListingBadge } from '@/components/ui/DemoListingBadge';
import { PageHeader } from '@/components/ui/PageHeader';
import { LeadCaptureCard } from '@/components/ui/LeadCaptureCard';
import { useFavorites } from '@/hooks/useFavorites';
import { SearchBar } from '@/components/SearchBar';
import HomeE1 from '@/pages/HomeE1';
import HomeE2 from '@/pages/HomeE2';
import HomeE3 from '@/pages/HomeE3';
import { isCarCategory, isPropertyCategory } from '@/lib/categories';
import { resolveCitySlug, cityLabel } from '@/data/moroccoCities';
import { localizedTitle, originalLanguageProps } from '@/lib/i18n/listingContent';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useSEO } from '@/lib/seo';
import { SITE_ROUTE_COPY } from '@shared/siteRouteCopy';
import { filterMarketplaceListings } from '@/lib/listingFilters';
import { toListingItem } from '@/lib/listingMappers';
import { hasValidPrice } from '@/lib/pricing';

/**
 * Hero surface.
 *
 * Editorial split layout: a warm paper canvas carries an oversized Playfair
 * headline on the start side, while a single arched photograph sits on the end
 * side and its lower edge is overlapped by the frosted-glass search card. Ink
 * and glass colours come from the `--hero-*` tokens, so contrast is guaranteed
 * in both themes rather than by a photo + overlay pair.
 */

/**
 * The one photograph the hero renders. Unsplash is already preconnected in
 * `client/index.html`, and `OptimizedImage` adds the responsive srcset +
 * `fetchpriority="high"` needed to keep it the LCP element.
 */
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&q=80&w=1400';

/** Photographic category rail. Each card deep-links into the search results. */
const HERO_CATEGORIES = [
  {
    labelKey: 'heroCatLuxuryCars',
    href: '/search?type=car',
    image: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&q=80&w=800',
  },
  {
    labelKey: 'heroCatFurnishedApts',
    href: '/search?type=property',
    image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&q=80&w=800',
  },
  {
    labelKey: 'heroCatFamilyVillas',
    href: '/search?type=property',
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&q=80&w=800',
  },
] as const;

/**
 * Editorial geo shortlist for the homepage quick-search rail. Slugs are exact
 * catalogue aliases, so /search?city=<slug> resolves to the canonical Arabic
 * city. Casablanca leads by the same editorial rule as POPULAR_CITY_SLUGS — no
 * bookings-by-city aggregate exists to measure demand (see moroccoCities.ts),
 * so "most popular" is the editorial first slot, not a measured ranking.
 */
const HERO_CITY_RAIL = [
  { slug: 'casablanca', popular: true },
  { slug: 'marrakech', popular: false },
  { slug: 'rabat', popular: false },
  { slug: 'tangier', popular: false },
  { slug: 'agadir', popular: false },
] as const;

/** ISO date (YYYY-MM-DD, local) for `days` from today — the same format the
 *  search and detail pages read from query params. */
function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Route metadata per language, from the one module the crawler reads too.
 *
 * These three strings used to be written here and again in the build-time
 * prerenderer, which is how the home page came to serve a crawler a sentence the
 * browser never showed. English used to inherit the Arabic title as well.
 */
const HOME_SEO = SITE_ROUTE_COPY.home;

/**
 * The hot-deals strip draws its own image rather than using ListingCard, and it
 * had no branch for a listing with no usable photo: the img rendered with an
 * empty src, so a browser printed the alt text where the picture belongs.
 */
function DealImage({ src, alt, type }: { src: string; alt: string; type?: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-bg-muted" aria-hidden="true">
        {type === 'real_estate' ? (
          <Building2 className="h-12 w-12 text-ink-tertiary/60" />
        ) : (
          <Car className="h-12 w-12 text-ink-tertiary/60" />
        )}
      </div>
    );
  }
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={480}
      height={300}
      loading="lazy"
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
      className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
      onError={() => setFailed(true)}
    />
  );
}

export default function Home() {
  const [, setLocation] = useLocation();
  const { t, direction, language } = useLanguage();
  const favorites = useFavorites();
  const { formatPrice } = useCurrency();

  useSEO({
    ...HOME_SEO[language],
    path: '/',
    type: 'website',
  });

  // Normalise the shared catalogue once, then split it into the two bookable rails.
  const { data: rawMarketInventory = [] } = trpc.listings.list.useQuery();
  const marketInventory = filterMarketplaceListings(rawMarketInventory.map(toListingItem));
  const availableVehicles = marketInventory.filter((item) => isCarCategory(item.category));
  const availableProperties = marketInventory.filter((item) => isPropertyCategory(item.category));

  // ── V2: live deals · geo quick-search ──────────────────────────────────
  // "Available tomorrow": query tomorrow→day-after; the server already
  // filters to listings with no blocked/confirmed booking overlap.
  const dealStart = isoDaysFromNow(1);
  const dealEnd = isoDaysFromNow(2);
  const { data: tomorrowListings = [] } = trpc.listings.list.useQuery(
    { startDate: dealStart, endDate: dealEnd },
    { staleTime: 5 * 60 * 1000 }
  );
  // Top-rated (>4.5, reviewed) first, then cheapest = "competitive price".
  const hotDeals = filterMarketplaceListings(tomorrowListings)
    .filter((item) => (item.averageRating ?? 0) > 4.5 && (item.reviewCount ?? 0) > 0)
    .sort((a, b) => (a.pricePerDay ?? 0) - (b.pricePerDay ?? 0))
    .slice(0, 4);

  // The rail carries slugs; a listing carries the canonical Arabic city name.
  const cityRailLabel = (slug: string) => cityLabel(resolveCitySlug(slug), language);

  const dealHref = (item: (typeof tomorrowListings)[number]) => {
    const base = isCarCategory(item.category)
      ? `/car/${item.id}`
      : `/property/${item.id}`;
    return `${base}?startDate=${dealStart}&endDate=${dealEnd}`;
  };

  // Three Direction E studies live behind `?hero=e1|e2|e3` until one is chosen.
  if (typeof window !== 'undefined') {
    const hero = new URLSearchParams(window.location.search).get('hero');
    if (hero === 'e1' || hero === 'e') return <HomeE1 />;
    if (hero === 'e2') return <HomeE2 />;
    if (hero === 'e3') return <HomeE3 />;
  }

  return (
    <div className="min-h-screen bg-bg-base text-ink-primary flex flex-col" dir={direction}>

      {/* ── Hero: cinematic dark surface — brand scrim over the city backdrop ── */}
      {/* ── Hero: editorial split — warm paper canvas, serif headline, arched
          photograph, frosted-glass search card overlapping its lower edge ── */}
      <section className="relative isolate overflow-hidden bg-bg-muted" aria-labelledby="hero-heading">

        {/* Paper canvas: warm wash + two soft light leaks (champagne / navy). */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 bg-gradient-to-b from-bg-muted via-bg-base to-bg-base"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-32 -top-44 -z-10 h-[30rem] w-[30rem] rounded-full bg-accent-warm/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -start-40 top-1/3 -z-10 h-[26rem] w-[26rem] rounded-full bg-primary/[0.06] blur-3xl"
        />

        <div className="container relative mx-auto max-w-7xl px-5 pb-16 pt-24 md:pt-28 lg:pb-20 lg:pt-32">

          {/* Masthead rule — the editorial "issue" line above the fold. */}
          {/* The masthead stacks on a phone: side by side, the wide letter
              spacing squeezed the edition line and clipped it to "إصدار ٢٠٢"
              at 390px. */}
          <div className="animate-fade-in flex flex-col items-start gap-2 border-b border-border-default pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
            <span className="section-index">{t('heroBadge')}</span>
            <span className="max-w-full break-words text-[10px] font-bold uppercase tracking-[0.14em] text-ink-tertiary sm:text-[11px] sm:tracking-[0.24em]">
              {t('heroEdition')}
            </span>
          </div>

          <div className="mt-10 grid grid-cols-1 items-center gap-12 lg:mt-14 lg:grid-cols-12 lg:gap-10 xl:gap-14">

            {/* Text column — oversized Playfair headline, offset rule, CTAs. */}
            <div className="lg:col-span-6 xl:col-span-6">
              <h1
                id="hero-heading"
                className="animate-hero-rise max-w-[16ch] font-serif text-[2.6rem] leading-[1.05] tracking-[-0.015em] text-ink-primary sm:text-5xl md:text-6xl lg:text-[4rem] xl:text-[4.6rem]"
              >
                {t('heroHeadline')}
              </h1>

              <div className="animate-hero-rise stagger-1 mt-7 flex items-start gap-4">
                <span aria-hidden="true" className="mt-3 h-px w-12 shrink-0 bg-accent-warm" />
                <p className="max-w-md text-base leading-relaxed text-ink-secondary md:text-lg">
                  {t('heroDescription')}
                </p>
              </div>

              <div className="animate-hero-rise stagger-2 mt-9 flex flex-wrap items-center gap-3 sm:gap-4">
                <Button size="lg" onClick={() => setLocation('/search')} className="b2-press">
                  <Search aria-hidden="true" />
                  <span>{t('heroSearchCta')}</span>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => setLocation('/search')}
                  className="b2-press border-border-strong text-ink-primary hover:border-accent-warm hover:text-ink-primary"
                >
                  <Award aria-hidden="true" />
                  <span>{t('heroReviewButton')}</span>
                </Button>
              </div>

              {/* Trust signals — quiet editorial footnotes under the CTAs. */}
              <ul className="animate-hero-rise stagger-3 mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-bold text-ink-secondary">
                {[t('verified_partners'), t('secure_payment'), t('real_reviews')].map((label) => (
                  <li key={label} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            {/* Image column — one photograph with an asymmetric curve on its
                inline-start corner, framed by an offset printer's rule. */}
            <div className="lg:col-span-6 xl:col-span-6">
              <figure className="animate-hero-image group relative mx-auto w-full max-w-[32rem] lg:me-[-1.5rem] lg:ms-auto xl:me-[-2.5rem]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-y-4 -start-4 -end-2 rounded-ss-[8rem] rounded-se-[2.5rem] rounded-es-[2.5rem] rounded-ee-[2.5rem] border border-accent-warm/45 md:rounded-ss-[11rem]"
                />
                <div className="relative overflow-hidden rounded-ss-[6rem] rounded-se-[2rem] rounded-es-[2rem] rounded-ee-[2rem] border border-border-subtle bg-bg-surface shadow-[0_50px_100px_-48px_rgba(10,25,47,0.55)] md:rounded-ss-[9rem] dark:shadow-[0_50px_100px_-48px_rgba(0,0,0,0.8)]">
                  <div className="relative aspect-[4/5] w-full overflow-hidden sm:aspect-[5/6]">
                    <OptimizedImage
                      src={HERO_IMAGE}
                      alt={t('heroImageAlt')}
                      priority
                      sizes="(max-width: 1023px) 92vw, 44vw"
                      className="h-full w-full object-cover transition-transform duration-[1400ms] ease-[var(--ease-smooth)] group-hover:scale-[1.06] motion-reduce:transition-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0A192F]/60 via-transparent to-transparent"
                    />
                    {/* Centred on the top edge: at `start-5 top-5` the badge
                        sat inside the 6rem arch of the frame's start-start
                        corner, which cut its start side off. */}
                    <span className="absolute start-1/2 top-5 inline-flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/20 bg-[#0A192F]/55 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.22em] text-white backdrop-blur-md">
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      ALTUS SELECT
                    </span>
                  </div>
                </div>
              </figure>
            </div>
          </div>

          {/* Frosted-glass search card. Pulled up over the photograph's lower
              edge on desktop so the blur has something real to refract. The
              offset clears the tab strip above the card (46px) plus its 16px
              gap, leaving ~33px of glass actually over the photo. */}
          <div className="relative z-10 mt-10 lg:-mt-24">
            <SearchBar variant="heroOverlay" />
          </div>

          {/* Geo-targeted quick search — one-tap city searches deep-link
              into /search. `type=all` and `city` are honored today, and the
              dated params exercise the same tomorrow-availability filter the
              search and detail pages read. `availability=tomorrow` is kept
              as a forward-compatible signal (ignored for now). */}
          <nav className="animate-hero-rise stagger-3 mt-8 w-full" aria-label={t('popular_cities_label')}>
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
              <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.2em] text-ink-tertiary">
                {t('popular_cities_label')}
              </span>
              <ul className="flex flex-wrap items-center gap-2 sm:gap-3">
                {HERO_CITY_RAIL.map(({ slug, popular }) => (
                  <li key={slug}>
                    <Link
                      href={`/search?type=all&city=${slug}&availability=tomorrow&startDate=${dealStart}&endDate=${dealEnd}`}
                      className={`b2-press inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                        popular
                          ? 'border-transparent bg-accent-clay text-[var(--primary-ink)] shadow-[var(--shadow-clay)]'
                          : 'border-border-default bg-bg-surface/70 text-ink-primary backdrop-blur-sm hover:border-accent-warm hover:bg-bg-surface'
                      }`}
                    >
                      <MapPin className={popular ? 'h-3.5 w-3.5' : 'h-3.5 w-3.5 text-ink-tertiary'} aria-hidden="true" />
                      {cityRailLabel(slug)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>
      </section>

      {/* ── V2: live deals — top-rated, price-sorted, bookable tomorrow ── */}
      {hotDeals.length > 0 && (
        <section className="border-b border-border-subtle bg-bg-muted/60" aria-labelledby="hot-deals-title">
          <div className="container mx-auto max-w-6xl px-4 py-10 md:py-14">
            <div className="mb-5 flex flex-col gap-2 md:mb-7">
              <h2 id="hot-deals-title" className="text-xl font-bold text-ink-primary sm:text-2xl md:text-3xl">
                {t('hot_deals_title')}
              </h2>
            </div>

            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {hotDeals.map((item) => (
                <li key={item.id} className="flex">
                  <Link
                    href={dealHref(item)}
                    className="group flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-bg-surface shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-border-default hover:shadow-lg"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden">
                      {/* An <img> with an empty or broken src prints its alt text as if
                          it were content. A listing without a usable photo gets the
                          same muted placeholder the listing card uses. */}
                      <DealImage
                        src={item.images?.[0] || item.imageUrl || ''}
                        alt={localizedTitle(item, language).text}
                        type={item.category}
                      />
                      {item.isDemo === true && <DemoListingBadge className="absolute left-2 top-2" />}
                    </div>
                    <div className="flex flex-1 flex-col gap-2 border-t-2 border-accent-clay/70 p-4">
                      <h3
                        className="line-clamp-1 text-sm font-bold leading-snug text-ink-primary"
                        {...originalLanguageProps(localizedTitle(item, language).isOriginal)}
                      >
                        {localizedTitle(item, language).text}
                      </h3>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-base font-extrabold text-ink-primary">{hasValidPrice(item.pricePerDay) ? formatPrice(item.pricePerDay) : t('priceOnRequest')}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-secondary">
                          <Star className="h-3.5 w-3.5 fill-accent-clay/25 text-accent-clay" aria-hidden="true" />
                          {(item.averageRating ?? 0).toFixed(1)} ({item.reviewCount})
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-secondary">
                        <MapPin className="h-3 w-3 text-accent-clay" aria-hidden="true" />
                        {cityLabel(item.city, language) || cityLabel('الدار البيضاء', language)}
                      </span>
                      <span className="b2-press mt-auto inline-flex items-center justify-center gap-1.5 rounded-md bg-accent-clay px-4 py-2 text-xs font-extrabold text-[var(--primary-ink)] shadow-[var(--shadow-clay)] transition-colors group-hover:bg-accent-clay-hover">
                        {t('book_tomorrow_btn')}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── Category showcase: photographic rail below the search card ── */}
      <section className="container mx-auto max-w-6xl px-4 py-10 md:py-14" aria-labelledby="hero-showcase-title">
        <div className="mb-5 flex flex-col gap-2 md:mb-7">
          <span className="section-index">{t('heroShowcaseBadge')}</span>
          <h2 id="hero-showcase-title" className="text-xl font-bold text-ink-primary sm:text-2xl md:text-3xl">
            {t('heroShowcaseTitle')}
          </h2>
        </div>

        {/* Scroll-snap rail. Card width is viewport-relative so the next card
            peeks at 375px, which is the affordance that tells a touch user the
            row scrolls; on desktop the three cards settle side by side. */}
        <ul className="pill-rail no-scrollbar">
          {HERO_CATEGORIES.map((category) => (
            <li
              key={category.labelKey}
              className="w-[72vw] max-w-[17rem] shrink-0 snap-start sm:w-[18rem] sm:max-w-none"
            >
              <Link
                href={category.href}
                className="group block overflow-hidden rounded-xl border border-border-subtle bg-bg-surface shadow-xs transition-shadow duration-300 hover:shadow-lg"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <OptimizedImage
                    src={category.image}
                    alt={t(category.labelKey)}
                    width={640}
                    height={480}
                    sizes="(max-width: 640px) 72vw, (max-width: 1024px) 45vw, 30vw"
                    className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                  />
                </div>
                <div className="border-t-2 border-accent-clay/70 p-4">
                  <h3 className="text-sm font-bold leading-snug text-ink-primary transition-colors group-hover:text-accent-clay">
                    {t(category.labelKey)}
                  </h3>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Bento Grid Section (Separating Cars and Properties cleanly) ──
          Rendered only when the catalogue actually has cars. With an empty
          catalogue this full-width panel is a dark box with nothing to sell. */}
      {availableVehicles.length > 0 && (
      <section className="py-10 md:py-16 px-4 container mx-auto max-w-6xl">
        <div className="mb-8 md:mb-12 max-w-xl">
          <span className="section-index">{t('bentoBadge')}</span>
          <h2 className="mt-3 text-2xl md:text-3xl font-bold text-ink-primary">{t('bentoTitle')}</h2>
          <p className="mt-2 text-ink-secondary text-sm leading-relaxed">{t('bentoSubtitle')}</p>
        </div>

        {/* Asymmetric bento: full-width fleet panel */}
        <div className="grid grid-cols-1 gap-5">
          <Link href="/search?type=car" className="md:col-span-3 group relative flex flex-col justify-between overflow-hidden bg-ink-primary on-inverse p-6 md:p-9 rounded-lg shadow-lg min-h-[26rem]">
            <div className="absolute -right-16 -top-16 h-56 w-56 rotate-12 corner-cut-sm bg-accent-clay/15" aria-hidden="true" />
            <div className="relative z-10 space-y-5 max-w-lg">
              <div className="w-12 h-12 corner-cut-sm bg-accent-clay flex items-center justify-center text-[var(--primary-ink)] shadow-[var(--shadow-clay)]">
                <Car className="w-6 h-6" />
              </div>
              <h3 className="text-2xl md:text-3xl font-bold leading-tight">{t('bentoFleetTitle')}</h3>
              <p className="on-inverse-muted text-sm leading-relaxed">{t('bentoFleetDescription')}</p>
              <span className="b2-press corner-cut-sm inline-flex items-center gap-2 rounded-sm bg-accent-clay px-5 py-2.5 text-xs font-extrabold text-[var(--primary-ink)] transition-colors group-hover:bg-accent-clay-hover shadow-[var(--shadow-clay)]">
                {t('browseCarsAvailable')}
                {/* "forward" affordance: the glyph has to point the way the reader
                    is about to travel, which is leftward under `dir="rtl"`. */}
                <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
              </span>
            </div>
            <div className="relative z-10 mt-8 max-w-md self-start lg:self-auto lg:ms-auto lg:mt-0">
              <OptimizedImage
                src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&q=80&w=800"
                alt={t('bentoFleetTitle')}
                className="corner-cut-sm object-cover h-40 sm:h-48 w-full shadow-md group-hover:-translate-y-1 transition-transform duration-500 border border-white/10"
                loading="lazy"
                decoding="async"
                width={800}
                height={640}
              />
            </div>
          </Link>
        </div>
      </section>
      )}

      {/* Featured Listing Cards Section */}
      <section className="py-10 md:py-16 px-4 container mx-auto max-w-6xl border-t border-border-subtle">
        <PageHeader
          eyebrow={t('featuredListingsBadge')}
          title={t('featuredListingsTitle')}
          action={{ label: t('viewAllListings'), href: '/search' }}
        />

        {/* Listing Cards Grid */}
        {availableVehicles.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {availableVehicles.slice(0, 6).map((item) => (
              <ListingCard
                key={item.id}
                id={String(item.id)}
                title={item.title}
                titleFr={item.titleFr}
                titleEn={item.titleEn}
                city={item.city}
                pricePerDay={item.pricePerUnit}
                priceUnit={item.priceUnit}
                priceOnRequest={item.priceOnRequest}
                images={item.images?.length ? item.images : item.image ? [item.image] : []}
                type="car"
                isDemo={item.isDemo === true}
                rating={item.rating}
                reviewCount={item.reviewCount}
                specs={{
                  transmission: item.specs?.transmission,
                  fuel: item.specs?.fuel,
                  seats: item.specs?.seats ? Number(item.specs.seats) : undefined,
                  year: item.specs?.year,
                }}
                isFavorite={favorites.isFavorite(Number(item.id))}
                onToggleFavorite={() => favorites.toggleFavorite(Number(item.id))}
              />
            ))}
          </div>
        ) : (
          <LeadCaptureCard variant="car" />
        )}
      </section>

      {/* Featured Properties Section */}
      <section className="py-10 md:py-16 px-4 container mx-auto max-w-6xl border-t border-border-subtle">
        <PageHeader
          eyebrow={t('featuredPropertiesBadge')}
          title={t('featuredPropertiesTitle')}
          action={{ label: t('featuredPropertiesAction'), href: '/search?type=property' }}
        />

        {availableProperties.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {availableProperties.slice(0, 6).map((item) => (
              <ListingCard
                key={item.id}
                id={String(item.id)}
                title={item.title}
                titleFr={item.titleFr}
                titleEn={item.titleEn}
                city={item.city}
                pricePerDay={item.pricePerUnit}
                priceUnit={item.priceUnit}
                priceOnRequest={item.priceOnRequest}
                images={item.images?.length ? item.images : item.image ? [item.image] : []}
                type="property"
                isDemo={item.isDemo === true}
                rating={item.rating}
                reviewCount={item.reviewCount}
                specs={{
                  rooms: item.specs?.rooms ? Number(item.specs.rooms) : undefined,
                  area: item.specs?.area,
                  year: item.specs?.year,
                }}
                isFavorite={Number.isFinite(Number(item.id)) ? favorites.isFavorite(Number(item.id)) : false}
                onToggleFavorite={Number.isFinite(Number(item.id)) ? () => favorites.toggleFavorite(Number(item.id)) : undefined}
              />
            ))}
          </div>
        ) : (
          <LeadCaptureCard variant="property" />
        )}
      </section>

      {/* Featured Blog Section */}
      <section className="py-10 md:py-16 bg-bg-muted/60 mt-6 md:mt-12 border-y border-border-subtle">
        <div className="container mx-auto max-w-6xl px-4 space-y-8">
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
            <div className="max-w-xl">
              <span className="section-index">{t('blogBadge')}</span>
              <h2 className="mt-3 text-xl sm:text-2xl md:text-3xl font-bold text-ink-primary">{t('blogTitle')}</h2>
            </div>
            <Link href="/blog">
              <Button variant="outline" className="b2-press corner-cut-sm rounded-sm border border-border-default bg-bg-surface text-ink-primary hover:border-accent-clay hover:text-accent-clay text-xs font-bold gap-2 shadow-xs">
                <span>{t('browseAllArticles')}</span>
                <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                img: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&q=80&w=800',
                alt: t('blogCard1Title'),
                tag: t('blogTravelGuideTag'),
                title: t('blogCard1Title'),
                desc: t('blogCard1Description'),
              },
              {
                img: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&q=80&w=800',
                alt: t('blogCard3Title'),
                tag: t('blogDrivingTipsTag'),
                title: t('blogCard3Title'),
                desc: t('blogCard3Description'),
              },
            ].map((post) => (
              <Link href="/blog" key={post.title} className={`bg-bg-surface rounded-lg overflow-hidden shadow-xs border border-border-subtle hover:-translate-y-1.5 hover:shadow-lg hover:border-border-default transition-all duration-300 flex flex-col group`}>
                <div className="h-40 sm:h-48 overflow-hidden relative">
                  <OptimizedImage src={post.img} alt={post.alt} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-ink-primary/25 to-transparent" aria-hidden="true" />
                </div>
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-3 border-t-2 border-accent-clay/70">
                  <div>
                    <span className="text-[11px] font-bold text-accent-clay tracking-wide">{post.tag}</span>
                    <h3 className="mt-1.5 font-bold text-ink-primary text-base leading-snug group-hover:text-accent-clay transition-colors">{post.title}</h3>
                    <p className="mt-2 text-xs text-ink-secondary leading-relaxed line-clamp-2">{post.desc}</p>
                  </div>
                  <span className="link-underline text-xs font-bold text-ink-primary flex items-center gap-1 pt-2 w-fit">
                    {t('readMore')} <ArrowRight className="w-3 h-3 rtl:-scale-x-100" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <FAQSection />

      {/* Trust & Features Banner */}
      <section className="py-12 md:py-16 bg-ink-primary on-inverse">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="mb-8 text-center md:mb-12">
            <span className="section-index justify-center on-inverse-muted">ALTUSplace</span>
            <h2 className="mt-3 text-2xl font-bold text-bg-base md:text-3xl">{t('trustSectionTitle')}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-13 h-13 p-3 corner-cut-sm bg-accent-clay flex items-center justify-center text-[var(--primary-ink)] shadow-[var(--shadow-clay)]">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-base md:text-lg">{t('trustTitle1')}</h3>
              <p className="text-xs on-inverse-muted max-w-xs leading-relaxed">{t('trustDesc1')}</p>
            </div>
            <div className="flex flex-col items-center text-center space-y-3 md:border-s md:border-e md:on-inverse-hairline">
              <div className="w-13 h-13 p-3 corner-cut-sm bg-accent-clay flex items-center justify-center text-[var(--primary-ink)] shadow-[var(--shadow-clay)]">
                <Award className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-base md:text-lg">{t('trustTitle2')}</h3>
              <p className="text-xs on-inverse-muted max-w-xs leading-relaxed">{t('trustDesc2')}</p>
            </div>
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-13 h-13 p-3 corner-cut-sm bg-accent-clay flex items-center justify-center text-[var(--primary-ink)] shadow-[var(--shadow-clay)]">
                <Clock className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-base md:text-lg">{t('trustTitle3')}</h3>
              <p className="text-xs on-inverse-muted max-w-xs leading-relaxed">{t('trustDesc3')}</p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
