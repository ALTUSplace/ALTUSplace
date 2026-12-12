/**
 * Demo-gated, idempotent, deterministic Moroccan demo catalog seed.
 *
 * Solves the cold-start problem: on a fresh database the marketplace looks
 * empty, so this seed populates it with a professional, realistic demo agency
 * (cars + apartments) that the search / browse / detail / booking flows can
 * operate on out of the box.
 *
 * Guards (honest production behavior):
 *  - Executes ONLY when DEMO_SEED=1 — production never sets it, so nothing
 *    here can ever run on a live deployment.
 *  - Idempotent: on a fresh database the agency (openId `demo-owner-id`) and
 *    its 12 listings are inserted once. On re-run the seed never duplicates
 *    rows; it re-syncs the existing demo rows in place from this file, inserts
 *    catalogue rows that are missing, and removes demo cars that the catalogue
 *    no longer lists. Note the schema's owner marker is the `users.openId`
 *    string — `listings.owner_id` is an integer FK to `users.id`, so the
 *    marker is the agency identity, not a literal owner_id value.
 *  - The agency is created if missing; on re-runs only demo-owned rows are
 *    touched and no other table is written.
 *
 * Car photos are real, license-safe Wikimedia Commons photographs downloaded
 * into `client/public/assets/cars/<model>-<n>.jpg` and served from our own
 * origin (no hotlinking, no broken remote links). Each car has three photos of
 * the exact make/model in its title — see
 * server/seed/demo-listings.images.test.ts.
 *
 * Category values use the modern app-wide convention ("car" / "real_estate"),
 * and `city` uses the canonical Arabic names ("الدار البيضاء", "مراكش",
 * "طنجة") so the search filter (eq on city) and category helpers resolve
 * correctly. Mileage lives in the description (no mileage DB column). Dates
 * are spread within the last 30 days so `demoCleanup` (30-day retention) does
 * not purge a freshly seeded catalog.
 */
import { eq } from "drizzle-orm";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import postgres from "postgres";

if (process.env.NODE_ENV === "production" && !process.env.ALLOW_PROD_SEED) {
  throw new Error("Refusing to seed production. Set ALLOW_PROD_SEED=1 to override.");
}
import { drizzle } from "drizzle-orm/postgres-js";
import { listings, users } from "../../drizzle/schema";
import type { getDb } from "../db";

export type SeedDb = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/** Marker identity of the demo agency this seed manages. */
export const DEMO_AGENCY_OPENID = "demo-owner-id";

const DEMO_AGENCY_NAME = "ALTUSplace Demo Partner";

const AGENCY_USER = {
  openId: DEMO_AGENCY_OPENID,
  name: DEMO_AGENCY_NAME,
  agencyName: DEMO_AGENCY_NAME,
  agencyCity: "الدار البيضاء",
  agencyAddress: "Boulevard d'Anfa, Casablanca",
  agencyPhone: "+212522000000",
  agencyEmail: "demo@altusplace.ma",
  whatsappNumber: "212754382654",
  agencyWebsite: "https://altusplace.ma",
  agencyHours: "08:00 - 20:00 (7j/7)",
  agencyLatitude: "33.5897",
  agencyLongitude: "-7.6039",
  role: "partner" as const,
  kycVerificationStatus: "verified",
};

type DemoListingRow = Omit<typeof listings.$inferInsert, "ownerId" | "status">;

/** Deterministic number of days in the past (kept < 30 for demoCleanup). */
const DAYS_AGO = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];

/** Verified Unsplash photo (apartment interiors/buildings — all return 200). */
const IMG = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;

/**
 * Local car photo shipped in `client/public/assets/cars/` (see the folder).
 * `<slug>-<n>.jpg`, n = 1..3, all three showing the same exact model.
 */
const CAR = (slug: string, n: 1 | 2 | 3) => `/assets/cars/${slug}-${n}.jpg`;

