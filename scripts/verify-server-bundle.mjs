#!/usr/bin/env node
/**
 * The server bundle has to boot, and the build must fail if it does not.
 *
 * On 2026-12-19 every `/api/*` invocation returned FUNCTION_INVOCATION_FAILED
 * from 13:43 UTC because `dist/api-handler.mjs` threw at import time:
 * `client/src/lib/seo.ts` read `import.meta.env.VITE_SITE_URL` at module scope,
 * a server module imported it for one helper, and the Node bundle has no
 * `import.meta.env`. The HTML shells kept serving, the test suite stayed green,
 * and the site was dead for every API call and every crawler.
 *
 * Two checks, both cheap:
 *  1. the bundle contains no `import.meta.env` — the one construct Vite replaces
 *     in the browser and esbuild leaves behind for Node;
 *  2. the bundle actually imports in a plain Node process, which is what a cold
 *     start does.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const bundlePath = resolve(process.cwd(), "dist", "api-handler.mjs");
const failures = [];

let source = "";
try {
  source = readFileSync(bundlePath, "utf8");
} catch {
  failures.push(`${bundlePath} does not exist; run the esbuild step first`);
}

if (source.includes("import.meta.env")) {
  failures.push(
    "the bundle reads `import.meta.env`, which does not exist in Node: a client module that " +
      "reads the Vite environment is being imported from server code",
  );
}

if (!failures.length) {
  const probe = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `await import(${JSON.stringify(pathToFileURL(bundlePath).href)}); process.exit(0);`],
    { encoding: "utf8", timeout: 60000 },
  );
  if (probe.status !== 0) {
    const detail = (probe.stderr || probe.stdout || "").trim().split("\n").slice(0, 12).join("\n");
    failures.push(`importing the bundle threw at module load:\n${detail}`);
  }
}

if (failures.length) {
  console.error("server bundle verification failed:");
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}

console.log("server bundle: no import.meta.env, and it imports in plain Node");
