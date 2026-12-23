/**
 * Data-integrity tests for the public-display filters and price semantics that
 * keep demo/test rows, synthetic reviews and `0 MAD` prices off the marketplace
 * (ALTUSplace Phase 1, sections 1 & 6).
 *
 * Scope note: these assertions cover the pure helpers in
 * `client/src/lib/listingFilters.ts` and `client/src/lib/pricing.ts`, plus the
 * localized price/empty-state copy in LanguageContext. The render-level
 * guarantees — a card actually rendering `noReviewsYet`, or the MAD suffix
 * sitting on the correct side of a RTL container — belong to the consumer
 * wiring (ListingCard/Search/Detail) and are asserted there, not here.
 */
import { describe, expect, it } from "vitest";
import {
  DEMO_PROVIDER_IDS,
  DEMO_PROVIDER_NAMES,
  SEEDED_CATALOG_PROVIDER_NAME,
  filterMarketplaceListings,
  filterMarketplaceReviews,
  hasDisplayableContent,
  isDemoListing,
  publicHostName,
  isDemoReview,
} from "../../client/src/lib/listingFilters";
import {
  PRICE_UNIT_LABEL_KEY,
  formatPriceAmount,
  hasValidPrice,
  resolvePriceUnit,
  validateListingPricing,
} from "../../client/src/lib/pricing";
import { getTranslation, SUPPORTED_LANGUAGES } from "../../client/src/contexts/LanguageContext";

/** A complete, publishable listing used as the positive control. */
const GOOD_LISTING = {
  id: "42",
  providerId: "18",
  providerName: "Agence Atlas",
  title: "Appartement meublé Guéliz",
  description: "Appartement lumineux de 80 m² au cœur de Guéliz, proche des commerces.",
  image: "https://cdn.altusplace.ma/listings/42.jpg",
};

describe("hasDisplayableContent — a public card needs a real title, not a photo", () => {
  it("accepts a listing with a real title, a description snippet and an image", () => {
    expect(hasDisplayableContent(GOOD_LISTING)).toBe(true);
  });

  it("rejects a title shorter than 3 characters", () => {
    expect(hasDisplayableContent({ ...GOOD_LISTING, title: "A" })).toBe(false);
    expect(hasDisplayableContent({ ...GOOD_LISTING, title: "  AB " })).toBe(false);
  });

  it("accepts a short or blank description", () => {
    expect(hasDisplayableContent({ ...GOOD_LISTING, description: "Belle" })).toBe(true);
    expect(hasDisplayableContent({ ...GOOD_LISTING, description: "   " })).toBe(true);
  });

  it("keeps a published listing that has no photo", () => {
    // The card has a designed placeholder for this (ListingCard renders the
    // muted frame with the car or home glyph), so an owner who publishes
    // without a photo still reaches customers. Hiding the row made a public
    // offer unreachable: measured on 2026-12-20, listings 20 (Peugeot 208) and
    // 21 (Toyota Yaris) were published and absent from search - 15 cards for
    // 17 public rows.
    expect(hasDisplayableContent({ ...GOOD_LISTING, image: "", images: [] })).toBe(true);
    expect(hasDisplayableContent({ ...GOOD_LISTING, image: null, images: ["", ""] })).toBe(true);
    expect(hasDisplayableContent({ ...GOOD_LISTING, image: null })).toBe(true);
  });

  it("keeps a titled listing with no description and no photo", () => {
    expect(hasDisplayableContent({ ...GOOD_LISTING, description: "", image: "", images: [] })).toBe(true);
    expect(hasDisplayableContent({ ...GOOD_LISTING, description: "   ", image: null, images: ["", ""] })).toBe(true);
  });

  it("accepts an image carried only in the images array", () => {
    expect(
      hasDisplayableContent({ ...GOOD_LISTING, image: null, images: ["", "https://cdn.altusplace.ma/x.jpg"] }),
    ).toBe(true);
  });

  it("still drops a title with nothing else at all", () => {
    expect(hasDisplayableContent({ ...GOOD_LISTING, title: "", description: "", image: null, images: [] })).toBe(false);
  });

  it("rejects placeholder lorem copy", () => {
    expect(hasDisplayableContent({ ...GOOD_LISTING, description: "Lorem ipsum dolor sit amet consect" })).toBe(false);
  });
});

