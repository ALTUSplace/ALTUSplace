import { Link } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import { CitySelect } from '@/components/CitySelect';
import DateInputDMY from '@/components/ui/DateInputDMY';
import { ArrowRight, MessageCircle } from 'lucide-react';
import {
  DEMO_CITY_NONE,
  DEMO_CITY_TWO,
  citiesWithOffers,
  cityText,
  isPropertyOf,
  offersLabel,
  listingHref,
  money,
  photoOf,
  priceOf,
  specOf,
  titleOf,
  useCatalogue,
  useEmptyMode,
  useSearchState,
  type Listing,
} from '@/components/home-e/shared';

/**
 * Direction E2 — the market.
 *
 * The bet: the product sells itself and any decoration is a delay. No hero
 * photograph, no headline above the goods. A slim search bar, then four real
 * listings in a tight grid with the price set large. Twelve offers are
 * presented as a collection, never as the result of a search.
 */

function MarketCard({ item, isFr }: { item: Listing; isFr: boolean }) {
  const photo = photoOf(item);
  const price = priceOf(item);
  const agency = item.ownerName || (isFr ? 'Agence partenaire' : 'وكالة شريكة');

  return (
    <li className="min-w-0">
      {photo && (
        <Link href={listingHref(item)} className="block">
          <img
            src={photo}
            alt={titleOf(item, isFr)}
            width={400}
            height={300}
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] w-full object-cover"
          />
        </Link>
      )}
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="tnum text-[17px] font-bold leading-none text-ink-primary sm:text-[19px]">
          {money(price, isFr)}
        </span>
        <span className="text-[9px] font-medium text-ink-tertiary">{isFr ? '/ jour' : '/ اليوم'}</span>
      </div>
      <p className="mt-1 truncate text-[8.5px] font-semibold uppercase tracking-[0.14em] text-ink-tertiary">
        {cityText(item.city, isFr)}
        {specOf(item, isFr) ? ` · ${specOf(item, isFr)}` : ''}
      </p>
      <Link
        href={listingHref(item)}
        className="mt-1 line-clamp-2 block text-[11px] font-semibold leading-snug text-ink-primary hover:underline"
      >
        {titleOf(item, isFr)}
      </Link>
      <p className="mt-1 truncate text-[10px] text-ink-secondary">{agency}</p>
      <Link
        href={`${listingHref(item)}#contact`}
        className="mt-1 inline-flex w-fit items-center gap-1 border-b border-ink-primary/25 pb-0.5 text-[9.5px] font-semibold text-ink-primary hover:border-ink-primary"
      >
        <MessageCircle className="h-2.5 w-2.5" aria-hidden="true" />
        {isFr ? 'WhatsApp' : 'واتساب'}
      </Link>
    </li>
  );
}

