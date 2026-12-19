import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Guard: the prerenderer's template URL must be one the deployment serves.
 *
 * On 18 Dec `vercel.json` gained a catch-all rewrite `/(.*)` -> `/index.html`.
 * The prerenderer fetched `${origin}/index.html` for its template, so that
 * request matched the catch-all and rewrote to itself; Vercel refused the loop
 * with a 404, the fetch threw, and `/api/prerender` answered 502 for every path
 * in production. Middleware degraded every one of those to the plain SPA shell,
 * so the site looked fine and every page that seemed right was the build-time
 * static shell. It stayed that way for a day.
 *
 * Two assertions, both cheap and both exact:
 *   1. the catch-all rewrite does not match its own destination (no self-loop);
 *   2. the template the prerenderer fetches is the site root, not a `.html` path.
 */
const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

type Rewrite = { source: string; destination: string };

const rewrites = (): Rewrite[] => JSON.parse(read("vercel.json")).rewrites ?? [];

describe("prerender template url", () => {
  it("excludes /index.html from the catch-all so the file stays addressable", () => {
    const catchAll = rewrites().find((rule) => rule.destination === "/index.html");
    expect(catchAll, "no rewrite points at /index.html").toBeTruthy();
    expect(new RegExp(`^${catchAll!.source}$`).test("/index.html")).toBe(false);
    expect(new RegExp(`^${catchAll!.source}$`).test("/locations")).toBe(true);
  });

  it("fetches the site root for the template, not an .html path", () => {
    const app = read("server/_core/app.ts");
    expect(app).toContain("const shellUrl = `${prerenderFetchOrigin(req)}/`");
    expect(app).not.toContain("${prerenderFetchOrigin(req)}/index.html");
  });

  it("has a built shell to fetch", () => {
    // The build writes it. Skipped when there is no build in this checkout, so
    // the test is meaningful in a build tree and honest outside one rather than
    // failing for the wrong reason.
    const publicDir = resolve(root, "dist/public");
    if (!existsSync(publicDir)) return;
    expect(existsSync(resolve(publicDir, "index.html"))).toBe(true);
  });
});
