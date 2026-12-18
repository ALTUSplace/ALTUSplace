#!/usr/bin/env node
/**
 * Fetch every URL a live sitemap advertises and fail on any non-200.
 *
 * A sitemap full of 404s is worse than an empty one: Google reads it as a
 * quality signal against the whole site. The unit tests can only check the shape
 * and the domain, because they must not depend on the network; this script is
 * the part that needs the network, so it runs against production (or a preview)
 * on demand:
 *
 *   node scripts/check-sitemap-urls.mjs
 *   node scripts/check-sitemap-urls.mjs https://altusplace.vercel.app 20
 *
 * Exit code 1 when any URL fails, with the list of what failed.
 */
const origin = (process.argv[2] || process.env.SITEMAP_ORIGIN || "https://altusplace.vercel.app").replace(/\/+$/, "");
const concurrency = Number(process.argv[3] || 8);
const TIMEOUT_MS = 20_000;

async function fetchText(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { "user-agent": "ALTUSplace sitemap check" } });
    return { status: response.status, text: await response.text(), type: response.headers.get("content-type") || "" };
  } finally {
    clearTimeout(timer);
  }
}

function locsOf(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
}

async function collect(url, seen = new Set()) {
  if (seen.has(url)) return [];
  seen.add(url);
  const { status, text } = await fetchText(url);
  if (status !== 200) throw new Error(`sitemap ${url} answered ${status}`);
  if (/<sitemapindex/.test(text)) {
    const children = locsOf(text);
    const nested = [];
    for (const child of children) nested.push(...(await collect(child, seen)));
    return nested;
  }
  return locsOf(text);
}

const failures = [];
const urls = await collect(`${origin}/sitemap.xml`);
console.log(`${urls.length} URLs advertised by ${origin}/sitemap.xml`);

let index = 0;
async function worker() {
  while (index < urls.length) {
    const url = urls[index++];
    try {
      const { status, type } = await fetchText(url);
      if (status !== 200) failures.push(`${url} -> ${status}`);
      else if (!/text\/html/.test(type)) failures.push(`${url} -> 200 but content-type ${type}`);
    } catch (error) {
      failures.push(`${url} -> ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));

if (failures.length > 0) {
  console.error(`\n${failures.length} of ${urls.length} sitemap URLs failed:`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`all ${urls.length} URLs answered 200`);
