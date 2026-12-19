/**
 * Nationwide Moroccan city catalogue, grouped by the 12 administrative regions.
 *
 * The regional structure drives the shared CitySelect dropdown (one <optgroup>
 * per region) and the SEO city landing pages (/locations/<slug>). The flat
 * MOROCCAN_CITIES list and its helpers are derived from MOROCCO_REGIONS so there
 * is a single source of truth.
 */

export const MOROCCO_REGIONS = [
  {
    name: 'طنجة تطوان الحسيمة',
    nameFr: 'Tanger-Tétouan-Al Hoceïma',
    nameEn: 'Tanger-Tetouan-Al Hoceima',
    cities: ['طنجة', 'تطوان', 'شفشاون', 'العرائش', 'وزان', 'الحسيمة', 'المضيق'],
  },
  {
    name: 'الشرق',
    nameFr: "L'Oriental",
    nameEn: 'Oriental',
    cities: ['وجدة', 'الناظور', 'بركان', 'تاوريرت', 'جرسيف', 'جرادة'],
  },
  {
    name: 'فاس مكناس',
    nameFr: 'Fès-Meknès',
    nameEn: 'Fes-Meknes',
    cities: ['فاس', 'مكناس', 'صفرو', 'إفران', 'تاونات', 'الحاجب'],
  },
  {
    name: 'الرباط سلا القنيطرة',
    nameFr: 'Rabat-Salé-Kénitra',
    nameEn: 'Rabat-Sale-Kenitra',
    cities: ['الرباط', 'سلا', 'تمارة', 'القنيطرة', 'الخميسات', 'سيدي سليمان', 'سيدي قاسم'],
  },
  {
    name: 'الدار البيضاء سطات',
    nameFr: 'Casablanca-Settat',
    nameEn: 'Casablanca-Settat',
    cities: ['الدار البيضاء', 'المحمدية', 'الجديدة', 'برشيد', 'سطات', 'سيدي بنور', 'ابن سليمان', 'الدروة', 'النواصر'],
  },
  {
    name: 'مراكش آسفي',
    nameFr: 'Marrakech-Safi',
    nameEn: 'Marrakech-Safi',
    cities: ['مراكش', 'آسفي', 'الصويرة', 'اليوسفية', 'شيشاوة'],
  },
  {
    name: 'بني ملال خنيفرة',
    nameFr: 'Béni Mellal-Khénifra',
    nameEn: 'Beni Mellal-Khenifra',
    cities: ['بني ملال', 'خريبكة', 'خنيفرة', 'الفقيه بن صالح', 'أزيلال'],
  },
  {
    name: 'درعة تافيلالت',
    nameFr: 'Drâa-Tafilalet',
    nameEn: 'Draa-Tafilalet',
    cities: ['الرشيدية', 'ورزازات', 'تنغير', 'زاكورة', 'ميدلت'],
  },
  {
    name: 'سوس ماسة',
    nameFr: 'Souss-Massa',
    nameEn: 'Souss-Massa',
    cities: ['أغادير', 'إنزكان', 'آيت ملول', 'تارودانت', 'تيزنيت'],
  },
  {
    name: 'كلميم واد نون',
    nameFr: 'Guelmim-Oued Noun',
    nameEn: 'Guelmim-Oued Noun',
    cities: ['كلميم', 'طانطان', 'سيدي إفني'],
  },
  {
    name: 'العيون الساقية الحمراء',
    nameFr: 'Laâyoune-Sakia El Hamra',
    nameEn: 'Laayoune-Sakia El Hamra',
    cities: ['العيون', 'السمارة', 'بوجدور', 'طرفاية'],
  },
  {
    name: 'الداخلة وادي الذهب',
    nameFr: 'Dakhla-Oued Ed-Dahab',
    nameEn: 'Dakhla-Oued Ed-Dahab',
    cities: ['الداخلة'],
  },
] as const;

export type MoroccoCity = (typeof MOROCCO_REGIONS)[number]['cities'][number];

/** Flat nationwide list derived from the 12 regions (61 cities). */
export const MOROCCAN_CITIES: readonly MoroccoCity[] = MOROCCO_REGIONS.flatMap((region) => region.cities);

