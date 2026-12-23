import type { Language } from "@/contexts/LanguageContext";

/**
 * The agency's own words, shown as theirs.
 *
 * A listing's title, make and city are typed by the agency, usually in Arabic.
 * On a French or English page the site shows them as authored - that is the
 * deliberate fallback, and machine-translating a car model in the agency's name
 * would be worse than the Arabic. What was missing was the label: an English
 * page with «فيات» in the heading reads as a half-translated page, not as a
 * quote.
 *
 * So an Arabic-script value on a non-Arabic page gets `dir="rtl" lang="ar"` (it
 * lays out correctly instead of being reordered by the surrounding LTR run) and
 * a small chip saying which language it is in.
 */
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_SCRIPT = /[A-Za-z]/;

export function hasArabicScript(value: string | null | undefined): boolean {
  return ARABIC_SCRIPT.test(value ?? "");
}

const CHIP_LABEL: Record<Language, string> = {
  ar: "بالعربية",
  fr: "En arabe",
  en: "In Arabic",
};

/** The label for a value written in a language the page is not in. */
const OTHER_LANGUAGE_LABEL: Record<Language, string> = {
  ar: "بالإنجليزية",
  fr: "En anglais",
  en: "In English",
};

/**
 * Which language the value is in, when that is not the page's language.
 *
 * The rule used to run one way only: an Arabic title on a French or English page
 * was labelled, and an English title on the Arabic page was not. That is how
 * `/car/22` came to answer Arabic visitors with «Fiat 500 2019 — car for rent»
 * and no hint that the words were the agency's, in English. A value is labelled
 * whenever its script is not the page's.
 */
/** Exported so a test can pin the rule without rendering a page. */
export function foreignLanguage(value: string, language: Language): Language | null {
  const arabic = hasArabicScript(value);
  if (language !== "ar" && arabic) return "ar";
  if (language === "ar" && !arabic && LATIN_SCRIPT.test(value)) return "en";
  return null;
}

/** The chip alone, for callers that must keep it out of a heading. */
export function StoredValueChip({
  value,
  language,
  className,
}: {
  value: string;
  language: Language;
  className?: string;
}) {
  const foreign = foreignLanguage(value, language);
  if (!foreign) return null;
  return (
    <span
      className={
        "ms-2 inline-block align-middle rounded-full border border-border-subtle bg-bg-muted px-2 py-0.5 text-[10px] font-bold text-ink-tertiary " +
        (className ?? "")
      }
    >
      {foreign === "en" ? OTHER_LANGUAGE_LABEL[language] : CHIP_LABEL[language]}
    </span>
  );
}

export function StoredValue({
  value,
  language,
  className,
  /**
   * Inside a heading, pass false and render `<StoredValueChip>` beside the
   * heading instead. A chip inside an `<h1>` becomes part of the heading's text,
   * and the live page read «شقة مفروشة بغرفة واحدة، 62 م² — كليز In Arabic»: a
   * label from the interface glued into the agency's title.
   */
  withChip = true,
}: {
  value: string;
  language: Language;
  className?: string;
  withChip?: boolean;
}) {
  const arabic = hasArabicScript(value);
  const foreign = foreignLanguage(value, language);
  return (
    <span className={className}>
      <span dir={arabic ? "rtl" : undefined} lang={foreign ?? undefined}>
        {value}
      </span>
      {withChip && <StoredValueChip value={value} language={language} />}
    </span>
  );
}
