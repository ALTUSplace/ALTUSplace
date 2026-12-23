import { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react';
import SearchV2 from '@/pages/SearchV2';
import { useLocation } from 'wouter';
import { ListingItem } from '@/data/altusplace';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Filter, Star, Users, Car as CarIcon, ArrowUpDown, Award, MapPin, Scale, X, Eye, Home, Map, LayoutGrid, Maximize2, Search as SearchIcon, SlidersHorizontal, ChevronDown, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/contexts/LanguageContext';
import { useFavorites } from '@/hooks/useFavorites';
import { MOROCCO_CENTER, cityToCoords, resolveListingCoords } from '@/lib/mapbox';
import { OptimizedImage } from '@/components/OptimizedImage';
import { ListingCard, ListingCardSkeleton } from '@/components/ui/ListingCard';
import { PartnerVerifiedBadge } from '@/components/ui/PartnerVerifiedBadge';
import { DemoListingBadge } from '@/components/ui/DemoListingBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { isCarCategory, isPropertyCategory } from '@/lib/categories';
import { CitySelect } from '@/components/CitySelect';
import { SearchBar, type SearchBarValues } from '@/components/SearchBar';
import { bookingDateMessage, validateBookingDates } from '@shared/bookingDates';
import { toListingItem, type MappedListingItem } from '@/lib/listingMappers';
import { cityLabel, matchListingCity, nearbyCitiesFor, resolveCitySlug } from '@/data/moroccoCities';
import { localizedTitle, localizedDescription, originalLanguageProps } from '@/lib/i18n/listingContent';
import { formatMad } from '@/lib/format';
import { buildSupportWhatsAppUrl } from '@/lib/whatsapp';
import { useSEO } from '@/lib/seo';
import { filterMarketplaceListings } from '@/lib/listingFilters';
import { formatPriceAmount, PRICE_UNIT_LABEL_KEY } from '@/lib/pricing';
import { scrollToPageTop } from '@/lib/scroll';
import { searchCopy } from "@/lib/searchCopy";
import {
  categoryCanonicalPath,
  categoryCopyFor,
  categoryKindFromType,
  isIndexableSearchView,
} from "@shared/routes/categoryPages";

// Loaded lazily, not statically: MapboxSearchMap renders the clustered map and,
// on mount, pulls in the ~1.9 MB mapbox-gl module plus its stylesheet. It is
// only shown in map view (viewMode defaults to 'grid'), so a static import
// would put the map UI in the Search route chunk and fetch it for every visitor
// who never opens the map. The build keeps it in its own chunk.
const MapboxSearchMap = lazy(() => import('@/components/MapboxSearchMap'));

const listingRoute = (item: ListingItem) => (item.type === 'property' ? `/property/${item.id}` : `/car/${item.id}`);


/**
 * The results line reads "12 offres disponibles", not "Résultat(s) : 12
 * offre(s) disponible(s)": a count with no plural rule is what produced the
 * parenthesised forms. The number stays a separate span so it can be bold.
 */
function resultsCountLabel(language: 'ar' | 'fr' | 'en', count: number): { before: string; after: string } {
  const plural = count > 1;
  if (language === 'fr') return { before: '', after: plural ? ' offres disponibles' : ' offre disponible' };
  if (language === 'en') return { before: '', after: plural ? ' available offers' : ' available offer' };
  return { before: 'تم العثور على', after: plural ? ' عروض متاحة' : ' عرض متاح' };
}

export default function Search() {
  // Results rebuild lives behind `?results=v2` until it is chosen.
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('results') === 'v2') {
    return <SearchV2 />;
  }
  const [, setLocation] = useLocation();
  const { language, t, direction } = useLanguage();
  const favorites = useFavorites();
  const searchParams = new URLSearchParams(window.location.search);

  const rawCity = searchParams.get('city') || 'all';
  const resolvedCity = resolveCitySlug(rawCity);

  const naturalQuery = searchParams.get('q') || '';
  const brandParam = searchParams.get('brand') || '';
  const categoryParam = searchParams.get('category') || '';
  const startDateParam = searchParams.get('startDate') || undefined;
  const endDateParam = searchParams.get('endDate') || undefined;
  const [cityFilter, setCityFilter] = useState(resolvedCity);
  // Filters initialize from validated URL params: unknown values fall back to
  // the sane defaults instead of being trusted into state, and maxPrice is
  // clamped to the slider's 200–5000 range in 100-step units.
  const [typeFilter, setTypeFilter] = useState<'all' | 'car' | 'property' | 'office'>(() => {
    const raw = searchParams.get('type');
    return raw === 'car' || raw === 'property' || raw === 'office' ? raw : 'all';
  });
  const [searchQuery, setSearchQuery] = useState(naturalQuery);
  const [maxPrice, setMaxPrice] = useState<number>(() => {
    const param = searchParams.get('maxPrice');
    if (!param?.trim()) return 4000;
    const raw = Number(param);
    if (!Number.isFinite(raw)) return 4000;
    return Math.min(5000, Math.max(200, Math.round(raw / 100) * 100));
  });
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState(maxPrice);
  const [excellenceOnly, setExcellenceOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'recommended' | 'price-asc' | 'price-desc' | 'rating' | 'newest'>(() => {
    const raw = searchParams.get('sort');
    return raw === 'price-asc' || raw === 'price-desc' || raw === 'rating' || raw === 'newest' ? raw : 'recommended';
  });
  // Mobile-only: below `lg` the filter panel is collapsed behind a toggle so it
  // cannot push the results a full screen down; from `lg` it is always open.
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Dates in the URL go through the same rule the server applies. An invalid
  // range used to be dropped silently, so a visitor who arrived with dates in
  // the past, or with the end before the start, saw the full catalogue and had
  // no way to know the filter had been thrown away.
  const initialDateCheck =
    startDateParam && endDateParam ? validateBookingDates(startDateParam, endDateParam) : null;
  const [dateNotice, setDateNotice] = useState<string | null>(
    initialDateCheck && !initialDateCheck.ok ? bookingDateMessage(initialDateCheck.problem) : null,
  );
  const [activeDates, setActiveDates] = useState<{ startDate?: string; endDate?: string }>(
    initialDateCheck && !initialDateCheck.ok
      ? {}
      : { startDate: startDateParam, endDate: endDateParam },
  );
  const listingInput = useMemo(() => ({ startDate: activeDates.startDate, endDate: activeDates.endDate }), [activeDates]);
  const listingsQuery = trpc.listings.list.useQuery(listingInput);
  const serverListings = useMemo(
    () => filterMarketplaceListings((listingsQuery.data ?? []).map(toListingItem)),
    [listingsQuery.data],
  );

  // Localized amount + unit, or "price on request" when the price is not
  // publishable. Consumers render this instead of mixing priceUnit/unitLabel.
  const priceText = (item: MappedListingItem) =>
    item.priceOnRequest ? t('priceOnRequest') : `${formatPriceAmount(item.pricePerUnit, language)} ${t(PRICE_UNIT_LABEL_KEY[item.priceUnit])}`;

  // ميزة العرض السريع (Quick View Modal)
  const [quickViewItem, setQuickViewItem] = useState<MappedListingItem | null>(null);

  // عرض الخريطة التفاعلية
  const [viewMode, setViewMode] = useState<'grid' | 'map'>(() =>
    searchParams.get('view') === 'map' ? 'map' : 'grid',
  );
  const [mapFullscreen, setMapFullscreen] = useState(false);
  const [mapRegion, setMapRegion] = useState(() => ({
    center: resolvedCity !== 'all' ? (cityToCoords(resolvedCity) ?? MOROCCO_CENTER) : MOROCCO_CENTER,
    zoom: 7,
  }));
  const [mapRadius, setMapRadius] = useState(25);

  // The price slider drives a 350ms-debounced value used by the filter memo,
  // the URL sync and hasActiveFilters, so intermediate drag positions never
  // re-shuffle results or rewrite the address bar on every tick.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedMaxPrice(maxPrice), 350);
    return () => clearTimeout(timer);
  }, [maxPrice]);

  const mapSearch = trpc.listings.search.useQuery(
    viewMode === 'map'
      ? {
          lat: mapRegion.center.lat,
          lng: mapRegion.center.lng,
          radiusKm: mapRadius,
          // Respect the active type filter. This was hardcoded to 'car', which
          // meant property listings could never appear on the map.
          //
          // VERIFIED that properties do reach the map and route to /property/:
          // verify-map-interactions.mjs injects both cars and properties into
          // this response and exercises a property pin end to end.
          // NOT VERIFIED: the query itself. No database is available in the
          // verification environment, so these params are filled in but never
          // reach a real query — radius/price/q/paging behaviour is untested,
          // and pageSize 200 is likewise unexercised against real rows.
          type: typeFilter === 'all' ? undefined : (typeFilter as 'car' | 'property' | 'office'),
          maxPrice: debouncedMaxPrice,
          q: searchQuery.trim() || undefined,
          sort: 'distance',
          pageSize: 200,
        }
      : undefined,
    { enabled: viewMode === 'map', staleTime: 15_000 },
  );

  const mapMarkers = useMemo(() => (mapSearch.data?.items ?? []).map((item) => {
    const li = toListingItem(item);
    const coords = resolveListingCoords(item.lat, item.lng, item.city) ?? MOROCCO_CENTER;
    return {
      id: li.id,
      title: li.title,
      type: li.type,
      city: li.city,
      pricePerUnit: li.pricePerUnit,
      unitLabel: li.unitLabel,
      image: li.image,
      lat: coords.lat,
      lng: coords.lng,
    };
  }), [mapSearch.data]);

  // ميزة المقارنة (Side-by-Side Comparison)
  const [compareList, setCompareList] = useState<MappedListingItem[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const toggleCompare = (item: MappedListingItem) => {
    if (compareList.find(c => c.id === item.id)) {
      setCompareList(compareList.filter(c => c.id !== item.id));
      toast.info(t('compareRemoved'));
    } else {
      if (compareList.length >= 2) {
        toast.error(t('compareLimit'));
        return;
      }
      setCompareList([...compareList, item]);
      toast.success(t('compareAdded'));
    }
  };

  const filteredListings = useMemo(() => {
    return serverListings.filter((item: ListingItem) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      // City matching resolves aliases/French spellings to the canonical
      // Arabic name instead of failing on literal equality.
      if (cityFilter !== 'all' && !matchListingCity(item.city, cityFilter)) return false;
      if (item.pricePerUnit > debouncedMaxPrice) return false;
      if (brandParam) {
        const b = brandParam.toLowerCase();
        if (!item.title.toLowerCase().includes(b) && !item.category.toLowerCase().includes(b)) return false;
      }
      if (categoryParam) {
        const c = categoryParam.toLowerCase();
        if (!item.category.toLowerCase().includes(c) && !item.title.toLowerCase().includes(c) && !item.description.toLowerCase().includes(c)) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches = item.title.toLowerCase().includes(q) ||
                        item.description.toLowerCase().includes(q) ||
                        item.city.toLowerCase().includes(q) ||
                        item.category.toLowerCase().includes(q) ||
                        item.features.some(f => f.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    }).sort((a: ListingItem, b: ListingItem) => {
      if (sortBy === 'price-asc') return a.pricePerUnit - b.pricePerUnit;
      if (sortBy === 'price-desc') return b.pricePerUnit - a.pricePerUnit;
      if (sortBy === 'rating') return (b.rating ?? 0) - (a.rating ?? 0);
      // Newest first: ListingItem carries no createdAt, so the numeric
      // auto-increment id is the closest reliable recency signal.
      if (sortBy === 'newest') return Number.parseInt(String(b.id), 10) - Number.parseInt(String(a.id), 10);
      return 0;
    });
  }, [serverListings, cityFilter, typeFilter, debouncedMaxPrice, sortBy, searchQuery, brandParam, categoryParam, excellenceOnly]);

  // Number of user-applied filters (view mode excluded — it is presentation,
  // not a filter). Drives the badge on the collapsed mobile panel, so a closed
  // panel still shows that the results are being narrowed.
  const activeFilterCount = [
    cityFilter !== 'all',
    typeFilter !== 'all',
    searchQuery.trim() !== '',
    debouncedMaxPrice !== 4000,
    sortBy !== 'recommended',
  ].filter(Boolean).length;

  // The category is not a filter: `?type=car` is the car landing page and keeps
  // its own canonical. Everything else here (city, query, price, sort, map,
  // empty results) is a thin view that canonicalizes to the category URL.
  const hasActiveFilters =
    cityFilter !== 'all' ||
    searchQuery.trim() !== '' ||
    Boolean(brandParam || categoryParam) ||
    debouncedMaxPrice !== 4000 ||
    sortBy !== 'recommended' ||
    viewMode === 'map';
  const resultsEmpty = !listingsQuery.isLoading && !listingsQuery.error && filteredListings.length === 0;
  const categoryKind = categoryKindFromType(typeFilter);
  const categoryCopy = categoryKind ? categoryCopyFor(categoryKind, language) : null;
  const canonicalPath = categoryKind ? categoryCanonicalPath(categoryKind) : '/search';
  // Only the car view is a landing page of its own; the property view points at
  // /properties/for-rent, and the untyped view is the search tool.
  const isThinSearch =
    hasActiveFilters || resultsEmpty || !categoryKind || !isIndexableSearchView(categoryKind);
  useSEO({
    title: categoryCopy?.title ?? searchCopy(language).title,
    description: categoryCopy?.description ?? searchCopy(language).description,
    path: canonicalPath,
    canonicalPath,
    language,
    robots: isThinSearch ? 'noindex, follow' : 'index, follow, max-image-preview:large',
  });

  const [isSearching, setIsSearching] = useState(false);

  // Filters are reflected into the URL (replace, no history spam) so results
  // stay shareable/bookmarkable. Skips the initial mount to keep clean URLs.
  const isFirstFiltersRender = useRef(true);
  useEffect(() => {
    if (isFirstFiltersRender.current) {
      isFirstFiltersRender.current = false;
      return;
    }
    const params = new URLSearchParams();
    if (cityFilter !== 'all') params.set('city', cityFilter);
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (debouncedMaxPrice !== 4000) params.set('maxPrice', String(debouncedMaxPrice));
    if (sortBy !== 'recommended') params.set('sort', sortBy);
    if (viewMode !== 'grid') params.set('view', viewMode);
    if (activeDates.startDate) params.set('startDate', activeDates.startDate);
    if (activeDates.endDate) params.set('endDate', activeDates.endDate);
    const searchString = params.toString();
    const next = searchString ? `/search?${searchString}` : '/search';
    const current = window.location.pathname + window.location.search;
    if (next !== current) setLocation(next, { replace: true });
  }, [cityFilter, typeFilter, searchQuery, debouncedMaxPrice, sortBy, viewMode, activeDates, setLocation]);

  // Wouter reuses this component across /search navigations, so the city
  // useState above only runs on a cold mount. The navbar pickers write
  // ?city=<slug> straight to the URL; without this the URL changed but the grid
  // kept showing the previous city. Push the URL's city into state when it
  // actually changes, and bring the viewport back to the top of the new results.
  // The prev-value guard keeps this from fighting the sidebar CitySelect, which
  // calls applyCityFilter directly and lets the URL-sync effect echo it back.
  const prevUrlCity = useRef(resolvedCity);
  useEffect(() => {
    if (prevUrlCity.current === resolvedCity) return;
    prevUrlCity.current = resolvedCity;
    setCityFilter(resolvedCity);
    scrollToPageTop();
  }, [resolvedCity]);

  // Single entry point for city changes made on this page, so the sidebar
  // filter and the nearby-city chips get the same scroll-to-top behaviour as
  // the navbar pickers.
  const applyCityFilter = (city: string) => {
    setCityFilter(city);
    scrollToPageTop();
  };

  // The pills follow the tab. They used to be one list for both verticals, so
  // the properties tab offered «دفع رباعي» and «سيدان» next to «شقة» and
  // «فيلا»: a 4x4 filter for someone looking for an apartment.
  const CAR_PILLS = [
    { key: 'catAll', type: 'all', q: '' },
    { key: 'catSuv', type: 'car', q: 'SUV' },
    { key: 'catSedan', type: 'car', q: 'سيدان' },
  ] as const;
  const PROPERTY_PILLS = [
    { key: 'catAll', type: 'all', q: '' },
    { key: 'catApartment', type: 'property', q: 'شقة' },
    { key: 'catVilla', type: 'property', q: 'فيلا' },
    { key: 'catStudio', type: 'property', q: 'استوديو' },
  ] as const;
  const categoryPills = typeFilter === 'property' ? PROPERTY_PILLS : CAR_PILLS;
  const activeCategoryKey = categoryPills.find((pill) => pill.type === typeFilter && pill.q === searchQuery)?.key ?? null;
  const applyCategoryPill = (pill: (typeof categoryPills)[number]) => {
    setTypeFilter(pill.type);
    setSearchQuery(pill.q);
  };

  // Compact search bar submits: switch the vertical, update filters + dates.
  const handleCompactSearch = (values: SearchBarValues) => {
    setTypeFilter(values.type);
    if (values.city && values.city !== 'all') setCityFilter(values.city);
    if (values.startDate && values.endDate) {
      const check = validateBookingDates(values.startDate, values.endDate);
      if (!check.ok) {
        setDateNotice(bookingDateMessage(check.problem));
        return;
      }
    }
    setDateNotice(null);
    setActiveDates({ startDate: values.startDate, endDate: values.endDate });
  };

  // Single reset path for every control the filter panel exposes, so the
  // "Réinitialiser" button cannot drift from the list of filters.
  const resetFilters = () => {
    setCityFilter('all');
    setTypeFilter('all');
    setMaxPrice(4000);
    setDebouncedMaxPrice(4000);
    setExcellenceOnly(false);
    setSearchQuery('');
    setSortBy('recommended');
    setViewMode('grid');
  };

  // Hub heading follows the active vertical: cars, properties, or the generic
  // guide when no type filter is applied.
  const hubTitleKey = typeFilter === 'car' ? 'searchHubTitleCars' : typeFilter === 'property' ? 'searchHubTitleProperties' : 'searchHubTitle';
  const hubSubtitleKey = typeFilter === 'car' ? 'searchHubSubtitleCars' : typeFilter === 'property' ? 'searchHubSubtitleProperties' : 'searchHubSubtitle';

  // Rich empty state. These are deliberately honest actions: there is no
  // notification/alert backend, so "Set Alert" stores the city locally under
  // altusplace_city_alerts (no phantom promise of real-time push), and the
  // support CTA opens the concierge WhatsApp line with a pre-filled message.
  const cityDisplay = cityLabel(cityFilter, language);
  const nearbyCities = nearbyCitiesFor(cityFilter, 3);

  const saveCityAlert = () => {
    if (!cityFilter || cityFilter === 'all') {
      toast.error(
        language === 'fr'
          ? "Choisissez d'abord une ville pour créer une alerte"
          : language === 'en'
            ? 'Choose a city first to create an alert'
            : 'اختر مدينة أولاً لإنشاء تنبيه',
      );
      return;
    }
    try {
      const key = 'altusplace_city_alerts';
      const current: Array<{ city: string; createdAt: string }> = JSON.parse(localStorage.getItem(key) ?? '[]');
      const alerts = Array.isArray(current) ? current : [];
      if (!alerts.some((a) => a?.city === cityFilter)) {
        alerts.push({ city: cityFilter, createdAt: new Date().toISOString() });
        localStorage.setItem(key, JSON.stringify(alerts));
      }
      toast.success(t('alertSaved'));
    } catch {
      toast.error(
        language === 'fr'
          ? "Impossible d'enregistrer l'alerte"
          : language === 'en'
            ? 'Could not save the alert'
            : 'تعذّر حفظ التنبيه',
      );
    }
  };

  const openSupportChat = () => {
    const url = buildSupportWhatsAppUrl(t('waAlertSupportMessage').replace('{city}', cityFilter));
    // No concierge number configured: do nothing rather than open a blank tab.
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-20" dir={direction}>
      <div className="container mx-auto px-4 space-y-8">

        {/* شريط عائم للمقارنة */}
        {compareList.length > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-bg-elevated/95 backdrop-blur-xl border border-accent-clay/40 p-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in fade-in-50">
            <div className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-accent-clay" />
              <span className="text-xs font-bold text-ink-primary">{t('compareBarTitle')} ({compareList.length}/2):</span>
            </div>
            <div className="flex items-center gap-2">
              {compareList.map(c => (
                <span key={c.id} className="bg-bg-muted border border-border-default text-xs px-3 py-1 rounded-xl text-ink-secondary flex items-center gap-2">
                  {c.title}
                  <button onClick={() => toggleCompare(c)} aria-label={t('ariaRemoveFromComparison')} className="text-accent-red hover:opacity-80"><X className="w-3.5 h-3.5" /></button>
                </span>
              ))}
            </div>
            {compareList.length === 2 && (
              <Button
                onClick={() => setShowCompareModal(true)}
                className="bg-accent-clay hover:bg-accent-clay-hover text-[var(--primary-ink)] font-bold text-xs px-4 py-2 rounded-xl shadow-lg"
              >
                {t('compareNow')}
              </Button>
            )}
          </div>
        )}

        {/* Unified search bar — persists on results (Kayak pattern) */}
        <SearchBar variant="compact" initialTab={typeFilter === 'property' ? 'property' : 'car'} onSubmit={handleCompactSearch} />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary">{categoryCopy?.h1 ?? t(hubTitleKey)}</h1>
            <p className="text-ink-secondary text-sm leading-relaxed">{t(hubSubtitleKey)}</p>
          </div>
        </div>

        {/* Horizontal category pills */}
        <div className="pill-rail no-scrollbar">
          {categoryPills.map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => applyCategoryPill(pill)}
              className={`shrink-0 min-h-[44px] flex items-center justify-center rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                activeCategoryKey === pill.key
                  ? 'border-accent-clay bg-accent-clay text-[var(--primary-ink)] shadow-[var(--shadow-clay)]'
                  : 'border-border-default bg-bg-surface text-ink-secondary hover:border-accent-clay hover:text-accent-clay'
              }`}
            >
              {t(pill.key)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Filters column. Below `lg` the panel is collapsed behind a toggle so
              it cannot push the results a full screen down; the wrapper stays the
              grid item, so `lg:sticky` still has its grid area to travel in. */}
          <div className="lg:col-span-1 lg:sticky lg:top-28 h-fit">
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="search-filters-panel"
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-bg-surface px-4 text-sm font-bold text-ink-primary shadow-sm transition-colors hover:bg-bg-muted lg:hidden"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-accent-clay" aria-hidden="true" />
                {t('advancedFilters')}
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-clay px-1.5 text-[10px] font-black text-[var(--primary-ink)]">
                    {activeFilterCount}
                  </span>
                )}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-ink-tertiary transition-transform duration-200 ${filtersOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            <div
              id="search-filters-panel"
              className={`${filtersOpen ? 'mt-4 block' : 'hidden'} bg-bg-surface border border-border-subtle p-6 rounded-3xl space-y-6 shadow-xl lg:mt-0 lg:block`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-2">
                <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
                  <Filter className="w-5 h-5 text-accent-clay" />
                  <span>{t('advancedFilters')}</span>
                </h2>
                {/* Reset. The heading row gets only 174px of content width at
                    1024px and 238px from 1280px up, while the heading itself
                    needs up to 168px ("Advanced filters") and the labelled
                    button up to 168px ("Réinitialiser les filtres") — so the two
                    cannot share a line in every locale. Narrow: the button takes
                    its own full-width row under the heading (text still on one
                    line, and the panel's biggest tap target). Wide (`xl`): a 44px
                    icon button sitting beside the heading, with the label kept as
                    the accessible name and mirrored in the tooltip. */}
                <button
                  type="button"
                  onClick={resetFilters}
                  title={t('resetFilters')}
                  className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border-default px-3 text-xs font-bold text-accent-clay dark:text-accent-clay-hover transition-colors hover:border-accent-clay hover:bg-accent-clay/10 xl:w-11 xl:gap-0 xl:px-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="xl:sr-only">{t('resetFilters')}</span>
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-ink-secondary">{t('naturalSearch')}</label>
                <input
                  type="text"
                  placeholder={t('searchPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-11 bg-bg-muted border border-border-default text-ink-primary rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-accent-clay"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-ink-secondary">{t('city')}</label>
                <CitySelect
                  value={cityFilter}
                  onChange={applyCityFilter}
                  includeAll
                  className="w-full min-h-11 bg-bg-muted border-border-default rounded-xl px-3 py-2 text-sm text-ink-primary focus:outline-none focus:border-accent-clay"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-ink-secondary">{t('filterCategory')}</label>
                <div className="grid grid-cols-3 gap-1.5 bg-bg-muted border border-border-default rounded-xl p-1.5">
                  {([['all', t('catAll')], ['car', t('cars')], ['property', t('properties')]] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setTypeFilter(value)}
                      aria-pressed={typeFilter === value}
                      className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-accent-clay ${
                        typeFilter === value ? 'bg-accent-clay text-[var(--primary-ink)] shadow-lg' : 'text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink-secondary">{t('maxPrice')}</span>
                  {/* The money formatter, not the locale number formatter: an
                      English page printed "4,000 MAD" here while every other
                      price on the site grouped with a dot. Digits do not change
                      with the language, the currency word does. */}
                  <span className="text-accent-clay font-bold">{formatMad(maxPrice, language)}</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max="5000"
                  step="100"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full min-h-11 accent-accent-clay bg-bg-muted cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-6">
            {/* A date range that cannot be used says so, instead of quietly
                showing the whole catalogue as if nothing had been asked. */}
            {dateNotice && (
              <div
                role="status"
                className="rounded-xl border border-border-default bg-bg-muted px-4 py-3 text-sm text-ink-secondary"
              >
                {dateNotice}
              </div>
            )}
            <div className="bg-bg-surface border border-border-subtle p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-sm text-ink-secondary">
                {(() => {
                  const label = resultsCountLabel(language, filteredListings.length);
                  return (
                    <>
                      {label.before ? `${label.before} ` : null}
                      <span className="text-accent-clay font-bold">{filteredListings.length}</span>
                      {label.after}
                    </>
                  );
                })()}
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                {/* View Toggle Buttons */}
                <div className="flex items-center bg-bg-muted border border-border-default rounded-xl p-1">
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      viewMode === 'grid'
                        ? 'bg-accent-clay text-[var(--primary-ink)] shadow-lg'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    {t('viewGrid')}
                  </button>
                  <button
                    onClick={() => setViewMode('map')}
                    className={`flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      viewMode === 'map'
                        ? 'bg-accent-clay text-[var(--primary-ink)] shadow-lg'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <Map className="w-3.5 h-3.5" />
                    {t('viewMap')}
                  </button>
                  {viewMode === 'map' && (
                    <button
                      type="button"
                      onClick={() => setMapFullscreen(true)}
                      aria-label={t('expandMapAria')}
                      title={t('expandMap')}
                      className="flex min-h-9 w-9 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-bg-muted hover:text-ink-primary"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="hidden sm:block w-px h-6 bg-border-default" />
                <ArrowUpDown className="w-4 h-4 text-accent-clay" />
                <span className="text-xs text-ink-secondary">{t('sortBy')}:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="bg-bg-muted border border-border-default rounded-xl px-3 py-1.5 text-xs text-ink-primary focus:outline-none focus:border-accent-clay"
                >
                  <option value="recommended">{t('sortRecommended')}</option>
                  <option value="price-asc">{t('lowestPrice')}</option>
                  <option value="price-desc">{t('highestPrice')}</option>
                  <option value="rating">{t('sortRating')}</option>
                  <option value="newest">{t('newest')}</option>
                </select>
              </div>
            </div>

            {listingsQuery.isLoading && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <ListingCardSkeleton key={i} />
                ))}
              </div>
            )}
            {listingsQuery.error && (
              <ErrorState
                title={t('listingsLoadErrorTitle') || 'Unable to load listings'}
                message={t('listingsLoadError') || 'Something went wrong while fetching listings.'}
                onRetry={() => listingsQuery.refetch()}
              />
            )}
            {!listingsQuery.isLoading && !listingsQuery.error && filteredListings.length === 0 && (
              <EmptyState
                icon="search"
                title={
                  cityFilter !== 'all'
                    ? `${t('noMatchesInCity')} ${cityDisplay}`
                    : (t('noMatchingListings') || 'No listings found')
                }
                description={
                  cityFilter === 'all'
                    ? (t('noMatchingListingsDesc') || 'Try adjusting your filters or search in a different city.')
                    : undefined
                }
                actions={
                  cityFilter !== 'all'
                    ? [
                        { label: t('setAlert'), onClick: saveCityAlert },
                        { label: t('waContactSupport'), onClick: openSupportChat },
                      ]
                    : [{ label: t('waContactSupport'), onClick: openSupportChat }]
                }
              >
                {cityFilter !== 'all' && nearbyCities.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-semibold text-ink-secondary">{t('tryNearbyAreas')}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {nearbyCities.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => applyCityFilter(c)}
                          className="rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-accent-clay transition-colors hover:border-accent-clay hover:bg-accent-clay hover:text-[var(--primary-ink)]"
                        >
                          {cityLabel(c, language)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </EmptyState>
            )}

            {/* Grid View */}
            {viewMode === 'grid' && filteredListings.length > 0 && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredListings.map((item) => (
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
                    type={item.type === 'car' ? 'car' : 'property'}
                    rating={item.rating}
                    reviewCount={item.reviewCount}
                    startDate={activeDates.startDate}
                    endDate={activeDates.endDate}
                    isFavorite={favorites.isFavorite(Number(item.id))}
                    onToggleFavorite={() => favorites.toggleFavorite(Number(item.id))}
                    specs={{
                      transmission: item.specs?.transmission,
                      fuel: item.specs?.fuel,
                      seats: item.specs?.seats ? Number(item.specs.seats) : undefined,
                      rooms: item.specs?.rooms ? Number(item.specs.rooms) : undefined,
                      area: item.specs?.area,
                      year: item.specs?.year,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Map View */}
            {viewMode === 'map' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 min-w-0">
                  <Suspense
                    fallback={
                      // Matches the map's 640px height so switching to map view
                      // does not shift the page while the chunk is fetched.
                      <div
                        aria-hidden="true"
                        className="h-[640px] w-full animate-pulse rounded-3xl border border-border bg-muted"
                      />
                    }
                  >
                    <MapboxSearchMap
                      listings={mapMarkers}
                      center={mapRegion.center}
                      radiusKm={mapRadius}
                      onSelectListing={(listing) =>
                        // Route by listing type: properties used to dead-end on
                        // /car/<id> because the map was car-only.
                        //
                        // VERIFIED end to end by verify-map-interactions.mjs: the
                        // popup CTA reaches /car/1007 and /property/1017, i.e. both
                        // directions, against the production build.
                        //
                        // CAVEAT: this only routes correctly if `listing.type` is
                        // itself right, and that comes from isCarCategory. It
                        // used to be a deny-list, so an unlisted category (a shop
                        // or a house) was classified as a car and landed on
                        // /car/<id> here too. Fixed: both sides now delegate to
                        // shared/listingCategory.ts, which matches vehicles
                        // positively. See README "Known defect" and
                        // tests/unit/listing-category.test.ts.
                        setLocation(listing.type === 'property' ? `/property/${listing.id}` : `/car/${listing.id}`)
                      }
                      onViewportChange={(viewport) => setMapRegion({ center: viewport.center, zoom: viewport.zoom })}
                      // fullscreen / onExitFullscreen / pageSize 200 are NOT
                      // verified: both need a database-backed result set to be
                      // meaningful, and neither was exercised.
                      fullscreen={mapFullscreen}
                      onExitFullscreen={() => setMapFullscreen(false)}
                      height="640px"
                    />
                  </Suspense>
                </div>

                {!mapFullscreen && (
                <div className="space-y-4">
                  <div className="bg-bg-surface border border-border-subtle rounded-2xl p-4 space-y-3 shadow-sm">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-ink-secondary">{t('searchRadius')}</label>
                      <span className="text-xs font-bold text-accent-clay">{mapRadius} {t('mapKmUnit')}</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="150"
                      step="5"
                      value={mapRadius}
                      onChange={(e) => setMapRadius(Number(e.target.value))}
                      className="w-full accent-accent-clay bg-bg-muted cursor-pointer"
                    />
                  </div>

                  <div className="bg-bg-surface border border-border-subtle rounded-2xl p-4 space-y-3 shadow-sm">
                    <div className="text-xs font-bold text-ink-primary border-b border-border-subtle pb-2">
                      {t('mapResultsTitle')} — <span className="text-accent-clay">{mapSearch.data?.total ?? 0}</span>
                    </div>
                    {mapSearch.isLoading && (
                      <div className="flex items-center justify-center py-8 text-xs text-ink-secondary">{t('mapSearchingArea')}</div>
                    )}
                    {!mapSearch.isLoading && (mapSearch.data?.total ?? 0) === 0 && (
                      <p className="text-xs text-ink-secondary leading-relaxed">{t('mapNoResults')}</p>
                    )}
                    <div className="space-y-3 max-h-[520px] overflow-y-auto ps-1">
                      {filterMarketplaceListings((mapSearch.data?.items ?? []).map(toListingItem)).map((li) => {
                        return (
                          <div key={li.id} className="flex gap-3 bg-bg-muted border border-border-subtle rounded-xl p-3 items-center">
                            <img
                              src={li.image}
                              alt={li.title}
                              loading="lazy"
                              className="w-16 h-16 object-cover rounded-lg flex-shrink-0"
                            />
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <h3 className="text-xs font-bold text-ink-primary line-clamp-1 flex-1" dir="auto">{li.title}</h3>
                                {li.providerVerified && <PartnerVerifiedBadge className="shrink-0 px-2 py-0.5 text-[9px]" />}
                                {li.isDemo && <DemoListingBadge className="shrink-0 px-2 py-0.5 text-[9px]" />}
                              </div>
                              <p className="text-[11px] text-ink-secondary flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> <span dir="auto">{li.city}</span>
                              </p>
                              <div className="text-xs font-extrabold text-accent-clay">{priceText(li)}</div>
                            </div>
                            <button
                              onClick={() => setLocation(listingRoute(li))}
                              className="self-center bg-accent-clay hover:bg-accent-clay-hover text-[var(--primary-ink)] text-[11px] font-bold px-3 py-1.5 rounded-full shrink-0"
                            >
                              {t('mapViewListing')}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* نافذة العرض السريع المنبثقة (Quick View Modal) */}
      {quickViewItem && (
        <div className="fixed inset-0 z-50 bg-ink-primary/60 dark:bg-[#1C1C1E]/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-bg-surface border border-border-subtle rounded-3xl max-w-2xl w-full p-8 space-y-6 shadow-2xl relative animate-in zoom-in-95">
            <button
              onClick={() => setQuickViewItem(null)}
              aria-label={t('close')}
              className="absolute top-6 left-6 text-ink-tertiary hover:text-ink-primary bg-bg-muted p-2 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative h-64 rounded-2xl overflow-hidden">
              <OptimizedImage
                src={quickViewItem.image}
                srcSet={`${quickViewItem.image} 800w`}
                sizes="(max-width: 768px) 100vw, 672px"
                alt={quickViewItem.title}
                loading="lazy"
                decoding="async"
                width={800}
                height={512}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-4 right-4 bg-accent-clay text-[var(--primary-ink)] px-3 py-1 rounded-full text-xs font-bold" dir="auto">
                {cityLabel(quickViewItem.city, language)}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-accent-clay font-bold">{quickViewItem.providerName}</span>
                  <h2 className="text-xl font-black text-ink-primary" {...originalLanguageProps(localizedTitle(quickViewItem, language).isOriginal)}>{localizedTitle(quickViewItem, language).text}</h2>
                </div>
                <div className="text-start">
                  <div className="text-2xl font-black text-accent-clay">{priceText(quickViewItem)}</div>
                  <div className="text-xs text-ink-tertiary">{t('quickViewRatingNote')}</div>
                </div>
              </div>

              <p className="text-xs text-ink-secondary leading-relaxed" {...originalLanguageProps(localizedDescription(quickViewItem, language).isOriginal)}>{localizedDescription(quickViewItem, language).text}</p>

              <div className="flex flex-wrap gap-2">
                {quickViewItem.features.map((f, i) => (
                  <span key={i} className="text-[11px] bg-bg-muted border border-border-subtle text-ink-secondary px-3 py-1 rounded-full">
                    ✓ {f}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between pt-4 border-t border-border-subtle">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink-tertiary">{t('quickViewShare')}</span>
                  <button
                    onClick={() => {
                      const shareMessage = t('shareListingMessage')
                        .replace('{title}', localizedTitle(quickViewItem, language).text)
                        .replace('{price}', priceText(quickViewItem))
                        .replace('{city}', cityLabel(quickViewItem.city, language))
                        .replace('{url}', window.location.href);
                      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareMessage)}`, '_blank');
                    }}
                    className="bg-accent-green-soft hover:bg-[var(--accent-green-s)] text-emerald-700 p-2 rounded-full text-xs flex items-center gap-1 transition-colors"
                    title={t('shareWhatsapp')}
                  >
                    {t('shareWhatsapp')}
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.href);
                      toast.success(t('shareCopied'));
                    }}
                    className="bg-bg-muted hover:bg-border-default text-ink-secondary p-2 rounded-full text-xs transition-colors"
                    title={t('shareCopyLink')}
                  >
                    {t('shareCopyLink')}
                  </button>
                </div>
                <Button
                  onClick={() => setQuickViewItem(null)}
                  className="bg-bg-muted hover:bg-border-default text-ink-primary font-bold px-4 py-2.5 rounded-full text-xs"
                >
                  {t('quickViewClose')}
                </Button>
                <Button
                  onClick={() => setLocation(listingRoute(quickViewItem))}
                  className="bg-accent-clay hover:bg-accent-clay-hover text-[var(--primary-ink)] font-bold px-6 py-2.5 rounded-full text-xs shadow-lg"
                >
                  {t('quickViewFullPage')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* نافذة المقارنة المنبثقة */}
      {showCompareModal && compareList.length === 2 && (
        <div className="fixed inset-0 z-50 bg-ink-primary/60 dark:bg-[#1C1C1E]/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-bg-surface border border-border-subtle p-8 rounded-3xl max-w-4xl w-full space-y-6 shadow-2xl relative animate-in zoom-in-95">
            <button
              onClick={() => setShowCompareModal(false)}
              aria-label={t('close')}
              className="absolute top-6 left-6 text-ink-tertiary hover:text-ink-primary bg-bg-muted p-2 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2">
              <span className="text-accent-clay text-xs font-bold uppercase tracking-widest">{t('compareTitle')}</span>
              <h2 className="text-2xl font-black text-ink-primary">{t('compareSideBySide')}</h2>
            </div>

            <div className="grid grid-cols-2 gap-6">
              {compareList.map(c => (
                <div key={c.id} className="bg-bg-muted border border-border-subtle p-6 rounded-2xl space-y-4">
                  <OptimizedImage
                    src={c.image}
                    srcSet={`${c.image} 640w`}
                    sizes="(max-width: 768px) 100vw, 320px"
                    alt={c.title}
                    loading="lazy"
                    decoding="async"
                    width={640}
                    height={256}
                    className="w-full h-40 object-cover rounded-xl"
                  />
                  <h3 className="text-lg font-bold text-ink-primary text-center" {...originalLanguageProps(localizedTitle(c, language).isOriginal)}>{localizedTitle(c, language).text}</h3>
                  <div className="space-y-2 text-xs text-ink-secondary">
                    <div className="flex justify-between py-2 border-b border-border-subtle">
                      <span className="text-ink-tertiary">{t('priceLabelColon')}</span>
                      <span className="font-extrabold text-accent-clay">{priceText(c)}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-border-subtle">
                      <span className="text-ink-tertiary">{t('city')}:</span>
                      <span className="font-bold">{cityLabel(c.city, language)}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-ink-tertiary">{t('providerLabel')}</span>
                      <span className="font-bold">{c.providerName}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-center">
              <Button
                onClick={() => setShowCompareModal(false)}
                className="bg-accent-clay hover:bg-accent-clay-hover text-[var(--primary-ink)] font-bold px-8 py-2.5 rounded-full text-xs"
              >
                {t('compareEnd')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
