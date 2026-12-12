import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DEMO_LISTING_ROWS } from "./demo-listings";

/**
 * The car photos are shipped with the app under `client/public/assets/cars/`,
 * one slug per exact model, three photos each. A listing must only ever show
 * the make/model named in its title, and every referenced file must exist, so
 * a missing/renamed photo fails here instead of rendering a broken image.
 *
 * Slug = the "Brand Model" words of the car title, hyphenated:
 * "Volkswagen T-Roc 2021 — Location…" → `volkswagen-t-roc`.
 */
function photoSlug(url: string): string {
  const match = url.match(/^\/assets\/cars\/([a-z0-9]+(?:-[a-z0-9]+)*)-[1-3]\.jpg$/);
  if (!match) throw new Error(`car photo is not a local /assets/cars image: "${url}"`);
  return match[1];
}

/** Title words, lowercased and stripped to letters/digits for comparison. */
function titleWords(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

describe("demo listings image accuracy", () => {
  const cars = DEMO_LISTING_ROWS.filter((row) => row.category === "car");

  it("gives every demo car three local photos of one exact model", () => {
    expect(cars).toHaveLength(8);

    for (const car of cars) {
      // imageUrl is the hero photo and is repeated as images[0] by design.
      const urls = [...new Set([car.imageUrl!, ...(car.images ?? [])])];
      expect(urls.length).toBe(3);

      const slugs = new Set(urls.map(photoSlug));
      expect(slugs.size, `"${car.title}" mixes photos of different cars`).toBe(1);
      const [slug] = [...slugs];

      // The photos must show the model named in the title.
      expect(titleWords(car.title)).toContain(slug.replace(/-/g, " "));
    }

    // 8 cars x 3 photos, all distinct files.
    const allUrls = cars.flatMap((car) => [car.imageUrl!, ...(car.images ?? [])]);
    expect(new Set(allUrls).size).toBe(24);
  });

  it("ships every referenced photo in client/public", () => {
    const publicDir = resolve(process.cwd(), "client/public");

    for (const car of cars) {
      for (const url of [car.imageUrl!, ...(car.images ?? [])]) {
        const file = resolve(publicDir, url.replace(/^\//, ""));
        expect(existsSync(file), `missing car photo ${url} (expected at ${file})`).toBe(true);
      }
    }
  });
});
