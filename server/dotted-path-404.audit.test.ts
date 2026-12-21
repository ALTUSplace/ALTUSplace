import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { classifySpaPath } from "../shared/routes/spaPaths";

/**
 * Unknown addresses that contain a dot answered 200 with the app shell.
 *
 * Measured 2026-12-19: `/definitely-not-a-page-xyz` returned 404, but
 * `/indexnow.txt` came back as `text/html` with
 * `content-disposition: inline; filename="index.html"`, and
 * `/.well-known/indexnow` the same. The middleware matcher skipped every path
 * containing a dot, so those fell through to vercel.json's `"/(.*)"` rewrite to
 * `/index.html`. Google reads a 200 shell on a page that does not exist as a
 * soft 404, and a site full of them loses trust.
 *
 * The matcher now skips only real files. This test compiles the matcher out of
 * `middleware.ts` and checks both sides of that line: what must still be served,
 * and what must now be answered with a 404.
 */
const root = join(process.cwd());
const source = readFileSync(join(root, "middleware.ts"), "utf8");

function matcherPattern(): RegExp {
  const raw = source.match(/matcher:\s*\n?\s*"((?:[^"\\]|\\.)*)"/)?.[1];
  expect(raw, "middleware.ts has no matcher").toBeTruthy();
  // The matcher is a plain regex source held in a JavaScript string, so the only
  // escape in it is the doubled backslash; undoing that pair is what the runtime
  // does when it compiles the pattern.
  return new RegExp(`^${(raw ?? "").replace(/\\\\/g, "\\")}$`);
}

describe("the middleware matcher", () => {
  const pattern = matcherPattern();

  it.each([
    "/",
    "/search",
    "/city/tangier",
    "/blog/conditions-location-voiture-maroc",
    "/route/casablanca-marrakech",
    "/definitely-not-a-page-xyz",
  ])("keeps %s in the middleware, so it can be classified", (path) => {
    expect(pattern.test(path)).toBe(true);
  });

  it.each([
    "/indexnow.txt",
    "/.well-known/indexnow",
    "/nope.html",
    "/does/not/exist.v2",
    "/missing.json",
  ])("now sends the unknown dotted address %s through the 404 path", (path) => {
    expect(pattern.test(path)).toBe(true);
    expect(classifySpaPath(path)).toBe("unknown");
  });

  it.each([
    "/assets/index-abc123.js",
    "/images/og-default.png",
    "/car-photos/1/photo.webp",
    "/fonts/inter.woff2",
    "/favicon.ico",
    "/robots.txt",
    "/sitemap.xml",
    "/sitemap-cities.xml",
    "/sitemap-static.xml",
    "/manifest.json",
    "/google5d1b164776dbda2d.html",
    "/0123456789abcdef0123456789abcdef.txt",
  ])("still serves the real file %s", (path) => {
    expect(pattern.test(path)).toBe(false);
  });
});
