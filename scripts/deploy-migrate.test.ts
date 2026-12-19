import { describe, expect, it } from "vitest";
import { migrationStepDecision } from "./deploy-migrate.mjs";

/**
 * The build cannot migrate.
 *
 * Until 2026-12-19 `vercel.json` ran this script inside `buildCommand`. With
 * previews disabled there is no non-production build path, so every build was a
 * production build and a staged deployment could write the production schema
 * before anyone promoted it. These tests hold the door shut: only an explicit
 * `--deploy` run, which only `pnpm db:migrate:deploy` passes, may migrate.
 */
describe("deploy migration step guards", () => {
  it("never migrates as a side effect of a build", () => {
    const decision = migrationStepDecision({
      VERCEL_ENV: "production",
      MIGRATION_DATABASE_URL: "postgres://u:p@h:5432/db",
    });
    expect(decision.run).toBe(false);
    expect(decision.reason).toContain("not a deliberate run");
    expect(decision.reason).toContain("pnpm db:migrate:deploy");
  });

  it("never migrates on a preview build either", () => {
    const decision = migrationStepDecision({
      VERCEL_ENV: "preview",
      MIGRATION_DATABASE_URL: "postgres://u:p@h:5432/db",
    });
    expect(decision.run).toBe(false);
  });

  it("refuses a deliberate run without a migration URL", () => {
    const decision = migrationStepDecision({ VERCEL_ENV: "production" }, { deliberate: true });
    expect(decision.run).toBe(false);
    expect(decision.reason).toContain("MIGRATION_DATABASE_URL is not set");
    expect(decision.reason).toContain("session-pooler");
  });

  it("runs when it is asked for by name with a migration URL", () => {
    const decision = migrationStepDecision(
      { VERCEL_ENV: "production", MIGRATION_DATABASE_URL: "postgres://u:p@h:5432/db" },
      { deliberate: true },
    );
    expect(decision).toEqual({ run: true, reason: "deliberate run with MIGRATION_DATABASE_URL set" });
  });
});
