/**
 * One money formatter and one date formatter per language.
 *
 * The site had two, and they disagreed inside a single page: `formatPriceAmount`
 * used `en-US` ("7,000") while the same page's total used `fr-MA` ("2.250"), and
 * the property and car pages formatted dates with different locales - so a
 * French visitor saw 12/20/2026 on one listing and 20/12/2026 on another in the
 * same session. Neither is a translation problem; it is the same value rendered
 * two ways.
 *
 * The locales are the ones each language actually reads:
 *   ar -> ar-MA  (2.250, 20/12/2026)
 *   fr -> fr-MA  (2.250, 20/12/2026)
 *   en -> en-GB  (2,250, 20/12/2026)  - day-first, which is what the site's
 *                                     English pages already showed
 * Arabic and French dates carry bidi marks from ICU; they are stripped because
 * they are invisible in a number and can reorder a date inside an RTL run.
 */
import type { Language } from "@/contexts/LanguageContext";

export const LOCALE_FOR_LANGUAGE: Record<Language, string> = {
  ar: "ar-MA",
  fr: "fr-MA",
  en: "en-GB",
};

const stripBidi = (value: string) => value.replace(/[\u200e\u200f\u061c]/g, "");

/** A number with the thousands separator the page's language uses. */
export function formatAmount(amount: number, language: Language = "ar"): string {
  if (!Number.isFinite(amount)) return "0";
  return stripBidi(Math.round(amount).toLocaleString(LOCALE_FOR_LANGUAGE[language] ?? LOCALE_FOR_LANGUAGE.ar));
}

/** An amount and its currency, in the page's language. */
export function formatMoney(amount: number, language: Language = "ar", currency = "MAD"): string {
  return `${formatAmount(amount, language)} ${currency}`;
}

/**
 * The site's money: one grouping everywhere, and the currency word in the page's
 * language.
 *
 * Kamal settled this on 19 December, after the sweep found the same amount written
 * two ways on one screen: the digits do not change with the language - a dot
 * between thousands, "1.250" - and the word does: «درهم» in Arabic, "dh" in
 * French, "MAD" in English.
 */
export const CURRENCY_WORD: Record<Language, string> = { ar: "درهم", fr: "dh", en: "MAD" };

/**
 * The currency word for a language. Every user-facing price reads it from here,
 * so a new dialog cannot invent a fourth spelling: the Arabic car dialog used to
 * print "MAD" while the property dialog in the same language printed «درهم».
 */
export function currencyWord(language: Language = "ar"): string {
  return CURRENCY_WORD[language] ?? CURRENCY_WORD.ar;
}

export function formatMad(amount: number, language: Language = "ar"): string {
  const digits = Number.isFinite(amount) ? Math.round(amount).toLocaleString(LOCALE_FOR_LANGUAGE.fr) : "0";
  return `${stripBidi(digits)} ${CURRENCY_WORD[language] ?? CURRENCY_WORD.ar}`;
}

/**
 * A `yyyy-mm-dd` value - what a native `<input type="date">` stores - written the
 * way the page's language writes dates.
 *
 * Parsed from the parts rather than `new Date(value)`: the ISO form is UTC
 * midnight, so in any timezone behind UTC the local date is the day before and a
 * guest's booking would read one day early.
 */
export function formatIsoDate(
  value: string | null | undefined,
  language: Language = "ar",
  fallback = "—",
): string {
  if (!value) return fallback;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return formatDate(value, language, fallback);
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return fallback;
  return stripBidi(date.toLocaleDateString(LOCALE_FOR_LANGUAGE[language] ?? LOCALE_FOR_LANGUAGE.ar));
}

/** A date as the page's language writes it: day first in all three. */
export function formatDate(
  value: string | Date | null | undefined,
  language: Language = "ar",
  fallback = "—",
): string {
  if (!value) return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return stripBidi(date.toLocaleDateString(LOCALE_FOR_LANGUAGE[language] ?? LOCALE_FOR_LANGUAGE.ar));
}