describe("publicHostName — the platform's own showcase inventory is not a host", () => {
  it("hides the seeded demo partner name", () => {
    expect(publicHostName("ALTUSplace Demo Partner")).toBeUndefined();
    expect(publicHostName("  altusplace demo partner ")).toBeUndefined();
  });

  it("hides demo and test provider names", () => {
    expect(publicHostName("ALTUSplace Team")).toBeUndefined();
    expect(publicHostName("Demo Cars SARL")).toBeUndefined();
    expect(publicHostName("وكالة تجريبية")).toBeUndefined();
  });

  it("keeps a real agency name", () => {
    expect(publicHostName("Agence Atlas")).toBe("Agence Atlas");
  });

  it("returns undefined for an empty or missing name", () => {
    expect(publicHostName("")).toBeUndefined();
    expect(publicHostName("   ")).toBeUndefined();
    expect(publicHostName(null)).toBeUndefined();
    expect(publicHostName(undefined)).toBeUndefined();
  });
});

describe("resolvePriceUnit — one cadence per listing type", () => {
  it("prices cars per day", () => {
    expect(resolvePriceUnit({ type: "car", category: "car", rentalPeriod: "daily" })).toBe("day");
    // A vehicle unit always wins, even if a car row stores a stray period.
    expect(resolvePriceUnit({ type: "car", rentalPeriod: "monthly" })).toBe("day");
  });

  it("prices long-term property rentals per month or per year", () => {
    expect(resolvePriceUnit({ type: "property", rentalPeriod: "monthly" })).toBe("month");
    expect(resolvePriceUnit({ type: "property", rentalPeriod: "yearly" })).toBe("year");
  });

  it("prices short-term stays per night", () => {
    expect(resolvePriceUnit({ type: "property", rentalPeriod: "daily" })).toBe("night");
    expect(resolvePriceUnit({ type: "property", rentalPeriod: null })).toBe("night");
    expect(resolvePriceUnit({ type: "property" })).toBe("night");
  });
});

describe("filterMarketplaceListings — demo/test/seed rows never reach the marketplace", () => {
  const demoVariants = [
    { ...GOOD_LISTING, providerName: "ALTUSplace Team" },
    { ...GOOD_LISTING, providerName: "Platform Owner" },
    // Raw DB rows carry ownerName (no providerName): the filter falls back to it.
    { ...GOOD_LISTING, providerId: undefined, providerName: undefined, ownerId: "19", ownerName: "ALTUSplace Team" },
    { ...GOOD_LISTING, providerName: "ALTUSplace - العرض التجريبي 2026" },
    { ...GOOD_LISTING, providerId: DEMO_PROVIDER_IDS[0] },
    { ...GOOD_LISTING, providerId: DEMO_PROVIDER_IDS[1] },
    { ...GOOD_LISTING, providerId: DEMO_PROVIDER_IDS[2] },
    { ...GOOD_LISTING, id: "ALT-9942" },
  ];

  it("flags every seeded demo owner name and id as demo", () => {
    for (const item of demoVariants) {
      expect(isDemoListing(item), JSON.stringify(item)).toBe(true);
    }
  });

  it("keeps a raw row whose ownerName is clean when providerName is absent", () => {
    const raw = { ...GOOD_LISTING, providerId: undefined, providerName: undefined, ownerId: "19", ownerName: "Agence Atlas" };
    expect(isDemoListing(raw)).toBe(false);
    expect(hasDisplayableContent(raw)).toBe(true);
  });

  it("removes demo rows but keeps a clean listing", () => {
    expect(filterMarketplaceListings([...demoVariants, GOOD_LISTING])).toEqual([GOOD_LISTING]);
  });

  it("also removes incomplete (undisplayable) rows", () => {
    const truncated = { ...GOOD_LISTING, id: "77", title: "A", description: "no" };
    expect(filterMarketplaceListings([GOOD_LISTING, truncated])).toEqual([GOOD_LISTING]);
  });

  it("keeps the seeded showcase catalog visible (cars + apartments, every category)", () => {
    // Mapped shape (providerName) and raw DB-row shape (ownerName, numeric
    // provider id) — the seeded partner must survive the filter either way.
    const seededCar = { ...GOOD_LISTING, id: "101", providerName: "ALTUSplace Demo Partner" };
    const seededProperty = {
      ...GOOD_LISTING,
      id: "102",
      providerId: undefined,
      providerName: undefined,
      ownerId: "2",
      ownerName: "ALTUSplace Demo Partner",
      title: "Appartement meublé 3 chambres, 105 m² — Guéliz, Marrakech",
    };
    expect(isDemoListing(seededCar)).toBe(false);
    expect(isDemoListing(seededProperty)).toBe(false);
    expect(filterMarketplaceListings([seededCar, seededProperty, GOOD_LISTING])).toEqual([
      seededCar,
      seededProperty,
      GOOD_LISTING,
    ]);
  });

  it("pins the seed owner names the filter depends on", () => {
    expect(DEMO_PROVIDER_NAMES).toContain("altusplace team");
    expect(DEMO_PROVIDER_NAMES).not.toContain("altusplace demo partner");
    expect(SEEDED_CATALOG_PROVIDER_NAME).toBe("altusplace demo partner");
  });
});

