import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * An <img> with an empty src renders its alt text where the picture belongs.
 * On a French home page that printed the listing title inside the photo frame,
 * which reads as broken content to a customer.
 *
 * Every surface that draws a listing photo needs a branch for "no usable
 * photo": the card component had one, the home page's deals strip did not.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("listing photos always have a no-photo branch", () => {
  it("the home deals strip guards its image", () => {
    const home = read("client/src/pages/Home.tsx");
    expect(home).toContain("function DealImage(");
    expect(home).toContain("if (!src || failed)");
    // The unguarded markup that caused it must not come back.
    expect(home).not.toMatch(/<OptimizedImage\s*\n?\s*src=\{item\.images\?\.\[0\] \|\| item\.imageUrl \|\| ''\}/);
  });

  it("the listing card still guards its gallery", () => {
    const card = read("client/src/components/ui/ListingCard.tsx");
    expect(card).toContain("{src && !imgError[i] ? (");
    expect(card).toContain("onError={() => setImgError");
  });
});