const CARS: DemoListingRow[] = [
  {
    title: "Dacia Logan 2023 — Location voiture à Casablanca",
    description:
      "Location journalière d'une Dacia Logan 2023 à Casablanca — berline fiable et spacieuse, parfaite pour la ville comme pour les longs trajets. 42 000 km, diesel, boîte manuelle, 5 places, climatisation, Bluetooth, coffre de 528 L. Livraison aéroport Mohammed V possible sur demande. / كراء يومي لداسيا لوغان 2023 بالدار البيضاء — سيارة سيدان موثوقة وواسعة، 42,000 كم، ديزل، علبة يدوية، 5 مقاعد، مكيّفة، صندوق 528 لتر، إمكانية التوصيل من مطار محمد الخامس.",
    category: "car",
    pricePerDay: 200,
    city: "الدار البيضاء",
    lat: 33.5731,
    lng: -7.5898,
    seats: 5,
    year: 2023,
    fuelType: "ديزل",
    transmission: "يدوي",
    isFeatured: false,
    imageUrl: CAR("dacia-logan", 1),
    images: [CAR("dacia-logan", 1), CAR("dacia-logan", 2), CAR("dacia-logan", 3)],
    createdAt: daysAgo(DAYS_AGO[0]),
  },
  {
    title: "Renault Clio 4 2018 — Location voiture à Casablanca",
    description:
      "Renault Clio 4 de 2018 en location à Casablanca — la citadine économique par excellence. 88 000 km, essence, boîte manuelle, 5 places, climatisation, direction assistée, faible consommation (5,2 L/100 km). Facile à garer et idéale pour les déplacements quotidiens. / كراء رينو كليو 4 موديل 2018 بالدار البيضاء — سيارة مدينة اقتصادية، 88,000 كم، بنزين، علبة يدوية، 5 مقاعد، مكيّفة، استهلاك منخفض.",
    category: "car",
    pricePerDay: 250,
    city: "الدار البيضاء",
    lat: 33.5892,
    lng: -7.6039,
    seats: 5,
    year: 2018,
    fuelType: "بنزين",
    transmission: "يدوي",
    isFeatured: false,
    imageUrl: CAR("renault-clio-4", 1),
    images: [CAR("renault-clio-4", 1), CAR("renault-clio-4", 2), CAR("renault-clio-4", 3)],
    createdAt: daysAgo(DAYS_AGO[1]),
  },
  {
    title: "Renault Clio 5 2022 — Location voiture à Casablanca",
    description:
      "Renault Clio 5 de 2022 à Casablanca — citadine moderne et confortable, 46 000 km, essence, boîte manuelle, 5 places, écran tactile, Apple CarPlay / Android Auto, caméra de recul, climatisation automatique. Parfaite pour un séjour urbain. / كراء رينو كليو 5 موديل 2022 بالدار البيضاء — سيارة مدينة عصرية ومريحة، 46,000 كم، بنزين، علبة يدوية، 5 مقاعد، شاشة لمس، كاميرا خلفية، تكييف أوتوماتيكي.",
    category: "car",
    pricePerDay: 300,
    city: "الدار البيضاء",
    lat: 33.5821,
    lng: -7.6316,
    seats: 5,
    year: 2022,
    fuelType: "بنزين",
    transmission: "يدوي",
    isFeatured: false,
    imageUrl: CAR("renault-clio-5", 1),
    images: [CAR("renault-clio-5", 1), CAR("renault-clio-5", 2), CAR("renault-clio-5", 3)],
    createdAt: daysAgo(DAYS_AGO[2]),
  },
  {
    title: "Renault Clio 6 2025 — Location voiture à Casablanca",
    description:
      "Renault Clio 6 de 2025 en location à Casablanca — la toute dernière génération, quasi neuve (8 500 km), essence, boîte automatique EDC, 5 places, écran multimédia 10 pouces, régulateur adaptatif, caméra 360°. Le meilleur choix pour rouler dans une voiture récente. / كراء رينو كليو 6 موديل 2025 بالدار البيضاء — أحدث جيل، 8,500 كم فقط، بنزين، علبة أوتوماتيكية، 5 مقاعد، شاشة 10 بوصات، كاميرا 360 درجة.",
    category: "car",
    pricePerDay: 300,
    city: "الدار البيضاء",
    lat: 33.5950,
    lng: -7.6189,
    seats: 5,
    year: 2025,
    fuelType: "بنزين",
    transmission: "أوتوماتيك",
    isFeatured: true,
    imageUrl: CAR("renault-clio-6", 1),
    images: [CAR("renault-clio-6", 1), CAR("renault-clio-6", 2), CAR("renault-clio-6", 3)],
    createdAt: daysAgo(DAYS_AGO[3]),
  },
  {
    title: "Dacia Duster 2023 — Location SUV à Marrakech",
    description:
      "Dacia Duster 2023 en location à Marrakech — SUV robuste et économique, parfait pour la ville comme pour les excursions dans l'Atlas. 62 000 km, diesel, boîte manuelle, 5 places, climatisation, Bluetooth, coffre spacieux, garde au sol surélevée. / كراء داسيا داستر 2023 بمراكش — سيارة دفع رباعي متينة واقتصادية، 62,000 كم، ديزل، علبة يدوية، 5 مقاعد، مكيّفة، مناسبة للرحلات نحو جبال الأطلس.",
    category: "car",
    pricePerDay: 350,
    city: "مراكش",
    lat: 31.6295,
    lng: -8.0167,
    seats: 5,
    year: 2023,
    fuelType: "ديزل",
    transmission: "يدوي",
    isFeatured: false,
    imageUrl: CAR("dacia-duster", 1),
    images: [CAR("dacia-duster", 1), CAR("dacia-duster", 2), CAR("dacia-duster", 3)],
    createdAt: daysAgo(DAYS_AGO[4]),
  },
  {
    title: "Hyundai Tucson 2022 — Location SUV à Marrakech",
    description:
      "Hyundai Tucson 2022 en location à Marrakech — SUV familial confortable, 48 000 km, diesel, boîte automatique, 5 places, caméra de recul, Apple CarPlay, sièges chauffants. Idéal pour explorer la médina et les environs. / كراء هيونداي توسان 2022 بمراكش — سيارة عائلية مريحة، 48,000 كم، ديزل، علبة أوتوماتيكية، 5 مقاعد، كاميرا خلفية، مقاعد مُدفأة.",
    category: "car",
    pricePerDay: 500,
    city: "مراكش",
    lat: 31.6211,
    lng: -8.0123,
    seats: 5,
    year: 2022,
    fuelType: "ديزل",
    transmission: "أوتوماتيك",
    isFeatured: true,
    imageUrl: CAR("hyundai-tucson", 1),
    images: [CAR("hyundai-tucson", 1), CAR("hyundai-tucson", 2), CAR("hyundai-tucson", 3)],
    createdAt: daysAgo(DAYS_AGO[5]),
  },
  {
    title: "Volkswagen Tiguan 2023 — Location SUV à Casablanca",
    description:
      "Volkswagen Tiguan 2023 à Casablanca — SUV premium et silencieux, 39 000 km, diesel, boîte automatique DSG, 5 places, toit ouvrant panoramique, sièges cuir, aide au stationnement, CarPlay. Confort haut de gamme pour les voyages d'affaires. / كراء فولكسفاغن تيغوان 2023 بالدار البيضاء — سيارة دفع رباعي فاخرة وهادئة، 39,000 كم، ديزل، علبة أوتوماتيكية، 5 مقاعد، سقف بانورامي، مقاعد جلدية.",
    category: "car",
    pricePerDay: 700,
    city: "الدار البيضاء",
    lat: 33.6018,
    lng: -7.6506,
    seats: 5,
    year: 2023,
    fuelType: "ديزل",
    transmission: "أوتوماتيك",
    isFeatured: true,
    imageUrl: CAR("volkswagen-tiguan", 1),
    images: [CAR("volkswagen-tiguan", 1), CAR("volkswagen-tiguan", 2), CAR("volkswagen-tiguan", 3)],
    createdAt: daysAgo(DAYS_AGO[6]),
  },
  {
    title: "Volkswagen T-Roc 2021 — Location SUV à Tanger",
    description:
      "Volkswagen T-Roc 2021 en location à Tanger — SUV compact au style dynamique, 54 000 km, essence TSI, boîte automatique DSG, 5 places, écran tactile, caméra de recul, régulateur de vitesse. Agréable sur la corniche comme sur l'autoroute. / كراء فولكسفاغن تي-روك 2021 بطنجة — سيارة دفع رباعي مدمجة وأنيقة، 54,000 كم، بنزين، علبة أوتوماتيكية، 5 مقاعد، شاشة لمس، كاميرا خلفية.",
    category: "car",
    pricePerDay: 800,
    city: "طنجة",
    lat: 35.77,
    lng: -5.7995,
    seats: 5,
    year: 2021,
    fuelType: "بنزين",
    transmission: "أوتوماتيك",
    isFeatured: false,
    imageUrl: CAR("volkswagen-t-roc", 1),
    images: [CAR("volkswagen-t-roc", 1), CAR("volkswagen-t-roc", 2), CAR("volkswagen-t-roc", 3)],
    createdAt: daysAgo(DAYS_AGO[7]),
  },
];

