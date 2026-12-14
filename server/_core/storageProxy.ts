import type { Express, Request } from "express";
import { eq } from "drizzle-orm";
import { bookings, commercialLeaseContracts, disputeAttachments, disputes, listings } from "../../drizzle/schema";
import { getDb } from "../db";
import { sdk } from "./sdk";
import { storageGetSignedUrl } from "../storage";

// Marketplace media that is intentionally public (listing photos, agency
// logos, generated images). Everything else requires authorization.
const PUBLIC_KEY_PATTERNS = [
  /^users\/[^/]+\/listings\//,
  /^users\/[^/]+\/agency\//,
  /^generated\//,
];

// Sensitive per-user objects: only the owning user or an admin may read them.
const SELF_OR_ADMIN_KEY_PATTERNS = [
  /^users\/[^/]+\/(kyc|checkout)\//,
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
 * Resolve whether the caller may read a storage key. Returns false (and the
 * route responds 404, not 403, to avoid leaking object existence) when access
 * is not permitted.
 */
async function isAuthorizedForKey(req: Request, key: string): Promise<boolean> {
  if (matchesAny(key, PUBLIC_KEY_PATTERNS)) return true;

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

    if (!(await isAuthorizedForKey(req, key))) {
      res.status(404).send("Not found");
      return;
    }

    try {
      const url = await storageGetSignedUrl(key);
      res.set("Cache-Control", "no-store");
      res.redirect(307, url);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.status(502).send("Storage proxy error");
    }
  });
}
