import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { readBrandPreference, writeBrandPreference } from "@/config/brand";
import { translations, getTranslation as getSharedTranslation } from "@shared/translations";

export type Language = "ar" | "fr" | "en";

export const SUPPORTED_LANGUAGES: Language[] = ["ar", "fr", "en"];

export function getDirectionForLanguage(language: Language): "rtl" | "ltr" {
  return language === "ar" ? "rtl" : "ltr";
}

/**
 * The language a URL names, when it names one.
 *
 * /fr/route/... and /en/route/... carry their language in the path, and so do
 * /fr/<city> and /en/<city>. The document element has to follow that: those
 * pages were rendering French and English content inside lang="ar-MA"
 * dir="rtl", which is an accessibility fault for a screen reader and a
 * contradiction for a crawler on URLs already in the sitemap.
 */
export function languageFromPath(pathname: string | null | undefined): Language | null {
  if (!pathname) return null;
  const match = /^\/(fr|en)(\/|$)/.exec(pathname);
  return match ? (match[1] as Language) : null;
}

export function getLocaleForLanguage(language: Language): string {
  if (language === "ar") return "ar-MA";
  if (language === "fr") return "fr-MA";
  return "en-GB";
}

interface LanguageContextType {
  language: Language;
  direction: "rtl" | "ltr";
  setLanguage: (language: Language) => void;
  /** Set the language for this visit only; the stored preference is left alone. */
  setLanguageForVisit: (language: Language) => void;
  t: (key: string) => string;
}


/**
 * Raw per-locale key maps, exposed for the i18n parity tests. Consumers should
 * use `getTranslation`/`t`, which apply the en -> ar -> key fallback chain.
 */
export const TRANSLATION_KEYS_FOR_TEST = translations;

export function getTranslation(language: Language, key: string): string {
  return getSharedTranslation(language, key);
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

/**
 * `initialLanguage` pins the provider to one language and ignores the stored
 * preference. The app never passes it — the visitor's saved choice wins — but a
 * render test can, because effects (and therefore the stored preference) do not
 * run during a server render.
 */
export function LanguageProvider({ children, initialLanguage }: { children: ReactNode; initialLanguage?: Language }) {
  const [language, setLanguageState] = useState<Language>(() => {
    if (initialLanguage) return initialLanguage;
    const fromPath = languageFromPath(typeof window === "undefined" ? null : window.location.pathname);
    return fromPath ?? "ar";
  });

  useEffect(() => {
    if (initialLanguage) return;
    // The URL wins over the stored preference. Without this the effect ran after
    // a route page had already synced the context to its path, read the stored
    // Arabic back, and left a French page in lang="ar-MA" dir="rtl".
    if (languageFromPath(typeof window === "undefined" ? null : window.location.pathname)) return;
    const savedLanguage = readBrandPreference("language");
    if (savedLanguage && ["ar", "fr", "en"].includes(savedLanguage)) {
      setLanguageState(savedLanguage as Language);
    }
  }, [initialLanguage]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    writeBrandPreference("language", lang);
  };

  /**
   * Set the language for this visit without touching the stored preference.
   *
   * A page whose URL carries the language (/route/<slug>, /long-term-rental)
   * shows that language, but reading one page in French must not rewrite an
   * Arabic visitor's saved choice: one visit to /route/casablanca-marrakech with
   * a stored French preference used to leave the preference at `ar`.
   */
  const setLanguageForVisit = useCallback((lang: Language) => {
    setLanguageState(lang);
  }, []);

  const direction = getDirectionForLanguage(language);

  useEffect(() => {
    document.documentElement.dir = direction;
    document.documentElement.lang = getLocaleForLanguage(language);
  }, [direction, language]);

  const t = (key: string): string => {
    return getTranslation(language, key);
  };

  const value = useMemo(() => ({ language, direction, setLanguage, setLanguageForVisit, t }), [language, direction, setLanguage, setLanguageForVisit]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * The language saved in this browser, or Arabic (the site default).
 *
 * Module-level helpers that run outside React (error formatting, mutation
 * guards) need the visitor's language too. They read the same stored preference
 * the provider initialises from, so they agree with what is on screen.
 */
export function getStoredLanguage(): Language {
  const saved = readBrandPreference("language");
  return saved === "fr" || saved === "en" ? saved : "ar";
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}

/**
 * The provider's value, or the site default when there is none above.
 *
 * For a context that only formats values - currency, numbers, dates - a missing
 * provider is a missing preference, not a reason to take the page down. The app
 * mounts `CurrencyProvider` inside `LanguageProvider` (App.tsx), so this never
 * fires in production; it fires in render tests that mount a single component,
 * and those are legitimate: they are checking that the component speaks the
 * page's language, not that the provider tree is wired.
 *
 * `useLanguage` still throws, deliberately. A component that needs the whole
 * context (setLanguage, direction) should fail loudly when it is mounted without
 * one; this exists only for the formatting path.
 */
export function useOptionalLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (context) return context;
  return {
    language: "ar",
    direction: "rtl",
    setLanguage: () => {},
    setLanguageForVisit: () => {},
    t: (key: string) => getTranslation("ar", key),
  };
}