const PROPERTIES: DemoListingRow[] = [
  {
    title: "Appartement meublé 3 chambres, 105 m² — Guéliz, Marrakech",
    description:
      "Bel appartement meublé au cœur de Guéliz, Marrakech — 3 chambres, 105 m², 1er étage, salon spacieux, cuisine équipée, Wi-Fi haut débit, climatisation, parking sécurisé. À 10 min de la médina. / شقة مفروشة فاخرة بغرفة نوم 3 بغوليز مراكش — مساحة 105 م²، مطبخ مجهز، واي فاي، تكييف، موقف سيارات آمن.",
    category: "real_estate",
    pricePerDay: 500,
    pricePerMonth: 8500,
    city: "مراكش",
    lat: 31.6295,
    lng: -8.0167,
    rooms: 3,
    area: 105,
    floor: 1,
    propertyType: "شقة",
    rentalPeriod: "daily",
    amenities: "Wifi, Air conditioning, fully equipped kitchen, secure parking, smart TV, washing machine",
    isFeatured: true,
    imageUrl: IMG("photo-1522708323590-d24dbb6b0267"),
    images: [
      IMG("photo-1522708323590-d24dbb6b0267"),
      IMG("photo-1512917774080-9991f1c4c750"),
      IMG("photo-1560448204-e02f11c3d0e2"),
    ],
    createdAt: daysAgo(DAYS_AGO[8]),
  },
  {
    title: "Appartement meublé 2 chambres, 70 m² — Gauthier, Casablanca",
    description:
      "Appartement entièrement meublé dans le quartier Gauthier, Casablanca — 2 chambres, 70 m², 3e étage avec ascenseur, cuisine équipée, Wi-Fi, climatisation, proche de la corniche et du centre des affaires. / شقة مفروشة بغرفتين بحي غوتييه، الدار البيضاء — مساحة 70 م²، مطبخ مجهز، واي فاي، تكييف.",
    category: "real_estate",
    pricePerDay: 450,
    pricePerMonth: 7000,
    city: "الدار البيضاء",
    lat: 33.5849,
    lng: -7.6039,
    rooms: 2,
    area: 70,
    floor: 3,
    propertyType: "شقة",
    rentalPeriod: "daily",
    amenities: "Wifi, Air conditioning, equipped kitchen, elevator, washing machine, central location",
    isFeatured: false,
    imageUrl: IMG("photo-1600585154340-be6161a56a0c"),
    images: [
      IMG("photo-1600585154340-be6161a56a0c"),
      IMG("photo-1556909114-f6e7ad7d3136"),
      IMG("photo-1584622650111-993a426fbf0a"),
    ],
    createdAt: daysAgo(DAYS_AGO[9]),
  },
  {
    title: "Studio meublé 2 chambres, 62 m² — Hivernage, Marrakech",
    description:
      "Appartement cosy et lumineux dans le quartier Hivernage, Marrakech — 2 chambres, 62 m², 2e étage, piscine et jardin de la résidence, Wi-Fi, climatisation, cuisine équipée. Calme et à deux pas de la place Jemaa el-Fna. / شقة مريحة بحي هيفرناج مراكش — غرفتان، مساحة 62 م²، مسبح وحديقة، واي فاي، تكييف، قريبة من ساحة جامع الفنا.",
    category: "real_estate",
    pricePerDay: 400,
    pricePerMonth: 6500,
    city: "مراكش",
    lat: 31.6195,
    lng: -8.0136,
    rooms: 2,
    area: 62,
    floor: 2,
    propertyType: "شقة",
    rentalPeriod: "daily",
    amenities: "Wifi, Air conditioning, pool, garden, equipped kitchen, quiet residence",
    isFeatured: false,
    imageUrl: IMG("photo-1493809842364-78817add7ffb"),
    images: [
      IMG("photo-1493809842364-78817add7ffb"),
      IMG("photo-1523217582562-09d0def993a6"),
      IMG("photo-1502005229762-cf1b2da7c5d6"),
    ],
    createdAt: daysAgo(DAYS_AGO[10]),
  },
  {
    title: "Appartement meublé 3 chambres, 112 m² — Maârif, Casablanca",
    description:
      "Grand appartement meublé dans le quartier des Maârif, Casablanca — 3 chambres, 112 m², 5e étage avec ascenseur, double salon, cuisine équipée, 2 salles de bain, parking. À proximité des restaurants, commerces et du Twin Center. / شقة واسعة مفروشة بمعاريف الدار البيضاء — 3 غرف، مساحة 112 م²، مطبخ مجهز، حمامان، موقف سيارات.",
    category: "real_estate",
    pricePerDay: 550,
    pricePerMonth: 9000,
    city: "الدار البيضاء",
    lat: 33.5821,
    lng: -7.6316,
    rooms: 3,
    area: 112,
    floor: 5,
    propertyType: "شقة",
    rentalPeriod: "daily",
    amenities: "Wifi, Air conditioning, two bathrooms, equipped kitchen, parking, elevator, near Twin Center",
    isFeatured: false,
    imageUrl: IMG("photo-1512917774080-9991f1c4c750"),
    images: [
      IMG("photo-1512917774080-9991f1c4c750"),
      IMG("photo-1560185893-a55cbc8c57e8"),
      IMG("photo-1513694203232-719a280e022f"),
    ],
    createdAt: daysAgo(DAYS_AGO[11]),
  },
];

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

