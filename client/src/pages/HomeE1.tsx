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
  isDemoListing,
  isPropertyOf,
  listingHref,
  money,
  offersLabel,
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
 * Direction E1 — the agency first.
 *
 * The bet: in Morocco people rent from an agency they know, not from a
 * platform. So the agency leads every card: its name and its city first, the
 * vehicle second, the price third. Trust is a named business with a place, not
 * a number. Warm paper, hairlines, the editorial face used sparingly.
 *
 * Arabic is Modern Standard Arabic throughout: plain, short sentences, no
 * colloquial forms and no marketing superlatives. A listing with no real agency
 * behind it says so on the card instead of repeating a placeholder company name.
 */

function AgencyCard({ item, isFr }: { item: Listing; isFr: boolean }) {
  const photo = photoOf(item);
  const price = priceOf(item);
  const demo = isDemoListing(item);
  const agency = demo
    ? isFr
      ? 'Annonce de démonstration'
      : 'عرض تجريبي'
    : item.ownerName || (isFr ? 'Agence partenaire' : 'وكالة شريكة');
  const kind = isPropertyOf(item) ? (isFr ? 'Logement' : 'مسكن') : isFr ? 'Voiture' : 'سيارة';

  return (
    <li className="border-t border-border-default">
      <div className="flex items-start gap-3 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold leading-tight text-ink-primary">{agency}</p>
          {demo && (
            <p className="mt-0.5 text-[9px] font-medium text-ink-tertiary">
              {isFr ? 'Aucune agence enregistrée' : 'بلا وكالة مسجّلة'}
            </p>
          )}
          <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-tertiary">
            {cityText(item.city, isFr)} · {kind}
          </p>
          <p className="mt-1 line-clamp-1 text-[12px] leading-snug text-ink-secondary">
            {titleOf(item, isFr)}
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="tnum whitespace-nowrap text-[16px] font-bold leading-none text-ink-primary">
              {money(price, isFr)}
            </span>
            <span className="whitespace-nowrap text-[10px] font-medium text-ink-tertiary">
              {isFr ? '/ jour' : '/ اليوم'}
            </span>
            {/* A property title already carries its rooms and area. */}
            {!isPropertyOf(item) && (
              <span className="tnum ms-auto truncate text-[9px] text-ink-tertiary">
                {specOf(item, isFr)}
              </span>
            )}
          </div>
          <Link
            href={`${listingHref(item)}#contact`}
            className="mt-1.5 inline-flex w-fit items-center gap-1.5 border-b border-ink-primary/25 pb-0.5 text-[10px] font-semibold text-ink-primary hover:border-ink-primary"
          >
            <MessageCircle className="h-3 w-3" aria-hidden="true" />
            {isFr ? 'WhatsApp' : 'واتساب'}
          </Link>
        </div>
        {photo && (
          <img
            src={photo}
            alt={titleOf(item, isFr)}
            width={192}
            height={152}
            loading="lazy"
            decoding="async"
            className="h-[80px] w-[100px] shrink-0 object-cover sm:h-[92px] sm:w-[124px]"
          />
        )}
      </div>
    </li>
  );
}

function AgencyBlock({
  isFr,
  top,
  display,
  t,
}: {
  isFr: boolean;
  top?: [string, number];
  display: string;
  t: { agencyTitle: string; agencyLine: string; agencyCta: string };
}) {
  return (
    <div className="mt-5 border-y border-ink-primary/25 py-4 lg:mt-8">
      <h2 className={`${display} text-[1.05rem] leading-snug text-ink-primary`}>{t.agencyTitle}</h2>
      <p className="mt-1 max-w-[38ch] text-[11px] leading-relaxed text-ink-secondary">
        {t.agencyLine}
      </p>
      {top && (
        <p className="mt-3 text-[10px] uppercase tracking-[0.16em] text-ink-tertiary">
          {top[0] && cityText(top[0], isFr)} · {offersLabel(top[1], isFr)}
        </p>
      )}
      <Link
        href="/become-partner"
        className="mt-2 inline-flex items-center gap-1.5 border-b border-ink-primary/30 pb-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-primary hover:border-ink-primary"
      >
        {t.agencyCta}
        <ArrowRight className="h-3 w-3 rtl:-scale-x-100" aria-hidden="true" />
      </Link>
    </div>
  );
}

