import { describe, expect, it } from "vitest";
import { resolveRouteMetadata } from "./_core/prerender";
import { PRERENDER_ROUTES, buildRouteShell } from "../scripts/prerender.mjs";

/**
 * The partner pages served a crawler nothing.
 *
 * Measured 2026-12-19: `/become-partner`, `/become-partner/car-rental` and
 * `/become-partner/real-estate` returned zero visible characters inside `#root`,
 * and the last two had no static file at all. Their copy already lived in
 * `client/src/lib/partnerWithUsCopy.ts` and `partnerApplyCopy.ts` — import-free
 * modules — so both renderers can read exactly what the page reads.
 */
const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head></head><body><div id="root"></div></body></html>`;
const visible = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** The crawler-only social nav is shell furniture, not this page's copy. */
const withoutSocialNav = (html: string) => html.replace(/<nav aria-label="ALTUSplace on social platforms">[\s\S]*?<\/nav>/, "");

const PAGES = [
  { path: "/become-partner", min: 800 },
  { path: "/become-partner/car-rental", min: 300 },
  { path: "/become-partner/real-estate", min: 300 },
];

describe("the partner pages render for a crawler", () => {
  it.each(PAGES)("$path carries its copy", async ({ path, min }) => {
    const metadata = await resolveRouteMetadata(path);
    const body = metadata.bodyHtml ?? "";
    expect(body, `${path} has no body`).not.toBe("");
    expect(body).toContain("<h1>");
    expect(visible(body).length, `${path} body is too thin`).toBeGreaterThan(min);
    // The title the page already had must survive: the body is the only new thing.
    expect(metadata.title).not.toBe("كراء السيارات والعقارات في المغرب | ALTUSplace");
  });

  it.each(PAGES)("$path has a static file with the same body", async ({ path }) => {
    const route = (PRERENDER_ROUTES as { path: string; bodyHtml?: string }[]).find((entry) => entry.path === path);
    expect(route, `${path} has no static route`).toBeTruthy();
    expect(route?.bodyHtml, `${path} has no static body`).toBeTruthy();
    const shell = buildRouteShell(TEMPLATE, route);
    const root = shell.slice(shell.indexOf('<div id="root">'), shell.indexOf("</body>"));
    const metadata = await resolveRouteMetadata(path);
    expect(visible(withoutSocialNav(root))).toBe(visible(metadata.bodyHtml ?? ""));
  });
});