export const DEMO_LISTING_ROWS: DemoListingRow[] = [...CARS, ...PROPERTIES];

export type SeedResult = {
  skipped: "already-seeded" | null;
  agencyId: number | null;
  cars: number;
  properties: number;
  listings: number;
  /** Existing demo listings re-synced in place on a re-run. */
  updated: number;
  /** Catalogue listings that were missing and got inserted on a re-run. */
  inserted: number;
  /** Stale demo cars removed because this catalogue no longer lists them. */
  removed: number;
};

/**
 * Re-run path: the demo agency already owns listings, so nothing is duplicated.
 * The existing demo rows are re-synced from DEMO_LISTING_ROWS (matched by title,
 * unique per demo row) so price / copy / photo changes land; catalogue rows
 * that are missing are inserted; demo cars no longer in the catalogue are
 * removed so the demo fleet matches this file exactly.
 */
async function syncDemoListings(db: SeedDb): Promise<{ updated: number; inserted: number; removed: number }> {
  const none = { updated: 0, inserted: 0, removed: 0 };
  const agency = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.openId, DEMO_AGENCY_OPENID))
    .limit(1);
  if (!agency[0]) return none;

  // Keep the demo agency's click-to-chat number in sync on every re-run so
  // the wa.me button stays visible in demos even when the agency was seeded
  // before the whatsapp_number column existed.
  await db
    .update(users)
    .set({ whatsappNumber: AGENCY_USER.whatsappNumber })
    .where(eq(users.id, agency[0].id));

  const existing = await db
    .select({ id: listings.id, title: listings.title, category: listings.category })
    .from(listings)
    .where(eq(listings.ownerId, agency[0].id));
  if (existing.length === 0) return none;

  const idByTitle = new Map(existing.map((row) => [row.title, row.id]));
  const catalogueTitles = new Set(DEMO_LISTING_ROWS.map((row) => row.title));

  // Retire demo cars that this catalogue no longer lists (e.g. a model dropped
  // from the demo fleet) so a re-seed leaves exactly the catalogue's rows.
  let removed = 0;
  for (const row of existing) {
    if (row.category !== "car" || catalogueTitles.has(row.title ?? "")) continue;
    await db.delete(listings).where(eq(listings.id, row.id));
    removed += 1;
  }

  let updated = 0;
  const missing: DemoListingRow[] = [];
  for (const row of DEMO_LISTING_ROWS) {
    const id = idByTitle.get(row.title);
    if (id === undefined) {
      missing.push(row);
      continue;
    }
    await db.update(listings).set(row).where(eq(listings.id, id));
    updated += 1;
  }

  if (missing.length > 0) {
    await db
      .insert(listings)
      .values(missing.map((row) => ({ ...row, ownerId: agency[0].id, status: "Published" as const })));
  }
  return { updated, inserted: missing.length, removed };
}

