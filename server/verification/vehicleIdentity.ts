/**
 * Does the listing describe the car in the photos?
 *
 * This is the failure we cleaned out of the catalogue by hand on 16 December:
 * a "Peugeot 208" opening on a copper SUV. The verifier has to catch it before
 * it publishes, so the comparison is deterministic and lives on our side of the
 * model boundary: the vision check reports what it sees (make, model, body,
 * colour), and this file decides whether that contradicts the title.
 *
 * What it deliberately does NOT do: guess. A title with no make ("سيارة
 * اقتصادية بالدار البيضاء") produces no claims and therefore no mismatch, and a
 * photo where the vehicle is not identifiable produces `vehicle_uncertain`
 * rather than a pass.
 */
import type { VerificationCheck } from "../../shared/listingVerification";

export type VehicleClaims = {
  make?: string;
  model?: string;
  year?: number;
  bodies: string[];
  colors: string[];
};

export type ObservedVehicle = {
  /** False for an interior, a detail shot or a photo with no vehicle in it. */
  vehicleVisible: boolean;
  make?: string;
  model?: string;
  bodyType?: string;
  color?: string;
  /** 0..1 from the vision check. Below the threshold we hold, never publish. */
  confidence: number;
};

const MAKE_ALIASES: ReadonlyArray<{ canonical: string; aliases: string[] }> = [
  { canonical: "dacia", aliases: ["dacia", "داسيا"] },
  { canonical: "renault", aliases: ["renault", "رينو"] },
  { canonical: "peugeot", aliases: ["peugeot", "بيجو"] },
  { canonical: "citroen", aliases: ["citroen", "citroën", "سيتروين"] },
  { canonical: "volkswagen", aliases: ["volkswagen", "vw", "فولكسفاغن", "فولكس فاجن"] },
  { canonical: "audi", aliases: ["audi", "أودي"] },
  { canonical: "bmw", aliases: ["bmw", "بي إم دبليو"] },
  { canonical: "mercedes", aliases: ["mercedes", "mercedes-benz", "مرسيدس"] },
  { canonical: "seat", aliases: ["seat", "سيات"] },
  { canonical: "skoda", aliases: ["skoda", "škoda", "سكودا"] },
  { canonical: "toyota", aliases: ["toyota", "تويوتا"] },
  { canonical: "hyundai", aliases: ["hyundai", "هيونداي"] },
  { canonical: "kia", aliases: ["kia", "كيا"] },
  { canonical: "ford", aliases: ["ford", "فورد"] },
  { canonical: "fiat", aliases: ["fiat", "فيات"] },
  { canonical: "nissan", aliases: ["nissan", "نيسان"] },
  { canonical: "opel", aliases: ["opel", "أوبل"] },
  { canonical: "chevrolet", aliases: ["chevrolet", "شفروليه"] },
  { canonical: "mitsubishi", aliases: ["mitsubishi", "ميتسوبيشي"] },
  { canonical: "suzuki", aliases: ["suzuki", "سوزوكي"] },
  { canonical: "honda", aliases: ["honda", "هوندا"] },
  { canonical: "mazda", aliases: ["mazda", "مازدا"] },
  { canonical: "volvo", aliases: ["volvo", "فولفو"] },
  { canonical: "land rover", aliases: ["land rover", "landrover", "رينج روفر"] },
  { canonical: "jeep", aliases: ["jeep", "جيب"] },
  { canonical: "mini", aliases: ["mini", "ميني"] },
  { canonical: "porsche", aliases: ["porsche", "بورش"] },
  { canonical: "jaguar", aliases: ["jaguar", "جاكوار"] },
  { canonical: "lexus", aliases: ["lexus", "لكزس"] },
  { canonical: "chery", aliases: ["chery", "شيري"] },
  { canonical: "mg", aliases: ["mg"] },
  { canonical: "byd", aliases: ["byd"] },
  { canonical: "geely", aliases: ["geely", "جيلي"] },
  { canonical: "haval", aliases: ["haval", "هافال"] },
  { canonical: "changan", aliases: ["changan", "تشانغان"] },
  { canonical: "dfsk", aliases: ["dfsk"] },
  { canonical: "lada", aliases: ["lada", "لادا"] },
  { canonical: "isuzu", aliases: ["isuzu", "إيسوزو"] },
  { canonical: "iveco", aliases: ["iveco", "إيفيكو"] },
  { canonical: "man", aliases: ["man"] },
  { canonical: "alfa romeo", aliases: ["alfa romeo", "alfa", "ألفا روميو"] },
];

