import { describe, expect, it } from "vitest";
import {
  LISTING_STATUSES,
  PUBLIC_LISTING_STATUSES,
  SEO_LISTING_STATUSES,
  describeListingStatus,
  formatDuration,
  hoursBetween,
  isPublicListingStatus,
  isReviewApprovedStatus,
  medianHours,
  reviewTimingSentence,
} from "../shared/listingReview";
import { listingStatusEnum } from "../drizzle/schema";

/**
 * The listing status model, tested as the pure function it is.
 *
 * The bug this guards is a dashboard telling an agency its submission was
 * "available" while the catalog was not showing it. Every assertion below is
 * one of the ways that could come back: a status that is labelled live without
 * being public, a status missing from the mapping, an unknown value treated as
 * published, or a review time invented from no data.
 */
describe("listing status model", () => {
  it("covers every value of the Postgres enum", () => {
    expect([...LISTING_STATUSES].sort()).toEqual([...listingStatusEnum.enumValues].sort());
  });

  it("keeps the SEO statuses identical to the public ones", () => {
    // They used to differ: an Approved listing was public in the catalog and
    // missing from the sitemap. A public page must be in the sitemap.
    expect([...SEO_LISTING_STATUSES]).toEqual([...PUBLIC_LISTING_STATUSES]);
  });

  it("labels a status live only when the public catalog shows it", () => {
    for (const status of LISTING_STATUSES) {
      const descriptor = describeListingStatus(status);
      expect(descriptor.status).toBe(status);
      expect(descriptor.publiclyVisible).toBe(isPublicListingStatus(status));
      if (descriptor.review !== "approved") {
        expect(descriptor.publiclyVisible).toBe(false);
        expect(descriptor.availability).toBeNull();
      }
    }
  });

  it("treats Pending as waiting, not as available", () => {
    const pending = describeListingStatus("Pending");
    expect(pending.review).toBe("pending");
    expect(pending.publiclyVisible).toBe(false);
    expect(pending.availability).toBeNull();
    expect(pending.reviewLabel.ar).toBe("قيد المراجعة");
    expect(pending.reviewLabel.fr).toBe("En attente de validation");
    expect(pending.reviewLabel.en).toBe("Pending review");
    // The old dashboard rendered this state as "متاحة" in green.
    expect(pending.reviewLabel.ar).not.toContain("متاح");
  });

  it("treats Rejected as refused and tells the agency to fix and resend", () => {
    const rejected = describeListingStatus("Rejected");
    expect(rejected.review).toBe("rejected");
    expect(rejected.publiclyVisible).toBe(false);
    expect(rejected.reviewLabel.ar).toBe("مرفوض");
    expect(rejected.reviewLabel.fr).toBe("Refusé");
    expect(rejected.reviewLabel.en).toBe("Rejected");
    expect(rejected.hint.ar).toContain("أعد إرساله");
    expect(rejected.hint.en.toLowerCase()).toContain("resubmit");
  });

  it("separates the two facts a booked or maintained listing holds", () => {
    const rented = describeListingStatus("Rented");
    expect(rented.review).toBe("approved");
    expect(rented.availability).toBe("booked");
    expect(rented.publiclyVisible).toBe(false);
    expect(rented.hint.ar).toContain("غير ظاهر");

    const maintenance = describeListingStatus("Maintenance");
    expect(maintenance.review).toBe("approved");
    expect(maintenance.availability).toBe("maintenance");
    expect(maintenance.publiclyVisible).toBe(false);
  });

  it("labels the three publicly visible statuses as live and available", () => {
    for (const status of ["Published", "Available", "Approved"] as const) {
      const descriptor = describeListingStatus(status);
      expect(descriptor.review).toBe("approved");
      expect(descriptor.availability).toBe("available");
      expect(descriptor.publiclyVisible).toBe(true);
    }
  });

  it("never treats an unrecognised status as published", () => {
    // The value arrives over the wire, so a newer or corrupted status must fall
    // back to the only safe claim: it is not live.
    const unknown = describeListingStatus("SomethingNew");
    expect(unknown.review).toBe("pending");
    expect(unknown.publiclyVisible).toBe(false);
    expect(describeListingStatus(null).publiclyVisible).toBe(false);
    expect(describeListingStatus(undefined).publiclyVisible).toBe(false);
  });

  it("allows agency-side availability writes only once the owner has decided", () => {
    expect(isReviewApprovedStatus("Pending")).toBe(false);
    expect(isReviewApprovedStatus("Rejected")).toBe(false);
    for (const status of ["Published", "Available", "Approved", "Rented", "Maintenance"] as const) {
      expect(isReviewApprovedStatus(status)).toBe(true);
    }
    expect(isReviewApprovedStatus("SomethingNew")).toBe(false);
  });

  it("writes every label in Arabic, French and English", () => {
    for (const status of LISTING_STATUSES) {
      const descriptor = describeListingStatus(status);
      for (const language of ["ar", "fr", "en"] as const) {
        expect(descriptor.reviewLabel[language].trim().length).toBeGreaterThan(0);
        expect(descriptor.hint[language].trim().length).toBeGreaterThan(0);
        if (descriptor.availabilityLabel) {
          expect(descriptor.availabilityLabel[language].trim().length).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("review timing helpers", () => {
  it("returns null for no samples instead of pretending an instant decision", () => {
    expect(medianHours([])).toBeNull();
    expect(medianHours([Number.NaN, -3])).toBeNull();
  });

  it("computes the median for odd and even sample sizes", () => {
    expect(medianHours([5])).toBe(5);
    expect(medianHours([9, 1, 5])).toBe(5);
    expect(medianHours([1, 2, 3, 4])).toBe(2.5);
  });

  it("measures whole hours between two instants and refuses negative results", () => {
    expect(hoursBetween("2026-12-14T00:00:00Z", "2026-12-16T06:30:00Z")).toBe(54);
    expect(hoursBetween("2026-12-16T06:30:00Z", "2026-12-14T00:00:00Z")).toBe(0);
    expect(hoursBetween(null, new Date())).toBeNull();
    expect(hoursBetween("not a date", new Date())).toBeNull();
  });

  it("formats durations in three languages without fake precision", () => {
    expect(formatDuration(0.4).en).toBe("less than an hour");
    expect(formatDuration(3).en).toBe("3 hours");
    expect(formatDuration(1).en).toBe("1 hour");
    expect(formatDuration(3).fr).toBe("3 heures");
    expect(formatDuration(3).ar).toBe("3 ساعات");
    expect(formatDuration(50).en).toBe("2 days");
    expect(formatDuration(null).ar).toBe("غير معروف");
  });

  it("says there is no average yet rather than inventing a service promise", () => {
    const sentence = reviewTimingSentence(null, 30);
    expect(sentence.ar).toContain("لا يوجد متوسط");
    expect(sentence.en).toContain("no typical review time yet");
    // No number of hours is claimed anywhere in the sentence.
    expect(sentence.en).not.toMatch(/\d+\s*hour/);
  });

  it("states the measured review time when there is one", () => {
    const sentence = reviewTimingSentence(6, 30);
    expect(sentence.en).toContain("about 6 hours");
    expect(sentence.ar).toContain("6 ساعات");
    expect(sentence.fr).toContain("6 heures");
  });
});
