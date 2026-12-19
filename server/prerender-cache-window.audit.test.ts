/**
 * How long the edge may serve a prerendered page after the origin has changed
 * its mind.
 *
 * /car/30 was deleted at 15:20 and the prerender returned 404 for it from that
 * moment, but the site kept serving the deleted listing's own page with its
 * title and Vehicle JSON-LD, because `/api/prerender` marked every 200 response
 * `s-maxage=3600`. The origin was right and the crawler saw the old thing; those
 * are two different claims and only one of them was measured.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { buildListingsSitemap } from "./_core/sitemap";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

/** One minute, with a short stale window, and no hour anywhere. */
const SHORT = /public, max-age=60, s-maxage=60, stale-while-revalidate=300/;

describe("a deleted listing stops being served within a minute", () => {
  it("prerendered pages are cached for a minute, not an hour", () => {
    const source = read("server/_core/app.ts");
    expect(source).toMatch(SHORT);
    // The hour was the bug: no prerendered response may carry it again.
    expect(source).not.toContain("max-age=300, s-maxage=3600");
  });

  it("the middleware's own default is the same minute", () => {
    expect(read("middleware.ts")).toMatch(SHORT);
  });

  it("the sitemaps expire with the inventory", () => {
    const source = read("server/_core/sitemap.ts");
    expect(source).toMatch(SHORT);
    expect(source).not.toContain("max-age=3600, s-maxage=3600");
  });

  it("the prerender still filters listings by the public statuses", () => {
    // The 404 path was never the defect; this keeps it from becoming one.
    expect(read("server/_core/prerender.ts")).toContain(
      "inArray(listings.status, SEO_LISTING_STATUSES)",
    );
  });
});

describe("the platform's own header rule does not override the function's", () => {
  it("vercel.json gives the runtime sitemap the same minute", () => {
    const config = JSON.parse(read("vercel.json")) as {
      headers: { source: string; headers: { key: string; value: string }[] }[];
    };
    const rule = config.headers.find((entry) => entry.source === "/api/(sitemap.*\\.xml)");
    expect(rule, "the /api/(sitemap.*.xml) header rule is gone").toBeTruthy();
    const cache = rule!.headers.find((header) => header.key === "Cache-Control");
    expect(cache?.value).toBe(
      "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
    );
    // A platform rule silently won over the function's header for an hour.
    expect(cache?.value).not.toContain("max-age=3600");
  });
});

describe("an empty listings sitemap is a policy outcome, not a crash", () => {
  const row = (id: number, demo: boolean) => ({
    id,
    category: "car",
    createdAt: "2026-12-15",
    ownerOpenId: demo ? "demo-owner-id" : "agency-owner-id",
  });

  it("an all-demo catalogue produces an empty, valid urlset", async () => {
    const xml = await buildListingsSitemap(async () => [row(1, true), row(2, true)]);
    expect(xml).toContain("<urlset");
    expect(xml.match(/<loc>/g) ?? []).toHaveLength(0);
  });

  it("a real listing is published even beside the demo catalogue", async () => {
    const xml = await buildListingsSitemap(async () => [row(1, true), row(7, false)]);
    const locs = xml.match(/<loc>([^<]+)<\/loc>/g) ?? [];
    expect(locs).toHaveLength(1);
    expect(locs[0]).toContain("/car/7");
  });
});
