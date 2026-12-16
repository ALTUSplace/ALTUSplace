import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Building2, Car, Home, Search as SearchIcon } from "lucide-react";
import { Link, useLocation } from "wouter";

import { useLanguage, type Language } from "@/contexts/LanguageContext";
import { useSEO } from "@/lib/seo";

const COPY: Record<
  Language,
  {
    title: string;
    description: string;
    heading: string;
    body: string;
    home: string;
    browseCars: string;
    browseProperties: string;
    searchPlaceholder: string;
    searchLabel: string;
    search: string;
  }
> = {
  ar: {
    title: "الصفحة غير موجودة | ALTUSplace",
    description: "الصفحة التي تبحث عنها غير موجودة.",
    heading: "الصفحة غير موجودة",
    body: "عذراً، الصفحة التي تبحث عنها غير موجودة أو تم نقلها.",
    home: "العودة إلى الرئيسية",
    browseCars: "تصفح السيارات",
    browseProperties: "تصفح العقارات",
    searchPlaceholder: "ابحث عن سيارة أو عقار...",
    searchLabel: "البحث في الموقع",
    search: "بحث",
  },
  fr: {
    title: "Page introuvable | ALTUSplace",
    description: "La page que vous recherchez est introuvable.",
    heading: "Page introuvable",
    body: "Désolé, la page que vous recherchez n'existe pas ou a été déplacée.",
    home: "Retour à l'accueil",
    browseCars: "Voir les voitures",
    browseProperties: "Voir les biens",
    searchPlaceholder: "Rechercher une voiture ou un bien...",
    searchLabel: "Rechercher sur le site",
    search: "Rechercher",
  },
  en: {
    title: "Page not found | ALTUSplace",
    description: "The page you are looking for could not be found.",
    heading: "Page not found",
    body: "Sorry, the page you are looking for does not exist or has been moved.",
    home: "Back to home",
    browseCars: "Browse cars",
    browseProperties: "Browse properties",
    searchPlaceholder: "Search cars or properties...",
    searchLabel: "Search the site",
    search: "Search",
  },
};

export default function NotFound() {
  const { language, direction } = useLanguage();
  const [, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const copy = COPY[language];

  useSEO({
    title: copy.title,
    description: copy.description,
    path: "/",
    language,
    robots: "noindex, follow",
  });

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    setLocation(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  };

  return (
    <div
      dir={direction}
      className="min-h-screen w-full flex items-center justify-center bg-[var(--surface-inverse)] text-ink-secondary px-4"
    >
      <Card className="w-full max-w-lg mx-4 shadow-2xl border border-border bg-[var(--surface-inverse)]/90 backdrop-blur-sm">
        <CardContent className="pt-8 pb-8 text-center">
          <div className="flex justify-center mb-6">
            <img
              src="/assets/images/logo.png"
              alt="ALTUSplace"
              loading="lazy"
              width={48}
              height={48}
              className="brand-logo h-12 w-auto object-contain"
            />
          </div>

          {/* The card is a fixed dark panel (its own headings are #E2E8F0 / #A7B2C1), so the
              numeral needs an explicit light colour: the ink token is dark in the light
              theme and left "404" almost invisible on it. */}
          <h1 className="text-5xl font-black text-[#D8BE93] mb-2">404</h1>

          <h2 className="text-xl font-semibold text-ink-secondary mb-4">{copy.heading}</h2>

          <p className="text-ink-tertiary mb-6 leading-relaxed">{copy.body}</p>

          <form onSubmit={submitSearch} role="search" className="flex items-center justify-center gap-2 mb-6">
            <label htmlFor="not-found-search" className="sr-only">
              {copy.searchLabel}
            </label>
            <input
              id="not-found-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full max-w-xs bg-[var(--surface-inverse)] border border-strong rounded-xl px-4 py-2.5 text-sm text-ink-secondary placeholder:text-ink-tertiary focus:outline-none focus:border-accent-clay"
            />
            <Button
              type="submit"
              className="bg-accent-clay hover:bg-accent-clay-hover text-white px-4 py-2.5 rounded-xl transition-all duration-200 cursor-pointer"
            >
              <SearchIcon className="w-4 h-4 me-2" />
              {copy.search}
            </Button>
          </form>

          <div
            id="not-found-button-group"
            className="flex flex-col sm:flex-row gap-3 justify-center"
          >
            <Button
              onClick={() => setLocation("/")}
              className="bg-accent-clay hover:bg-accent-clay-hover text-white px-6 py-2.5 rounded-xl transition-all duration-200 shadow-[var(--shadow-clay)] cursor-pointer"
            >
              <Home className="w-4 h-4 me-2" />
              {copy.home}
            </Button>
            <Link
              href="/search?type=car"
              className="inline-flex items-center justify-center gap-2 border border-strong text-ink-secondary hover:bg-[var(--surface-inverse)] px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
            >
              <Car className="w-4 h-4" />
              {copy.browseCars}
            </Link>
            <Link
              href="/search?type=property"
              className="inline-flex items-center justify-center gap-2 border border-strong text-ink-secondary hover:bg-[var(--surface-inverse)] px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
            >
              <Building2 className="w-4 h-4" />
              {copy.browseProperties}
            </Link>
          </div>

          <p className="mt-6 flex items-center justify-center gap-2 text-xs text-ink-tertiary">
            <AlertCircle className="h-3.5 w-3.5" />
            Error 404 — ALTUSplace
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
