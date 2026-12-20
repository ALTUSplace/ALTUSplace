import { useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { trpc } from '@/lib/trpc';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatMad } from '@/lib/format';
import { cityLabelFr } from '@/data/moroccoCities';
import { toListingItem, type MappedListingItem } from '@/lib/listingMappers';
import { localizedTitle, originalLanguageProps } from '@/lib/i18n/listingContent';
import { MessageCircle, ArrowRight } from 'lucide-react';

/**
 * Search results, rebuilt on the Booking.com teardown.
 *
 * What is taken: the count as the page headline, a filter rail whose options
 * carry live counts, one card shape with the price in a fixed column so the
 * numbers line up, and a single action per card.
 *
 * What is not taken: the strikethrough price, the scarcity line, loyalty
 * badges and the availability funnel — none of them can be honoured by a
 * catalogue of ten demo listings whose transaction ends on WhatsApp.
 *
 * Arabic-first: the page is designed in RTL and mirrored for French. When a
 * listing has no French title the Arabic one is shown as the primary line with
 * a small language tag, not as a fallback notice.
 */

type Mode = 'car' | 'property' | 'all';

function Card({ item, isFr }: { item: MappedListingItem; isFr: boolean }) {
  const { language } = useLanguage();
  const title = localizedTitle(item, language as 'ar' | 'fr' | 'en');
  const specs = [
    item.specs?.year,
    item.specs?.seats ? `${item.specs.seats} ${isFr ? 'places' : 'مقاعد'}` : null,
    item.specs?.rooms ? `${item.specs.rooms} ${isFr ? 'pièces' : 'غرف'}` : null,
    item.specs?.area ?? null,
  ].filter(Boolean).slice(0, 3) as string[];

  const price = item.priceOnRequest ? (isFr ? 'Sur demande' : 'بالطلب') : formatMad(item.pricePerUnit, language);
  const agency = item.isDemo ? (isFr ? 'Annonce de démonstration' : 'عرض تجريبي') : item.providerName;
  const href = `/${item.type === 'car' ? 'car' : 'property'}/${item.id}`;

  return (
    <li className="border-t border-border-default py-4 sm:grid sm:grid-cols-[168px_minmax(0,1fr)_172px] sm:gap-4">
      <div className="flex gap-3 sm:contents">
      <Link href={href} className="block w-[104px] shrink-0 sm:w-auto">
        <img
          src={item.images?.[0] || item.image}
          alt={title.text}
          width={336}
          height={252}
          loading="lazy"
          decoding="async"
          className="h-[84px] w-full object-cover sm:aspect-[4/3] sm:h-auto"
        />
      </Link>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-bold text-ink-primary">{agency}</p>
        <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-tertiary">
          {isFr ? cityLabelFr(item.city) : item.city} · {item.type === 'car' ? (isFr ? 'Voiture' : 'سيارة') : isFr ? 'Logement' : 'مسكن'}
        </p>
        <Link href={href} className="mt-1 block text-[13px] font-semibold leading-snug text-ink-primary hover:underline">
          <span {...(title.isOriginal ? originalLanguageProps(true) : {})}>{title.text}</span>
          {title.isOriginal && (
            <span className="ms-1.5 align-middle text-[9px] font-medium uppercase tracking-[0.14em] text-ink-tertiary">
              {isFr ? 'AR' : 'بالعربية'}
            </span>
          )}
        </Link>
        {specs.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-1">
            {specs.map((spec) => (
              <li key={spec} className="border border-border-default px-1.5 py-0.5 text-[9px] text-ink-secondary">
                {spec}
              </li>
            ))}
          </ul>
        )}
      </div>

      </div>
      <div className="mt-3 flex items-end justify-between gap-3 sm:mt-0 sm:flex-col sm:items-end sm:justify-start">
        <div className="text-end">
          <p className="tnum whitespace-nowrap text-[17px] font-bold leading-none text-ink-primary">
            {price}
            {!item.priceOnRequest && (
              <span className="ms-1 text-[10px] font-medium text-ink-tertiary">{isFr ? '/ jour' : '/ اليوم'}</span>
            )}
          </p>
          <p className="mt-1 text-[9px] text-ink-tertiary">{isFr ? 'Caution à l’agence' : 'الضمان عند الوكالة'}</p>
        </div>
        <Link
          href={`${href}#contact`}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-ink-primary px-3 py-2 text-[11px] font-bold text-bg-base sm:mt-2 sm:w-auto"
        >
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {isFr ? 'Contacter l’agence' : 'راسل الوكالة'}
        </Link>
      </div>
    </li>
  );
}

