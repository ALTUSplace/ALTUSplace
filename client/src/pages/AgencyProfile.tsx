import { useRoute, Link } from 'wouter';
import { Building2, MapPin, Star, Car as CarIcon, Home, Globe, Clock, ShieldCheck, Loader2 } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSEO } from '@/lib/seo';
import { formatPriceAmount } from '@/lib/pricing';
import { isPropertyCategory } from '@/lib/categories';

/**
 * Public agency page: one partner's offers plus the trust numbers that can be
 * computed from real rows — completed bookings and customer reviews. Nothing on
 * this page is invented: before the first completed booking the counters read
 * zero and the rating block says so plainly instead of showing a placeholder
 * score.
 */
const AGENCY_COPY = {
  ar: {
    seoTitle: (name: string, city: string) => `${name}${city ? ` — ${city}` : ''} | وكالة كراء على ALTUSplace`,
    seoDescription: (name: string) =>
      `شوف عروض ${name} على ALTUSplace: السيارات والعقارات المتوفرة، شروط الكراء، وتقييم الزبناء من الحجوزات المكملة.`,
    backToSearch: 'رجع للبحث',
    notFound: 'ما لقيناش هاد الوكالة.',
    loadError: 'تعذر تحميل صفحة الوكالة دابا. عاود المحاولة من بعد.',
    offers: 'العروض المنشورة',
    completedBookings: 'حجز مكمل',
    rating: 'تقييم الزبناء',
    ratingEmpty: 'ما كاين حتى تقييم حتى دابا',
    ratingEmptyNote: 'التقييم كيبان من بعد أول حجز مكمل وتقييم حقيقي من الزبون. ما كنعرضوش أرقام مصطنعة.',
    ratingValue: (average: number, count: number) => `${average.toFixed(1)} / 5 من ${count} تقييم`,
    offersEmpty: 'هاد الوكالة ما عندها حتى عرض منشور دابا.',
    perDay: 'درهم / نهار',
    perMonth: 'درهم / شهر',
    car: 'سيارة',
    property: 'عقار',
    hours: 'أوقات العمل',
    website: 'الموقع',
    termsNote:
      'ALTUSplace مجانية للوكالات — 0 درهم، بلا كوميسيون وبلا اشتراك، وما كتحتافظش بالفلوس. الحجز كيتأكد مباشرة مع الوكالة، والدفع والضمان كيتمو معاها.',
  },
  fr: {
    seoTitle: (name: string, city: string) => `${name}${city ? ` — ${city}` : ''} | Agence de location sur ALTUSplace`,
    seoDescription: (name: string) =>
      `Découvrez les offres de ${name} sur ALTUSplace : véhicules et biens disponibles, conditions de location et avis clients issus de réservations terminées.`,
    backToSearch: 'Retour à la recherche',
    notFound: 'Cette agence est introuvable.',
    loadError: 'Impossible de charger la page de l’agence pour le moment.',
    offers: 'Offres publiées',
    completedBookings: 'Réservations terminées',
    rating: 'Avis clients',
    ratingEmpty: 'Aucun avis pour le moment',
    ratingEmptyNote: 'La note apparaît après la première réservation terminée et un avis réel. Aucun chiffre n’est inventé.',
    ratingValue: (average: number, count: number) => `${average.toFixed(1)} / 5 sur ${count} avis`,
    offersEmpty: 'Cette agence n’a aucune offre publiée pour le moment.',
    perDay: 'MAD / jour',
    perMonth: 'MAD / mois',
    car: 'Véhicule',
    property: 'Bien',
    hours: 'Horaires',
    website: 'Site web',
    termsNote:
      'ALTUSplace est gratuit pour les agences — 0 MAD, aucune commission, aucun abonnement, et la plateforme ne détient pas l’argent. La réservation se confirme avec l’agence, le paiement et la caution se règlent avec elle.',
  },
  en: {
    seoTitle: (name: string, city: string) => `${name}${city ? ` — ${city}` : ''} | Rental agency on ALTUSplace`,
    seoDescription: (name: string) =>
      `See ${name} on ALTUSplace: available cars and properties, rental terms, and customer ratings from completed bookings.`,
    backToSearch: 'Back to search',
    notFound: 'We could not find that agency.',
    loadError: 'The agency page could not load right now.',
    offers: 'Published offers',
    completedBookings: 'Completed bookings',
    rating: 'Customer rating',
    ratingEmpty: 'No rating yet',
    ratingEmptyNote: 'A rating appears after the first completed booking and a real customer review. No numbers are made up.',
    ratingValue: (average: number, count: number) => `${average.toFixed(1)} / 5 from ${count} reviews`,
    offersEmpty: 'This agency has no published offers yet.',
    perDay: 'MAD / day',
    perMonth: 'MAD / month',
    car: 'Car',
    property: 'Property',
    hours: 'Opening hours',
    website: 'Website',
    termsNote:
      'ALTUSplace is free for agencies — 0 MAD, no commission, no subscription, and the platform never holds the money. The booking is confirmed with the agency, and payment and deposit are settled with it.',
  },
} as const;