export const MOROCCO_CITY_ALIASES: Record<string, string> = {
  '': 'all',
  all: 'all',
  'الكل': 'all',
  'جميع المدن': 'all',
  'tout le maroc': 'all',
  casablanca: 'الدار البيضاء',
  casa: 'الدار البيضاء',
  'casablanca-settat': 'الدار البيضاء',
  rabat: 'الرباط',
  sale: 'سلا',
  salé: 'سلا',
  marrakech: 'مراكش',
  marrakesh: 'مراكش',
  'marrakech-safi': 'مراكش',
  fez: 'فاس',
  fes: 'فاس',
  'fès': 'فاس',
  meknes: 'مكناس',
  'meknès': 'مكناس',
  tangier: 'طنجة',
  tanger: 'طنجة',
  tetouan: 'تطوان',
  'tétouan': 'تطوان',
  chefchaouen: 'شفشاون',
  larache: 'العرائش',
  ouarzazate: 'ورزازات',
  agadir: 'أغادير',
  akadir: 'أغادير',
  'أكادير': 'أغادير',
  essaouira: 'الصويرة',
  safi: 'آسفي',
  nador: 'الناظور',
  oujda: 'وجدة',
  kenitra: 'القنيطرة',
  mohammedia: 'المحمدية',
  eljadida: 'الجديدة',
  'el jadida': 'الجديدة',
  khemisset: 'الخميسات',
  berrechid: 'برشيد',
  deroua: 'الدروة',
  nouaceur: 'النواصر',
  'nouaceur-province': 'النواصر',
  benimellal: 'بني ملال',
  'beni mellal': 'بني ملال',
  khouribga: 'خريبكة',
  alhoceima: 'الحسيمة',
  'al hoceima': 'الحسيمة',
  azilal: 'أزيلال',
  taroudant: 'تارودانت',
  tiznit: 'تيزنيت',
  guelmim: 'كلميم',
  laayoune: 'العيون',
  'laâyoune': 'العيون',
  dakhla: 'الداخلة',
  errichidia: 'الرشيدية',
  'er-rachidia': 'الرشيدية',
};

export const MOROCCO_CITY_LABELS_FR: Record<string, string> = {
  'جميع المدن': 'Toutes les villes',
  'طنجة': 'Tanger',
  'تطوان': 'Tétouan',
  'شفشاون': 'Chefchaouen',
  'العرائش': 'Larache',
  'وزان': 'Ouazzane',
  'الحسيمة': 'Al Hoceïma',
  'المضيق': "M'Diq",
  'وجدة': 'Oujda',
  'الناظور': 'Nador',
  'بركان': 'Berkane',
  'تاوريرت': 'Taourirt',
  'جرسيف': 'Guercif',
  'جرادة': 'Jerada',
  'فاس': 'Fès',
  'مكناس': 'Meknès',
  'صفرو': 'Sefrou',
  'إفران': 'Ifrane',
  'تاونات': 'Taounate',
  'الحاجب': 'El Hajeb',
  'الرباط': 'Rabat',
  'سلا': 'Salé',
  'تمارة': 'Témara',
  'القنيطرة': 'Kénitra',
  'الخميسات': 'Khémisset',
  'سيدي سليمان': 'Sidi Slimane',
  'سيدي قاسم': 'Sidi Kacem',
  'الدار البيضاء': 'Casablanca',
  'المحمدية': 'Mohammédia',
  'الجديدة': 'El Jadida',
  'برشيد': 'Berrechid',
  'الدروة': 'Deroua',
  'النواصر': 'Nouaceur',
  'سطات': 'Settat',
  'سيدي بنور': 'Sidi Bennour',
  'ابن سليمان': 'Benslimane',
  'مراكش': 'Marrakech',
  'آسفي': 'Safi',
  'الصويرة': 'Essaouira',
  'اليوسفية': 'Youssoufia',
  'شيشاوة': 'Chichaoua',
  'بني ملال': 'Béni Mellal',
  'خريبكة': 'Khouribga',
  'خنيفرة': 'Khénifra',
  'الفقيه بن صالح': 'Fquih Ben Salah',
  'أزيلال': 'Azilal',
  'الرشيدية': 'Errachidia',
  'ورزازات': 'Ouarzazate',
  'تنغير': 'Tinghir',
  'زاكورة': 'Zagora',
  'ميدلت': 'Midelt',
  'أغادير': 'Agadir',
  'إنزكان': 'Inezgane',
  'آيت ملول': 'Aït Melloul',
  'تارودانت': 'Taroudant',
  'تيزنيت': 'Tiznit',
  'كلميم': 'Guelmim',
  'طانطان': 'Tan-Tan',
  'سيدي إفني': 'Sidi Ifni',
  'العيون': 'Laâyoune',
  'السمارة': 'Es-Semara',
  'بوجدور': 'Boujdour',
  'طرفاية': 'Tarfaya',
  'الداخلة': 'Dakhla',
};


