/**
 * The build-time shell has to carry a body too, not only the runtime renderer.
 *
 * Measured 2026-12-23 with a plain (non-bot) user agent: /about, /contact,
 * /properties/for-rent and /search answered 200 with an empty `#root`, while a
 * Googlebot user agent got a full body from the edge middleware. The static
 * file is what any client the middleware does not prerender receives, and it is
 * the fallback when the prerender proxy is unavailable - so an empty root there
 * is a page with no words, one step away from the crawler.
 *
 * The runtime renderer (`server/_core/prerender.ts`) had bodies for all three
 * pages. `scripts/prerender.mjs` had them for none. These tests keep the two in
 * step for the pages that have been fixed.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PRERENDER_ROUTES } from "../scripts/prerender.mjs";

const WITH_BODY = ["/about", "/contact", "/properties/for-rent"];
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("the static shell carries a body for every page that has one at runtime", () => {
  it.each(WITH_BODY)("%s has a heading, sub-headings and real text", (path) => {
    const route = PRERENDER_ROUTES.find((candidate: { path: string }) => candidate.path === path);
    expect(route, `${path} is missing from PRERENDER_ROUTES`).toBeTruthy();
    const body: string = route.bodyHtml ?? "";
    expect(body, `${path}: the static shell has no body`).not.toBe("");
    expect(body).toContain("<h1>");
    expect((body.match(/<h2>/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(text(body).length, `${path}: the body is too thin to be the page`).toBeGreaterThan(200);
  });

  it("the words come from the modules the pages read, never typed into the build script", () => {
    const script = readFileSync(join(process.cwd(), "scripts", "prerender.mjs"), "utf8");
    // A literal heading in the script is the drift that emptied these pages: the
    // copy moves, the script keeps the old string. Each renderer loads a module.
    expect(script).toContain("renderPropertiesForRentBody");
    expect(script).toContain("loadClientCopyModule(\"client/src/lib/propertiesForRentCopy.ts\")");
    expect(script).toContain("POPULAR_MOROCCO_CITIES");
    // The property hub links to the property city pages, not to the car ones.
    expect(script).toContain("/properties/for-rent/${escapeHtml(slugForCity(city))}");
  });
});