export default function SearchV2() {
  const { language } = useLanguage();
  const isFr = language === 'fr';
  const [, setLocation] = useLocation();
  const { data } = trpc.listings.list.useQuery();

  const all = useMemo(
    () => (Array.isArray(data) ? data : []).map((row) => toListingItem(row as never)).filter((i) => i.images?.[0] || i.image),
    [data],
  );

  const [mode, setMode] = useState<Mode>('all');
  const [city, setCity] = useState('all');
  const [maxPrice, setMaxPrice] = useState(0);

  const byMode = all.filter((i) => (mode === 'all' ? true : i.type === mode));
  const ceiling = Math.max(0, ...all.map((i) => i.pricePerUnit || 0));
  const cap = maxPrice || ceiling;
  const rows = byMode.filter((i) => (city === 'all' || i.city === city) && (i.pricePerUnit || 0) <= cap);

  const cityCounts = useMemo(() => {
    const m = new Map<string, number>();
    byMode.forEach((i) => m.set(i.city, (m.get(i.city) ?? 0) + 1));
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  }, [byMode]);

  const t = {
    title: (n: number) =>
      isFr
        ? `${city === 'all' ? 'Toutes les villes' : city} : ${n} offre${n === 1 ? '' : 's'}`
        : `${city === 'all' ? 'كل المدن' : city}: ${n} ${n === 1 ? 'عرض' : n === 2 ? 'عرضان' : n <= 10 ? 'عروض' : 'عرضًا'}`,
    sub: isFr ? 'Prix à la journée, caution et contact de l’agence sur chaque offre.' : 'السعر اليومي والضمان والتواصل مع الوكالة في كل عرض.',
    filters: isFr ? 'Filtres' : 'التصفية',
    city: isFr ? 'Ville' : 'المدينة',
    type: isFr ? 'Type' : 'النوع',
    allTypes: isFr ? 'Tout' : 'الكل',
    car: isFr ? 'Voitures' : 'سيارات',
    property: isFr ? 'Logements' : 'مساكن',
    budget: isFr ? 'Budget par jour' : 'الميزانية في اليوم',
    allCities: isFr ? 'Toutes les villes' : 'كل المدن',
    empty: isFr ? 'Aucune offre avec ces filtres.' : 'لا توجد عروض بهذه التصفية.',
    reset: isFr ? 'Retirer les filtres' : 'احذف التصفية',
    sort: isFr ? 'Trier : prix croissant' : 'الترتيب: الأرخص أولاً',
  };

  return (
    <div className={`${isFr ? 'font-text-fr' : 'font-text-ar'} bg-bg-base`}>
      <div className="mx-auto max-w-[84rem] px-4 md:px-8">
        <div className="pt-4">
          <h1 className={`${isFr ? 'font-editorial-fr' : 'font-editorial-ar'} text-[1.35rem] leading-tight text-ink-primary sm:text-[1.7rem]`}>
            {t.title(rows.length)}
          </h1>
          <p className="mt-1 max-w-[60ch] text-[11px] leading-relaxed text-ink-secondary">{t.sub}</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-x-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          {/* Filter rail with live counts. */}
          <aside className="hidden border-t border-ink-primary/25 pt-3 lg:block lg:border-t-0 lg:pt-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.28em] text-ink-tertiary">{t.filters}</p>

            <div className="mt-3">
              <p className="text-[10px] font-bold text-ink-primary">{t.type}</p>
              <ul className="mt-1 space-y-1">
                {([['all', t.allTypes], ['car', t.car], ['property', t.property]] as Array<[Mode, string]>).map(([value, label]) => {
                  const count = value === 'all' ? all.length : all.filter((i) => i.type === value).length;
                  return (
                    <li key={value}>
                      <button
                        type="button"
                        onClick={() => { setMode(value); setCity('all'); }}
                        className={`flex w-full items-baseline justify-between gap-2 py-0.5 text-[12px] ${mode === value ? 'font-bold text-ink-primary' : 'text-ink-secondary hover:text-ink-primary'}`}
                      >
                        <span>{label}</span>
                        <span className="tnum text-[10px] text-ink-tertiary">{count}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-bold text-ink-primary">{t.city}</p>
              <ul className="mt-1 space-y-1">
                <li>
                  <button
                    type="button"
                    onClick={() => setCity('all')}
                    className={`flex w-full items-baseline justify-between gap-2 py-0.5 text-[12px] ${city === 'all' ? 'font-bold text-ink-primary' : 'text-ink-secondary hover:text-ink-primary'}`}
                  >
                    <span>{t.allCities}</span>
                    <span className="tnum text-[10px] text-ink-tertiary">{byMode.length}</span>
                  </button>
                </li>
                {cityCounts.map(([name, count]) => (
                  <li key={name}>
                    <button
                      type="button"
                      onClick={() => setCity(name)}
                      className={`flex w-full items-baseline justify-between gap-2 py-0.5 text-[12px] ${city === name ? 'font-bold text-ink-primary' : 'text-ink-secondary hover:text-ink-primary'}`}
                    >
                      <span>{name}</span>
                      <span className="tnum text-[10px] text-ink-tertiary">{count}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4">
              <label className="block text-[10px] font-bold text-ink-primary" htmlFor="v2-budget">
                {t.budget}
              </label>
              <input
                id="v2-budget"
                type="range"
                min={0}
                max={ceiling || 1000}
                step={50}
                value={cap}
                onChange={(event) => setMaxPrice(Number(event.target.value))}
                className="mt-2 w-full accent-[var(--accent-primary)]"
              />
              <p className="tnum mt-1 text-[10px] text-ink-tertiary">
                0 – {formatMad(cap, language)}
              </p>
            </div>

          </aside>

          {/* Phone: the filters fold away so the cards start on the first screen. */}
          <div className="lg:hidden">
            <div className="flex items-center gap-1.5 overflow-x-auto border-y border-ink-primary/20 py-2">
              {([['all', t.allTypes], ['car', t.car], ['property', t.property]] as Array<[Mode, string]>).map(([value, label]) => {
                const count = value === 'all' ? all.length : all.filter((i) => i.type === value).length;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => { setMode(value); setCity('all'); }}
                    className={`shrink-0 border px-2.5 py-1 text-[11px] font-semibold ${mode === value ? 'border-ink-primary bg-ink-primary text-bg-base' : 'border-border-default text-ink-secondary'}`}
                  >
                    {label} <span className="tnum opacity-70">{count}</span>
                  </button>
                );
              })}
              <span className="ms-auto shrink-0 text-[10px] text-ink-tertiary">
                {city === 'all' ? t.allCities : city}
              </span>
            </div>
            <details className="border-b border-ink-primary/20 py-2">
              <summary className="cursor-pointer list-none text-[11px] font-bold text-ink-primary">
                {t.filters} <span className="font-normal text-ink-tertiary">· {rows.length}</span>
              </summary>
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCity('all')}
                    className={`border px-2 py-0.5 text-[11px] ${city === 'all' ? 'border-ink-primary font-bold text-ink-primary' : 'border-border-default text-ink-secondary'}`}
                  >
                    {t.allCities} <span className="tnum text-ink-tertiary">{byMode.length}</span>
                  </button>
                  {cityCounts.map(([name, count]) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setCity(name)}
                      className={`border px-2 py-0.5 text-[11px] ${city === name ? 'border-ink-primary font-bold text-ink-primary' : 'border-border-default text-ink-secondary'}`}
                    >
                      {name} <span className="tnum text-ink-tertiary">{count}</span>
                    </button>
                  ))}
                </div>
                <label className="block text-[10px] font-bold text-ink-primary" htmlFor="v2-budget-m">
                  {t.budget}
                </label>
                <input
                  id="v2-budget-m"
                  type="range"
                  min={0}
                  max={ceiling || 1000}
                  step={50}
                  value={cap}
                  onChange={(event) => setMaxPrice(Number(event.target.value))}
                  className="w-full accent-[var(--accent-primary)]"
                />
                <p className="tnum text-[10px] text-ink-tertiary">0 – {formatMad(cap, language)}</p>
              </div>
            </details>
          </div>

          {/* The list. */}
          <div className="pb-10">
            <div className="flex items-baseline justify-between border-b border-ink-primary/25 pb-1.5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-tertiary">{t.sort}</p>
              <p className="tnum text-[9px] text-ink-tertiary">{rows.length}</p>
            </div>

            {rows.length === 0 ? (
              <div className="mt-6 border border-dashed border-ink-primary/25 px-4 py-8 text-center">
                <p className="text-[13px] font-semibold text-ink-primary">{t.empty}</p>
                <button
                  type="button"
                  onClick={() => { setMode('all'); setCity('all'); setMaxPrice(0); }}
                  className="mt-2 inline-flex items-center gap-1.5 border-b border-ink-primary/30 pb-0.5 text-[11px] font-bold text-ink-primary"
                >
                  {t.reset}
                  <ArrowRight className="h-3 w-3 rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <ul>
                {[...rows].sort((a, b) => (a.pricePerUnit || 0) - (b.pricePerUnit || 0)).map((item) => (
                  <Card key={item.id} item={item} isFr={isFr} />
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
