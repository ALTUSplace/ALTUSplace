import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Nothing on this site was indexable, and the cause was a header nobody saw.
 *
 * `vercel.json` marks `/api/*` with `X-Robots-Tag: noindex`. `middleware.ts`
 * routes a crawler to `/api/prerender` and used to forward that header back, so
 * every page answered a crawler with `noindex` in the header and `index, follow`
 * in the body. The most restrictive rule wins, so Google saw noindex on all of
 * it — 54 URLs discovered, 0 indexed — while a browser, which never receives the
 * header, saw nothing wrong.
 *
 * Two properties, both read from the files rather than from a deployment:
 * the header rule must not apply to the prerender endpoint, and the middleware
 * must not copy the prerenderer's header through.
 */
const root = resolve(__dirname, "..");
const vercelConfig = JSON.parse(readFileSync(resolve(root, "vercel.json"), "utf8")) as {
  headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};
const middleware = readFileSync(resolve(root, "middleware.ts"), "utf8");

/** The header rules that set X-Robots-Tag, as anchored regular expressions. */
function noindexSources(): string[] {
  return (vercelConfig.headers ?? [])
    .filter((rule) => rule.headers.some((header) => header.key.toLowerCase() === "x-robots-tag"))
    .map((rule) => rule.source);
}

describe("crawlers are not told to ignore the whole site", () => {
  it("has a noindex header rule at all, so this test is checking something", () => {
    expect(noindexSources().length).toBeGreaterThan(0);
  });

  it("does not apply the /api noindex rule to the prerender endpoint", () => {
    const apiRule = noindexSources().find((source) => source.startsWith("/api/"));
    expect(apiRule, "no /api/ noindex rule found").toBeTruthy();
    const asRegExp = new RegExp(`^${apiRule}$`);
    expect(asRegExp.test("/api/prerender")).toBe(false);
    expect(asRegExp.test("/api/prerender?path=/city/casablanca")).toBe(false);
  });

  it("still applies it to the rest of the API", () => {
    const apiRule = noindexSources().find((source) => source.startsWith("/api/"))!;
    const asRegExp = new RegExp(`^${apiRule}$`);
    expect(asRegExp.test("/api/listings")).toBe(true);
    expect(asRegExp.test("/api/auth/renter/login")).toBe(true);
    expect(asRegExp.test("/api/sitemap-listings.xml")).toBe(false);
  });

  it("does not forward the prerenderer's own x-robots-tag to the crawler", () => {
    expect(middleware).not.toMatch(/response\.headers\.get\(\s*["']x-robots-tag["']\s*\)/);
    // A 404 still carries the header: that status is about the URL, not the content.
    expect(middleware).toMatch(/response\.status === 404 \? "noindex" : ""/);
  });
});
