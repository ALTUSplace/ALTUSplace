import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { buildListingsSitemap, isDemoSitemapRow } from "./_core/sitemap";
import { DEMO_OWNER_OPENIDS } from "./listingOwnerFlags";

/**
 * Demo inventory must not be advertised to search engines.
 *
 * The seeded catalogue exists so the marketplace is not empty, and the UI marks
 * it with the demo chip. Submitting those rows to Google asks it to rank sample
 * cars and flats as real offers, which is the same mistake as publishing a
 * listing with no photograph. The exclusion keys on the owner's openId through
 * listingOwnerFlags, so it cannot drift from the chip and it does not hardcode
 * listing ids.
 */
describe("demo listings stay out of the sitemap", () => {
  const rows = [
    { id: 15, category: "car", createdAt: "2026-12-01", ownerOpenId: DEMO_OWNER_OPENIDS[1] },
    { id: 26, category: "property", createdAt: "2026-12-01", ownerOpenId: DEMO_OWNER_OPENIDS[0] },
    { id: 77, category: "car", createdAt: "2026-12-10", ownerOpenId: "partner-real-agency" },
    { id: 78, category: "property", createdAt: "2026-12-11", ownerOpenId: null },
  ];

  it("recognises a demo row from the same flag the demo chip uses", () => {
    expect(isDemoSitemapRow({ id: 15, category: "car", ownerOpenId: DEMO_OWNER_OPENIDS[0] })).toBe(true);
    expect(isDemoSitemapRow({ id: 15, category: "car", ownerOpenId: DEMO_OWNER_OPENIDS[1] })).toBe(true);
    expect(isDemoSitemapRow({ id: 77, category: "car", ownerOpenId: "partner-real-agency" })).toBe(false);
    expect(isDemoSitemapRow({ id: 78, category: "property", ownerOpenId: null })).toBe(false);
  });

  it("emits only the real listings", async () => {
    const xml = await buildListingsSitemap(async () => rows);
    expect(xml).toContain("/car/77");
    expect(xml).toContain("/property/78");
    expect(xml).not.toContain("/car/15");
    expect(xml).not.toContain("/property/26");
  });

  it("keys on the owner flag, never on a hardcoded id range", () => {
    const source = readFileSync(join(process.cwd(), "server/_core/sitemap.ts"), "utf8");
    expect(source).toContain("listingOwnerFlags");
    expect(source).not.toMatch(/id\s*>=\s*15|15\s*<=\s*id|ids?\s*:\s*\[\s*15/);
  });

  it("a demo listing page is served noindex by the prerender", () => {
    const source = readFileSync(join(process.cwd(), "server/_core/prerender.ts"), "utf8");
    // One flag, computed once from the owner's openId, then used by both the
    // robots rule and the body the crawler reads. Splitting it into two
    // expressions is how a page ends up noindexed but unlabelled.
    expect(source).toContain("const isDemo = listingOwnerFlags({ openId: listing.ownerOpenId }).isDemo;");
    expect(source).toContain('robots: isDemo ? "noindex, follow"');
    expect(source).toContain("isDemo,");
  });
});
