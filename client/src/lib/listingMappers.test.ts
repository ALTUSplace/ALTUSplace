import { describe, expect, it } from "vitest";
import { toListingItem } from "./listingMappers";

const base: Parameters<typeof toListingItem>[0] = {
  id: 7,
  ownerId: 1928,
  title: "Dacia Duster",
  titleFr: null,
  description: "Test listing",
  category: "car",
  pricePerDay: 400,
  imageUrl: "https://example.com/duster.jpg",
  images: null,
  averageRating: 4.5,
  reviewCount: 3,
  city: "Casablanca",
  fuelType: "diesel",
  transmission: "manual",
  seats: 5,
  area: null,
  year: 2021,
  rooms: null,
  officeType: null,
  rentalPeriod: "daily",
  amenities: null,
};

describe("toListingItem — partner-verified mapping", () => {
  it("uses the server's providerVerified flag rather than re-deriving it from role", () => {
    // The badge is a verification claim, so it is decided once on the server
    // (partner + KYC + not demo) and only rendered here.
    const item = toListingItem({ ...base, ownerRole: "partner", providerVerified: true });
    expect(item.providerVerified).toBe(true);
  });

  it("does not verify a partner the server did not verify", () => {
    // This is the demo-agency case: role is `partner`, verification is absent.
    expect(toListingItem({ ...base, ownerRole: "partner", providerVerified: false }).providerVerified).toBe(false);
  });

  it("maps absent or null flags to false", () => {
    expect(toListingItem(base).providerVerified).toBe(false);
    expect(toListingItem({ ...base, providerVerified: null }).providerVerified).toBe(false);
    expect(toListingItem(base).isDemo).toBe(false);
  });

  it("carries the demo flag through", () => {
    expect(toListingItem({ ...base, isDemo: true }).isDemo).toBe(true);
  });
});