export default function AgencyProfile() {
  const [, params] = useRoute('/agency/:id');
  const { language, direction } = useLanguage();
  const copy = AGENCY_COPY[language] ?? AGENCY_COPY.en;

  const parsedId = Number(params?.id);
  const agencyId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  const agencyQuery = trpc.agency.publicProfile.useQuery(
    { id: agencyId! },
    { enabled: agencyId !== null },
  );
  const data = agencyQuery.data ?? null;
  const displayName = data?.agency.agencyName || data?.agency.name || 'ALTUSplace';

  useSEO({
    title: copy.seoTitle(displayName, data?.agency.city ?? ''),
    description: copy.seoDescription(displayName),
    path: `/agency/${agencyId ?? ''}`,
  });

  if (agencyQuery.isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent-clay" aria-hidden="true" />
      </div>
    );
  }

  if (agencyQuery.isError) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-16 text-center text-sm text-ink-secondary">
        {copy.loadError}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <p className="text-sm text-ink-secondary">{copy.notFound}</p>
        <Link href="/search" className="text-sm font-bold text-accent-clay hover:underline">
          {copy.backToSearch}
        </Link>
      </div>
    );
  }

  const { agency, listings, stats } = data;

  return (
    <div className="min-h-screen bg-bg-page" dir={direction}>
      <div className="container mx-auto max-w-6xl px-4 py-8 space-y-8">
        <Link href="/search" className="inline-block text-xs font-bold text-accent-clay hover:underline">
          {copy.backToSearch}
        </Link>

        <header className="flex flex-col gap-4 rounded-3xl border border-border-subtle bg-bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-accent-clay bg-accent-clay-soft text-xl font-black text-accent-clay">
              {displayName.charAt(0)}
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-black text-ink-primary">{displayName}</h1>
              <p className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                {agency.city ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {agency.city}
                  </span>
                ) : null}
                {agency.hours ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {copy.hours}: {agency.hours}
                  </span>
                ) : null}
                {agency.website ? (
                  <a
                    href={agency.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 font-bold text-accent-clay hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    {copy.website}
                  </a>
                ) : null}
              </p>
              {agency.address ? <p className="text-xs text-ink-secondary">{agency.address}</p> : null}
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl border border-border-subtle bg-bg-muted px-4 py-3">
              <dt className="text-[10px] text-ink-tertiary">{copy.offers}</dt>
              <dd className="text-base font-black text-ink-primary">{stats.publishedListings}</dd>
            </div>
            <div className="rounded-2xl border border-border-subtle bg-bg-muted px-4 py-3">
              <dt className="text-[10px] text-ink-tertiary">{copy.completedBookings}</dt>
              <dd className="text-base font-black text-ink-primary">{stats.completedBookings}</dd>
            </div>
            <div className="rounded-2xl border border-border-subtle bg-bg-muted px-4 py-3">
              <dt className="text-[10px] text-ink-tertiary">{copy.rating}</dt>
              <dd className="text-base font-black text-ink-primary">
                {stats.reviewCount > 0 ? stats.averageRating.toFixed(1) : '—'}
              </dd>
            </div>
          </dl>
        </header>

        {/* Honest empty state: a rating exists only once real bookings have been
            reviewed, so the page says so instead of showing a made-up score. */}
        <section className="rounded-3xl border border-border-subtle bg-bg-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
            <Star className="h-4 w-4 text-accent-amber" aria-hidden="true" />
            {copy.rating}
          </h2>
          {stats.reviewCount > 0 ? (
            <p className="mt-2 text-xs font-bold text-ink-primary">{copy.ratingValue(stats.averageRating, stats.reviewCount)}</p>
          ) : (
            <>
              <p className="mt-2 text-xs font-bold text-ink-primary">{copy.ratingEmpty}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">{copy.ratingEmptyNote}</p>
            </>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-base font-bold text-ink-primary">{copy.offers}</h2>
          {listings.length === 0 ? (
            <p className="rounded-3xl border border-border-subtle bg-bg-surface p-6 text-center text-xs text-ink-secondary">
              {copy.offersEmpty}
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => {
                const isProperty = isPropertyCategory(listing.category ?? '');
                const href = isProperty ? `/property/${listing.id}` : `/car/${listing.id}`;
                const monthly = Number(listing.pricePerMonth ?? 0);
                return (
                  <li key={listing.id}>
                    <Link
                      href={href}
                      className="block h-full overflow-hidden rounded-3xl border border-border-subtle bg-bg-surface transition-colors hover:border-accent-clay"
                    >
                      {listing.imageUrl ? (
                        <img
                          src={listing.imageUrl}
                          alt={listing.title}
                          loading="lazy"
                          className="h-40 w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-40 w-full items-center justify-center bg-bg-muted">
                          {isProperty ? (
                            <Home className="h-8 w-8 text-ink-tertiary" aria-hidden="true" />
                          ) : (
                            <CarIcon className="h-8 w-8 text-ink-tertiary" aria-hidden="true" />
                          )}
                        </div>
                      )}
                      <div className="space-y-1 p-4">
                        <p className="text-[10px] font-bold text-ink-tertiary">
                          {isProperty ? copy.property : copy.car}
                          {listing.city ? ` · ${listing.city}` : ''}
                        </p>
                        <p className="text-sm font-bold text-ink-primary">{listing.title}</p>
                        <p className="text-xs font-black text-accent-clay">
                          {isProperty && monthly > 0
                            ? `${formatPriceAmount(monthly, language)} ${copy.perMonth}`
                            : `${formatPriceAmount(listing.pricePerDay, language)} ${copy.perDay}`}
                        </p>
                        {!isProperty ? (
                          <p className="text-[10px] text-ink-secondary">
                            {listing.depositAmount != null
                              ? `الضمان: ${formatPriceAmount(Number(listing.depositAmount), language)} MAD`
                              : null}
                          </p>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <p className="flex items-start gap-2 rounded-3xl border border-border-subtle bg-bg-muted p-4 text-[11px] leading-relaxed text-ink-secondary">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-green" aria-hidden="true" />
          {copy.termsNote}
        </p>

        <p className="flex items-center gap-1 text-[10px] text-ink-tertiary">
          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
          ALTUSplace
        </p>
      </div>
    </div>
  );
}
