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
  listingHref,
  offersLabel,
  pickHero,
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
 * Direction E3 — the door.
 *
 * The bet: the only job of the first screen is to start a search. One question
 * (where, when), one photograph of one real car, one wide field and one button,
 * one line of trust. Everything else waits below the fold.
 */

function DoorCard({ item, isFr }: { item: Listing; isFr: boolean }) {
  const photo = photoOf(item);
  const price = priceOf(item);

  return (
    <li className="border-t border-border-default">
      <div className="flex items-start gap-3 py-3">
        {photo && (
          <img
            src={photo}
            alt={titleOf(item, isFr)}
            width={192}
            height={152}
            loading="lazy"
            decoding="async"
            className="h-[68px] w-[92px] shrink-0 object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="tnum text-[15px] font-bold leading-none text-ink-primary">
              {money(price, isFr)}
              <span className="ms-1 text-[10px] font-medium text-ink-tertiary">
                {isFr ? '/ jour' : '/ اليوم'}
              </span>
            </span>
            <span className="tnum truncate text-[9px] text-ink-tertiary">{specOf(item, isFr)}</span>
          </div>
          <Link
            href={listingHref(item)}
            className="mt-1 line-clamp-1 block text-[12px] font-semibold leading-snug text-ink-primary hover:underline"
          >
            {titleOf(item, isFr)}
          </Link>
          <p className="mt-0.5 truncate text-[10px] text-ink-secondary">
            {item.ownerName ? `${item.ownerName} · ` : ''}
            {cityText(item.city, isFr)}
          </p>
          <Link
            href={`${listingHref(item)}#contact`}
            className="mt-1 inline-flex w-fit items-center gap-1 border-b border-ink-primary/25 pb-0.5 text-[9.5px] font-semibold text-ink-primary hover:border-ink-primary"
          >
            <MessageCircle className="h-2.5 w-2.5" aria-hidden="true" />
            {isFr ? 'WhatsApp' : 'واتساب'}
          </Link>
        </div>
      </div>
    </li>
  );
}

export default function HomeE3() {
  const { language } = useLanguage();
  const isFr = language === 'fr';
  const { listings } = useCatalogue();
  const emptyMode = useEmptyMode();
  const s = useSearchState();

  const display = isFr ? 'font-editorial-fr' : 'font-editorial-ar';
  const text = isFr ? 'font-text-fr' : 'font-text-ar';

  const hero = pickHero(listings);
  const heroPhoto = hero ? photoOf(hero) : null;
  const cities = citiesWithOffers(listings);

  const collection =
    emptyMode === 'two'
      ? listings.filter((l) => l.city === DEMO_CITY_TWO && !isPropertyOf(l)).slice(0, 3)
      : emptyMode === 'none'
        ? []
        : listings.slice(0, 3);

  const otherCities = cities.filter(([city]) => city !== DEMO_CITY_TWO && city !== DEMO_CITY_NONE);

  const t = {
    h1: isFr ? 'Où, et quand ?' : 'وين، وكتاش؟',
    trust: isFr
      ? 'Le prix affiché est le prix payé. Contact direct avec l’agence.'
      : 'الثمن المعروض هو الثمن المدفوع، والتواصل مباشر مع الوكالة.',
    where: isFr ? 'Ville' : 'المدينة',
    from: isFr ? 'Du' : 'من',
    to: isFr ? 'Au' : 'إلى',
    car: isFr ? 'Voiture' : 'سيارة',
    property: isFr ? 'Logement' : 'دار',
    go: isFr ? 'Chercher' : 'قلّب',
    collection: isFr ? 'Sélection' : 'مجموعة مختارة',
    collectionNote: isFr
      ? `${offersLabel(listings.length, true)} disponibles maintenant`
      : `${offersLabel(listings.length, false)} معروضة الآن`,
    agencyTitle: isFr ? 'Vous avez une agence ?' : 'عندك وكالة؟',
    agencyLine: isFr
      ? 'Publiez vos offres sous votre nom. Aucune commission sur la location.'
      : 'أضف عروضك باسمك. لا عمولة على الكراء.',
    agencyCta: isFr ? 'Inscrire mon agence' : 'سجّل الوكالة',
    strip: isFr
      ? ['Sans commission sur la location', 'Aucun paiement en ligne', 'Contact direct avec l’agence']
      : ['لا عمولة على الكراء', 'لا دفع عبر الإنترنت', 'التواصل مباشر مع الوكالة'],
    emptyTwo: isFr
      ? `Deux offres seulement à ${cityText(DEMO_CITY_TWO, isFr)} pour le moment.`
      : `لا يوجد سوى عرضين في ${DEMO_CITY_TWO} حالياً.`,
    emptyNoneTitle: isFr
      ? `Rien à ${cityText(DEMO_CITY_NONE, isFr)} pour le moment.`
      : `لا توجد عروض في ${DEMO_CITY_NONE} بعد.`,
    emptyNoneNote: isFr ? 'Changez de ville :' : 'بدّل المدينة:',
    emptyCitiesNote: isFr ? 'Ailleurs au Maroc :' : 'فمدن أخرى:',
  };

  return (
    <div className={`${text} bg-bg-base`}>
      <div className="mx-auto max-w-[84rem] px-5 md:px-8">
        <div className="grid grid-cols-1 items-start gap-x-12 lg:grid-cols-12 lg:items-center">
          {/* ── The question, one field, one button ── */}
          <div className="pt-6 lg:col-span-5 lg:pt-14">
            <h1
              className={`${display} text-[clamp(2rem,7vw,3.6rem)] leading-[1.05] text-ink-primary`}
            >
              {t.h1}
            </h1>

            <div className="mt-4 border-y border-ink-primary/25">
              <div className="flex items-center gap-3 px-3 pt-2 text-[9px] font-semibold uppercase tracking-[0.2em]">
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
              <div className="mt-2 flex items-stretch border-t border-ink-primary/15">
                <label className="flex min-w-0 flex-1 flex-col px-3 py-2">
                  <span className="text-[8px] font-semibold uppercase tracking-[0.22em] text-ink-tertiary">
                    {t.where}
                  </span>
                  <CitySelect
                    value={s.city}
                    onChange={s.setCity}
                    className="mt-0.5 w-full border-0 bg-transparent p-0 text-[14px] font-semibold text-ink-primary focus:outline-none"
                  />
                </label>
                <label className="flex w-[92px] flex-col border-s border-ink-primary/15 px-3 py-2 sm:w-[120px]">
                  <span className="text-[8px] font-semibold uppercase tracking-[0.22em] text-ink-tertiary">
                    {t.from}
                  </span>
                  <DateInputDMY
                    value={s.from}
                    onChange={s.setFrom}
                    className="mt-0.5 w-full border-0 bg-transparent p-0 text-[13px] font-semibold text-ink-primary focus:outline-none"
                  />
                </label>
                <label className="flex w-[92px] flex-col border-s border-ink-primary/15 px-3 py-2 sm:w-[120px]">
                  <span className="text-[8px] font-semibold uppercase tracking-[0.22em] text-ink-tertiary">
                    {t.to}
                  </span>
                  <DateInputDMY
                    value={s.to}
                    onChange={s.setTo}
                    min={s.from || undefined}
                    className="mt-0.5 w-full border-0 bg-transparent p-0 text-[13px] font-semibold text-ink-primary focus:outline-none"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={s.submit}
                className="mt-0 flex w-full items-center justify-center gap-2 bg-ink-primary px-5 py-3 text-[12px] font-bold uppercase tracking-[0.18em] text-bg-base hover:opacity-90"
              >
                {t.go}
                <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 max-w-[38ch] text-[12px] leading-relaxed text-ink-secondary">
              {t.trust}
            </p>
          </div>

          {/* ── One photograph of one real car ── */}
          <div className="pt-5 lg:col-span-7 lg:pt-10">
            {heroPhoto && hero && (
              <figure>
                <Link href={listingHref(hero)} className="block">
                  <img
                    src={heroPhoto}
                    alt={titleOf(hero, isFr)}
                    width={1200}
                    height={720}
                    className="aspect-[16/10] w-full object-cover lg:aspect-[16/9]"
                  />
                </Link>
                <figcaption className="mt-2 flex items-baseline justify-between gap-3 border-b border-border-default pb-2 text-[10px] text-ink-secondary">
                  <span className="truncate">
                    {titleOf(hero, isFr)} · {cityText(hero.city, isFr)}
                  </span>
                  <span className="tnum shrink-0 font-semibold text-ink-primary">
                    {money(priceOf(hero), isFr)}
                    <span className="ms-1 font-medium text-ink-tertiary">
                      {isFr ? '/ jour' : '/ اليوم'}
                    </span>
                  </span>
                </figcaption>
              </figure>
            )}
          </div>
        </div>

        {/* ── Below the fold: the collection ── */}
        <div className="mt-8">
          <div className="flex items-baseline justify-between border-b border-ink-primary/25 pb-2">
            <h2 className="text-[9px] font-semibold uppercase tracking-[0.3em] text-ink-tertiary">
              {emptyMode === 'none' ? (isFr ? 'Aucune offre' : 'ما كاين حتى عرض') : t.collection}
            </h2>
            <span className="tnum text-[9px] text-ink-tertiary">
              {String(collection.length).padStart(2, '0')}
            </span>
          </div>

          {emptyMode === 'none' ? (
            <div className="mt-3 border border-dashed border-ink-primary/30 px-4 py-5">
              <p className={`${display} text-[1.05rem] leading-snug text-ink-primary`}>
                {t.emptyNoneTitle}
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
            </div>
          ) : (
            <ul className="grid grid-cols-1 lg:grid-cols-3 lg:gap-x-8">
              {collection.map((item) => (
                <DoorCard key={item.id} item={item} isFr={isFr} />
              ))}
            </ul>
          )}

          {emptyMode === 'two' && (
            <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">
              {t.emptyTwo} {t.emptyCitiesNote}{' '}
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

          {emptyMode === null && (
            <p className="mt-2 text-[9px] uppercase tracking-[0.18em] text-ink-tertiary">
              {t.collectionNote}
            </p>
          )}
        </div>

        {/* Agency block at the same weight as the search. */}
        <div className="mt-6 flex flex-col gap-3 border-y border-border-default py-5 sm:flex-row sm:items-end sm:justify-between">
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
        <ul className="mx-auto flex max-w-[84rem] flex-col gap-2 px-5 py-4 text-[11px] font-semibold text-ink-secondary sm:flex-row sm:items-center sm:gap-8 md:px-8">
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
