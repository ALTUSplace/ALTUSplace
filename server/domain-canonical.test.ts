/**
 * One origin, declared once.
 *
 * The owner decided on 2026-12-15 that there is no `.ma` domain: the site
 * answers on `https://altusplace.vercel.app` until he buys a `.com`. Every
 * canonical, `og:url`, `og:image`, sitemap entry and JSON-LD URL must therefore
 * come from `SITE_URL` in `client/src/lib/seo.ts` or from `VITE_SITE_URL` at
 * build time. A second hardcoded origin anywhere is how a site ends up
 * canonicalising to a host that does not resolve, which is exactly what
 * `altusplace.ma` did for weeks.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "node_modules" || entry === "dist") continue;
      walk(full, out);
    } else if (/\.(ts|tsx|mjs|js|json|html)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const ORIGIN = "https://altusplace.vercel.app";
// The dead domain as a host. A substring match also caught a social handle
// ("@altusplace.ma" on TikTok), which is a name, not an origin this site serves.
const DEAD_DOMAIN = /(?:^|[^\w@.-])altusplace\.ma(?:[:/]|["'\s]|$)/;

describe("the site has exactly one origin", () => {
  it("keeps the origin literal in client/src only in seo.ts", () => {
    const offenders = walk(resolve(root, "client/src"))
      .filter((file) => readFileSync(file, "utf8").includes(ORIGIN))
      .map((file) => file.replace(`${root}/`, ""));
    expect(offenders).toEqual(["client/src/lib/seo.ts"]);
  });

  it("names no dead .ma host in shipped code", () => {
    const shipped = [
      ...walk(resolve(root, "client/src")),
      ...walk(resolve(root, "server")),
      ...walk(resolve(root, "shared")),
      resolve(root, "vercel.json"),
    ].filter((file) => !file.endsWith(".test.ts"));
    const offenders = shipped
      .filter((file) => DEAD_DOMAIN.test(readFileSync(file, "utf8")))
      .map((file) => file.replace(`${root}/`, ""));
    expect(offenders).toEqual([]);
  });

  it("writes no redirect for a host that does not resolve", () => {
    const config = JSON.parse(read("vercel.json")) as {
      redirects?: Array<{ has?: Array<{ value?: string }>; destination?: string }>;
    };
    const hosts = (config.redirects ?? []).flatMap((rule) =>
      (rule.has ?? []).map((condition) => condition.value ?? ""),
    );
    expect(hosts.some((host) => host.includes(DEAD_DOMAIN))).toBe(false);
  });

  it("falls back to the live origin when VITE_SITE_URL is unset", () => {
    const seo = read("client/src/lib/seo.ts");
    expect(seo).toContain(`"${ORIGIN}"`);
    const sitemapScript = read("scripts/sitemap.mjs");
    expect(sitemapScript).toContain(ORIGIN);
  });
});