describe("price integrity — never render a misleading 0 MAD", () => {
  it("treats missing, zero, negative and non-finite prices as not publishable", () => {
    for (const bad of [0, -1, null, undefined, "", "abc", NaN, Infinity]) {
      expect(hasValidPrice(bad), String(bad)).toBe(false);
    }
    for (const good of [1, 1200, "1200"]) {
      expect(hasValidPrice(good), String(good)).toBe(true);
    }
  });

  it("groups thousands one way, in every language", () => {
    // Two conventions lived here at once. `formatPriceAmount` was once hardcoded
    // to `en-US` ("1,200" everywhere, which put "7,000 MAD" beside "2.250 MAD" on
    // one French page); it then followed the page language, which put "1,250 MAD"
    // beside "5.000 MAD" on one English page. Kamal settled it on 19 December: the
    // digits do not change with the language, the currency word does. So every
    // language groups with a dot, and nothing about the *value* changed.
    expect(formatPriceAmount(1200, "ar")).toBe("1.200");
    expect(formatPriceAmount(1200, "fr")).toBe("1.200");
    expect(formatPriceAmount(1200, "en")).toBe("1.200");
    expect(formatPriceAmount(999, "fr")).toBe("999");
    expect(formatPriceAmount(1_200_000, "fr")).toBe("1.200.000");
    expect(formatPriceAmount(1_200_000, "en")).toBe("1.200.000");
    expect(formatPriceAmount(Number.NaN, "fr")).toBe("0");
  });

  it("maps each cadence to its localized MAD label key", () => {
    expect(PRICE_UNIT_LABEL_KEY).toEqual({
      day: "madPerDay",
      night: "madPerNight",
      month: "madPerMonth",
      year: "madPerYear",
    });
  });

  it("blocks publishing a property with no unit, and any listing with no price", () => {
    expect(validateListingPricing({ type: "property", rentalPeriod: "monthly", pricePerDay: 1200 })).toEqual([]);
    expect(validateListingPricing({ type: "property", rentalPeriod: null, pricePerDay: 1200 })).toEqual(["unit-missing"]);
    expect(validateListingPricing({ type: "property", rentalPeriod: "monthly", pricePerDay: 0 })).toEqual([
      "price-not-positive",
    ]);
    expect(validateListingPricing({ type: "property", rentalPeriod: "monthly" })).toEqual(["price-missing"]);
    expect(validateListingPricing({ type: "car", pricePerDay: 350 })).toEqual([]);
  });
});

