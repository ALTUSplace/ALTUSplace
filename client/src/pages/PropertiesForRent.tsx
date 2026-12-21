/**
 * `/properties/for-rent` — the hub page targeting the "شقق للكراء" head term.
 *
 * The homepage and the city landing pages both target the combined
 * "cars + properties" intent, so neither could own a property-type query.
 * This page exists to give that intent one canonical home, and to pass the
 * keyword up from the rest of the site via internal links.
 *
 * Heading structure is deliberate: exactly one <h1>, one <h2> per section, and
 * <h3> only on the listing cards.
 */
import { useEffect, useMemo } from "react";
import { Link } from "wouter";
import { ArrowRight, Building2, MapPin, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { useFavorites } from "@/hooks/useFavorites";
import { ListingCard } from "@/components/ui/ListingCard";
import { renderJsonLd, useSEO, BASE_URL } from "@/lib/seo";
import { isPropertyCategory } from "@/lib/categories";
import { POPULAR_MOROCCO_CITIES, cityFromSlug, cityLabelFr, slugForCity } from "@/data/moroccoCities";
import { propertiesForRentCopy } from "@/lib/propertiesForRentCopy";

const PATH = "/properties/for-rent";

type Copy = {
  title: string;
  description: string;
  intro: string;
  citiesTitle: string;
  listingsTitle: string;
  typesTitle: string;
  emptyTitle: string;
  emptyBody: string;
  browseAll: string;
  cta: string;
  propertyTypes: string[];
};

/**
 * "شقق" is the query term; the page also has to cover the neighbouring intents
 * (villas, offices) without diluting the head term, so the supporting copy
 * stays in the body and the <h1> keeps the apartment query intact.
 */

export default function PropertiesForRent({ citySlug }: { citySlug?: string } = {}) {
  const { language } = useLanguage();
  const favorites = useFavorites();
  const copy = propertiesForRentCopy(language);
  const isArabic = language === "ar";
  // A city view (`/properties/for-rent/<city>`) is the same hub limited to one
  // city, with its own title and canonical. Without it a property visitor who
  // follows a city lands on the car page, the only city URL the site had.
  const cityName = citySlug ? cityFromSlug(citySlug) : null;
  const cityPath = citySlug ? `${PATH}/${citySlug}` : PATH;

  const { data: allListings = [], isLoading, isError } = trpc.listings.list.useQuery();

  // isPropertyCategory (not !isCarCategory) so an unrecognized category is
  // treated as a stay rather than silently leaking cars onto this hub.
  const properties = useMemo(
    () =>
      allListings.filter(
        (item) => isPropertyCategory(item.category) && (!cityName || item.city === cityName),
      ),
    [allListings, cityName],
  );

  const byCity = useMemo(() => {
    const groups = new Map<string, typeof properties>();
    for (const item of properties) {
      const key = item.city || "";
      if (!key) continue;
      const bucket = groups.get(key);
      if (bucket) bucket.push(item);
      else groups.set(key, [item]);
    }
    // Largest inventory first: those cities carry the most internal links into
    // the detail pages, which is what the hub exists to distribute.
    return Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [properties]);

  const cityTitle = cityName
    ? isArabic
      ? `شقق للكراء في ${cityName}: أسعار شهرية وحجز آمن | ALTUSplace`
      : language === "fr"
        ? `Appartements à louer à ${cityLabelFr(cityName)} : loyers clairs | ALTUSplace`
        : `Apartments for rent in ${cityName}: clear monthly rent | ALTUSplace`
    : copy.title;
  const cityDescription = cityName
    ? isArabic
      ? `شقق وفلل ومكاتب للكراء الشهري في ${cityName}: المساحة، عدد الغرف، السعر الشهري، والصور، مع وكالات محلية والدفع مباشرة مع الوكالة.`
      : language === "fr"
        ? `Appartements meublés, villas et bureaux à louer à ${cityLabelFr(cityName)} : loyer mensuel, surface et photos, avec des agences locales ; le paiement se fait auprès de l'agence.`
        : `Furnished apartments, villas and offices for rent in ${cityName}: monthly rent, size and photos, with local agencies; you pay the agency directly.`
    : copy.description;
  useSEO({
    title: cityTitle,
    description: cityDescription,
    path: cityPath,
    canonicalPath: cityPath,
    language,
    // A city with no live property stays out of the index, the same rule the
    // prerenderer applies to it.
    robots:
      cityName && properties.length === 0 && !isLoading
        ? "noindex, follow"
        : "index, follow, max-image-preview:large",
  });

  useEffect(() => {
    renderJsonLd("properties-hub-breadcrumb-jsonld", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "ALTUSplace", item: `${BASE_URL}/` },
        { "@type": "ListItem", position: 2, name: isArabic ? "شقق للكراء" : "Properties", item: `${BASE_URL}${PATH}` },
      ],
    });
  }, [isArabic]);

  useEffect(() => {
    if (properties.length === 0) return;
    renderJsonLd("properties-hub-itemlist-jsonld", {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: copy.listingsTitle,
      numberOfItems: properties.length,
      itemListElement: properties.slice(0, 20).map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.title,
        url: `${BASE_URL}/property/${item.id}`,
      })),
    });
  }, [properties, copy.listingsTitle]);

  return (
    <div className="min-h-screen bg-bg-muted px-4 py-12" dir={isArabic ? "rtl" : "ltr"}>
      <div className="mx-auto max-w-5xl space-y-8">
        <section className="rounded-3xl bg-brand-panel p-8 text-brand-panel-ink shadow-xl md:p-12">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-brand-panel-accent">
            <Building2 className="h-5 w-5" aria-hidden="true" />
            <span>ALTUSplace Morocco</span>
          </div>
          {/* The colour is set on the heading itself, not inherited from the
              section. The unlayered `h1..h6 { color: var(--ink-primary) }` rule in
              index.css declares a colour on the element, and a declared colour
              always beats an inherited one, so `text-ink-primary` on the section never
              reached this heading: it rendered rgb(26,26,26) on the card's
              rgb(28,28,30), about 1:1, in all three languages. /locations sets
              the same inline value for the same reason. */}
          <h1
            className="max-w-3xl text-3xl font-black leading-tight md:text-5xl"
            style={{ color: "var(--brand-panel-ink)" }}
          >
            {cityName
              ? isArabic
                ? `شقق وفلل للكراء في ${cityName}`
                : language === "fr"
                  ? `Appartements et villas à louer à ${cityLabelFr(cityName)}`
                  : `Apartments and villas for rent in ${cityName}`
              : copy.h1}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-brand-panel-ink-2">{copy.intro}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/search?type=property"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-panel-accent px-5 py-3 font-bold text-brand-panel hover:bg-brand-panel-accent"
            >
              {copy.cta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {properties.length > 0 && (
              <span className="rounded-xl bg-brand-panel-alt px-4 py-3 text-sm font-bold text-brand-panel-ink">
                {properties.length} {isArabic ? "عقار متاح" : language === "fr" ? "biens disponibles" : "available properties"}
              </span>
            )}
          </div>
        </section>

        <section aria-labelledby="property-types">
          <h2 id="property-types" className="text-xl font-black text-ink-primary md:text-2xl">
            {copy.typesTitle}
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {copy.propertyTypes.map((type) => (
              <li key={type}>
                <Link
                  href="/search?type=property"
                  className="inline-block rounded-full border border-border-default bg-bg-surface px-4 py-2 text-sm font-semibold text-ink-primary transition-colors hover:border-accent-clay hover:text-accent-clay"
                >
                  {type}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="properties-by-city">
          <h2 id="properties-by-city" className="text-xl font-black text-ink-primary md:text-2xl">
            {copy.citiesTitle}
          </h2>
          <ul className="mt-4 flex flex-wrap gap-3 text-sm">
            {POPULAR_MOROCCO_CITIES.map((city) => {
              const slug = slugForCity(city);
              return (
                <li key={city}>
                  <Link
                    href={`${PATH}/${slug}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-default bg-bg-surface px-3 py-2 font-semibold text-ink-primary transition-colors hover:border-accent-clay hover:text-accent-clay"
                  >
                    <MapPin className="h-3.5 w-3.5 text-accent-clay" aria-hidden="true" />
                    <span dir={isArabic ? "rtl" : "ltr"}>
                      {isArabic ? city : cityLabelFr(city)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="latest-properties">
          <h2 id="latest-properties" className="text-xl font-black text-ink-primary md:text-2xl">
            {copy.listingsTitle}
          </h2>

          {isLoading ? (
            <p className="mt-4 rounded-2xl bg-bg-surface p-10 text-center text-sm text-muted-foreground">
              {isArabic ? "جاري تحميل العقارات..." : language === "fr" ? "Chargement des biens…" : "Loading properties…"}
            </p>
          ) : isError ? (
            <p className="mt-4 rounded-2xl bg-bg-surface p-10 text-center text-sm text-accent-red">
              {isArabic ? "تعذر تحميل العقارات." : language === "fr" ? "Impossible de charger les biens." : "Could not load properties."}
            </p>
          ) : properties.length > 0 ? (
            <>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {properties.slice(0, 12).map((item) => (
                  <ListingCard
                    key={item.id}
                    id={String(item.id)}
                    title={item.title}
                    city={item.city}
                    pricePerDay={item.pricePerDay}
                    unitLabel={isArabic ? "درهم / شهر" : language === "fr" ? "MAD / mois" : "MAD / month"}
                    images={item.images?.length ? item.images : item.imageUrl ? [item.imageUrl] : []}
                    type="property"
                    isDemo={item.isDemo === true}
                    isFavorite={favorites.isFavorite(item.id)}
                    onToggleFavorite={() => favorites.toggleFavorite(item.id)}
                    specs={{
                      rooms: item.rooms ?? 0,
                      ...(item.area ? { area: `${item.area} m²` } : {}),
                    }}
                  />
                ))}
              </div>

              {byCity.length > 0 && (
                <div className="mt-8 rounded-2xl border border-border-default bg-bg-surface p-6">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
                    <ShieldCheck className="h-4 w-4 text-accent-clay" aria-hidden="true" />
                    <span>
                      {isArabic
                        ? `${properties.length} عقار منشور في ${byCity.length} مدينة.`
                        : language === "fr"
                          ? `${properties.length} biens publiés dans ${byCity.length} villes.`
                          : `${properties.length} properties listed across ${byCity.length} cities.`}
                    </span>
                  </div>
                  <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                    {byCity.slice(0, 12).map(([city, items]) => (
                      <li key={city}>
                        <Link
                          href={`${PATH}/${slugForCity(city)}`}
                          className="font-semibold text-ink-primary underline decoration-accent-clay/40 underline-offset-4 hover:text-accent-clay"
                        >
                          {isArabic ? city : cityLabelFr(city)} ({items.length})
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-border-default bg-bg-surface p-10 text-center">
              <Building2 className="mx-auto mb-3 h-8 w-8 text-ink-secondary" aria-hidden="true" />
              <p className="font-bold text-ink-primary">{copy.emptyTitle}</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">{copy.emptyBody}</p>
              <Link
                href="/search"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-bg-surface px-5 py-3 text-sm font-bold text-ink-primary hover:opacity-90"
              >
                {copy.browseAll}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>

        <nav aria-label={isArabic ? "روابط العقارات" : "Property links"} className="flex flex-wrap gap-3 text-sm">
          <Link href="/locations" className="text-ink-primary underline">
            {isArabic ? "كل مدن المغرب" : language === "fr" ? "Toutes les villes du Maroc" : "All cities in Morocco"}
          </Link>
          <Link href="/search?type=car" className="text-ink-primary underline">
            {isArabic ? "كراء السيارات في المغرب" : language === "fr" ? "Location de voitures au Maroc" : "Car rental in Morocco"}
          </Link>
          <Link href="/search" className="text-ink-primary underline">
            {isArabic ? "كل العروض" : language === "fr" ? "Toutes les offres" : "All listings"}
          </Link>
        </nav>
      </div>
    </div>
  );
}
