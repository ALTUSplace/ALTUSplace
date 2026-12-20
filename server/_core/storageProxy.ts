import type { Express, Request } from "express";
import { and, eq, inArray } from "drizzle-orm";
import { bookings, commercialLeaseContracts, disputeAttachments, disputes, listings } from "../../drizzle/schema";
import { PUBLIC_LISTING_STATUSES } from "../constants/listingStatuses";
import { getDb } from "../db";
import { sdk } from "./sdk";
import { IMAGE_SIGNED_URL_TTL_SECONDS, storageGetSignedUrl, storageObjectExists } from "../storage";
import { VARIANT_WIDTHS, originalKeyForVariant, variantKeyFor, variantWidthOf } from "../imageVariants";
import { ensureImageVariants } from "../imageVariantStorage";

// Marketplace media that is intentionally public (agency logos, generated
// images). Listing photos are NOT in this list any more: a photo is public only
// while a publicly visible listing references it — see canReadListingMedia.
const PUBLIC_KEY_PATTERNS = [
  /^users\/[^/]+\/agency\//,
  /^generated\//,
];

// Listing photos live under the owner's own prefix.
const LISTING_MEDIA_PATTERN = /^users\/(\d+)\/listings\//;

// Sensitive per-user objects: only the owning user or an admin may read them.
const SELF_OR_ADMIN_KEY_PATTERNS = [
  /^users\/[^/]+\/(kyc|checkout)\//,
  // Agency legal documents (the registre de commerce) and the photos of a
  // submission that is not public yet. Same rule as identity documents: the
  // account that uploaded it, or an admin.
  /^users\/[^/]+\/agency-documents\//,
];

// Objects that require an authenticated caller AND a party check: the key
// shape is guessable (dispute id + file name, contract reference), so being
// signed in is not enough (see canReadDisputeOrContract).
const AUTHENTICATED_KEY_PATTERNS = [
  /^disputes\//,
  /^contracts\//,
];

function matchesAny(key: string, patterns: RegExp[]): boolean {
  return patterns.some(pattern => pattern.test(key));
}

function isUnsafeKey(key: string): boolean {
  return key.startsWith("/") || key.includes("..") || key.includes("\\") || key.includes("\0");
}

function isAdmin(user: { role?: string | null }): boolean {
  const role = (user.role ?? "").toLowerCase();
  return role === "admin" || role === "super_admin";
}

type StorageProxyDb = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/**
 * Party check for the objects whose key shape is guessable (`disputes/<id>/<file>`,
 * `contracts/...`). Being signed in is not enough: the row that owns the key
 * names who may read it, so a signed-in stranger who guesses a key is refused.
 *
 * Exported so the authorization matrix can be tested without Express.
 */
export async function canReadDisputeOrContract(
  db: StorageProxyDb,
  userId: number,
  key: string,
): Promise<boolean> {
  const bookingParties = async (bookingId: number): Promise<boolean> => {
    const [booking] = await db
      .select({ renterId: bookings.renterId, listingId: bookings.listingId })
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .limit(1);
    if (!booking) return false;
    if (booking.renterId === userId) return true;
    const [listing] = await db
      .select({ ownerId: listings.ownerId })
      .from(listings)
      .where(eq(listings.id, booking.listingId))
      .limit(1);
    return listing?.ownerId === userId;
  };

  if (key.startsWith("disputes/")) {
    const [attachment] = await db
      .select({ disputeId: disputeAttachments.disputeId })
      .from(disputeAttachments)
      .where(eq(disputeAttachments.fileKey, key))
      .limit(1);
    if (!attachment) return false;
    const [dispute] = await db
      .select({ bookingId: disputes.bookingId, openedBy: disputes.openedBy })
      .from(disputes)
      .where(eq(disputes.id, attachment.disputeId))
      .limit(1);
    if (!dispute) return false;
    if (dispute.openedBy === userId) return true;
    return bookingParties(dispute.bookingId);
  }

  if (key.startsWith("contracts/car-rental/")) {
    // Rental contracts are stored as `contracts/car-rental/ALT-CAR-<bookingId>-<date>.pdf`
    // and are not mirrored in a table, so the booking id is read from the reference.
    const match = /^contracts\/car-rental\/ALT-CAR-(\d+)-/.exec(key);
    if (!match) return false;
    return bookingParties(Number(match[1]));
  }

  if (key.startsWith("contracts/")) {
    const reference = key.slice("contracts/".length).replace(/\.pdf$/i, "");
    const [contract] = await db
      .select({ landlordId: commercialLeaseContracts.landlordId, tenantId: commercialLeaseContracts.tenantId })
      .from(commercialLeaseContracts)
      .where(eq(commercialLeaseContracts.reference, reference))
      .limit(1);
    if (!contract) return false;
    return contract.landlordId === userId || contract.tenantId === userId;
  }

  return false;
}

