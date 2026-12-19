import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { readBrandPreference, writeBrandPreference } from "@/config/brand";
import { translations, getTranslation as getSharedTranslation } from "@shared/translations";

export type Language = "ar" | "fr" | "en";

export const SUPPORTED_LANGUAGES: Language[] = ["ar", "fr", "en"];

export function getDirectionForLanguage(language: Language): "rtl" | "ltr" {
  return language === "ar" ? "rtl" : "ltr";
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
  const [language, setLanguageState] = useState<Language>(initialLanguage ?? "ar");

  useEffect(() => {
    if (initialLanguage) return;
    const savedLanguage = readBrandPreference("language");
    if (savedLanguage && ["ar", "fr", "en"].includes(savedLanguage)) {
      setLanguageState(savedLanguage as Language);
    }
  }, [initialLanguage]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    writeBrandPreference("language", lang);
  };

  const direction = getDirectionForLanguage(language);

  useEffect(() => {
    document.documentElement.dir = direction;
    document.documentElement.lang = getLocaleForLanguage(language);
  }, [direction, language]);

  const t = (key: string): string => {
    return getTranslation(language, key);
  };

  const value = useMemo(() => ({ language, direction, setLanguage, t }), [language, direction]);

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
    t: (key: string) => getTranslation("ar", key),
  };
}
