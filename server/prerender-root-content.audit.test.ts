import { describe, expect, it } from "vitest";
import { applyPrerenderMetadata } from "./_core/prerender";

/**
 * A page with no body of its own must not inherit the home page's.
 *
 * Measured on the live site 2026-12-19, after the home body shipped: `/about`
 * returned 450 visible characters — the home page's text — because the template
 * (`dist/public/index.html`) now carries the home body inside `#root` and the
 * renderer only replaced a root that was *empty*.
 *
 * These tests use a template that already has content in `#root`, which is what
 * the build produces now.
 */
const TEMPLATE_WITH_BODY = `<!doctype html><html lang="ar" dir="rtl"><head><title>home</title></head><body><div id="root"><article><h1>HOME BODY</h1></article></div><script type="module" src="/assets/index.js"></script></body></html>`;

const metadata = (bodyHtml?: string) =>
  ({
    title: "T",
    description: "D",
    image: "/images/og-default.png",
    type: "website",
    robots: "index, follow",
    canonical: "https://altusplace.vercel.app/x",
    bodyHtml,
  }) as Parameters<typeof applyPrerenderMetadata>[1];

describe("the prerendered #root carries only this page's body", () => {
  it("empties the root when the page has no body", () => {
    const html = applyPrerenderMetadata(TEMPLATE_WITH_BODY, metadata());
    expect(html).not.toContain("HOME BODY");
    expect(html).toContain('<div id="root"><nav aria-label="خريطة الموقع">');
    expect(html).toContain('<script type="module"');
  });

  it("replaces the root with the page's own body, followed by the site links", () => {
    const html = applyPrerenderMetadata(TEMPLATE_WITH_BODY, metadata("<article><h1>ABOUT</h1></article>"));
    expect(html).not.toContain("HOME BODY");
    // The body is this page's, and the site-wide link block follows it. The block
    // is deliberate: without it a crawler saw almost no internal links. It sits
    // inside #root so React replaces it on hydration instead of stacking a second
    // footer under the app's own.
    expect(html).toContain('<div id="root"><article><h1>ABOUT</h1></article><nav aria-label="خريطة الموقع">');
    expect(html).toContain('<script type="module"');
  });

  it("keeps working on an empty template", () => {
    const empty = `<!doctype html><html><head></head><body><div id="root"></div><script src="/a.js"></script></body></html>`;
    expect(applyPrerenderMetadata(empty, metadata("<h1>X</h1>"))).toContain('<div id="root"><h1>X</h1>');
    const noBody = applyPrerenderMetadata(empty, metadata());
    expect(noBody).toContain('<div id="root"><nav aria-label="خريطة الموقع">');
    expect(noBody).not.toContain("<h1>X</h1>");
  });
});
