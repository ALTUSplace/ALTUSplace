/**
 * What a public listing may claim about its owner.
 *
 * Two independent claims, and they must not be conflated:
 *
 *  - `providerVerified` is the gold «وكالة موثقة» badge. It used to be derived
 *    from `users.role === "partner"` alone, which meant every seeded demo
 *    listing wore a verification badge for an agency nobody had ever checked.
 *    A badge that only means "this row has role=partner" tells a visitor
 *    nothing about verification, so it now requires an actual KYC pass as well.
 *  - `isDemo` marks listings owned by the seeded demo agency. They exist so the
 *    marketplace is not empty on a fresh database, and the UI says so plainly
 *    instead of presenting them as a real partner's inventory.
 *
 * Pure and exported so both rules can be tested without a database.
 */

/** `users.openId` values that mark the seeded demo agency (see server/seed). */
export const DEMO_OWNER_OPENIDS: readonly string[] = ["demo-owner-id", "demo-owner-altusplace"];

export interface ListingOwnerFlags {
  /** Show the «وكالة موثقة» badge. */
  providerVerified: boolean;
  /** This listing belongs to the seeded demo catalog. */
  isDemo: boolean;
}

export function listingOwnerFlags(owner: {
  role?: string | null;
  openId?: string | null;
  kycVerificationStatus?: string | null;
}): ListingOwnerFlags {
  const isDemo = Boolean(owner.openId && DEMO_OWNER_OPENIDS.includes(owner.openId));
  return {
    isDemo,
    providerVerified: !isDemo && owner.role === "partner" && owner.kycVerificationStatus === "verified",
  };
}
