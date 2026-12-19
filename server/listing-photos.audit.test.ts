/**
 * A three-photo selection must store three photos.
 *
 * The uploader always stored every file: it loops the selection, uploads each
 * one, and hands back the whole list. Three pages then kept `images[0]` and
 * dropped the rest, so an agency that picked three photos saved one, and the
 * publish gate then refused the listing with "il en faut 3 au minimum" - which
 * reads as a broken upload rather than a rule.
 *
 * `listingPhotoPayload` is now the one place that turns the uploader's list into
 * the mutation payload, and the pages are asserted to use it rather than index
 * the list themselves.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { listingPhotoPayload } from "../client/src/lib/listingPhotoPayload";

const photo = (n: number) => ({ url: `https://cdn.example/${n}.jpg`, verificationProof: `proof-${n}` });

describe("a three-file selection is three stored photos", () => {
  it("keeps every photo and takes the first as the cover", () => {
    const payload = listingPhotoPayload([photo(1), photo(2), photo(3)]);
    expect(payload).toBeTruthy();
    expect(payload!.images).toHaveLength(3);
    expect(payload!.images.map((item) => item.url)).toEqual([
      "https://cdn.example/1.jpg",
      "https://cdn.example/2.jpg",
      "https://cdn.example/3.jpg",
    ]);
    expect(payload!.imageUrl).toBe("https://cdn.example/1.jpg");
    expect(payload!.imageVerificationProof).toBe("proof-1");
  });

  it("keeps one photo as one photo, not zero", () => {
    const payload = listingPhotoPayload([photo(7)]);
    expect(payload!.images).toHaveLength(1);
    expect(payload!.imageUrl).toBe("https://cdn.example/7.jpg");
  });

  it("drops a photo the uploader could not prove, and says so by returning nothing when none is usable", () => {
    const unproven = { url: "https://cdn.example/9.jpg", verificationProof: "" };
    expect(listingPhotoPayload([unproven])).toBeNull();
    expect(listingPhotoPayload([unproven, photo(2)])!.images).toHaveLength(1);
    expect(listingPhotoPayload([])).toBeNull();
  });
});

describe("the pages that host the uploader send the whole list", () => {
  const PAGES = [
    "client/src/pages/AddCar.tsx",
    "client/src/pages/PartnerDashboard.tsx",
    "client/src/pages/HostDashboard.tsx",
  ];

  for (const page of PAGES) {
    it(`${page} uses listingPhotoPayload and does not index the upload itself`, () => {
      const source = readFileSync(resolve(__dirname, "..", page), "utf8");
      expect(source).toContain("listingPhotoPayload(images)");
      // The defect: keeping only the first photo of a multi-file selection.
      expect(source).not.toMatch(/const first = images\[0\]/);
      // The whole selection reaches the mutation, whichever state holds it.
      expect(source).toMatch(/images: (photos|form\.images)/);
    });
  }
});
