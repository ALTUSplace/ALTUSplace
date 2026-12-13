import { describe, expect, it } from "vitest";
import { listingOwnerFlags } from "./listingOwnerFlags";

describe("listing owner flags", () => {
  it("withholds the verified badge from the seeded demo agency", () => {
    // The defect this fixes: 13 demo listings wore «وكالة موثقة» because the
    // demo agency's role is `partner`, with no verification behind it.
    expect(listingOwnerFlags({ role: "partner", openId: "demo-owner-id", kycVerificationStatus: "verified" })).toEqual({
      providerVerified: false,
      isDemo: true,
    });
  });

  it("withholds the verified badge from a partner that has not passed KYC", () => {
    expect(
      listingOwnerFlags({ role: "partner", openId: "partner-open-id", kycVerificationStatus: "unverified" })
    ).toEqual({ providerVerified: false, isDemo: false });
  });

  it("shows the verified badge for a partner that has passed KYC", () => {
    expect(
      listingOwnerFlags({ role: "partner", openId: "partner-open-id", kycVerificationStatus: "verified" })
    ).toEqual({ providerVerified: true, isDemo: false });
  });

  it("withholds the verified badge from a verified non-partner account", () => {
    // A renter who passed identity checks is not an agency.
    expect(
      listingOwnerFlags({ role: "user", openId: "renter-open-id", kycVerificationStatus: "verified" })
    ).toEqual({ providerVerified: false, isDemo: false });
  });

  it("treats a missing owner as neither verified nor demo", () => {
    // listings.owner_id is a left join; an orphaned listing must not crash or
    // claim anything.
    expect(listingOwnerFlags({})).toEqual({ providerVerified: false, isDemo: false });
  });

  it("recognises the reviews seed's demo marker too", () => {
    // server/seed/reviews.ts targets a second demo openId; both must be covered
    // or one seed path would slip the badge back on.
    expect(listingOwnerFlags({ role: "partner", openId: "demo-owner-altusplace", kycVerificationStatus: "verified" }).isDemo).toBe(true);
  });
});
