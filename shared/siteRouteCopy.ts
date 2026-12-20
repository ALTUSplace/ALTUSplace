/**
 * The one source of the copy a crawler and a browser both read.
 *
 * Three marketing routes — `/`, `/search` and `/properties/for-rent` — each had
 * their title and description written twice: once in the client page or its copy
 * module, and again in `scripts/prerender.mjs`, which writes the static shells a
 * crawler reads before any JavaScript runs. The two copies drifted exactly as
 * often as they were edited, and the last time it happened the home page served
 * a sentence the browser never showed.
 *
 * This module is now the only place those strings exist. The client pages, the
 * runtime prerenderer and the build-time prerenderer all import it. It imports
 * nothing itself, which is what lets `scripts/prerender.mjs` load it directly
 * under Node's type stripping — no generated JSON, no build step, no second copy.
 *
 * Titles are stored WITHOUT the brand suffix. Both renderers append it through
 * `formatTitle` / `withBrand`, so the browser and the crawler still agree.
 */
export type SiteRouteLocale = "ar" | "fr" | "en";

export type SiteRouteCopy = {
  title: string;
  description: string;
  /**
   * The page's <h1>. Optional because only the pages that also render a
   * prerendered body need it, but when it is set both the browser and the
   * crawler read it from here rather than each keeping its own heading.
   */
  h1?: string;
};

export type SiteRouteKey = "home" | "search" | "searchCars" | "propertiesForRent";

export const SITE_ROUTE_COPY: Record<SiteRouteKey, Record<SiteRouteLocale, SiteRouteCopy>> = {
  home: {
    ar: {
      title: "كراء السيارات والعقارات في المغرب",
      description: "قارن عروض كراء السيارات والعقارات في المغرب. ALTUSplace وسيط، والدفع مباشرة للوكالة.",
    },
    fr: {
      title: "Location de voitures et de biens au Maroc",
      description:
        "ALTUSplace vous met en relation avec des agences de location au Maroc. Comparez les offres et payez directement auprès de l’agence.",
    },
    en: {
      title: "Car and property rental in Morocco",
      description:
        "Compare car and property rentals in Morocco. ALTUSplace connects you with agencies; you pay the agency directly.",
    },
  },
  search: {
    ar: {
      title: "البحث عن سيارات وعقارات للكراء",
      description: "ابحث في إعلانات الكراء بالمغرب: سيارات وشقق، بالمدينة والتاريخ والسعر.",
      h1: "دليل السيارات والعقارات المتاحة",
    },
    fr: {
      title: "Rechercher une voiture ou un bien à louer",
      description:
        "Recherchez parmi les annonces de location au Maroc : voitures et appartements, par ville, par date et par prix.",
    },
    en: {
      title: "Search cars and properties for rent",
      description: "Search rental listings in Morocco: cars and apartments, by city, by date and by price.",
    },
  },
  searchCars: {
    ar: {
      title: "كراء سيارات في المغرب: أسعار واضحة وحجز آمن",
      description:
        "قارن سيارات الكراء المتاحة في المغرب من وكالات محلية موثوقة: السعر باليوم، التأمين، ومكان الاستلام، مع حجز آمن عبر ALTUSplace.",
      h1: "كراء السيارات المتاحة في المغرب",
    },
    fr: {
      title: "Location de voitures au Maroc : prix clairs",
      description:
        "Comparez les voitures en location au Maroc chez des agences locales de confiance : prix par jour, assurance et lieu de prise en charge, avec réservation sécurisée sur ALTUSplace.",
      h1: "Voitures disponibles à la location au Maroc",
    },
    en: {
      title: "Car rental in Morocco: clear daily prices",
      description:
        "Compare cars for rent in Morocco from trusted local agencies: daily price, insurance and pickup location, with secure booking on ALTUSplace.",
      h1: "Cars available for rent in Morocco",
    },
  },
  propertiesForRent: {
    ar: {
      title: "شقق للكراء في المغرب: أسعار واضحة وحجز آمن",
      description:
        "اكتشف شقق للكراء في المغرب: شقق مؤثثة وفلل ومكاتب للكراء الشهري في الدار البيضاء ومراكش وأغادير، مع وكالات محلية والدفع مباشرة مع الوكالة.",
      h1: "شقق للكراء في المغرب",
    },
    fr: {
      title: "Appartements à louer au Maroc : prix clairs et réservation sûre",
      description:
        "Trouvez des appartements à louer au Maroc : appartements meublés, villas et bureaux à louer à Casablanca, Marrakech et Agadir, avec des agences locales et le paiement auprès de l’agence.",
    },
    en: {
      title: "Apartments for rent in Morocco: clear pricing and safe booking",
      description:
        "Find apartments for rent in Morocco: furnished apartments, villas and offices for rent in Casablanca, Marrakech and Agadir, with local agencies and payment made with the agency.",
    },
  },
};

export function siteRouteCopy(key: SiteRouteKey, locale: SiteRouteLocale): SiteRouteCopy {
  return SITE_ROUTE_COPY[key][locale] ?? SITE_ROUTE_COPY[key].ar;
}