describe("localized price copy — MAD placement and 'price on request' in every locale", () => {
  it("keeps the MAD unit on the correct side/word order per locale", () => {
    expect(getTranslation("ar", PRICE_UNIT_LABEL_KEY.day)).toBe("درهم/يوم");
    // Re-pinned: the owner settled one currency word per language - درهم / dh / MAD
    expect(getTranslation("fr", PRICE_UNIT_LABEL_KEY.day)).toBe("dh/jour");
    expect(getTranslation("en", PRICE_UNIT_LABEL_KEY.day)).toBe("MAD/day");
  });

  it("localizes 'price on request' in all three locales", () => {
    expect(getTranslation("ar", "priceOnRequest")).toBe("السعر عند الطلب");
    expect(getTranslation("fr", "priceOnRequest")).toBe("Prix sur demande");
    expect(getTranslation("en", "priceOnRequest")).toBe("Price on request");
  });

  it("carries the standardized request/contact and spec labels", () => {
    expect(getTranslation("ar", "contactPartner")).toBe("تواصل مع الشريك");
    expect(getTranslation("ar", "sendRequest")).toBe("إرسال طلب");
    expect(getTranslation("ar", "specSeats")).toBe("عدد المقاعد");
    expect(getTranslation("ar", "specRooms")).toBe("عدد الغرف");
    expect(getTranslation("ar", "specArea")).toBe("المساحة");
  });
});

describe("filterMarketplaceReviews — synthetic reviews never inflate a rating", () => {
  it("drops demo/test authors, empty comments and lorem copy", () => {
    expect(isDemoReview({ userName: "Demo User", comment: "Great stay" })).toBe(true);
    expect(isDemoReview({ userName: "Test Account", comment: "Great stay" })).toBe(true);
    expect(isDemoReview({ userName: "Platform Owner", comment: "Great stay" })).toBe(true);
    expect(isDemoReview({ userName: "Real Guest", comment: "" })).toBe(true);
    expect(isDemoReview({ userName: "Real Guest", comment: "Lorem ipsum dolor" })).toBe(true);
    expect(isDemoReview({ userName: "Youssef B.", comment: "Excellent séjour, je recommande." })).toBe(false);
  });

  it("leaves an empty list when every review is synthetic, so the UI shows noReviewsYet", () => {
    const synthetic = [
      { userName: "Demo User", comment: "Nice" },
      { userName: "Platform Owner", comment: "Nice" },
    ];
    expect(filterMarketplaceReviews(synthetic)).toEqual([]);
    // With zero real reviews the render layer must show this copy, not stars.
    for (const language of SUPPORTED_LANGUAGES) {
      expect(getTranslation(language, "noReviewsYet")).not.toBe("noReviewsYet");
    }
  });
});

describe("Phase 2 — booking and trust copy parity across locales", () => {
  // Every key the Phase-2 booking panel, checkout/success and empty state rely
  // on. A missing key must fail loudly instead of silently rendering the name.
  const phase2Keys = [
    "bookNow",
    "pendingConfirmation",
    "confirmed",
    "secureConnection",
    "refundsCancellations",
    "duration1Month",
    "duration3Months",
    "duration6Months",
    "duration12Months",
    "estimatedTotal",
    "bookingTotal",
    "setAlert",
    "alertSaved",
    "newest",
  ];

  it("defines every Phase-2 booking/trust key in all three locales without leaking any key name", () => {
    for (const language of SUPPORTED_LANGUAGES) {
      for (const key of phase2Keys) {
        const value = getTranslation(language, key);
        expect(value, `${language}:${key}`).not.toBe(key);
        expect(value.trim().length, `${language}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("never claims a 'guaranteed' or 'safe payment' promise for trust/payment copy", () => {
    // Phase 2 rolls back payment-safety claims to encryption-only wording. Any
    // locale that reintroduces a guarantee or safe-payment phrase fails here.
    const forbidden = /guaranteed|guarantie|garanti|مضمون|الدفع آمن|safe payment|paiement sécurisé/i;
    for (const language of SUPPORTED_LANGUAGES) {
      for (const key of ["trustTitle1", "searchTrustNote", "secure_whatsapp_pay"]) {
        expect(getTranslation(language, key), `${language}:${key}`).not.toMatch(forbidden);
      }
    }
  });

  it("describes an encrypted connection — not a secured payment — in every locale", () => {
    expect(getTranslation("ar", "secureConnection")).toMatch(/مشفر/);
    expect(getTranslation("fr", "secureConnection")).toMatch(/chiffr/i);
    expect(getTranslation("en", "secureConnection")).toMatch(/encrypt/i);
  });
});
