/**
 * The verification run itself.
 *
 * Order is Kamal's: the RC first, then the photos, then the listing against the
 * photos, then contact and city. Every check runs even after one fails, so an
 * agency gets the whole list in one message instead of fixing one thing at a
 * time over four submissions.
 *
 * The run has no opinion about the database, the network or the model: every
 * one of those arrives as a dependency, which is what lets the tests publish a
 * real photo and refuse a stock one without either.
 */
import {
  decideFromChecks,
  verdictForCode,
  type VerificationCheck,
  type VerificationOutcome,
} from "../../shared/listingVerification";
import { analyzePhoto, localPhotoChecks } from "./photoForensics";
import { rcApprovalState, rcDocumentShapeProblem, type RcDocumentRef } from "./rcDocument";
import {
  compareVehicleClaims,
  parseVehicleClaims,
  VEHICLE_CONFIDENCE_THRESHOLD,
  type ObservedVehicle,
} from "./vehicleIdentity";
import type { PhotoInspection } from "./externalVision";

export type ListingSubmission = {
  id: number;
  ownerId: number;
  title: string;
  description: string | null;
  category: string;
  city: string;
  imageUrl: string | null;
  images: string[] | null;
};

export type AgencyProfile = {
  id: number;
  name: string | null;
  agencyName: string | null;
  commercialRegister: string | null;
  agencyCity: string | null;
  agencyPhone: string | null;
  whatsappPhone: string | null;
  agencyAddress: string | null;
  /** The RC file on the account, or null. Never leaves this process. */
  rcDocument: RcDocumentRef | null;
  /** When Kamal approved the agency's RC by hand, and which bytes he approved. */
  rcApprovedAt: Date | null;
  rcApprovedSha256: string | null;
};

export type VerifierDeps = {
  /** Reads stored bytes by storage key. Null when the object is missing. */
  loadMedia: (key: string) => Promise<{ bytes: Buffer; mimeType: string } | null>;
  inspectPhoto: (input: {
    base64: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
  }) => Promise<PhotoInspection>;
  /** Another listing already using this photo, if any. */
  findDuplicatePhoto: (dHash: string) => Promise<{ listingId: number } | null>;
  recordPhotoFingerprint: (input: { listingId: number; ownerId: number; dHash: string }) => Promise<void>;
  now: () => Date;
};

/**
 * A photo judgement only rejects when the model is sure. Between the two
 * thresholds it holds: a wrong rejection costs an agency a morning, a wrong
 * publish costs Kamal the thing he was worried about.
 */
const AUTHENTICITY_FAIL_CONFIDENCE = 0.75;
const AUTHENTICITY_HOLD_CONFIDENCE = 0.6;
const MAX_PHOTOS_INSPECTED = 6;

/**
 * How long the request that submitted the listing may spend on model calls.
 *
 * The submission arrives over HTTP and Vercel kills the function on its own
 * schedule, so the inline run gets a budget. A photo that the budget does not
 * reach is recorded as `photo_not_verified`, which is a hold — the submission
 * goes to Kamal's queue rather than publishing on a partial check. The cron
 * sweep (`server/cron/listingVerification.ts`) picks up submissions whose
 * request died before writing any decision at all.
 */
export const INLINE_VERIFICATION_BUDGET_MS = 10_000;

const CITY_ALIASES: ReadonlyArray<string[]> = [
  ["casablanca", "الدار البيضاء", "كازابلانكا", "dar el beida"],
  ["rabat", "الرباط"],
  ["marrakech", "مراكش"],
  ["tanger", "tangier", "طنجة"],
  ["agadir", "أكادير", "اكادير"],
  ["fes", "فاس"],
  ["meknes", "مكناس"],
  ["oujda", "وجدة"],
  ["kenitra", "القنيطرة"],
  ["tetouan", "تطوان"],
  ["sale", "سلا"],
  ["deroua", "الدروة"],
  ["nouaceur", "النواصر"],
  ["berrechid", "برشيد"],
  ["mohammedia", "المحمدية"],
  ["el jadida", "الجديدة"],
  ["safi", "آسفي", "اسفي"],
  ["beni mellal", "بني ملال"],
  ["nador", "الناظور"],
  ["essaouira", "الصويرة"],
  ["ouarzazate", "ورزازات"],
  ["errachidia", "الرشيدية"],
  ["laayoune", "العيون"],
  ["dakhla", "الداخلة"],
  ["chefchaouen", "شفشاون"],
  ["khouribga", "خريبكة"],
  ["settat", "سطات"],
  ["larache", "العرائش"],
  ["al hoceima", "الحسيمة"],
  ["taza", "تازة"],
];

function foldCity(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^ال/, "")
    .replace(/[^\w\u0600-\u06FF]+/g, " ")
    .trim();
}

/**
 * Moroccan cities are written in Arabic on the site and in French by the
 * agencies, so "الدار البيضاء" and "Casablanca" have to compare equal or every
 * listing holds on a language difference.
 */
