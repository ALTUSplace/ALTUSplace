/**
 * Deployment budget guard.
 *
 * Vercel's free plan allows a fixed number of deployments per day, and every
 * push to a branch used to build a preview that spent the same allowance the
 * production deploy needs. Production deployability is the thing that matters:
 * a preview proves nothing that GitHub Actions CI does not already prove.
 *
 * `git.deploymentEnabled` with only `main` enabled makes Vercel skip every
 * non-production branch, so one merge a day costs exactly one deployment.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const vercelConfig = JSON.parse(
  readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"),
) as { git?: { deploymentEnabled?: Record<string, boolean> } };

describe("Vercel deployments are production only", () => {
  it("enables deployments for main and for no other branch", () => {
    const enabled = vercelConfig.git?.deploymentEnabled;
    expect(enabled).toBeDefined();
    expect(enabled).toEqual({ main: true });
  });
});
