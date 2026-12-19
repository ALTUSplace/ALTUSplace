import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveRouteMetadata } from "./_core/prerender";
import { CITY_PAGE_COPY } from "../client/src/data/cityPageCopy";
import { formatTitle } from "../client/src/lib/seo";
// @ts-expect-error - plain .mjs build script, no types
import { PRERENDER_ROUTES, buildRouteShell } from "../scripts/prerender.mjs";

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
    // The authored title already carries the brand; appending it again is the
    // doubled suffix formatTitle exists to prevent.
    expect(metadata.title).toBe(block.title);
    expect(metadata.title).toContain("ALTUSplace");
    expect(metadata.description).toBe(block.description);

    const script = readFileSync(join(process.cwd(), "scripts/prerender.mjs"), "utf8");
    expect(script).toContain(`CITY_COPY["${slug}"].ar.title`);
    expect(script).toContain(`CITY_COPY["${slug}"].ar.description`);
  });

  it("keeps no second hand-written title in the runtime renderer", () => {
    const source = readFileSync(join(process.cwd(), "server/_core/prerender.ts"), "utf8");
    expect(source).not.toContain("كراء السيارات في مراكش | ALTUSplace");
    expect(source).not.toContain("كراء السيارات في مطار محمد الخامس | ALTUSplace");
  });
});

describe("the copy file carries a title and a meta description in every language", () => {
  it.each(BESPOKE)("%s has both, authored, in ar, fr and en", (slug) => {
    for (const language of ["ar", "fr", "en"] as const) {
      const block = CITY_PAGE_COPY[slug][language];
      expect(block.title, `${slug}.${language}.title`).toContain("ALTUSplace");
      expect(block.description ?? "", `${slug}.${language}.description`).not.toBe("");
      // The description is no longer the intro: the intro opens the body.
      expect(block.description).not.toBe(block.intro);
    }
  });
});

/**
 * Three renderers write this page: the client sets the title through `useSEO`,
 * the runtime prerenderer answers a crawler, and `scripts/prerender.mjs` writes
 * the static file. A title or description that differs between them is the same
 * defect as an empty body, so the check is that all three agree.
 */
// No <title> in the template: the real build strips the shell's own title
// before inserting the route head, and a title left here would just be a
// second <title> in the fixture.
const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head></head><body><div id="root"></div></body></html>`;
const unescape = (value: string) =>
  value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

describe("browser, crawler and static file agree on the title and the description", () => {
  it.each(BESPOKE)("/city/%s", async (slug) => {
    const block = CITY_PAGE_COPY[slug].ar;
    const browser = formatTitle(block.title);
    const crawler = await resolveRouteMetadata(`/city/${slug}`);

    const route = (PRERENDER_ROUTES as { path: string }[]).find((entry) => entry.path === `/city/${slug}`);
    expect(route, `${slug} has no static route`).toBeTruthy();
    const shell = buildRouteShell(TEMPLATE, route);
    const staticTitle = shell.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const staticDescription = shell.match(/<meta name="description" content="([\s\S]*?)">/)?.[1] ?? "";

    expect(crawler.title).toBe(browser);
    expect(unescape(staticTitle)).toBe(browser);
    expect(crawler.description).toBe(block.description);
    expect(unescape(staticDescription)).toBe(block.description);
  });
});
