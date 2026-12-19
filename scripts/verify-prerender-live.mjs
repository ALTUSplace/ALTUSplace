/**
 * Live smoke check for the runtime prerenderer.
 *
 * Run this against the deployment after every promote:
 *   node scripts/verify-prerender-live.mjs https://altusplace.vercel.app
 *
 * It exists because of 19 Dec: the prerenderer answered 502 for every path for a
 * day and nothing noticed. Every page that looked right was the build-time static
 * shell, and the pages that looked wrong looked like missing copy rather than a
 * dead renderer. This asks the renderer directly, the way middleware does.
 *
 * Checks, in order:
 *   1. the shell the renderer fetches is served (not a 404 from a rewrite loop);
 *   2. /api/prerender answers 200 for a page that must have a body;
 *   3. that body is not empty and is not the home page's;
 *   4. a bot request to the same page carries a body too, end to end.
 */
const base = (process.argv[2] || "https://altusplace.vercel.app").replace(/\/$/, "");
const BOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const PAGES = ["/about", "/locations", "/refunds-cancellations", "/become-agency", "/contact", "/search"];

const fail = [];
const rootOf = (html) => {
  const match = html.match(/<div id="root">([\s\S]*?)<\/div>\s*<script/i) ?? html.match(/<div id="root">([\s\S]*?)<\/div>/);
  return (match?.[1] ?? "").replace(/\s+/g, " ").trim();
};

const shell = await fetch(`${base}/`, { headers: { "user-agent": BOT } });
if (!shell.ok) fail.push(`shell ${base}/ answered ${shell.status}`);
const homeBody = rootOf(await shell.text());

const renderer = await fetch(`${base}/api/prerender?path=/about`, { headers: { "user-agent": BOT } });
if (renderer.status !== 200) {
  fail.push(`/api/prerender?path=/about answered ${renderer.status} - the prerenderer is not serving`);
} else {
  const body = rootOf(await renderer.text());
  if (body.length === 0) fail.push("/api/prerender?path=/about returned an empty root");
  if (body === homeBody) fail.push("/api/prerender?path=/about returned the home page's body");
}

for (const path of PAGES) {
  const response = await fetch(`${base}${path}`, { headers: { "user-agent": BOT } });
  const body = response.ok ? rootOf(await response.text()) : "";
  const verdict = !response.ok
    ? `HTTP ${response.status}`
    : body.length === 0
      ? "EMPTY BODY"
      : body === homeBody
        ? "HOME BODY"
        : `${body.length} chars`;
  console.log(`${path.padEnd(26)} ${verdict}`);
  if (!response.ok || body.length === 0 || body === homeBody) fail.push(`${path}: ${verdict}`);
}

if (fail.length) {
  console.error(`\n[verify-prerender-live] FAIL\n- ${fail.join("\n- ")}`);
  process.exit(1);
}
console.log("\n[verify-prerender-live] OK - the renderer answers, and every page carries its own body.");
