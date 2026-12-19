import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveRouteMetadata } from "./_core/prerender";
import { CITY_PAGE_COPY } from "../client/src/data/cityPageCopy";

/**
 * Two hand-written city pages served a crawler a titled shell with no body.
 *
 * Measured 2026-12-19 with a Googlebot user agent, visible characters inside
 * `#root`: /city/marrakech-car-rental 0, /city/mohammed-v-airport-car-rental 0,
 * while /city/casablanca returned 1306 and /city/marrakech 1157. The build-time
 * renderer (scripts/prerender.mjs, BESPOKE_CITY_ROUTES) writes a full body for
 * both from `client/src/data/cityPageCopy.json`; the runtime renderer
 * (BESPOKE_LOCATIONS in server/_core/prerender.ts) returned title and
 * description only. Two renderers, one of them half-done.
 *
 * Both must render the same copy file, and both must give the crawler a body.
 */
const BESPOKE = ["marrakech-car-rental", "mohammed-v-airport-car-rental"];

describe("bespoke city pages carry a body for the crawler", () => {
  it.each(BESPOKE)("/city/%s renders the copy file's body", async (slug) => {
    const metadata = await resolveRouteMetadata(`/city/${slug}`);
    const html = metadata.bodyHtml ?? "";
    expect(html, `${slug}: the crawler view has no body`).not.toBe("");
    expect(html).toContain("<h1>");
    expect((html.match(/<h2>/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(html.length, `${slug}: body is too thin to be the page`).toBeGreaterThan(500);
    expect(metadata.title).not.toBe("");
  });

  it("the build-time renderer writes those bodies from the same copy file", () => {
    const script = readFileSync(join(process.cwd(), "scripts/prerender.mjs"), "utf8");
    for (const slug of BESPOKE) {
      expect(script, `scripts/prerender.mjs lost the body for ${slug}`).toContain(
        `renderCityBody(CITY_COPY["${slug}"].ar)`,
      );
    }
  });
});

describe("one title and one description for the bespoke city pages", () => {
  it.each(BESPOKE)("/city/%s takes both from the copy file, in both renderers", async (slug) => {
    const block = CITY_PAGE_COPY[slug].ar;
    const metadata = await resolveRouteMetadata(`/city/${slug}`);
    // The client page sets `copyBlock.title` and lets useSEO append the brand,
    // so this is the string a browser shows. The crawler must show the same one.
    expect(metadata.title).toBe(`${block.title} | ALTUSplace`);
    expect(metadata.description).toBe(block.intro);

    const script = readFileSync(join(process.cwd(), "scripts/prerender.mjs"), "utf8");
    expect(script).toContain(`CITY_COPY["${slug}"].ar.title`);
    expect(script).toContain(`CITY_COPY["${slug}"].ar.intro`);
  });

  it("keeps no second hand-written title in the runtime renderer", () => {
    const source = readFileSync(join(process.cwd(), "server/_core/prerender.ts"), "utf8");
    expect(source).not.toContain("كراء السيارات في مراكش | ALTUSplace");
    expect(source).not.toContain("كراء السيارات في مطار محمد الخامس | ALTUSplace");
  });
});