const BODY_ALIASES: ReadonlyArray<{ canonical: string; aliases: string[] }> = [
  {
    canonical: "suv",
    aliases: ["suv", "4x4", "4wd", "crossover", "دفع رباعي", "سيارة رياضية متعددة الاستعمالات", "رياضية متعددة الاستعمالات"],
  },
  { canonical: "sedan", aliases: ["sedan", "berline", "saloon", "سيدان", "صالون", "ذات صندوق"] },
  { canonical: "hatchback", aliases: ["hatchback", "citadine", "compacte", "هاتشباك", "سيارة صغيرة"] },
  { canonical: "pickup", aliases: ["pickup", "pick-up", "بيكاب"] },
  { canonical: "van", aliases: ["van", "fourgon", "fourgonnette", "utilitaire", "minibus", "فورغون", "شاحنة", "حافلة صغيرة"] },
  { canonical: "coupe", aliases: ["coupe", "coupé", "كوبيه"] },
  { canonical: "mpv", aliases: ["mpv", "monospace", "عائلية", "مونوسباس"] },
];

const COLOR_ALIASES: ReadonlyArray<{ canonical: string; aliases: string[] }> = [
  { canonical: "white", aliases: ["white", "blanc", "blanche", "أبيض", "بيضاء"] },
  { canonical: "black", aliases: ["black", "noir", "noire", "أسود", "سوداء"] },
  { canonical: "grey", aliases: ["grey", "gray", "gris", "grise", "رمادي", "رمادية"] },
  { canonical: "silver", aliases: ["silver", "argent", "فضي", "فضية"] },
  { canonical: "red", aliases: ["red", "rouge", "أحمر", "حمراء"] },
  { canonical: "blue", aliases: ["blue", "bleu", "bleue", "أزرق", "زرقاء"] },
  { canonical: "beige", aliases: ["beige", "بيج"] },
  { canonical: "copper", aliases: ["copper", "cuivre", "cuivré", "bronze", "نحاسي", "نحاسية"] },
  { canonical: "green", aliases: ["green", "vert", "verte", "أخضر", "خضراء"] },
  { canonical: "yellow", aliases: ["yellow", "jaune", "أصفر", "صفراء"] },
  { canonical: "brown", aliases: ["brown", "marron", "بني", "بنية"] },
  { canonical: "gold", aliases: ["gold", "or", "doré", "ذهبي", "ذهبية"] },
];

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9\u0600-\u06FF\u0750-\u077F]+/g, " ")
    .trim();
}

function canonicalFrom(
  value: string | undefined,
  table: ReadonlyArray<{ canonical: string; aliases: string[] }>,
): string | undefined {
  if (!value) return undefined;
  const normalized = normalizeText(value);
  if (!normalized) return undefined;
  for (const entry of table) {
    for (const alias of entry.aliases) {
      const normalizedAlias = normalizeText(alias);
      if (!normalizedAlias) continue;
      if (normalized === normalizedAlias) return entry.canonical;
      // Whole-word containment, so "range rover sport" matches through its own
      // alias and never through a substring accident.
      if (` ${normalized} `.includes(` ${normalizedAlias} `)) return entry.canonical;
    }
  }
  return undefined;
}

export const canonicalMake = (value?: string) => canonicalFrom(value, MAKE_ALIASES);
export const canonicalBody = (value?: string) => canonicalFrom(value, BODY_ALIASES);
export const canonicalColor = (value?: string) => canonicalFrom(value, COLOR_ALIASES);

/**
 * Pull the claims out of the title (and, failing that, the description).
 *
 * Model extraction is the fragile part and is kept deliberately narrow: after
 * the make, take the first token that is not a year, a body word or a colour.
 * "Dacia Duster 2023" gives `duster`; "Peugeot 208" gives `208`. Anything
 * longer is left alone rather than guessed at.
 */
export function parseVehicleClaims(title: string, description?: string | null): VehicleClaims {
  const text = `${title} ${description ?? ""}`;
  const normalized = normalizeText(text);
  const tokens = normalized.split(" ").filter(Boolean);

  const make = canonicalMake(text);
  const bodies = Array.from(
    new Set(
      BODY_ALIASES.filter((entry) =>
        entry.aliases.some((alias) => normalized.includes(normalizeText(alias))),
      ).map((entry) => entry.canonical),
    ),
  );
  const colors = Array.from(
    new Set(
      COLOR_ALIASES.filter((entry) =>
        entry.aliases.some((alias) => ` ${normalized} `.includes(` ${normalizeText(alias)} `)),
      ).map((entry) => entry.canonical),
    ),
  );

  const yearMatch = /\b(19[89]\d|20[0-4]\d)\b/.exec(text);
  const year = yearMatch ? Number(yearMatch[1]) : undefined;

  let model: string | undefined;
  if (make) {
    const makeAliases = MAKE_ALIASES.find((entry) => entry.canonical === make)?.aliases ?? [];
    const makeIndex = tokens.findIndex((token) =>
      makeAliases.some((alias) => normalizeText(alias) === token),
    );
    if (makeIndex >= 0) {
      for (const token of tokens.slice(makeIndex + 1, makeIndex + 4)) {
        if (/^\d{4}$/.test(token)) continue;
        if (/^\d+$/.test(token) && token.length >= 2) {
          model = token;
          break;
        }
        if (canonicalBody(token) || canonicalColor(token)) continue;
        if (token.length < 2) continue;
        model = token;
        break;
      }
    }
  }

  return { make, model, year, bodies, colors };
}