/**
 * Listing photos are public only while the listing they belong to is public.
 *
 * This used to be a blanket `users/<id>/listings/**` public pattern, which made
 * every uploaded photo readable by anyone holding the URL the moment it was
 * uploaded — including the photos of a submission that was rejected or still
 * waiting for review. Kamal's rule is that held and rejected material is not
 * exposed anywhere, so the rule now follows the row: the key is public only
 * when a listing of that owner is in PUBLIC_LISTING_STATUSES and references it.
 *
 * The per-owner key set is cached briefly because a catalogue page requests one
 * image per card and each one would otherwise be a query. The TTL is short and
 * `invalidateListingMediaCache` is called when a listing changes status, so a
 * freshly published listing's photos become visible on the same request path
 * that published it.
 */
const PUBLIC_LISTING_MEDIA_TTL_MS = 10_000;

const publicListingMediaCache = new Map<number, { keys: Set<string>; expiresAt: number }>();

export function invalidateListingMediaCache(ownerId?: number): void {
  if (ownerId === undefined) publicListingMediaCache.clear();
  else publicListingMediaCache.delete(ownerId);
}

/** Stored values are `/storage/<key>`; the proxy receives `<key>`. */
function toStorageKey(url: string): string {
  return url.trim().replace(/^\/+/, "").replace(/^storage\//, "");
}

type ListingMediaDb = StorageProxyDb;

async function publicListingMediaKeys(db: ListingMediaDb, ownerId: number): Promise<Set<string>> {
  const cached = publicListingMediaCache.get(ownerId);
  const now = Date.now();
  if (cached && cached.expiresAt > now) return cached.keys;

  const rows = await db
    .select({ imageUrl: listings.imageUrl, images: listings.images })
    .from(listings)
    .where(
      and(
        eq(listings.ownerId, ownerId),
        inArray(listings.status, [...PUBLIC_LISTING_STATUSES]),
      ),
    );

  const keys = new Set<string>();
  for (const row of rows) {
    if (row.imageUrl) keys.add(toStorageKey(row.imageUrl));
    for (const image of row.images ?? []) {
      if (image) keys.add(toStorageKey(image));
    }
  }
  publicListingMediaCache.set(ownerId, { keys, expiresAt: now + PUBLIC_LISTING_MEDIA_TTL_MS });
  return keys;
}

/**
 * Exported so the authorization matrix is testable without Express: the
 * decision is "does a public listing of this owner reference this key", and it
 * must be false for a listing that is Pending, Rejected or deleted.
 */
export async function canReadListingMedia(
  db: ListingMediaDb,
  ownerId: number,
  key: string,
): Promise<boolean> {
  const keys = await publicListingMediaKeys(db, ownerId);
  return keys.has(toStorageKey(key));
}

/**
 * Resolve whether the caller may read a storage key. Returns false (and the
 * route responds 404, not 403, to avoid leaking object existence) when access
 * is not permitted.
 */
async function isAuthorizedForKey(req: Request, key: string): Promise<boolean> {
  if (matchesAny(key, PUBLIC_KEY_PATTERNS)) return true;

  const listingMedia = LISTING_MEDIA_PATTERN.exec(key);
  if (listingMedia) {
    // Public only when a publicly visible listing of that owner references it.
    // The owner and an admin always see their own photos, whatever the status.
    let mediaUser: Awaited<ReturnType<typeof sdk.authenticateRequest>> | null = null;
    try {
      mediaUser = await sdk.authenticateRequest(req);
    } catch {
      mediaUser = null;
    }
    const ownerId = Number(listingMedia[1]);
    if (mediaUser && (isAdmin(mediaUser) || mediaUser.id === ownerId)) return true;
    const db = await getDb();
    if (!db) return false;
    return canReadListingMedia(db, ownerId, key);
  }

  let user: Awaited<ReturnType<typeof sdk.authenticateRequest>>;
  try {
    user = await sdk.authenticateRequest(req);
  } catch {
    return false;
  }

  if (isAdmin(user)) return true;
  if (matchesAny(key, AUTHENTICATED_KEY_PATTERNS)) {
    const db = await getDb();
    if (!db) return false;
    return canReadDisputeOrContract(db, user.id, key);
  }

  const ownerMatch = /^users\/([^/]+)\//.exec(key);
  const ownerId = ownerMatch?.[1];
  if (matchesAny(key, SELF_OR_ADMIN_KEY_PATTERNS) && ownerId != null && String(user.id) === ownerId) {
    return true;
  }

  return false;
}

/**
 * Keys whose bytes are marketplace photos, and only those: a listing photo,
 * an agency logo, a generated image. They may be cached by the browser.
 *
 * The exclusion is the point. KYC uploads, agency legal documents, dispute
 * attachments and contracts are images or PDFs too, and a cacheable response
 * for one of them would keep a private document in a shared cache after the
 * session that was allowed to read it ended. Anything not matched here keeps
 * the `no-store` it has today.
 */
function isCacheableImageKey(key: string): boolean {
  if (matchesAny(key, SELF_OR_ADMIN_KEY_PATTERNS)) return false;
  if (matchesAny(key, AUTHENTICATED_KEY_PATTERNS)) return false;
  return matchesAny(key, PUBLIC_KEY_PATTERNS) || LISTING_MEDIA_PATTERN.test(key);
}

// A variant is written once and never changes, so its existence is stable. The
// cache only saves the storage round-trip on repeat requests.
const VARIANT_EXISTS_TTL_MS = 10 * 60_000;
const variantExistsCache = new Map<string, { exists: boolean; expiresAt: number }>();

async function variantExists(key: string): Promise<boolean> {
  const cached = variantExistsCache.get(key);
  const now = Date.now();
  if (cached && cached.expiresAt > now) return cached.exists;
  const exists = await storageObjectExists(key);
  variantExistsCache.set(key, { exists, expiresAt: now + VARIANT_EXISTS_TTL_MS });
  return exists;
}

/**
 * The widest variant that exists and is no wider than the width asked for.
 *
 * Falls back through the narrower widths in order, so a 1600 request on a photo
 * that only has 400 and 800 serves 800 rather than the original. Returns null
 * when the photo has no variants at all, which is the case the caller answers
 * with the original.
 */
async function bestVariantKey(
  originalKey: string,
  wanted: number | null,
): Promise<string | null> {
  const candidates = VARIANT_WIDTHS.filter(width => wanted === null || width <= wanted).sort(
    (a, b) => b - a,
  );
  for (const width of candidates) {
    const key = variantKeyFor(originalKey, width);
    if (await variantExists(key)) return key;
  }
  return null;
}

export function registerStorageProxy(app: Express) {
  app.get("/storage/*", async (req, res) => {
    const key = (req.params as Record<string, string>)[0];
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }
    if (isUnsafeKey(key)) {
      res.status(400).send("Invalid storage key");
      return;
    }

    // A width variant is authorized exactly like the photo it was made from:
    // same owner, same listing-status rule. The suffix is stripped before the
    // check so a variant can never widen who may read the original.
    const variantOf = originalKeyForVariant(key);
    const authorizedKey = variantOf ?? key;

    if (!(await isAuthorizedForKey(req, authorizedKey))) {
      res.status(404).send("Not found");
      return;
    }

    try {
      // Serve the variant when it exists, the original when it does not. A
      // photo uploaded before the variants existed must keep working.
      let servedKey = authorizedKey;
      if (variantOf) {
        const wanted = variantWidthOf(key);
        if (isCacheableImageKey(authorizedKey)) {
          // A photo uploaded before the variants existed: build them once,
          // here, then serve the variant. A failure leaves the original.
          if (!(await variantExists(key))) {
            await ensureImageVariants(authorizedKey);
            variantExistsCache.delete(key);
          }
        }
        // A variant is only written for a width narrower than the photo, so a
        // phone asking for 1600 on a 1200px photo would otherwise get the
        // original — the full file it was trying to avoid. Serve the largest
        // variant that does exist and is no wider than what was asked for; with
        // no variants at all, the original is still what serves.
        servedKey = (await bestVariantKey(authorizedKey, wanted)) ?? authorizedKey;
      }

      const cacheable = isCacheableImageKey(authorizedKey);
      const url = await storageGetSignedUrl(
        servedKey,
        cacheable ? IMAGE_SIGNED_URL_TTL_SECONDS : undefined,
      );
      res.set(
        "Cache-Control",
        cacheable ? "public, max-age=3600, stale-while-revalidate=86400" : "no-store",
      );
      res.redirect(307, url);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.status(502).send("Storage proxy error");
    }
  });
}