/** Seeds the demo catalog through any drizzle db (real or test fake). */
export async function seedDemoListings(db: SeedDb): Promise<SeedResult> {
  const empty: SeedResult = {
    skipped: null,
    agencyId: null,
    cars: 0,
    properties: 0,
    listings: 0,
    updated: 0,
    inserted: 0,
    removed: 0,
  };

  // Idempotency marker: the demo agency already owns listings → re-sync the
  // catalogue rows in place instead of duplicating them.
  const marker = await db
    .select({ id: listings.id })
    .from(listings)
    .innerJoin(users, eq(listings.ownerId, users.id))
    .where(eq(users.openId, DEMO_AGENCY_OPENID))
    .limit(1);
  if (marker.length > 0) {
    const synced = await syncDemoListings(db);
    return { ...empty, skipped: "already-seeded", ...synced };
  }

  // Create the demo agency user when missing (never modify existing rows).
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.openId, DEMO_AGENCY_OPENID)).limit(1);
  const agencyId = existing[0]?.id ?? null;
  let resolvedAgencyId = agencyId;
  if (!resolvedAgencyId) {
    const inserted = await db.insert(users).values(AGENCY_USER).returning({ id: users.id });
    resolvedAgencyId = inserted[0].id;
  }

  await db.insert(listings).values(
    DEMO_LISTING_ROWS.map((row) => ({ ...row, ownerId: resolvedAgencyId, status: "Published" as const })),
  );

  return {
    skipped: null,
    agencyId: resolvedAgencyId,
    cars: CARS.length,
    properties: PROPERTIES.length,
    listings: DEMO_LISTING_ROWS.length,
    updated: 0,
    inserted: 0,
    removed: 0,
  };
}

