/**
 * Deterministic build-time sitemap generator.
 *
 * Writes two static sub-sitemaps
 * (`sitemap-static.xml`, `sitemap-cities.xml`) into `client/public`, copied to
 * `dist/public` by Vite. Dynamic listings/companies sub-sitemaps and the
 * index itself (`/sitemap.xml`) are served at runtime by `server/_core/sitemap.ts`,
 * because only the database knows whether a child has anything in it.
 *
 * Deterministic: a fixed route list in a fixed order, and one committed content
 * date per URL (`shared/sitemapLastmod.ts`) instead of a build timestamp, so the
 * output is byte-stable across runs and a `lastmod` only moves when a page's own
 * copy moved. No database connection is required — the static and cities
 * sub-sitemaps are pure, so the build can never fail on an unreachable DB.
 *
 * `node scripts/sitemap.mjs --refresh-lastmod` recomputes those dates from git
 * and rewrites `shared/sitemapLastmod.ts`. Run it when a page's content changes;
 * `server/sitemap-lastmod.audit.test.ts` fails until you do.
 *
 * Runs from `pnpm build` before `vite build`.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  buildStaticSitemap,
  buildCitiesSitemap,
  buildRobotsTxt,
  CITY_SITEMAP_SLUGS,
} from "../shared/sitemap.ts";
import { SITEMAP_LASTMOD } from "../shared/sitemapLastmod.ts";

const ROOT = resolve(import.meta.dirname, "..");
const PUBLIC_DIR = resolve(ROOT, "client", "public");

// One list, in shared/sitemap.ts, checked against the city copy by a test.
const CITY_SLUGS = CITY_SITEMAP_SLUGS;

function readEnvFile(name) {
  try {
    return readFileSync(resolve(ROOT, name), "utf8");
  } catch {
    return "";
  }
}

function resolveSiteUrl() {
  if (process.env.VITE_SITE_URL) return process.env.VITE_SITE_URL.replace(/\/+$/, "");
  const combined = [".env", ".env.local", ".env.production.local"].map(readEnvFile).join("\n");
  const match = combined.match(/^VITE_SITE_URL=(.*)$/m);
  const raw = match ? match[1].trim().replace(/^["']|["']$/g, "") : "https://altusplace.vercel.app";
  return raw.replace(/\/+$/, "") || "https://altusplace.vercel.app";
}

/**
 * The newest commit date among a page's content files.
 *
 * `%cs` is the committer date in `YYYY-MM-DD`, which is what `lastmod` wants.
 * A source that git has never seen (a new file, an uncommitted page) throws
 * rather than silently producing an empty date.
 */
function gitDateFor(sources) {
  let newest = "";
  for (const source of sources) {
    const date = execFileSync("git", ["log", "-1", "--format=%cs", "--", source], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim();
    if (!date) throw new Error(`no git history for ${source}: commit it before refreshing lastmod`);
    if (date > newest) newest = date;
  }
  return newest;
}

/** sha256 over the sources' contents, so a content edit is visible without git. */
function hashFor(sources) {
  const hash = createHash("sha256");
  for (const source of sources) {
    hash.update(`--- ${source}\n`);
    hash.update(readFileSync(resolve(ROOT, source)));
    hash.update("\n");
  }
  return hash.digest("hex").slice(0, 16);
}

/**
 * Recompute every date and hash in `shared/sitemapLastmod.ts`, leaving its
 * header and its `sources` lists exactly as they are.
 */
function refreshLastmod() {
  const file = resolve(ROOT, "shared", "sitemapLastmod.ts");
  const source = readFileSync(file, "utf8");
  let updated = 0;
  const next = source.replace(
    /^(  "(?:[^"\\]|\\.)*": \{ sources: \[[^\]]*\], date: ")[^"]*(", hash: ")[^"]*(" \},)$/gm,
    (line, head, middle, tail) => {
      const path = head.slice(head.indexOf('"') + 1, head.indexOf('":'));
      const entry = SITEMAP_LASTMOD[path];
      if (!entry) throw new Error(`unreadable entry for ${path}`);
      updated += 1;
      return `${head}${gitDateFor(entry.sources)}${middle}${hashFor(entry.sources)}${tail}`;
    },
  );
  if (updated !== Object.keys(SITEMAP_LASTMOD).length) {
    throw new Error(`refreshed ${updated} entries but the map has ${Object.keys(SITEMAP_LASTMOD).length}`);
  }
  writeFileSync(file, next, "utf8");
  console.log(`[sitemap] refreshed lastmod for ${updated} pages`);
}

function main() {
  const siteUrl = resolveSiteUrl();
  mkdirSync(PUBLIC_DIR, { recursive: true });
  writeFileSync(resolve(PUBLIC_DIR, "sitemap-static.xml"), buildStaticSitemap(siteUrl), "utf8");
  writeFileSync(resolve(PUBLIC_DIR, "sitemap-cities.xml"), buildCitiesSitemap(siteUrl, CITY_SLUGS), "utf8");
  // robots.txt is generated, not tracked: its Sitemap line must name the same
  // origin as the index it points at, or crawlers are sent to a dead host.
  writeFileSync(resolve(PUBLIC_DIR, "robots.txt"), buildRobotsTxt(siteUrl), "utf8");
  console.log(`[sitemap] wrote sitemap index + sub-sitemaps + robots.txt for ${siteUrl}`);
}

// Only generate when invoked as a script. Importing this module (from a test,
// say) must not write a file as a side effect.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.includes("--refresh-lastmod")) refreshLastmod();
    else main();
  } catch (error) {
    console.error(`[sitemap] ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}
