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

/**
 * The grouping every money amount on the site uses: a dot between thousands.
 *
 * Kamal settled this on 19 December: the digits do not change with the language -
 * "1.250" everywhere - and only the currency word does. `fr-MA` is the locale
 * that writes it that way, and it is pinned here rather than following the page
 * language, because following the page language is exactly how an English page
 * came to print "5.000 MAD" in one block and "1,250 MAD" in the next.
 *
 * Dates are not money: `formatDate` keeps `LOCALE_FOR_LANGUAGE`, so English still
 * reads 20/12/2026.
 */
const MONEY_LOCALE = "fr-MA";

/** A money amount's digits, grouped the one way the site groups them. */
export function formatAmount(amount: number, _language: Language = "ar"): string {
  if (!Number.isFinite(amount)) return "0";
  return stripBidi(Math.round(amount).toLocaleString(MONEY_LOCALE));
}

/** An amount and its currency, in the page's language. */
export function formatMoney(amount: number, language: Language = "ar", currency = "MAD"): string {
  return `${formatAmount(amount, language)} ${currency}`;
}

/**
 * The currency word, one per language.
 *
 * Kamal settled the word on 19 December, after the sweep found the same amount
 * written two ways on one screen: the word changes with the language - «درهم» in
 * Arabic, "dh" in French, "MAD" in English - and it is read from here, never
 * passed around as a prop.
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

/**
 * An amount and the currency word, in the page's language.
 *
 * It groups the digits through `formatAmount`, the one money grouping on the
 * site, so the car page's agency-terms block and the booking widget beside it
 * cannot print the same amount two ways: "5.000 MAD" beside "1,250 MAD" was the
 * live defect that made this a rule instead of a habit.
 */
export function formatMad(amount: number, language: Language = "ar"): string {
  return `${formatAmount(amount, language)} ${CURRENCY_WORD[language] ?? CURRENCY_WORD.ar}`;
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
