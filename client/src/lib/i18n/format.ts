/**
 * Locale-aware date and number formatting.
 *
 * The site ships three interface languages, and the visitor's choice — not the
 * browser's or the server's — decides how a date or a number is written. Before
 * this module, dates went through either a hardcoded `"ar-MA"` locale (so a
 * French visitor saw Arabic month names and Arabic-Indic digits) or a bare
 * `toLocaleString()` (which follows the *browser* locale, not the page), and
 * numbers used the same bare call.
 *
 * Two rules keep this predictable:
 *  - the locale always comes from `getLocaleForLanguage(language)`;
 *  - digits stay Latin (`-u-nu-latn`). Arabic keeps the dd/mm/yyyy shape the
 *    site has always rendered, so switching the interface to Arabic changes
 *    nothing a visitor already sees today.
 */
import { getLocaleForLanguage, type Language } from "@/contexts/LanguageContext";

export type DateValue = Date | string | number;

/** Default display shape used across the site: 16/12/2026. */
export const DEFAULT_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
};

/**
 * Bidi control characters (LRM/RLM/ALM) that Intl inserts around date
 * separators. The surrounding element already carries the direction, so they add
 * nothing visible — and they made the Arabic output differ from the dd/mm/yyyy
 * the site has always rendered.
 */
const BIDI_MARKS = /[\u200e\u200f\u061c]/g;

function toDate(value: DateValue): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Intl locale for a UI language, with Latin digits in every language. */
export function localeFor(language: Language): string {
  return `${getLocaleForLanguage(language)}-u-nu-latn`;
}

/**
 * Formats a date for the visitor's chosen language. An invalid or empty value
 * returns an empty string rather than "Invalid Date", so a missing date never
 * becomes visible copy.
 */
export function formatDate(
  value: DateValue | null | undefined,
  language: Language,
  options: Intl.DateTimeFormatOptions = DEFAULT_DATE_FORMAT,
): string {
  if (value === null || value === undefined || value === "") return "";
  const date = toDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat(localeFor(language), options).format(date).replace(BIDI_MARKS, "");
}

/** Date plus time, for activity feeds and audit rows. */
export function formatDateTime(value: DateValue | null | undefined, language: Language): string {
  return formatDate(value, language, { dateStyle: "short", timeStyle: "short" });
}

/** Weekday + day + month, for calendar cells (no year). */
export function formatDayMonth(value: DateValue | null | undefined, language: Language): string {
  return formatDate(value, language, { day: "numeric", month: "short" });
}

/**
 * Formats a number (prices, counts, areas) for the visitor's language. Grouping
 * follows the locale; digits stay Latin to match every other number on the site.
 */
export function formatNumber(
  value: number | null | undefined,
  language: Language,
  options?: Intl.NumberFormatOptions,
): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "";
  return new Intl.NumberFormat(localeFor(language), options).format(Number(value));
}

/**
 * Localized unit suffix for a price (per day / night / month / year), used where
 * a caller has a `PriceUnit` and needs the word in the current language.
 */
export function formatPercent(value: number, language: Language): string {
  return formatNumber(value, language, { style: "percent", maximumFractionDigits: 0 });
}