function loadConnectionString(): string {
  const root = resolve(process.cwd());
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;
  if (existsSync(resolve(root, ".env"))) {
    const text = readFileSync(resolve(root, ".env"), "utf8");
    const match = text.match(/^(?:DATABASE_URL|SUPABASE_DB_URL)=(.*)$/m);
    if (match) return match[1].trim().replace(/^["']|["']$/g, "");
  }
  throw new Error("DATABASE_URL (or SUPABASE_DB_URL) is required to seed");
}

async function main(): Promise<void> {
  if (process.env.DEMO_SEED !== "1") {
    console.log("[demo-listings] DEMO_SEED not set — skipping (demo catalog would never run in production).");
    return;
  }
  const client = postgres(loadConnectionString(), { max: 1, onnotice: () => {} });
  const db = drizzle(client);
  try {
    const result = await seedDemoListings(db);
    if (result.skipped === "already-seeded") {
      const changes = [
        result.updated > 0 ? `re-synced ${result.updated}` : null,
        result.inserted > 0 ? `inserted ${result.inserted} missing` : null,
        result.removed > 0 ? `removed ${result.removed} retired` : null,
      ].filter(Boolean);
      console.log(
        changes.length > 0
          ? `[demo-listings] demo agency already seeded — ${changes.join(", ")} listing(s); no duplicates added.`
          : "[demo-listings] demo agency already seeded — demo catalogue already up to date.",
      );
      return;
    }
    console.log(
      `[demo-listings] seeded ${result.cars} demo cars + ${result.properties} demo apartments ` +
        `(${result.listings} listings total) under demo agency #${result.agencyId} "${DEMO_AGENCY_NAME}".`,
    );
  } finally {
    await client.end();
  }
}

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((error) => {
    console.error("[demo-listings] failed:", error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
