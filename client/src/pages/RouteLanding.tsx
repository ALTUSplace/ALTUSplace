import { useEffect, useMemo } from "react";
import { Link, useRoute } from "wouter";
import { ArrowRight, Car, MapPin, Route as RouteIcon, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { useFavorites } from "@/hooks/useFavorites";
import { ListingCard } from "@/components/ui/ListingCard";
import { renderJsonLd, useSEO, BASE_URL } from "@/lib/seo";
import { isCarCategory } from "@/lib/categories";
import { filterMarketplaceListings, publicHostName } from "@/lib/listingFilters";
import { matchListingCity } from "@/data/moroccoCities";
import { ROUTE_PAGES, routePageFromSlug, type RoutePage } from "@shared/routes/routePages";
import NotFound from "@/pages/NotFound";

/**
 * Route landing page: /route/<origin>-<destination>.
 *
 * Same design language as the city page (LocationLanding): dark hero, amber
 * accents, ListingCard grid, breadcrumb JSON-LD, ItemList JSON-LD.
 *
 * Two honesty rules hold here and both matter:
 *  - the cars shown are the ORIGIN city's real listings, filtered through
 *    filterMarketplaceListings so a demo or photo-less card never appears;
 *  - no price is ever printed unless it came from that query, and a route with
 *    no visible car is noindex instead of being a thin page.
 */
function FeatureCards({ isArabic }: { isArabic: boolean }) {
  const cards = [
    {
      icon: ShieldCheck,
      tone: "text-emerald-600",
      title: isArabic ? "وكالات محلية" : "Local agencies",
      body: isArabic
        ? "السيارة كتاخدها من وكالة مغربية، والعقد بينك وبينها."
        : "The car comes from a Moroccan agency, and the contract is between you and them.",
    },
    {
      icon: RouteIcon,
      tone: "text-amber-600",
      title: isArabic ? "الطريق واضح" : "The road, clear",
      body: isArabic
        ? "المسافة والمدة تقريبية، وكتلقى كل التفاصيل قبل ما تحجز."
        : "Distance and drive time are approximate, and every detail is on the page before you book.",
    },
    {
      icon: Car,
      tone: "text-accent-clay",
      title: isArabic ? "الثمن بالدرهم" : "Price in dirhams",
      body: isArabic
        ? "الثمن لكل نهار كيبان فالإعلان، والمجموع كيبان فطلب الحجز."
        : "The daily price is on the listing, and the total shows in the booking request.",
    },
  ];
  return (
    <section className="grid gap-5 md:grid-cols-3">
      {cards.map(({ icon: Icon, tone, title, body }) => (
        <div key={title} className="rounded-2xl bg-white p-6 shadow-sm">
          <Icon className={`mb-3 h-6 w-6 ${tone}`} />
          <h2 className="font-bold">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
        </div>
      ))}
    </section>
  );
}

function RoutePageView({ page }: { page: RoutePage }) {
  const { language } = useLanguage();
  const isArabic = language === "ar";
  const favorites = useFavorites();
  const path = `/route/${page.slug}`;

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
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return { min, max };
  }, [cars]);

  const isEmpty = !isLoading && !isError && cars.length === 0;

  const title = isArabic
    ? page.titleAr
    : `Car rental from ${page.originCity} to ${page.destinationLabelFr} | ALTUSplace`;

  useSEO({
    title,
    description: page.descriptionAr,
    path,
    canonicalPath: path,
    language,
    robots: isEmpty ? "noindex, follow" : "index, follow, max-image-preview:large",
  });

  useEffect(() => {
    renderJsonLd("route-breadcrumb-jsonld", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${BASE_URL}/` },
        { "@type": "ListItem", position: 2, name: page.originCity, item: `${BASE_URL}/city/${page.originSlug}` },
        { "@type": "ListItem", position: 3, name: page.destinationCity, item: `${BASE_URL}${path}` },
      ],
    });

    renderJsonLd("route-faq-jsonld", {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faq.map((entry) => ({
        "@type": "Question",
        name: entry.q,
        acceptedAnswer: { "@type": "Answer", text: entry.a },
      })),
    });
  }, [page, path]);

  useEffect(() => {
    if (cars.length === 0) return;
    renderJsonLd("route-listing-jsonld", {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: title,
      itemListElement: cars.slice(0, 20).map((car, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: car.title,
        url: `${BASE_URL}/car/${car.id}`,
      })),
    });
  }, [cars, title]);

  const otherRoutes = ROUTE_PAGES.filter((entry) => entry.slug !== page.slug).slice(0, 4);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12" dir="rtl">
      <div className="mx-auto max-w-5xl space-y-8">
        <section className="rounded-3xl bg-[#1C1C1E] p-8 text-white shadow-xl md:p-12">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-amber-300">
            <MapPin className="h-5 w-5" />
            <span>ALTUSplace Morocco</span>
            <span className="text-white/60">·</span>
            <span>
              {page.originCity} ← {page.destinationCity}
            </span>
          </div>
          <h1 className="max-w-3xl text-3xl font-black leading-tight md:text-5xl" style={{ color: "var(--brand-panel-ink)" }}>
            كراء سيارة من {page.originCity} إلى {page.destinationCity}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-slate-200">{page.introAr}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-amber-200">
            <span className="rounded-xl bg-white/10 px-4 py-2 font-bold">
              المسافة حوالي {page.distanceKm} كلم
            </span>
            <span className="rounded-xl bg-white/10 px-4 py-2 font-bold">{page.driveTimeAr}</span>
            {priceRange && (
              <span className="rounded-xl bg-white/10 px-4 py-2 font-bold">
                {priceRange.min === priceRange.max
                  ? `${priceRange.min} درهم / نهار`
                  : `${priceRange.min} – ${priceRange.max} درهم / نهار`}
              </span>
            )}
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href={`/search?city=${encodeURIComponent(page.originSlug)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-bold text-slate-950 hover:bg-amber-400"
            >
              شوف كل السيارات ف{page.originCity}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={`/city/${page.originSlug}`}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3 font-bold text-white hover:bg-white/10"
            >
              صفحة {page.originCity}
            </Link>
          </div>
        </section>

        <FeatureCards isArabic={isArabic} />

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-black">السيارات المتوفرة ف{page.originCity}</h2>
            {cars.length > 0 && (
              <span className="text-sm text-muted-foreground">{cars.length} سيارة متوفرة</span>
            )}
          </div>

          {isLoading ? (
            <div className="rounded-2xl bg-white p-10 text-center text-sm text-muted-foreground">
              جاري تحميل السيارات...
            </div>
          ) : isError ? (
            <div className="rounded-2xl bg-white p-10 text-center text-sm text-rose-600">
              تعذر تحميل السيارات.
            </div>
          ) : cars.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {cars.map((car) => (
                <ListingCard
                  key={car.id}
                  id={String(car.id)}
                  title={car.title}
                  city={page.originCity}
                  pricePerDay={car.pricePerDay}
                  unitLabel="درهم / يوم"
                  images={car.imageUrl ? [car.imageUrl] : []}
                  type="car"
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
            <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
              <Car className="mx-auto mb-3 h-8 w-8 text-slate-300" />
              <p className="text-muted-foreground">
                ما كاينش سيارة متوفرة ف{page.originCity} دابا. شوف صفحة المدينة ولا تواصل مع وكالة محلية.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={`/city/${page.originSlug}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1C1C1E] px-5 py-3 text-sm font-bold text-white hover:opacity-90"
                >
                  صفحة {page.originCity}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/locations" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-[#1C1C1E]">
                  كل المدن
                </Link>
              </div>
            </div>
          )}
        </section>

        {page.roadAr && (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-black">الطريق</h2>
            <p className="mt-3 text-sm leading-7 text-slate-700">{page.roadAr}</p>
          </section>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-black">كيفاش كيتم الطلب</h2>
          <ol className="mt-4 space-y-3 text-sm leading-7 text-slate-700">
            <li>1. اختار السيارة من الإعلانات المتوفرة ف{page.originCity}، وشوف الثمن ديال كل نهار.</li>
            <li>2. صيفط طلب الحجز بالتواريخ ورقم التيليفون ديالك.</li>
            <li>3. الوكالة كتجاوب على الطلب، وكتفقو معاك على العنوان ووقت التسليم.</li>
            <li>4. مدينة الإرجاع وواش كاين شي مصاريف على التسليم فمدينة أخرى، كيتفق عليهومع الوكالة مباشرة.</li>
          </ol>
          <p className="mt-4 text-xs leading-6 text-muted-foreground">
            المنصة ما كتحصلش أي مبلغ وما كتاخدش أي عمولة: الثمن والضمانة كيتخلصو مباشرة مع الوكالة، والعقد بينك وبينها.
          </p>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            الضمانة والوثائق والتفاصيل كاملة فصفحة{" "}
            <Link href="/blog/conditions-location-voiture-maroc" className="text-[#1C1C1E] underline">
              شروط كراء السيارة
            </Link>
            .
          </p>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-black">أسئلة كتتكرر</h2>
          <dl className="mt-4 space-y-4">
            {page.faq.map((entry) => (
              <div key={entry.q}>
                <dt className="font-bold text-slate-900">{entry.q}</dt>
                <dd className="mt-1 text-sm leading-7 text-slate-700">{entry.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav className="space-y-3">
          <h2 className="text-lg font-black">طرق أخرى</h2>
          <div className="flex flex-wrap gap-3 text-sm">
            {otherRoutes.map((entry) => (
              <Link key={entry.slug} href={`/route/${entry.slug}`} className="text-[#1C1C1E] underline">
                {entry.originCity} ← {entry.destinationCity}
              </Link>
            ))}
            <Link href={`/city/${page.originSlug}`} className="text-[#1C1C1E] underline">
              كراء السيارات ف{page.originCity}
            </Link>
            <Link href="/search" className="text-[#1C1C1E] underline">
              كل العروض
            </Link>
          </div>
        </nav>
      </div>
    </div>
  );
}

export default function RouteLanding({ slug }: { slug?: string }) {
  const [, params] = useRoute("/route/:slug");
  const page = routePageFromSlug(slug ?? params?.slug);
  if (!page) return <NotFound />;
  return <RoutePageView page={page} />;
}
