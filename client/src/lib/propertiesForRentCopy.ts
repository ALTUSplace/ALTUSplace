/**
 * The /properties/for-rent page's words, in the three site languages.
 *
 * Moved out of `PropertiesForRent.tsx` so the runtime prerenderer can write the
 * same words a browser reads. The page answered crawlers with a title and an
 * empty root because its copy lived only in the component.
 *
 * The heading is part of the copy now: it used to be an inline ternary in the
 * page, which is the shape that lets the page and the prerender drift.
 */
import type { Language } from "@/contexts/LanguageContext";
import { SITE_ROUTE_COPY } from "@shared/siteRouteCopy";

export type PropertiesForRentCopy = {
  h1: string;
  title: string;
  description: string;
  intro: string;
  citiesTitle: string;
  listingsTitle: string;
  typesTitle: string;
  emptyTitle: string;
  emptyBody: string;
  browseAll: string;
  cta: string;
  propertyTypes: string[];
};

export const PROPERTIES_FOR_RENT_COPY: Record<Language, PropertiesForRentCopy> = {
  ar: {
    h1: "شقق للكراء في المغرب",
    ...SITE_ROUTE_COPY.propertiesForRent.ar,
    intro:
      "قارن شقق للكراء في جميع مدن المغرب من منصة واحدة. كل إعلان يعرض السعر الشهري والمساحة وعدد الغرف والصور، والدفع يتم مباشرة مع الوكالة.",
    citiesTitle: "شقق للكراء حسب المدينة",
    listingsTitle: "أحدث الشقق للعقد",
    typesTitle: "أنواع العقارات المتوفرة للكراء",
    emptyTitle: "لا توجد شقق متاحة حالياً",
    emptyBody: "لا يوجد أي عقار منشور في هذه الفئة حالياً. تصفح المدن أو تواصل معنا وسنعلمك فور توفر العرض.",
    browseAll: "تصفح كل العروض",
    cta: "شاهد كل العقارات",
    propertyTypes: ["شقق للكراء", "شقق مؤثثة", "فلل للكراء", "مكاتب للكراء", "استوديوهات للكراء"],
  },
  fr: {
    h1: "Appartements à louer au Maroc",
    ...SITE_ROUTE_COPY.propertiesForRent.fr,
    intro:
      "Comparez les appartements à louer dans toutes les villes du Maroc depuis une seule plateforme. Chaque annonce affiche le prix mensuel, la surface et le nombre de chambres.",
    citiesTitle: "Appartements à louer par ville",
    listingsTitle: "Derniers appartements disponibles",
    typesTitle: "Types de biens disponibles à la location",
    emptyTitle: "Aucun appartement disponible",
    emptyBody: "Aucun bien publié dans cette catégorie pour le moment. Parcourez les villes ou contactez-nous.",
    browseAll: "Voir toutes les offres",
    cta: "Voir tous les biens",
    propertyTypes: ["Appartements à louer", "Appartements meublés", "Villas à louer", "Bureaux à louer", "Studios"],
  },
  en: {
    h1: "Apartments for rent in Morocco",
    ...SITE_ROUTE_COPY.propertiesForRent.en,
    intro:
      "Compare apartments for rent across every Moroccan city on one platform. Each listing shows the monthly price, floor area and room count; you pay the agency directly.",
    citiesTitle: "Apartments for rent by city",
    listingsTitle: "Latest apartments available",
    typesTitle: "Property types available to rent",
    emptyTitle: "No apartments available yet",
    emptyBody: "No published properties in this category right now. Browse the cities or get in touch.",
    browseAll: "Browse all listings",
    cta: "View all properties",
    propertyTypes: ["Apartments for rent", "Furnished apartments", "Villas for rent", "Offices for rent", "Studios"],
  },
};

export function propertiesForRentCopy(language: Language): PropertiesForRentCopy {
  return PROPERTIES_FOR_RENT_COPY[language] ?? PROPERTIES_FOR_RENT_COPY.ar;
}
