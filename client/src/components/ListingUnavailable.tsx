import { Link } from "wouter";
import { useLanguage, type Language } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { toListingItem } from "@/lib/listingMappers";
import { ListingCard } from "@/components/ui/ListingCard";

/**
 * The page for a listing that is gone.
 *
 * A removed listing and a URL that never existed are two different things to
 * the person who followed the link. `/car/28` used to answer with the site's
 * generic 404 - "the page you are looking for does not exist" - which reads as
 * "you typed the address wrong" to someone whose old link simply pointed at a
 * car that has since been taken down. This page says what happened and puts
 * other listings in front of them.
 *
 * Unknown URLs keep the generic `pages/NotFound`; only a route that names a
 * listing that is no longer published lands here.
 */
const COPY: Record<
  Language,
  {
    title: string;
    heading: string;
    body: string;
    browseAll: string;
    home: string;
    suggestions: string;
  }
> = {
  ar: {
    title: "الإعلان غير متاح | ALTUSplace",
    heading: "الإعلان غير متاح",
    body: "هذا الإعلان لم يعد منشوراً: قد يكون صاحبه حذفه أو أن الكراء تم. لا شيء ضاع، وهذه إعلانات أخرى متاحة الآن.",
    browseAll: "تصفح كل الإعلانات",
    home: "العودة إلى الرئيسية",
    suggestions: "إعلانات أخرى متاحة الآن",
  },
  fr: {
    title: "Annonce plus disponible | ALTUSplace",
    heading: "Annonce plus disponible",
    body: "Cette annonce n'est plus publiée : l'agence l'a peut-être retirée, ou le bien a été loué. Voici d'autres annonces disponibles maintenant.",
    browseAll: "Voir toutes les annonces",
    home: "Retour à l'accueil",
    suggestions: "D'autres annonces disponibles maintenant",
  },
  en: {
    title: "Listing no longer available | ALTUSplace",
    heading: "Listing no longer available",
    body: "This listing is no longer published: the agency may have taken it down, or it has been rented. Nothing is lost - here are other listings available now.",
    browseAll: "Browse all listings",
    home: "Back to home",
    suggestions: "Other listings available now",
  },
};

export function ListingUnavailable({ type }: { type: "car" | "property" }) {
  const { language, direction } = useLanguage();
  const copy = COPY[language] ?? COPY.ar;
  const searchPath = type === "car" ? "/search?type=car" : "/search?type=property";

  const similar = trpc.listings.search.useQuery(
    { type },
    { staleTime: 60_000, retry: false },
  );
  const items = (similar.data?.items ?? []).map(toListingItem).slice(0, 3);

  return (
    <div dir={direction} className="min-h-screen bg-bg-page">
      <section className="border-b border-border-subtle bg-bg-surface">
        <div className="container mx-auto max-w-4xl px-4 py-16 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-ink-tertiary">ALTUSplace</p>
          <h1 className="mt-3 font-display text-3xl font-black leading-tight text-ink-primary sm:text-4xl">
            {copy.heading}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-ink-secondary sm:text-base">{copy.body}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={searchPath}
              className="rounded-full bg-ink-primary px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
            >
              {copy.browseAll}
            </Link>
            <Link
              href="/"
              className="rounded-full border border-border-default px-5 py-2.5 text-sm font-bold text-ink-primary transition-colors hover:bg-bg-muted"
            >
              {copy.home}
            </Link>
          </div>
        </div>
      </section>

      {items.length > 0 && (
        <section className="container mx-auto max-w-6xl px-4 py-12">
          <h2 className="mb-6 text-lg font-bold text-ink-primary">{copy.suggestions}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <ListingCard
                key={item.id}
                id={String(item.id)}
                title={item.title}
                titleFr={item.titleFr}
                titleEn={item.titleEn}
                providerVerified={item.providerVerified}
                isDemo={item.isDemo}
                city={item.city}
                pricePerDay={item.pricePerUnit}
                priceUnit={item.priceUnit}
                priceOnRequest={item.priceOnRequest}
                images={item.images?.length ? item.images : item.image ? [item.image] : []}
                type={item.type === "car" ? "car" : "property"}
                rating={item.rating}
                reviewCount={item.reviewCount}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default ListingUnavailable;
