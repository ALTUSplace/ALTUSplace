import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The agency's own car form must be able to feed the publish gate.
 *
 * The gate wants three photos for a car (`server/listingPublication.ts`). The
 * dashboard used to keep only `images[0]`, and `listings.update` had no way to
 * accept a gallery, so an approved agency could not publish its own car from its
 * own dashboard. These assertions are on the two files that made that true.
 */
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

describe("agency car gallery", () => {
  const dashboard = read("client/src/pages/AgencyDashboard.tsx");
  const routers = read("server/routers.ts");

  it("keeps every uploaded photo instead of only the first", () => {
    expect(dashboard).toContain("setCarImages(images)");
    expect(dashboard).not.toContain("const first = images[0];");
  });

  it("sends the gallery on update and on create, for cars and for properties", () => {
    expect((dashboard.match(/images: carImages/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect((dashboard.match(/images: propertyImages/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it("lets listings.update accept a gallery with a proof per photo", () => {
    expect(routers).toMatch(/images: z\s*\.array\(z\.object\(\{ url: z\.string\(\)\.min\(1\), verificationProof: z\.string\(\)\.min\(1\) \}\)\)/);
    expect(routers).toContain("const gallery = images && images.length > 0");
  });

  it("keeps the cover photo pointing at a real photo", () => {
    expect(routers).toContain("imageUrl: images[0]!.url");
  });
});