/**
 * English labels for the FR/EN interfaces. Arabic stays the canonical value
 * stored on listings and matched by the filters; this map only decides what a
 * visitor reading English sees in a city picker, a chip or a card.
 */
export const MOROCCO_CITY_LABELS_EN: Record<string, string> = {
  'جميع المدن': "All cities",
  'طنجة': "Tangier",
  'تطوان': "Tetouan",
  'شفشاون': "Chefchaouen",
  'العرائش': "Larache",
  'وزان': "Ouazzane",
  'الحسيمة': "Al Hoceima",
  'المضيق': "M’Diq",
  'وجدة': "Oujda",
  'الناظور': "Nador",
  'بركان': "Berkane",
  'تاوريرت': "Taourirt",
  'جرسيف': "Guercif",
  'جرادة': "Jerada",
  'فاس': "Fez",
  'مكناس': "Meknes",
  'صفرو': "Sefrou",
  'إفران': "Ifrane",
  'تاونات': "Taounate",
  'الحاجب': "El Hajeb",
  'الرباط': "Rabat",
  'سلا': "Sale",
  'تمارة': "Temara",
  'القنيطرة': "Kenitra",
  'الخميسات': "Khemisset",
  'سيدي سليمان': "Sidi Slimane",
  'سيدي قاسم': "Sidi Kacem",
  'الدار البيضاء': "Casablanca",
  'المحمدية': "Mohammedia",
  'الجديدة': "El Jadida",
  'برشيد': "Berrechid",
  'الدروة': "Deroua",
  'النواصر': "Nouaceur",
  'سطات': "Settat",
  'سيدي بنور': "Sidi Bennour",
  'ابن سليمان': "Benslimane",
  'مراكش': "Marrakech",
  'آسفي': "Safi",
  'الصويرة': "Essaouira",
  'اليوسفية': "Youssoufia",
  'شيشاوة': "Chichaoua",
  'بني ملال': "Beni Mellal",
  'خريبكة': "Khouribga",
  'خنيفرة': "Khenifra",
  'الفقيه بن صالح': "Fquih Ben Salah",
  'أزيلال': "Azilal",
  'الرشيدية': "Errachidia",
  'ورزازات': "Ouarzazate",
  'تنغير': "Tinghir",
  'زاكورة': "Zagora",
  'ميدلت': "Midelt",
  'أغادير': "Agadir",
  'إنزكان': "Inezgane",
  'آيت ملول': "Ait Melloul",
  'تارودانت': "Taroudant",
  'تيزنيت': "Tiznit",
  'كلميم': "Guelmim",
  'طانطان': "Tan-Tan",
  'سيدي إفني': "Sidi Ifni",
  'العيون': "Laayoune",
  'السمارة': "Smara",
  'بوجذور': "Boujdour",
  'بوجدور': "Boujdour",
  'طرفاية': "Tarfaya",
  'الداخلة': "Dakhla",
};

