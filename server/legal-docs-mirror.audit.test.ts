import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveRouteMetadata } from "./_core/prerender";
import { LEGAL_DOCS } from "../shared/legalDocs";
import { generate } from "../scripts/build-legal-docs.mjs";
import { PRERENDER_ROUTES, buildRouteShell } from "../scripts/prerender.mjs";

/**
 * The legal and help pages served a crawler a title and an empty body.
 *
 * Measured 2026-12-19: `/faq`, `/conditions-utilisation`,
 * `/politique-confidentialite` and `/mentions-legales` all returned zero visible
 * characters inside `#root` while the browser rendered the whole document. The
 * text lives in `legal/*.md`, which the client imports with Vite's `?raw` — a
 * server bundle cannot, so the server had nothing to write.
 *
 * `shared/legalDocs.ts` is generated from those files. These tests keep the
 * mirror honest and keep the four pages readable.
 */
const root = join(process.cwd());
const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head></head><body><div id="root"></div></body></html>`;
const visible = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** The crawler-only social nav is shell furniture, not this page's copy. */
const withoutSocialNav = (html: string) => html.replace(/<nav aria-label="ALTUSplace on social platforms">[\s\S]*?<\/nav>/, "");
const PAGES = ["/faq", "/conditions-utilisation", "/politique-confidentialite", "/mentions-legales"];

describe("the legal documents", () => {
  it("the generated mirror matches legal/*.md exactly", () => {
    const committed = readFileSync(join(root, "shared", "legalDocs.ts"), "utf8");
    expect(generate(root), "shared/legalDocs.ts is stale: run node scripts/build-legal-docs.mjs").toBe(committed);
  });

  it.each(PAGES)("%s renders its document for a crawler", async (path) => {
    const metadata = await resolveRouteMetadata(path);
    const body = metadata.bodyHtml ?? "";
    expect(body, `${path} has no body`).not.toBe("");
    expect(body).toContain("<h1>");
    expect(visible(body).length, `${path} body is too thin`).toBeGreaterThan(400);
    const route = (PRERENDER_ROUTES as { path: string; bodyHtml?: string }[]).find((entry) => entry.path === path);
    expect(route?.bodyHtml, `${path} has no static body`).toBeTruthy();
    const shell = buildRouteShell(TEMPLATE, route);
    const root = shell.slice(shell.indexOf('<div id="root">'), shell.indexOf("</body>"));
    expect(visible(withoutSocialNav(root))).toBe(visible(body));
  });

  it("carries every document in three languages", () => {
    for (const slug of Object.keys(LEGAL_DOCS)) {
      for (const language of ["ar", "fr", "en"] as const) {
        expect(LEGAL_DOCS[slug][language].length, `${slug}.${language}`).toBeGreaterThan(400);
      }
    }
  });
});
