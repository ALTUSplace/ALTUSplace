/**
 * A refusal the moderator can see, and a card that says why.
 *
 * Clicking «قبول» on an agency listing did nothing: four clicks, no toast, no
 * dialog, no state change. The request was leaving and coming back 412 with a
 * precise bilingual reason ("three photos minimum for a vehicle") - and nothing
 * on the page surfaced it, so a rule looked like a dead button.
 *
 * Two properties are pinned here: the approve awaits the mutation and shows
 * whatever it says, and the card marks a listing that cannot be approved using
 * the same rule the server enforces.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { photosBelowMinimum, requiredPhotoCount } from "../shared/listingPhotoRules";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("the photo minimum is one rule", () => {
  it("three for a car, four for a property", () => {
    expect(requiredPhotoCount("car")).toBe(3);
    expect(requiredPhotoCount("real_estate")).toBe(4);
  });

  it("counts the gallery, and the cover when there is no gallery", () => {
    expect(photosBelowMinimum({ category: "car", images: ["a"] })).toEqual({ found: 1, needed: 3, short: true });
    expect(photosBelowMinimum({ category: "car", images: ["a", "b", "c"] }).short).toBe(false);
    expect(photosBelowMinimum({ category: "real_estate", images: ["a", "b", "c"] })).toEqual({ found: 3, needed: 4, short: true });
    expect(photosBelowMinimum({ category: "car", images: [], imageUrl: "cover" })).toEqual({ found: 1, needed: 3, short: true });
    expect(photosBelowMinimum({ category: "car", images: null, imageUrl: null }).found).toBe(0);
  });

  it("the server enforces the shared rule rather than a copy of it", () => {
    const source = read("server/listingPublication.ts");
    expect(source).toContain('from "../shared/listingPhotoRules"');
    // No second declaration of the numbers.
    expect(source).not.toMatch(/REQUIRED_PHOTOS\s*:\s*Record/);
  });
});

describe("the queue shows the refusal instead of swallowing it", () => {
  it("the approve awaits the mutation and toasts what the server said", () => {
    const source = read("client/src/pages/AdminModeration.tsx");
    expect(source).toContain("mutateAsync");
    expect(source).toMatch(/catch \(error\)[\s\S]{0,200}?toast\.error\(message/);
  });

  it("a listing below the minimum is marked on the card", () => {
    const source = read("client/src/pages/AdminModeration.tsx");
    expect(source).toContain("PhotoShortfall");
    expect(source).toContain("photosBelowMinimum");
  });

  it("the preview refuses to approve it, with the reason next to the photos", () => {
    const source = read("client/src/components/moderation/ListingPreviewDialog.tsx");
    expect(source).toContain("photosBelowMinimum");
    expect(source).toContain("disabled={busy || photoRule.short}");
  });
});
