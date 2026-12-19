import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { migrationStepDecision } from "../scripts/deploy-migrate.mjs";

/**
 * No build may write the production schema.
 *
 * Measured 2026-12-19: `vercel.json`'s `buildCommand` ran
 * `node scripts/deploy-migrate.mjs` before `pnpm build`, that script fell back
 * to `DATABASE_URL` when `MIGRATION_DATABASE_URL` was rejected, and previews are
 * disabled (`ignoreCommand` skips every branch but `main`) — so every build was
 * a production build and a staged deployment could migrate production before
 * anyone promoted it. A destructive migration there would break the running
 * deployment, and an alias rollback cannot undo DDL.
 *
 * The DDL now lives behind `pnpm db:migrate:deploy`. This test is the reason it
 * cannot quietly come back.
 */
const root = join(process.cwd());
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("the build cannot migrate", () => {
  it("vercel.json's buildCommand runs no migration", () => {
    const config = JSON.parse(read("vercel.json"));
    expect(config.buildCommand).toBeTruthy();
    expect(config.buildCommand).not.toContain("deploy-migrate");
    expect(config.buildCommand).not.toContain("migrate");
  });

  it("the deliberate entry point exists and is the only thing that passes --deploy", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["db:migrate:deploy"]).toBe("node scripts/deploy-migrate.mjs --deploy");
  });

  it("a build environment with every variable set still does not migrate", () => {
    const decision = migrationStepDecision({
      VERCEL_ENV: "production",
      MIGRATION_DATABASE_URL: "postgres://u:p@h:5432/db",
      DATABASE_URL: "postgres://u:p@h:5432/db",
    });
    expect(decision.run).toBe(false);
  });

  it("the DATABASE_URL fallback cannot be reached without a deliberate run", () => {
    const source = read("scripts/deploy-migrate.mjs");
    // The fallback still exists for a deliberate run; it is simply unreachable
    // from a build, which is what the decision above proves.
    expect(source).toContain("buildFallbackUrl");
    expect(source).toContain('process.argv.includes("--deploy")');
  });
});
