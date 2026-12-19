/**
 * The /locations hub's words, in the three site languages.
 *
 * Moved out of `LocationLanding.tsx` so the runtime prerenderer can write the
 * same words a browser reads. The hub was the page that answered a crawler with
 * a title and an empty root, because its copy lived only in a ternary inside the
 * component and the prerender had nothing to read.
 *
 * The claims are the ones the page already made, nothing added: the platform
 * covers the twelve regions, and the listings shown are the active ones.
 */
import type { Language } from "@/contexts/LanguageContext";

export type LocationsHubCopy = {
  seoTitle: string;
  seoDescription: string;
  heading: string;
  intro: string;
};

export const LOCATIONS_HUB_COPY: Record<Language, LocationsHubCopy> = {
  ar: {
    seoTitle: "مدن المغرب",
    seoDescription:
      "تصفح العروض حسب المدينة في جميع أنحاء المغرب: من الدار البيضاء والرباط إلى أغادير والداخلة.",
    heading: "مدن المغرب: سيارات وعقارات للكراء",
    intro:
      "اختر مدينة لعرض الإعلانات النشطة على ALTUSplace. تغطي المنصة جميع جهات المغرب الاثنتي عشرة.",
  },
  fr: {
    seoTitle: "Villes du Maroc",
    seoDescription:
      "Parcourez les offres par ville dans tout le Maroc : de Casablanca et Rabat à Agadir et Dakhla.",
    heading: "Villes du Maroc : voitures et immobilier à louer",
    intro:
      "Choisissez une ville pour voir les annonces actives sur ALTUSplace. La plateforme couvre les douze régions du Maroc.",
  },
  en: {
    seoTitle: "Cities in Morocco",
    seoDescription:
      "Browse listings by city across Morocco: from Casablanca and Rabat to Agadir and Dakhla.",
    heading: "Moroccan cities: cars and properties for rent",
    intro:
      "Choose a city to view active listings on ALTUSplace. The platform covers all twelve regions of Morocco.",
  },
};

export function locationsHubCopy(language: Language): LocationsHubCopy {
  return LOCATIONS_HUB_COPY[language] ?? LOCATIONS_HUB_COPY.ar;
}