export default function HomeE2() {
  const { language } = useLanguage();
  const isFr = language === 'fr';
  const { listings } = useCatalogue();
  const emptyMode = useEmptyMode();
  const s = useSearchState();

  const display = isFr ? 'font-editorial-fr' : 'font-editorial-ar';
  const text = isFr ? 'font-text-fr' : 'font-text-ar';

  const cities = citiesWithOffers(listings);
  const filtered = listings.filter((l) => (s.tab === 'car' ? !isPropertyOf(l) : isPropertyOf(l)));

  const collection =
    emptyMode === 'two'
      ? listings.filter((l) => l.city === DEMO_CITY_TWO && !isPropertyOf(l)).slice(0, 4)
      : emptyMode === 'none'
        ? []
        : filtered.slice(0, 8);

  const otherCities = cities.filter(([city]) => city !== DEMO_CITY_TWO && city !== DEMO_CITY_NONE);

  const t = {
    where: isFr ? 'Ville' : 'المدينة',
    from: isFr ? 'Du' : 'من',
    to: isFr ? 'Au' : 'إلى',
    car: isFr ? 'Voitures' : 'سيارات',
    property: isFr ? 'Logements' : 'ديور',
    collectionNote: isFr ? 'Sélection' : 'مجموعة مختارة',
    h1: isFr ? 'Location entre agences, au Maroc' : 'الكراء من الوكالات، فالمغرب',
    trust: isFr
      ? 'Le prix affiché est le prix payé. Contact direct avec l’agence.'
      : 'الثمن المعروض هو الثمن المدفوع، والتواصل مباشر مع الوكالة.',
    agencyTitle: isFr ? 'Vous louez déjà ?' : 'هل تؤجّر سياراتك؟',
    agencyLine: isFr
      ? 'Publiez vos offres. Aucune commission sur la location, aucun paiement en ligne.'
      : 'أضف عروضك. لا عمولة على الكراء، ولا دفع عبر الإنترنت.',
    agencyCta: isFr ? 'Inscrire mon agence' : 'سجّل الوكالة',
    strip: isFr
      ? ['Sans commission sur la location', 'Aucun paiement en ligne', 'Contact direct avec l’agence']
      : ['لا عمولة على الكراء', 'لا دفع عبر الإنترنت', 'التواصل مباشر مع الوكالة'],
    emptyTwoNote: isFr ? 'Ailleurs au Maroc :' : 'فمدن أخرى:',
    emptyNoneNote: isFr ? 'Ces villes publient déjà :' : 'هذه المدن تنشر عروضاً الآن:',
    emptyNoneCta: isFr ? 'Voir toutes les villes' : 'شوف كل المدن',
  };

  return (
    <div className={`${text} bg-bg-base`}>
      <div className="mx-auto max-w-[84rem] px-4 md:px-8">
        {/* The one honest line, small: the market is the screen, not the copy. */}
        <div className="flex items-baseline justify-between gap-4 pt-4">
          <h1 className={`${display} text-[1.05rem] leading-none text-ink-primary sm:text-[1.3rem]`}>
            {t.h1}
          </h1>
          <p className="hidden max-w-[34ch] text-[10px] leading-snug text-ink-secondary sm:block">
            {t.trust}
          </p>
        </div>

        {/* Slim search bar: three fields, one button, one row. */}
        <div className="mt-3 flex items-stretch border-y border-ink-primary/25">
          <label className="flex min-w-0 flex-1 flex-col px-2 py-1.5">
            <span className="text-[8px] font-semibold uppercase tracking-[0.2em] text-ink-tertiary">
              {t.where}
            </span>
            <CitySelect
              value={s.city}
              onChange={s.setCity}
              className="mt-0.5 w-full border-0 bg-transparent p-0 text-[12px] font-semibold text-ink-primary focus:outline-none"
            />
          </label>
          <label className="flex w-[78px] flex-col border-s border-ink-primary/15 px-2 py-1.5 sm:w-[110px]">
            <span className="text-[8px] font-semibold uppercase tracking-[0.2em] text-ink-tertiary">
              {t.from}
            </span>
            <DateInputDMY
              value={s.from}
              onChange={s.setFrom}
              className="mt-0.5 w-full border-0 bg-transparent p-0 text-[12px] font-semibold text-ink-primary focus:outline-none"
            />
          </label>
          <label className="flex w-[78px] flex-col border-s border-ink-primary/15 px-2 py-1.5 sm:w-[110px]">
            <span className="text-[8px] font-semibold uppercase tracking-[0.2em] text-ink-tertiary">
              {t.to}
            </span>
            <DateInputDMY
              value={s.to}
              onChange={s.setTo}
              min={s.from || undefined}
              className="mt-0.5 w-full border-0 bg-transparent p-0 text-[12px] font-semibold text-ink-primary focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={s.submit}
            aria-label={isFr ? 'Chercher' : 'قلّب'}
            className="flex w-11 shrink-0 items-center justify-center bg-ink-primary text-bg-base hover:opacity-90"
          >
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </div>

        {/* Type and honest count: the market's only furniture. */}
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-4 text-[11px] font-bold">
            {(['car', 'property'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => s.setTab(value)}
                className={`border-b pb-0.5 ${
                  s.tab === value
                    ? 'border-ink-primary text-ink-primary'
                    : 'border-transparent text-ink-tertiary hover:text-ink-secondary'
                }`}
              >
                {value === 'car' ? t.car : t.property}
              </button>
            ))}
          </div>
          <span className="tnum text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-tertiary">
            {offersLabel(collection.length, isFr)} · {t.collectionNote}
          </span>
        </div>

        {emptyMode === 'none' ? (
          <div className="mt-4 border-t border-border-default pt-6">
            <p className="tnum text-[3.2rem] font-bold leading-none text-ink-primary/25">00</p>
            <p className={`${display} mt-2 text-[1.1rem] leading-snug text-ink-primary`}>
              {isFr
                ? `Rien à ${cityText(DEMO_CITY_NONE, isFr)} pour le moment.`
                : `لا توجد عروض في ${DEMO_CITY_NONE} حالياً.`}
            </p>
            <p className="mt-2 text-[11px] text-ink-secondary">{t.emptyNoneNote}</p>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              {otherCities.map(([city, count]) => (
                <li key={city}>
                  <Link
                    href={`/search?city=${encodeURIComponent(city)}`}
                    className="text-[12px] font-semibold text-ink-primary underline decoration-ink-primary/30 underline-offset-2 hover:decoration-ink-primary"
                  >
                    {cityText(city, isFr)} <span className="tnum text-ink-tertiary">{count}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/search"
              className="mt-3 inline-flex items-center gap-1.5 border-b border-ink-primary/30 pb-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-primary"
            >
              {t.emptyNoneCta}
              <ArrowRight className="h-3 w-3 rtl:-scale-x-100" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
              {collection.map((item) => (
                <MarketCard key={item.id} item={item} isFr={isFr} />
              ))}
            </ul>
            {emptyMode === 'two' && (
              <p className="mt-4 text-[11px] leading-relaxed text-ink-secondary">
                {isFr
                  ? `Deux offres seulement à ${cityText(DEMO_CITY_TWO, isFr)}. ${t.emptyTwoNote}`
                  : `لا يوجد سوى عرضين في ${DEMO_CITY_TWO}. ${t.emptyTwoNote}`}{' '}
                {otherCities.slice(0, 3).map(([city, count], index) => (
                  <span key={city}>
                    {index > 0 && ' · '}
                    <Link
                      href={`/search?city=${encodeURIComponent(city)}`}
                      className="font-semibold text-ink-primary underline decoration-ink-primary/30 underline-offset-2 hover:decoration-ink-primary"
                    >
                      {cityText(city, isFr)} <span className="tnum text-ink-tertiary">{count}</span>
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </>
        )}
      </div>

      {/* Agency band at the same weight as the search bar. */}
      <div className="mx-auto mt-8 max-w-[84rem] px-4 md:px-8">
        <div className="flex flex-col gap-3 border-y border-border-default py-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className={`${display} text-[1.05rem] leading-snug text-ink-primary`}>
              {t.agencyTitle}
            </h2>
            <p className="mt-1 max-w-[46ch] text-[11px] text-ink-secondary">{t.agencyLine}</p>
          </div>
          <Link
            href="/become-partner"
            className="inline-flex w-fit items-center gap-1.5 border-b border-ink-primary/30 pb-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-primary hover:border-ink-primary"
          >
            {t.agencyCta}
            <ArrowRight className="h-3 w-3 rtl:-scale-x-100" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="border-t border-border-default">
        <ul className="mx-auto flex max-w-[84rem] flex-col gap-2 px-4 py-4 text-[11px] font-semibold text-ink-secondary sm:flex-row sm:items-center sm:gap-8 md:px-8">
          {t.strip.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span aria-hidden="true" className="h-1 w-1 bg-accent-clay" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