export function canonicalCity(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = foldCity(value);
  if (!normalized) return null;
  for (const group of CITY_ALIASES) {
    for (const alias of group) {
      if (normalized === foldCity(alias)) return group[0];
    }
  }
  return normalized;
}

function check(
  id: VerificationCheck["id"],
  code: VerificationCheck["code"],
  detail: string,
  confidence?: number,
): VerificationCheck {
  return {
    id,
    code,
    detail,
    verdict: verdictForCode(code),
    ...(confidence === undefined ? {} : { confidence }),
  };
}

function pass(
  id: VerificationCheck["id"],
  code: VerificationCheck["code"],
  detail: string,
  confidence?: number,
): VerificationCheck {
  return { id, code, detail, verdict: "pass", ...(confidence === undefined ? {} : { confidence }) };
}

/**
 * The storage key behind a photo URL.
 *
 * Accepts the relative `/storage/<key>` the upload returns and an absolute
 * `https://host/storage/<key>` as well, because a listing created or edited by
 * hand can carry either. Getting this wrong is not a small error: a URL we fail
 * to parse looks like "no photos", and "no photos" is a rejection.
 */
function storageKeyFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const relative = /^(?:\/)?storage\/(.+)$/.exec(trimmed);
  if (relative) return relative[1];
  const absolute = /^https?:\/\/[^/]+\/storage\/(.+)$/i.exec(trimmed);
  return absolute ? absolute[1] : null;
}

/**
 * The RC, entirely locally.
 *
 * Three questions, all answerable from our own database and our own bytes:
 * is a document attached, is it plausibly a document, and is this exact file the
 * one Kamal approved for this agency. Nothing here reads the document, opens it,
 * decodes it or sends it anywhere — the name and number on the paper are his to
 * compare, once per agency, in the admin queue.
 */
async function checkRcDocument(agency: AgencyProfile): Promise<VerificationCheck[]> {
  const document = agency.rcDocument;

  if (!document) {
    return [check("rc_document_attached", "rc_missing", "no RC document on the agency account")];
  }

  const shapeProblem = rcDocumentShapeProblem(document);
  if (shapeProblem) {
    return [check("rc_document_attached", "rc_unreadable", `RC document rejected on shape: ${shapeProblem}`)];
  }

  const approval = rcApprovalState({
    document,
    approvedAt: agency.rcApprovedAt,
    approvedSha256: agency.rcApprovedSha256,
  });

  if (approval.state === "pending") {
    return [
      pass("rc_document_attached", "rc_missing", "RC document attached"),
      check("rc_document_approved", "rc_pending_review", "the agency's RC has not been approved by hand yet"),
    ];
  }
  if (approval.state === "replaced") {
    return [
      pass("rc_document_attached", "rc_missing", "RC document attached"),
      check("rc_document_approved", "rc_pending_review", "the RC file changed since it was approved"),
    ];
  }

  return [
    pass("rc_document_attached", "rc_missing", "RC document attached"),
    pass("rc_document_approved", "rc_verified", "the RC file is the one approved for this agency"),
  ];
}

function photoAuthenticityChecks(index: number, inspection: PhotoInspection): VerificationCheck[] {
  const label = `photo ${index + 1}`;
  if (inspection.status === "unavailable") {
    return [check("photos_authentic", "photo_not_verified", `${label} was not inspected (${inspection.reason})`)];
  }

  const observation = inspection.observation;
  const confident = observation.confidence >= AUTHENTICITY_FAIL_CONFIDENCE;
  const unsure = observation.confidence < AUTHENTICITY_HOLD_CONFIDENCE;

  const failing = (code: VerificationCheck["code"], detail: string): VerificationCheck[] =>
    confident
      ? [check("photos_authentic", code, `${label}: ${detail}`, observation.confidence)]
      : [
          check(
            "photos_authentic",
            "photo_not_verified",
            `${label}: ${detail}, but only at confidence ${observation.confidence.toFixed(2)}`,
            observation.confidence,
          ),
        ];

  if (observation.isAiGenerated) return failing("photo_ai_generated", "looks AI-generated");
  if (observation.isRendering) return failing("photo_render", "looks like a 3D rendering");
  if (observation.isStockLike) return failing("photo_stock", "looks like a stock or manufacturer image");
  if (observation.hasWatermark) return failing("photo_watermarked", "carries a third-party watermark");
  if (observation.hasBurnedInContact) return failing("photo_burned_in_contact", "has a phone number or name burned in");
  if (observation.hasOtherBranding) return failing("photo_other_branding", "carries another company's branding");
  if (!observation.isPhotograph) return failing("photo_screenshot", "is not a photograph");
  if (unsure) {
    return [
      check(
        "photos_authentic",
        "photo_not_verified",
        `${label}: model confidence ${observation.confidence.toFixed(2)} is too low to publish on`,
        observation.confidence,
      ),
    ];
  }
  return [pass("photos_authentic", "photo_stock", `${label}: a real photo`, observation.confidence)];
}