/** Canonical latin URL slug per Moroccan city, used by /locations/<slug> pages. */
export const MOROCCO_CITY_SLUGS: Record<string, string> = {
  'طنجة': 'tangier',
  'تطوان': 'tetouan',
  'شفشاون': 'chefchaouen',
  'العرائش': 'larache',
  'وزان': 'ouazzane',
  'الحسيمة': 'al-hoceima',
  'المضيق': 'mdiq',
  'وجدة': 'oujda',
  'الناظور': 'nador',
  'بركان': 'berkane',
  'تاوريرت': 'taourirt',
  'جرسيف': 'guercif',
  'جرادة': 'jerada',
  'فاس': 'fez',
  'مكناس': 'meknes',
  'صفرو': 'sefrou',
  'إفران': 'ifrane',
  'تاونات': 'taounate',
  'الحاجب': 'el-hajeb',
  'الرباط': 'rabat',
  'سلا': 'sale',
  'تمارة': 'temara',
  'القنيطرة': 'kenitra',
  'الخميسات': 'khemisset',
  'سيدي سليمان': 'sidi-slimane',
  'سيدي قاسم': 'sidi-kacem',
  'الدار البيضاء': 'casablanca',
  'المحمدية': 'mohammedia',
  'الجديدة': 'el-jadida',
  'برشيد': 'berrechid',
  'الدروة': 'deroua',
  'النواصر': 'nouaceur',
  'سطات': 'settat',
  'سيدي بنور': 'sidi-bennour',
  'ابن سليمان': 'benslimane',
  'مراكش': 'marrakech',
  'آسفي': 'safi',
  'الصويرة': 'essaouira',
  'اليوسفية': 'youssoufia',
  'شيشاوة': 'chichaoua',
  'بني ملال': 'beni-mellal',
  'خريبكة': 'khouribga',
  'خنيفرة': 'khenifra',
  'الفقيه بن صالح': 'fquih-ben-salah',
  'أزيلال': 'azilal',
  'الرشيدية': 'er-rachidia',
  'ورزازات': 'ouarzazate',
  'تنغير': 'tinghir',
  'زاكورة': 'zagora',
  'ميدلت': 'midelt',
  'أغادير': 'agadir',
  'إنزكان': 'inezgane',
  'آيت ملول': 'ait-melloul',
  'تارودانت': 'taroudant',
  'تيزنيت': 'tiznit',
  'كلميم': 'guelmim',
  'طانطان': 'tan-tan',
  'سيدي إفني': 'sidi-ifni',
  'العيون': 'laayoune',
  'السمارة': 'es-semara',
  'بوجدور': 'boujdour',
  'طرفاية': 'tarfaya',
  'الداخلة': 'dakhla',
};

const SLUG_TO_CITY: Record<string, string> = Object.fromEntries(
  Object.entries(MOROCCO_CITY_SLUGS).map(([city, slug]) => [slug, city])
);

export function resolveCitySlug(value: string): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return 'all';
  const lowercase = trimmed.toLowerCase();
  const alias = MOROCCO_CITY_ALIASES[lowercase];
  if (alias) return alias;
  for (const key of Object.keys(MOROCCO_CITY_ALIASES)) {
    if (key.trim().toLowerCase() === lowercase) return MOROCCO_CITY_ALIASES[key];
  }
  return trimmed;
}

export function cityLabelFr(city: string): string {
  return MOROCCO_CITY_LABELS_FR[city] ?? city;
}

/** A region as it appears in MOROCCO_REGIONS. */
export type MoroccoRegion = (typeof MOROCCO_REGIONS)[number];

/**
 * The city name in the interface language. Arabic is the canonical stored
 * value; French and English fall back to the stored value only when a city is
 * missing from the map, so an unknown name still renders instead of vanishing.
 */
export function cityLabel(city: string, language: 'ar' | 'fr' | 'en'): string {
  if (!city) return '';
  if (language === 'fr') return cityLabelFr(city);
  if (language === 'en') return MOROCCO_CITY_LABELS_EN[city] ?? city;
  return city;
}

/** The administrative region name in the interface language. */
export function regionLabel(region: MoroccoRegion, language: 'ar' | 'fr' | 'en'): string {
  if (language === 'fr') return region.nameFr;
  if (language === 'en') return region.nameEn;
  return region.name;
}

/**
 * Resolves a /locations/<slug> or query-param slug back to its canonical Arabic
 * city name. Returns null when the slug does not map to a known city (callers
 * should fall back to the locations hub page).
 */
