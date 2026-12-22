import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveRouteMetadata } from "./_core/prerender";
import { getTranslation } from "../shared/translations";
import { PRERENDER_ROUTES, buildRouteShell } from "../scripts/prerender.mjs";

/**
 * The front page was invisible to a crawler.
 *
 * Measured 2026-12-19 with a Googlebot user agent: `/` returned zero visible
 * characters inside `#root` while a browser rendered the whole page. The words
 * already existed in the client's three-language dictionary, but that dictionary
 * lived inside a React context module the server cannot import, so the runtime
 * renderer had nothing to write.
 *
 * The dictionary now lives in `shared/translations.ts` and both renderers write
 * the front page from it. The test is deliberately about the words a person
 * reads, not about a string appearing somewhere in a file.
 */
const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head></head><body><div id="root"></div></body></html>`;
const visible = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** The crawler-only social nav is shell furniture, not this page's copy. */
const withoutSocialNav = (html: string) => html.replace(/<nav aria-label="ALTUSplace on social platforms">[\s\S]*?<\/nav>/, "");

const CITIES = [
  "casablanca",
  "marrakech",
  "agadir",
  "rabat",
  "tangier",
  "fes",
  "berrechid",
  "deroua",
  "nouaceur",
];

describe("the home page renders for a crawler", () => {
  it("carries the hero, the ways in, the trust points and the cities", async () => {
    const metadata = await resolveRouteMetadata("/");
    const body = metadata.bodyHtml ?? "";
    expect(body, "/ has no body").not.toBe("");
    expect(body).toContain("<h1>");
    expect(body).toContain(getTranslation("ar", "heroHeadline"));
    expect(body).toContain(getTranslation("ar", "heroDescription"));
    expect((body.match(/<h2>/g) ?? []).length).toBeGreaterThanOrEqual(6);
    for (const slug of CITIES) {
      expect(body, `${slug} is missing from the home page`).toContain(`href="/city/${slug}"`);
    }
    expect(visible(body).length).toBeGreaterThan(350);
  });

  it("the static file carries the same body", async () => {
    const route = (PRERENDER_ROUTES as { path: string; bodyHtml?: string; title: string }[]).find(
      (entry) => entry.path === "/",
    );
    expect(route?.bodyHtml, "/ has no static body").toBeTruthy();
    const shell = buildRouteShell(TEMPLATE, route);
    const root = shell.slice(shell.indexOf('<div id="root">'), shell.indexOf("</body>"));
    const metadata = await resolveRouteMetadata("/");
    expect(visible(withoutSocialNav(root))).toBe(visible(metadata.bodyHtml ?? ""));
  });

  it("the dictionary lives in one file the server can import", () => {
    const context = readFileSync(join(process.cwd(), "client", "src", "contexts", "LanguageContext.tsx"), "utf8");
    // The literal must not be declared there any more: a second copy is exactly
    // how the crawler and the browser came to disagree in the first place.
    expect(context).not.toContain("const translations: Record<Language");
    expect(context).toContain('from "@shared/translations"');
  });
});
