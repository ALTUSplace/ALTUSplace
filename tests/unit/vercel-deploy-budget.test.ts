/**
 * Production deploy guard.
 *
 * `git.deploymentEnabled` was added here to stop preview builds spending the
 * free-plan allowance. It silenced the production deploy instead: after it
 * landed, two merges to main (11:13 and 11:19 UTC on 2026-12-15) produced no
 * deployment at all, while branch pushes still built previews. The switch
 * depends on the project's production branch name matching the key exactly, and
 * that mapping cannot be read without Vercel dashboard access.
 *
 * So the repo must not carry it. Preview spending is a dashboard concern
 * (Ignored Build Step), and a silent production outage is far worse than a
 * spent allowance.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const vercelConfig = JSON.parse(
  readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"),
) as { git?: { deploymentEnabled?: Record<string, boolean> } };

describe("vercel.json does not disable deployments by branch", () => {
  it("carries no git.deploymentEnabled switch", () => {
    expect(vercelConfig.git?.deploymentEnabled).toBeUndefined();
  });
});