export default function HomeE1() {
  const { language } = useLanguage();
  const isFr = language === 'fr';
  const { listings } = useCatalogue();
  const emptyMode = useEmptyMode();
  const s = useSearchState();

  const display = isFr ? 'font-editorial-fr' : 'font-editorial-ar';
  const text = isFr ? 'font-text-fr' : 'font-text-ar';

  const cities = citiesWithOffers(listings);
  const top = cities[0];

  const collection =
    emptyMode === 'two'
      ? listings.filter((l) => l.city === DEMO_CITY_TWO && !isPropertyOf(l)).slice(0, 4)
      : emptyMode === 'none'
        ? []
        : listings.slice(0, 6);

  const otherCities = cities.filter(([city]) => city !== DEMO_CITY_TWO && city !== DEMO_CITY_NONE);

  const t = {
    eyebrow: isFr
      ? `${offersLabel(listings.length, true)} · ${cities.length} villes`
      : `${offersLabel(listings.length, false)} · ${cities.length} مدن`,
    h1: isFr
      ? ['Voitures et logements,', 'loués par les agences de votre ville.']
      : ['استأجر سيارة أو مسكناً', 'من وكالة في مدينتك.'],
    trust: isFr
      ? 'Les prix sont affichés avant la réservation. Le contact se fait avec l’agence.'
      : 'الأسعار معروضة قبل الحجز، والتواصل مباشر مع الوكالة.',
    where: isFr ? 'Ville' : 'المدينة',
    from: isFr ? 'Du' : 'من',
    to: isFr ? 'Au' : 'إلى',
    what: isFr ? 'Type' : 'النوع',
    car: isFr ? 'Voiture' : 'سيارة',
    property: isFr ? 'Logement' : 'مسكن',
    go: isFr ? 'Chercher' : 'ابحث',
    section: isFr ? 'Agences et offres' : 'وكالات وعروض',
    sectionNote: isFr ? 'L’agence d’abord, le véhicule ensuite' : 'الوكالة أولاً، ثم العرض',
    agencyTitle: isFr ? 'Vous gérez une agence de location ?' : 'هل تدير وكالة كراء؟',
    agencyLine: isFr
      ? 'Publiez vos offres sous votre nom. Aucune commission sur la location.'
      : 'انشر عروضك باسمك. لا عمولة على الكراء.',
    agencyCta: isFr ? 'Inscrire mon agence' : 'سجّل وكالتك',
    strip: isFr
      ? ['Sans commission sur la location', 'Aucun paiement en ligne', 'Contact direct avec l’agence']
      : ['لا عمولة على الكراء', 'لا دفع عبر الإنترنت', 'التواصل مباشر مع الوكالة'],
    emptyTwo: isFr
      ? `Deux offres seulement à ${cityText(DEMO_CITY_TWO, isFr)} pour le moment.`
      : `لا يوجد سوى عرضين في ${DEMO_CITY_TWO} حالياً.`,
    emptyTwoNote: isFr ? 'Ailleurs au Maroc :' : 'في مدن أخرى:',
    emptyNoneTitle: isFr
      ? `Aucune agence encore inscrite à ${cityText(DEMO_CITY_NONE, isFr)}.`
      : `لا توجد وكالة مسجّلة في ${DEMO_CITY_NONE} بعد.`,
    emptyNoneNote: isFr ? 'Les agences de ces villes publient déjà :' : 'هذه المدن تنشر عروضاً الآن:',
    emptyNoneCta: isFr ? 'Inscrire la première agence' : 'سجّل أول وكالة',
  };

  return (
    <div className={`${text} bg-bg-base`}>
      <div className="mx-auto max-w-[84rem] px-5 md:px-8">
        <div className="grid grid-cols-1 gap-x-12 lg:grid-cols-12">
          {/* ── The invitation and the search ── */}
          <div className="pt-5 lg:col-span-5 lg:pt-10">
            <p className="text-[9px] font-semibold uppercase tracking-[0.28em] text-ink-tertiary">
              {t.eyebrow}
            </p>
            <h1
              className={`${display} mt-2 text-[clamp(1.5rem,4.4vw,2.5rem)] leading-[1.14] text-ink-primary`}
            >
              <span className="block">{t.h1[0]}</span>
              <span className="block">{t.h1[1]}</span>
            </h1>
            <p className="mt-2 max-w-[40ch] text-[12px] leading-relaxed text-ink-secondary">
              {t.trust}
            </p>

            <div className="mt-4 border-y border-ink-primary/25">
              <div className="grid grid-cols-2 sm:grid-cols-4">
                <label className="col-span-2 flex flex-col border-b border-ink-primary/15 px-3 py-2 sm:col-span-1 sm:border-b-0 sm:border-e sm:border-ink-primary/15">
                  <span className="text-[8px] font-semibold uppercase tracking-[0.22em] text-ink-tertiary">
                    {t.where}
                  </span>
                  <CitySelect
                    value={s.city}
                    onChange={s.setCity}
                    className="mt-1 w-full border-0 bg-transparent p-0 text-[13px] font-semibold text-ink-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col border-b border-e border-ink-primary/15 px-3 py-2 sm:border-b-0">
                  <span className="text-[8px] font-semibold uppercase tracking-[0.22em] text-ink-tertiary">
                    {t.from}
                  </span>
                  <DateInputDMY
                    value={s.from}
                    onChange={s.setFrom}
                    className="mt-1 w-full border-0 bg-transparent p-0 text-[13px] font-semibold text-ink-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col border-b border-ink-primary/15 px-3 py-2 sm:border-b-0">
                  <span className="text-[8px] font-semibold uppercase tracking-[0.22em] text-ink-tertiary">
                    {t.to}
                  </span>
                  <DateInputDMY
                    value={s.to}
                    onChange={s.setTo}
                    min={s.from || undefined}
                    className="mt-1 w-full border-0 bg-transparent p-0 text-[13px] font-semibold text-ink-primary focus:outline-none"
                  />
                </label>
                <div className="col-span-2 flex flex-col px-3 py-2 sm:col-span-1">
                  <span className="text-[8px] font-semibold uppercase tracking-[0.22em] text-ink-tertiary">
                    {t.what}
                  </span>
                  <div className="mt-1 flex items-center gap-3 text-[13px] font-semibold">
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
                </div>
              </div>
              <button
                type="button"
                onClick={s.submit}
                className="flex w-full items-center justify-center gap-2 bg-ink-primary px-5 py-2.5 text-[12px] font-bold tracking-[0.08em] text-bg-base hover:opacity-90"
              >
                {t.go}
                <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
              </button>
            </div>

            {/* On a phone the agency block sits under the collection so the
                listings stay above the fold; on desktop it lives here. */}
            <div className="hidden lg:block">
              <AgencyBlock isFr={isFr} top={top} display={display} t={t} />
            </div>
          </div>

          {/* ── The collection, agency first ── */}
          <div className="pb-6 lg:col-span-7 lg:border-s lg:border-border-default lg:pb-0 lg:ps-12">
            <div className="flex items-baseline justify-between border-b border-ink-primary/25 pb-2 lg:pt-10">
              <h2 className="text-[9px] font-semibold uppercase tracking-[0.3em] text-ink-tertiary">
                {t.section}
              </h2>
              <span className="tnum text-[9px] text-ink-tertiary">
                {String(collection.length).padStart(2, '0')}
              </span>
            </div>

            {emptyMode === 'none' ? (
              <div className="mt-4 border border-dashed border-ink-primary/30 px-4 py-6 lg:mt-10 lg:px-8 lg:py-10">
                <p className={`${display} text-[1.05rem] leading-snug text-ink-primary lg:text-[1.35rem]`}>
                  {t.emptyNoneTitle}
                </p>
                <p className="mt-2 text-[11px] text-ink-secondary lg:mt-3 lg:text-[12px]">
                  {t.emptyNoneNote}
                </p>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 lg:mt-3 lg:gap-x-6">
                  {otherCities.map(([city, count]) => (
                    <li key={city}>
                      <Link
                        href={`/search?city=${encodeURIComponent(city)}`}
                        className="text-[11px] font-semibold text-ink-primary underline decoration-ink-primary/30 underline-offset-2 hover:decoration-ink-primary"
                      >
                        {cityText(city, isFr)} <span className="tnum text-ink-tertiary">{count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/become-partner"
                  className="mt-3 inline-flex items-center gap-1.5 border-b border-ink-primary/30 pb-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-primary"
                >
                  {t.emptyNoneCta}
                  <ArrowRight className="h-3 w-3 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <ul className="lg:grid lg:grid-cols-2 lg:gap-x-8">
                {collection.map((item) => (
                  <AgencyCard key={item.id} item={item} isFr={isFr} />
                ))}
              </ul>
            )}

            {emptyMode === 'two' && (
              <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">
                {t.emptyTwo} {t.emptyTwoNote}{' '}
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
                {t.sectionNote}
              </p>
            )}
          </div>

          <div className="pb-6 lg:hidden">
            <AgencyBlock isFr={isFr} top={top} display={display} t={t} />
          </div>
        </div>
      </div>

      {/* Honest trust strip: three items, no numbers. */}
      <div className="mt-2 border-t border-border-default">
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