export const VEHICLE_CONFIDENCE_THRESHOLD = 0.8;

/**
 * Compare what the title claims with what the photos show.
 *
 * Returns one check so the agency is told the specific disagreement instead of
 * "we could not verify". The caller decides whether any photo in the submission
 * established the vehicle at all; this function is only ever handed an
 * observation it can compare against.
 */
export function compareVehicleClaims(
  claims: VehicleClaims,
  observed: ObservedVehicle,
): VerificationCheck[] {
  const checks: VerificationCheck[] = [];
  const observedMake = canonicalMake(observed.make);
  const observedBody = canonicalBody(observed.bodyType);
  const observedColor = canonicalColor(observed.color);

  if (!observed.vehicleVisible) {
    checks.push({
      id: "photos_vehicle_matches_listing",
      verdict: "hold",
      code: "vehicle_uncertain",
      detail: "no photo shows the vehicle itself (interior or detail shot only)",
      confidence: observed.confidence,
    });
    return checks;
  }

  if (observed.confidence < VEHICLE_CONFIDENCE_THRESHOLD) {
    checks.push({
      id: "photos_vehicle_matches_listing",
      verdict: "hold",
      code: "vehicle_uncertain",
      detail: `vision confidence ${observed.confidence.toFixed(2)} below ${VEHICLE_CONFIDENCE_THRESHOLD}`,
      confidence: observed.confidence,
    });
    return checks;
  }

  if (claims.make && observedMake && claims.make !== observedMake) {
    checks.push({
      id: "photos_vehicle_matches_listing",
      verdict: "fail",
      code: "vehicle_make_mismatch",
      detail: `title says ${claims.make}, photo shows ${observedMake}`,
      confidence: observed.confidence,
    });
    return checks;
  }

  const claimedModel = claims.model ? normalizeText(claims.model) : undefined;
  const observedModel = observed.model ? normalizeText(observed.model) : undefined;
  if (claimedModel && observedModel && claimedModel !== observedModel) {
    // "208" vs "2008" are different cars; "clio" vs "clio 5" are not. Compare
    // on the first token so a trim suffix never rejects a correct listing.
    const claimedHead = claimedModel.split(" ")[0];
    const observedHead = observedModel.split(" ")[0];
    if (claimedHead !== observedHead) {
      checks.push({
        id: "photos_vehicle_matches_listing",
        verdict: "fail",
        code: "vehicle_model_mismatch",
        detail: `title says ${claimedModel}, photo shows ${observedModel}`,
        confidence: observed.confidence,
      });
      return checks;
    }
  }

  if (claims.bodies.length > 0 && observedBody && !claims.bodies.includes(observedBody)) {
    checks.push({
      id: "photos_vehicle_matches_listing",
      verdict: "fail",
      code: "vehicle_body_mismatch",
      detail: `title says ${claims.bodies.join("/")}, photo shows ${observedBody}`,
      confidence: observed.confidence,
    });
    return checks;
  }

  if (claims.colors.length > 0 && observedColor && !claims.colors.includes(observedColor)) {
    checks.push({
      id: "photos_vehicle_matches_listing",
      verdict: "hold",
      code: "vehicle_color_mismatch",
      detail: `title says ${claims.colors.join("/")}, photo shows ${observedColor}`,
      confidence: observed.confidence,
    });
    return checks;
  }

  if (!observedMake && !observedModel) {
    checks.push({
      id: "photos_vehicle_matches_listing",
      verdict: "hold",
      code: "vehicle_uncertain",
      detail: "the vehicle in the photo could not be identified",
      confidence: observed.confidence,
    });
    return checks;
  }

  checks.push({
    id: "photos_vehicle_matches_listing",
    verdict: "pass",
    code: "vehicle_make_mismatch",
    detail: `photo matches the title (${observedMake ?? "unknown"}${observedModel ? ` ${observedModel}` : ""})`,
    confidence: observed.confidence,
  });
  return checks;
}
