/**
 * Chips and labels on a listing page, in the three languages the site serves.
 *
 * The status chip printed a hardcoded Arabic map, and the property-type chip
 * printed the stored value as saved, which is Arabic. An English visitor also
 * fell through to the Arabic office-type and rental-period maps, because those
 * only had an `fr` variant. Everything visible goes through here now.
 *
 * A stored value that is not in these tables is shown exactly as saved: these
 * are labels for known values, not a translator for free text.
 */
export type LabelLanguage = "ar" | "fr" | "en";

type Entry = { ar: string; fr: string; en: string };
const L = (ar: string, fr: string, en: string): Entry => ({ ar, fr, en });

const STATUS: Record<string, Entry> = {
  Published: L("منشور", "Publié", "Published"),
  Available: L("متاح", "Disponible", "Available"),
  Pending: L("قيد المراجعة", "En attente de validation", "Pending review"),
  Approved: L("مصادق عليه", "Approuvé", "Approved"),
  Rejected: L("مرفوض", "Refusé", "Rejected"),
  Rented: L("مكرى", "Loué", "Rented"),
  Unavailable: L("غير متاح", "Non disponible", "Unavailable"),
  Maintenance: L("في الصيانة", "En maintenance", "Under maintenance"),
};

/** The six property types the agency dashboard offers, keyed by stored value. */
const PROPERTY_TYPE: Entry[] = [
  L("شقة", "Appartement", "Apartment"),
  L("فيلا", "Villa", "Villa"),
  L("منزل", "Maison", "House"),
  L("مكتب", "Bureau", "Office"),
  L("محل تجاري", "Local commercial", "Commercial unit"),
  L("أرض", "Terrain", "Land"),
];

const OFFICE_TYPE: Record<string, Entry> = {
  private: L("مكتب خاص", "Bureau privé", "Private office"),
  coworking: L("مساحة عمل مشتركة", "Coworking", "Coworking space"),
  meeting_room: L("قاعة اجتماعات", "Salle de réunion", "Meeting room"),
  company_headquarters: L("مقر شركة", "Siège d'entreprise", "Company headquarters"),
};

const RENTAL_PERIOD: Record<string, Entry> = {
  daily: L("يومي", "Quotidien", "Daily"),
  monthly: L("شهري", "Mensuel", "Monthly"),
  yearly: L("سنوي", "Annuel", "Yearly"),
};

const lang = (language: string | null | undefined): LabelLanguage =>
  language === "fr" || language === "en" ? language : "ar";

export function listingStatusLabel(status: string | null | undefined, language: string | null | undefined): string {
  if (!status) return "";
  const entry = STATUS[status];
  return entry ? entry[lang(language)] : status;
}

export function propertyTypeLabel(value: string | null | undefined, language: string | null | undefined): string {
  if (!value) return "";
  const target = lang(language);
  const normalized = value.trim().toLowerCase();
  const entry = PROPERTY_TYPE.find((item) => item.ar.toLowerCase() === normalized || item.fr.toLowerCase() === normalized || item.en.toLowerCase() === normalized);
  return entry ? entry[target] : value;
}

export function officeTypeLabel(key: string | null | undefined, language: string | null | undefined): string {
  if (!key) return "";
  const entry = OFFICE_TYPE[key];
  return entry ? entry[lang(language)] : key;
}

export function rentalPeriodLabel(key: string | null | undefined, language: string | null | undefined): string {
  if (!key) return "";
  const entry = RENTAL_PERIOD[key];
  return entry ? entry[lang(language)] : key;
}

/** Every label the site can print, for tests and for the admin screens later. */
export const LISTING_LABEL_TABLES = { STATUS, PROPERTY_TYPE, OFFICE_TYPE, RENTAL_PERIOD } as const;
