/**
 * A moderator must be able to look before approving.
 *
 * The queue showed a title, a city and two buttons, so every approval was made
 * blind - no photo at a size anyone could judge, no description, no vehicle
 * fields. These are the two properties that make the preview worth having: every
 * photo the listing has reaches the screen, and the queue query actually selects
 * the facts the preview shows.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { listingFacts, listingPhotos } from "../client/src/lib/listingPreview";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("every photo of the listing reaches the moderator", () => {
  it("shows the whole gallery, in order, without duplicates", () => {
    const photos = listingPhotos({
      images: ["https://cdn/1.jpg", "https://cdn/2.jpg", "https://cdn/3.jpg", "https://cdn/1.jpg"],
    });
    expect(photos).toEqual(["https://cdn/1.jpg", "https://cdn/2.jpg", "https://cdn/3.jpg"]);
  });

  it("falls back to the cover when there is no gallery", () => {
    expect(listingPhotos({ images: [], imageUrl: "https://cdn/cover.jpg" })).toEqual([
      "https://cdn/cover.jpg",
    ]);
    expect(listingPhotos({ images: null, imageUrl: null })).toEqual([]);
  });
});

describe("the facts shown are the listing's own", () => {
  it("a car shows its year, seats, fuel and gearbox, with the price", () => {
    const facts = listingFacts({
      category: "car",
      city: "مراكش",
      pricePerDay: 250,
      ownerAgencyName: "وكالة الأنفا",
      year: 2019,
      seats: 4,
      fuelType: "بنزين",
      transmission: "أوتوماتيك",
    });
    const labels = facts.map((fact) => fact.label);
    expect(labels).toContain("السنة");
    expect(labels).toContain("الوقود");
    expect(labels).toContain("ناقل الحركة");
    expect(facts.find((fact) => fact.label === "الثمن / يوم")?.value).toContain("250");
    expect(facts.find((fact) => fact.label === "الوكالة")?.value).toBe("وكالة الأنفا");
  });

  it("a property shows its rooms and area instead", () => {
    const facts = listingFacts({ category: "real_estate", rooms: 2, area: 62, city: "الرباط" });
    const labels = facts.map((fact) => fact.label);
    expect(labels).toContain("الغرف");
    expect(labels).toContain("المساحة");
    expect(labels).not.toContain("ناقل الحركة");
  });

  it("never shows an empty or NaN fact", () => {
    const facts = listingFacts({ category: "car", pricePerMonth: null, city: "" });
    expect(facts.every((fact) => fact.value && !fact.value.includes("NaN"))).toBe(true);
  });
});

describe("the queue query selects what the preview shows", () => {
  it("the moderation projection carries images, the description and the vehicle fields", () => {
    const source = read("server/routers.ts");
    const start = source.indexOf("moderationQueue:");
    expect(start).toBeGreaterThan(-1);
    const body = source.slice(start, start + 4000);
    for (const field of ["images: listings.images", "description: listings.description", "year: listings.year", "fuelType: listings.fuelType", "transmission: listings.transmission"]) {
      expect(body, `the queue does not select ${field}`).toContain(field);
    }
  });

  it("the queue page opens the preview for a listing row", () => {
    const source = read("client/src/pages/AdminModeration.tsx");
    expect(source).toContain("ListingPreviewDialog");
    expect(source).toContain("onPreview={() => setPreview(item)}");
    expect(source).toContain('item.kind === "listing"');
  });
});
