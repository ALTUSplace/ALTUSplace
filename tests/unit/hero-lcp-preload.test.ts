/**
 * Hero guard for the first screen.
 *
 * This test has now pinned both directions, which is the point of keeping it.
 * It first pinned "no photograph" after an over-decluttered hero, then pinned
 * "exactly one priority photograph" when the editorial redesign reintroduced
 * one, and on 20 December Kamal asked for the opposite again - a flat field, a
 * headline and the search, with Booking.com's home page beside it. So it pins
 * the absence now, and pins it as a contract rather than by deleting the test:
 *  1. `Home.tsx` declares no `HERO_IMAGE` and references no photographic asset.
 *  2. The hero section renders no `<OptimizedImage>` at all.
 *  3. The page still carries exactly one `<h1>`, inside the hero, so the
 *     headline that replaced the photograph is still the page's single heading.
 *  4. `client/index.html` ships no image preload whose URL is a photo asset:
 *     the prerenderer only rewrites `<head>` metadata, so a hand-written
 *     preload would have to duplicate the optimized URL — and any drift
 *     between the two doubles the download instead of helping LCP.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const indexHtml = readFileSync(resolve(root, "client/index.html"), "utf8");
const homeSource = readFileSync(resolve(root, "client/src/pages/Home.tsx"), "utf8");

describe("hero without a photograph", () => {
  it("declares no hero photograph", () => {
    // Kamal, 20 December: the first screen opens with the headline and the
    // search, not with a picture. A photograph creeping back in is a design
    // decision, so it has to fail here first rather than arrive silently.
    // The category rail below the hero still carries its own photographs, so
    // the assertion is scoped to the hero section rather than the file.
    expect(homeSource).not.toMatch(/const\s+HERO_IMAGE\s*=/);

    const heroSection =
      homeSource.match(/aria-labelledby="hero-heading"([\s\S]*?)<\/section>/)?.[1] ?? "";
    expect(heroSection, "could not locate the hero <section> in Home.tsx").toBeTruthy();
    expect(heroSection, "the hero still references a photographic asset").not.toMatch(
      /images\.unsplash\.com/,
    );
  });

  it("renders no <OptimizedImage> inside the hero section", () => {
    const heroSection =
      homeSource.match(/aria-labelledby="hero-heading"([\s\S]*?)<\/section>/)?.[1] ?? "";
    expect(heroSection, "could not locate the hero <section> in Home.tsx").toBeTruthy();

    const images = heroSection.match(/<OptimizedImage/g) ?? [];
    expect(images, "the hero renders no photograph").toHaveLength(0);
  });

  it("keeps exactly one <h1>, inside the hero", () => {
    const h1s = homeSource.match(/<h1[\s>]/g) ?? [];
    expect(h1s, "the page should carry exactly one <h1>").toHaveLength(1);

    const heroSection =
      homeSource.match(/aria-labelledby="hero-heading"([\s\S]*?)<\/section>/)?.[1] ?? "";
    expect(heroSection, "the <h1> should sit inside the hero").toMatch(/<h1[\s>]/);
  });

  it("index.html has no image preload pointing at a photo asset", () => {
    const imagePreloads = Array.from(
      indexHtml.matchAll(/<link[^>]*rel="preload"[^>]*as="image"[^>]*>/g),
    ).map((match) => match[0]);

    for (const tag of imagePreloads) {
      const urls = [
        tag.match(/\bhref="([^"]+)"/)?.[1],
        tag.match(/imagesrcset="([^"]+)"/)?.[1],
      ]
        .filter((url): url is string => Boolean(url))
        .join(" ");
      expect(
        urls,
        `client/index.html ships an image preload for a photographic asset: ${tag}`,
      ).not.toMatch(/images\.unsplash\.com/);
    }
  });
});
