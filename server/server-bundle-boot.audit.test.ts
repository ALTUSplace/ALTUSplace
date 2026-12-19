import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_TITLE, formatTitle } from "../shared/pageTitle";

/**
 * Every `/api/*` invocation returned FUNCTION_INVOCATION_FAILED in production
 * on 2026-12-19 from 13:43 UTC: the server bundle threw on import, before any
 * request was handled.
 *
 * Cause: `server/_core/prerender.ts` imported `formatTitle` from
 * `client/src/lib/seo`, and that module reads `import.meta.env.VITE_SITE_URL` at
 * module scope. `import.meta.env` exists under Vite; in the Node bundle built
 * by esbuild it is undefined, so `import.meta.env.VITE_SITE_URL` threw
 * `TypeError: Cannot read properties of undefined (reading 'VITE_SITE_URL')`.
 * The HTML shells kept serving, which is why the site looked alive while every
 * API call, the crawler prerenderer and the sitemaps were all down.
 *
 * The title rule now lives in `shared/pageTitle.ts`, which imports nothing and
 * touches no environment. These tests keep the server out of the browser module
 * and keep the rule itself honest.
 */
const root = join(process.cwd());

function serverSources(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) serverSources(path, found);
    else if (path.endsWith(".ts") && !path.endsWith(".test.ts")) found.push(path);
  }
  return found;
}

describe("the server bundle boots", () => {
  it("no server file imports the browser SEO module", () => {
    const offenders = serverSources(join(root, "server")).filter((file) =>
      /from\s+["'][^"']*client\/src\/lib\/seo["']/.test(readFileSync(file, "utf8")),
    );
    expect(offenders, "client/src/lib/seo reads import.meta.env at import time").toEqual([]);
  });

  it.each(["shared/pageTitle.ts", "shared/blogCopy.ts"])("%s is import-free and reads no environment", (file) => {
    // Comments describe the rule and are allowed to name the thing they forbid.
    const source = readFileSync(join(root, file), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toContain("import.meta");
    expect(source).not.toContain("process.env");
  });

  it("the build refuses a bundle that reads the Vite environment", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    expect(pkg.scripts.build).toContain("node scripts/verify-server-bundle.mjs");
    const verifier = readFileSync(join(root, "scripts", "verify-server-bundle.mjs"), "utf8");
    expect(verifier).toContain("import.meta.env");
    expect(verifier).toContain("spawnSync");
  });

  it("the prerenderer takes the rule from the shared module", () => {
    const source = readFileSync(join(root, "server", "_core", "prerender.ts"), "utf8");
    expect(source).toContain('from "../../shared/pageTitle"');
  });

  it("appends the brand once and collapses a doubled suffix", () => {
    expect(formatTitle("Blog")).toBe("Blog | ALTUSplace");
    expect(formatTitle("Blog | ALTUSplace")).toBe("Blog | ALTUSplace");
    expect(formatTitle("Blog | ALTUSplace | ALTUSplace")).toBe("Blog | ALTUSplace");
    expect(formatTitle("  ")).toBe(DEFAULT_TITLE);
  });
});
