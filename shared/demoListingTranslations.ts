/**
 * Curated French and English copy for the demo catalogue.
 *
 * The demo listings are ours, not an agency's: they are the twelve cars and
 * apartments the seeded demo partner publishes so a fresh database is not an
 * empty marketplace (server/seed/demo-listings.ts), plus the two apartments the
 * older boot-time seed inserts (server/demoSeed.ts). Their Arabic titles and
 * descriptions are the source copy and stay exactly as they are.
 *
 * Everywhere else, a listing's copy is user-entered content: when it has no
 * translation, the page shows the original Arabic and says so. That rule cannot
 * apply to our own catalogue, so the demo rows carry real French and English
 * copy here, keyed by their Arabic title. `server/listingTranslations.ts`
 * attaches it to the public listing payloads, and
 * `server/demoListingTranslations.test.ts` keeps this table in step with the
 * seeds: a new demo listing without copy fails the test instead of shipping as
 * Arabic on a French page.
 */

export type DemoCopy = { title: string; description: string };
export type DemoTranslation = { fr: DemoCopy; en: DemoCopy };

export const DEMO_LISTING_TRANSLATIONS: Record<string, DemoTranslation> = {
  "Dacia Logan 2023 — كراء سيارة بالدار البيضاء": {
    fr: {
      title: "Dacia Logan 2023 — location de voiture à Casablanca",
      description:
        "Location à la journée d'une Dacia Logan 2023 à Casablanca : berline fiable et spacieuse, 42 000 km, diesel, boîte manuelle, 5 places, climatisation, Bluetooth, coffre de 528 L. Livraison possible à l'aéroport Mohammed V sur demande.",
    },
    en: {
      title: "Dacia Logan 2023 — car rental in Casablanca",
      description:
        "Daily rental of a 2023 Dacia Logan in Casablanca: a reliable, roomy saloon. 42,000 km, diesel, manual gearbox, 5 seats, air conditioning, Bluetooth, 528 L boot. Delivery to Mohammed V airport on request.",
    },
  },
  "Renault Clio 4 2018 — كراء سيارة بالدار البيضاء": {
    fr: {
      title: "Renault Clio 4 2018 — location de voiture à Casablanca",
      description:
        "Renault Clio 4 de 2018 à louer à Casablanca : la citadine économique par excellence. 88 000 km, essence, boîte manuelle, 5 places, climatisation, direction assistée, 5,2 L/100 km. Facile à garer, idéale pour les trajets quotidiens.",
    },
    en: {
      title: "Renault Clio 4 2018 — car rental in Casablanca",
      description:
        "2018 Renault Clio 4 for rent in Casablanca: the economical city car. 88,000 km, petrol, manual gearbox, 5 seats, air conditioning, power steering, 5.2 L/100 km. Easy to park and ideal for everyday trips.",
    },
  },
  "Renault Clio 5 2022 — كراء سيارة بالدار البيضاء": {
    fr: {
      title: "Renault Clio 5 2022 — location de voiture à Casablanca",
      description:
        "Renault Clio 5 de 2022 à Casablanca : citadine moderne et confortable, 46 000 km, essence, boîte manuelle, 5 places, écran tactile, Apple CarPlay / Android Auto, caméra de recul, climatisation automatique. Parfaite pour un séjour en ville.",
    },
    en: {
      title: "Renault Clio 5 2022 — car rental in Casablanca",
      description:
        "2022 Renault Clio 5 in Casablanca: a modern, comfortable city car. 46,000 km, petrol, manual gearbox, 5 seats, touchscreen, Apple CarPlay / Android Auto, reversing camera, automatic air conditioning. Perfect for a city stay.",
    },
  },
  "Renault Clio 6 2025 — كراء سيارة بالدار البيضاء": {
    fr: {
      title: "Renault Clio 6 2025 — location de voiture à Casablanca",
      description:
        "Renault Clio 6 de 2025 à Casablanca : la dernière génération, quasi neuve (8 500 km), essence, boîte automatique EDC, 5 places, écran multimédia 10 pouces, régulateur adaptatif, caméra 360°. Le meilleur choix pour rouler dans une voiture récente.",
    },
    en: {
      title: "Renault Clio 6 2025 — car rental in Casablanca",
      description:
        "2025 Renault Clio 6 in Casablanca: the latest generation, almost new (8,500 km), petrol, EDC automatic gearbox, 5 seats, 10-inch media screen, adaptive cruise control, 360° camera. The best choice for driving a recent car.",
    },
  },
  "Dacia Duster 2023 — كراء سيارة SUV بمراكش": {
    fr: {
      title: "Dacia Duster 2023 — SUV à louer à Marrakech",
      description:
        "Dacia Duster 2023 à louer à Marrakech : SUV robuste et économique, parfait en ville comme pour les excursions dans l'Atlas. 62 000 km, diesel, boîte manuelle, 5 places, climatisation, Bluetooth, coffre spacieux, garde au sol surélevée.",
    },
    en: {
      title: "Dacia Duster 2023 — SUV for rent in Marrakech",
      description:
        "2023 Dacia Duster for rent in Marrakech: a tough, economical SUV, as happy in town as on trips into the Atlas. 62,000 km, diesel, manual gearbox, 5 seats, air conditioning, Bluetooth, roomy boot, raised ground clearance.",
    },
  },
  "Hyundai Tucson 2022 — كراء سيارة SUV بمراكش": {
    fr: {
      title: "Hyundai Tucson 2022 — SUV à louer à Marrakech",
      description:
        "Hyundai Tucson 2022 à louer à Marrakech : SUV familial confortable, 48 000 km, diesel, boîte automatique, 5 places, caméra de recul, Apple CarPlay, sièges chauffants. Idéal pour explorer la médina et ses environs.",
    },
    en: {
      title: "Hyundai Tucson 2022 — SUV for rent in Marrakech",
      description:
        "2022 Hyundai Tucson for rent in Marrakech: a comfortable family SUV. 48,000 km, diesel, automatic gearbox, 5 seats, reversing camera, Apple CarPlay, heated seats. Ideal for exploring the medina and beyond.",
    },
  },
  "Volkswagen Tiguan 2023 — كراء سيارة SUV بالدار البيضاء": {
    fr: {
      title: "Volkswagen Tiguan 2023 — SUV à louer à Casablanca",
      description:
        "Volkswagen Tiguan 2023 à Casablanca : SUV premium et silencieux, 39 000 km, diesel, boîte automatique DSG, 5 places, toit ouvrant panoramique, sièges cuir, aide au stationnement, CarPlay. Le confort haut de gamme pour les déplacements d'affaires.",
    },
    en: {
      title: "Volkswagen Tiguan 2023 — SUV for rent in Casablanca",
      description:
        "2023 Volkswagen Tiguan in Casablanca: a quiet, premium SUV. 39,000 km, diesel, DSG automatic gearbox, 5 seats, panoramic sunroof, leather seats, parking assistance, CarPlay. High-end comfort for business travel.",
    },
  },
  "Volkswagen T-Roc 2021 — كراء سيارة SUV بطنجة": {
    fr: {
      title: "Volkswagen T-Roc 2021 — SUV à louer à Tanger",
      description:
        "Volkswagen T-Roc 2021 à louer à Tanger : SUV compact au style dynamique, 54 000 km, essence TSI, boîte automatique DSG, 5 places, écran tactile, caméra de recul, régulateur de vitesse. Agréable sur la corniche comme sur l'autoroute.",
    },
    en: {
      title: "Volkswagen T-Roc 2021 — SUV for rent in Tangier",
      description:
        "2021 Volkswagen T-Roc for rent in Tangier: a compact SUV with a sporty look. 54,000 km, TSI petrol, DSG automatic gearbox, 5 seats, touchscreen, reversing camera, cruise control. Pleasant on the corniche and on the motorway.",
    },
  },
  "شقة مؤثثة 3 غرف، 105 م² — كليز، مراكش": {
    fr: {
      title: "Appartement meublé 3 chambres, 105 m² — Guéliz, Marrakech",
      description:
        "Bel appartement meublé au cœur de Guéliz, Marrakech : 3 chambres, 105 m², 1er étage, salon spacieux, cuisine équipée, Wi-Fi haut débit, climatisation, parking sécurisé. À 10 minutes de la médina.",
    },
    en: {
      title: "Furnished 3-bedroom apartment, 105 m² — Guéliz, Marrakech",
      description:
        "A bright furnished apartment in the heart of Guéliz, Marrakech: 3 bedrooms, 105 m², first floor, spacious living room, equipped kitchen, fast Wi-Fi, air conditioning, secure parking. Ten minutes from the medina.",
    },
  },
  "شقة مؤثثة غرفتان، 70 م² — غوتيي، الدار البيضاء": {
    fr: {
      title: "Appartement meublé 2 chambres, 70 m² — Gauthier, Casablanca",
      description:
        "Appartement entièrement meublé dans le quartier Gauthier, Casablanca : 2 chambres, 70 m², 3e étage avec ascenseur, cuisine équipée, Wi-Fi, climatisation, proche de la corniche et du centre d'affaires.",
    },
    en: {
      title: "Furnished 2-bedroom apartment, 70 m² — Gauthier, Casablanca",
      description:
        "Fully furnished apartment in Gauthier, Casablanca: 2 bedrooms, 70 m², third floor with lift, equipped kitchen, Wi-Fi, air conditioning, close to the corniche and the business district.",
    },
  },
  "ستوديو مؤثث غرفتان، 62 م² — هيفرناج، مراكش": {
    fr: {
      title: "Studio meublé 2 pièces, 62 m² — Hivernage, Marrakech",
      description:
        "Appartement cosy et lumineux dans le quartier Hivernage, Marrakech : 2 chambres, 62 m², 2e étage, piscine et jardin de la résidence, Wi-Fi, climatisation, cuisine équipée. Calme, à deux pas de la place Jemaa el-Fna.",
    },
    en: {
      title: "Furnished studio, 2 rooms, 62 m² — Hivernage, Marrakech",
      description:
        "A cosy, light-filled apartment in Hivernage, Marrakech: 2 bedrooms, 62 m², second floor, swimming pool and garden in the residence, Wi-Fi, air conditioning, equipped kitchen. Quiet, a short walk from Jemaa el-Fna square.",
    },
  },
  "شقة مؤثثة 3 غرف، 112 م² — المعاريف، الدار البيضاء": {
    fr: {
      title: "Appartement meublé 3 chambres, 112 m² — Maârif, Casablanca",
      description:
        "Grand appartement meublé dans le quartier des Maârif, Casablanca : 3 chambres, 112 m², 5e étage avec ascenseur, double salon, cuisine équipée, 2 salles de bain, parking. À proximité des restaurants, des commerces et du Twin Center.",
    },
    en: {
      title: "Furnished 3-bedroom apartment, 112 m² — Maârif, Casablanca",
      description:
        "A large furnished apartment in Maârif, Casablanca: 3 bedrooms, 112 m², fifth floor with lift, double living room, equipped kitchen, 2 bathrooms, parking. Close to restaurants, shops and the Twin Center.",
    },
  },
  // Boot-time seed (server/demoSeed.ts) — inserted only on an empty database.
  "شقة مؤثثة 3 غرف 140 م² — بوسيجور، الدار البيضاء": {
    fr: {
      title: "Appartement meublé 3 chambres 140 m² — Beauséjour, Casablanca",
      description:
        "Appartement en location à la journée à Beauséjour, Casablanca : 3 chambres, 140 m², 4e étage, séjour spacieux, cuisine entièrement équipée, salle de bain en marbre, Wi-Fi, climatisation.",
    },
    en: {
      title: "Furnished 3-bedroom apartment 140 m² — Beauséjour, Casablanca",
      description:
        "Apartment for daily rent in Beauséjour, Casablanca: 3 bedrooms, 140 m², fourth floor, spacious living room, fully equipped kitchen, marble bathroom, Wi-Fi, air conditioning.",
    },
  },
  "شقة مفروشة غرفتان 60 م² — راسين، الدار البيضاء": {
    fr: {
      title: "Appartement meublé 2 chambres 60 m² — Racine, Casablanca",
      description:
        "Appartement meublé en location mensuelle à Racine, Casablanca : 2 chambres, 60 m², cuisine équipée, Wi-Fi, climatisation, à deux pas du centre d'affaires.",
    },
    en: {
      title: "Furnished 2-bedroom apartment 60 m² — Racine, Casablanca",
      description:
        "Furnished apartment for monthly rent in Racine, Casablanca: 2 bedrooms, 60 m², equipped kitchen, Wi-Fi, air conditioning, a short walk from the business district.",
    },
  },
};

/** Curated copy for a demo listing, or null when the title is not ours. */
export function demoTranslationFor(title: string | null | undefined): DemoTranslation | null {
  if (!title) return null;
  return DEMO_LISTING_TRANSLATIONS[title] ?? null;
}