export function cityFromSlug(slug: string): string | null {
  const normalized = (slug ?? '').trim().toLowerCase();
  if (!normalized) return null;
  const direct = SLUG_TO_CITY[normalized];
  if (direct) return direct;
  const resolved = resolveCitySlug(normalized);
  if (resolved === 'all') return null;
  return Object.prototype.hasOwnProperty.call(MOROCCO_CITY_SLUGS, resolved) ? resolved : null;
}

/** Canonical latin slug for a city (accepts Arabic name or an alias). */
export function slugForCity(city: string): string {
  const canonical = resolveCitySlug(city);
  return MOROCCO_CITY_SLUGS[canonical] ?? '';
}

/**
 * Loose city matcher for dynamic landing pages: compares canonical names so
 * agency-provided variants (French names, latin aliases, alternate spellings)
 * still group under the right city page.
 */
export function matchListingCity(itemCity: string | null | undefined, city: string): boolean {
  if (!itemCity) return false;
  const a = resolveCitySlug(itemCity).trim();
  const b = resolveCitySlug(city).trim();
  if (!a || !b || a === 'all' || b === 'all') return false;
  if (a === b) return true;
  return a.includes(b) || b.includes(a);
}

/**
 * Curated "popular cities" shortlist pinned above the regional groups in the
 * Navbar city dropdown.
 *
 * IMPORTANT — this is an EDITORIAL list, not a ranking. The original brief asked
 * for "the top 10 most requested cities based on booking data volume", but no
 * bookings-by-city aggregate exists in this codebase: the only booking `groupBy`
 * is by `listings.ownerId` for the agency dashboard, and `listingAnalyticsEvents`
 * carries no city dimension. Rather than invent a metric and imply it is
 * measured, the order below is a deliberate editorial choice (large economic
 * hubs first). Every entry is a canonical slug from MOROCCO_CITY_SLUGS, so the
 * catalogue above stays the single source of truth and no city is duplicated.
 *
 * If real demand data is ever wired up, replace this constant with the fetched
 * ranking — do not "correct" the order against a metric that isn't collected.
 */
export const POPULAR_CITY_SLUGS = [
  'casablanca', // الدار البيضاء — economic hub
  'rabat', // الرباط — economic hub
  'marrakech', // مراكش — tourism hub
  'tangier', // طنجة — port / coastal
  'agadir', // أغادير — coastal resort
  'fez', // فاس — inland cultural
  'meknes', // مكناس — inland
  'oujda', // وجدة — eastern regional hub
  'tetouan', // تطوان — coastal
  'el-jadida', // الجديدة — coastal
] as const;

export type PopularCitySlug = (typeof POPULAR_CITY_SLUGS)[number];

/**
 * Popular shortlist resolved to canonical Arabic city names, skipping any slug
 * that is not in the catalogue (defensive: keeps a typo here from shipping an
 * option that resolves to no city).
 */
export const POPULAR_MOROCCO_CITIES: readonly string[] = POPULAR_CITY_SLUGS.map(
  (slug) => SLUG_TO_CITY[slug]
).filter((city): city is string => Boolean(city));

/**
 * Same-region city suggestions for the search empty state ("No matches found
 * in X. Try nearby areas:"). Returns up to `limit` cities from the listing
 * city's administrative region, padded with the popular shortlist so small
 * regions (e.g. Dakhla, a single city) still get suggestions. Uses the same
 * canonical resolution as `matchListingCity`, so a French/alias city name
 * resolves to the right region first.
 */
export function nearbyCitiesFor(city: string, limit = 3): string[] {
  const canonical = resolveCitySlug(city);
  if (canonical === "all") return [];
  const region = MOROCCO_REGIONS.find((r) => (r.cities as readonly string[]).includes(canonical));
  const sameRegion: readonly string[] = (region?.cities ?? []).filter((c) => c !== canonical);
  if (sameRegion.length >= limit) return sameRegion.slice(0, limit);
  const fallback = POPULAR_MOROCCO_CITIES.filter((c) => c !== canonical && !sameRegion.includes(c));
  return [...sameRegion, ...fallback].slice(0, limit);
}
