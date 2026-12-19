/**
 * The /search page's metadata, in the three site languages.
 *
 * Moved out of `Search.tsx` so the runtime prerenderer reads the same strings
 * the page sets. The title used to be the site's own title minus the brand,
 * which made /search a second home page to a crawler; a search page's title
 * should say it is a search. Wording is the product owner's and the copywriter
 * may refine it - the point was to stop the duplicate, not to settle the words.
 */
import type { Language } from "@/contexts/LanguageContext";

export type SearchCopy = {
  title: string;
  description: string;
};

export const SEARCH_COPY: Record<Language, SearchCopy> = {
  ar: {
    title: "البحث عن سيارات وعقارات للكراء",
    description: "ابحث في إعلانات الكراء بالمغرب: سيارات وشقق، بالمدينة والتاريخ والسعر.",
  },
  fr: {
    title: "Rechercher une voiture ou un bien à louer",
    description: "Recherchez parmi les annonces de location au Maroc : voitures et appartements, par ville, par date et par prix.",
  },
  en: {
    title: "Search cars and properties for rent",
    description: "Search rental listings in Morocco: cars and apartments, by city, by date and by price.",
  },
};

export function searchCopy(language: Language): SearchCopy {
  return SEARCH_COPY[language] ?? SEARCH_COPY.ar;
}
