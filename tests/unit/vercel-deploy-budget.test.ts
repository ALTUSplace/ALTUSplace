/**
 * Deployment budget guard.
 *
 * Two things are true at once here.
 *
 * `git.deploymentEnabled` was tried first, to stop preview builds spending the
 * free-plan allowance. It silenced the production deploy instead: after it
 * landed, two merges to main (11:13 and 11:19 UTC on 2026-12-15) produced no
 * deployment at all, while branch pushes still built previews. The switch
 * depends on the project's production branch name matching the key exactly, and
 * that mapping cannot be read without Vercel dashboard access. So the repo must
 * not carry it.
 *
 * `ignoreCommand` does the same job from inside the build, without that
 * mapping: it reads VERCEL_GIT_COMMIT_REF and cancels the build for every
 * branch except main. Exit 0 cancels, exit 1 continues. It is a supported
 * top-level key in the published schema at openapi.vercel.sh/vercel.json.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const vercelConfig = JSON.parse(
  readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"),
) as {
  git?: { deploymentEnabled?: Record<string, boolean> };
  ignoreCommand?: string;
};

describe("Vercel deployments are production only", () => {
  it("carries no git.deploymentEnabled switch", () => {
    expect(vercelConfig.git?.deploymentEnabled).toBeUndefined();
  });

  it("skips every branch except main with ignoreCommand", () => {
    const command = vercelConfig.ignoreCommand;
    expect(command).toBeDefined();
    expect(command).toContain("VERCEL_GIT_COMMIT_REF");
    expect(command).toContain("main");
    // exit 0 cancels the build, exit 1 continues it
    expect(command).toContain("exit 0");
    expect(command).toContain("exit 1");
  });
});