async function checkPhotos(
  submission: ListingSubmission,
  deps: VerifierDeps,
  options: { deadline?: number } = {},
): Promise<{ checks: VerificationCheck[]; observations: Array<{ index: number; observation: ObservedVehicle }> }> {
  const checks: VerificationCheck[] = [];
  const observations: Array<{ index: number; observation: ObservedVehicle }> = [];

  const keys = Array.from(
    new Set(
      [submission.imageUrl, ...(submission.images ?? [])]
        .map(storageKeyFromUrl)
        .filter((key): key is string => Boolean(key)),
    ),
  );

  if (keys.length === 0) {
    checks.push(check("photos_present", "no_photos", "the submission has no photos"));
    return { checks, observations };
  }
  checks.push(pass("photos_present", "no_photos", `${keys.length} photo(s)`));

  const seenHashes: string[] = [];
  const inspected = keys.slice(0, MAX_PHOTOS_INSPECTED);
  for (let index = 0; index < inspected.length; index += 1) {
    const key = inspected[index];
    const media = await deps.loadMedia(key);
    if (!media) {
      checks.push(check("photos_authentic", "photo_not_verified", `photo ${index + 1} could not be loaded`));
      continue;
    }

    let forensics;
    try {
      forensics = await analyzePhoto(media.bytes);
    } catch {
      checks.push(check("photos_authentic", "photo_not_verified", `photo ${index + 1} could not be decoded`));
      continue;
    }

    const duplicateInSubmission = seenHashes.includes(forensics.dHash);
    seenHashes.push(forensics.dHash);
    const duplicateElsewhere = duplicateInSubmission
      ? { listingId: submission.id }
      : await deps.findDuplicatePhoto(forensics.dHash);

    const local = localPhotoChecks(forensics, { index, duplicateOf: duplicateElsewhere });
    if (local.length > 0) {
      checks.push(...local);
      if (local.some((entry) => entry.verdict === "fail")) continue;
    }

    await deps.recordPhotoFingerprint({ listingId: submission.id, ownerId: submission.ownerId, dHash: forensics.dHash });

    const mimeType = (
      media.mimeType === "image/png" || media.mimeType === "image/webp" ? media.mimeType : "image/jpeg"
    ) as "image/jpeg" | "image/png" | "image/webp";
    if (options.deadline !== undefined && deps.now().getTime() > options.deadline) {
      checks.push(
        check("photos_authentic", "photo_not_verified", `photo ${index + 1} was not inspected: the inline budget ran out`),
      );
      continue;
    }

    const inspection = await deps.inspectPhoto({ base64: media.bytes.toString("base64"), mimeType });
    checks.push(...photoAuthenticityChecks(index, inspection));
    if (inspection.status === "inspected" && inspection.observation.vehicleVisible) {
      const observed = inspection.observation;
      observations.push({
        index,
        observation: {
          vehicleVisible: observed.vehicleVisible,
          make: observed.make ?? undefined,
          model: observed.model ?? undefined,
          bodyType: observed.bodyType ?? undefined,
          color: observed.color ?? undefined,
          confidence: observed.confidence,
        },
      });
    }
  }

  return { checks, observations };
}

/**
 * Run every check and let the shared policy decide. `category` decides whether
 * the vehicle comparison applies at all: a villa has no make or model, so
 * running the car checks against it would produce noise, not verification.
 */
export async function verifyListingSubmission(
  submission: ListingSubmission,
  agency: AgencyProfile,
  deps: VerifierDeps,
  options: { deadline?: number } = {},
): Promise<VerificationOutcome> {
  const checks: VerificationCheck[] = [];

  checks.push(...(await checkRcDocument(agency)));

  const photos = await checkPhotos(submission, deps, options);
  checks.push(...photos.checks);

  if (submission.category === "car") {
    const claims = parseVehicleClaims(submission.title, submission.description);
    const best = photos.observations
      .filter((entry) => entry.observation.confidence >= VEHICLE_CONFIDENCE_THRESHOLD)
      .sort((a, b) => b.observation.confidence - a.observation.confidence)[0];
    if (!best) {
      checks.push(check("photos_vehicle_matches_listing", "vehicle_uncertain", "no photo established which vehicle this is"));
    } else {
      checks.push(...compareVehicleClaims(claims, best.observation));
    }
  }

  const hasContact = Boolean(agency.agencyPhone || agency.whatsappPhone || agency.agencyAddress);
  if (!hasContact) {
    checks.push(check("listing_contact_present", "contact_missing", "no agency phone, WhatsApp or address on the account"));
  } else {
    checks.push(pass("listing_contact_present", "contact_missing", "agency contact details present"));
  }

  const listingCity = canonicalCity(submission.city);
  const agencyCity = canonicalCity(agency.agencyCity);
  if (!listingCity || !agencyCity) {
    checks.push(check("listing_city_matches_agency", "city_mismatch", "the listing city or the agency city is missing"));
  } else if (listingCity !== agencyCity) {
    checks.push(
      check("listing_city_matches_agency", "city_mismatch", `listing city ${listingCity} differs from agency city ${agencyCity}`),
    );
  } else {
    checks.push(pass("listing_city_matches_agency", "city_mismatch", `city ${listingCity}`));
  }

  return decideFromChecks(checks);
}
