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

export function hasArabicScript(value: string | null | undefined): boolean {
  return ARABIC_SCRIPT.test(value ?? "");
}

const CHIP_LABEL: Record<Language, string> = {
  ar: "بالعربية",
  fr: "En arabe",
  en: "In Arabic",
};

export function StoredValue({
  value,
  language,
  className,
}: {
  value: string;
  language: Language;
  className?: string;
}) {
  if (!hasArabicScript(value) || language === "ar") {
    return <span className={className}>{value}</span>;
  }
  return (
    <span className={className}>
      <span dir="rtl" lang="ar">
        {value}
      </span>
      <span className="ms-2 inline-block align-middle rounded-full border border-border-subtle bg-bg-muted px-2 py-0.5 text-[10px] font-bold text-ink-tertiary">
        {CHIP_LABEL[language]}
      </span>
    </span>
  );
}
