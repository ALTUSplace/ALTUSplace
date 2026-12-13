// Covers the guard rules of the deploy-time migration step (#10). The step
// itself shells out to migrate.mjs, which needs a real database, so what is
// tested here is the decision about WHEN it may run -- the part that, if wrong,
// applies an unmerged branch's migrations to production or silently never
// migrates at all.
import { describe, expect, it } from "vitest";
import { migrationStepDecision } from "./deploy-migrate.mjs";

describe("deploy migration step guards", () => {
  it("does nothing outside a Vercel build", () => {
    const decision = migrationStepDecision({ MIGRATION_DATABASE_URL: "postgres://u:p@h:5432/db" });
    expect(decision.run).toBe(false);
    expect(decision.reason).toContain("not a Vercel build");
  });

  it("refuses to migrate from a preview deployment, which shares the production database", () => {
    const decision = migrationStepDecision({
      VERCEL_ENV: "preview",
      MIGRATION_DATABASE_URL: "postgres://u:p@h:5432/db",
    });
    expect(decision.run).toBe(false);
    expect(decision.reason).toContain("only production builds may migrate");
  });

  it("skips a production build when no migration URL is provisioned, and says so", () => {
    // Skipping rather than failing is deliberate: failing here would take the
    // site down for a configuration that does not exist yet.
    const decision = migrationStepDecision({ VERCEL_ENV: "production" });
    expect(decision.run).toBe(false);
    expect(decision.reason).toContain("MIGRATION_DATABASE_URL is not set");
    expect(decision.reason).toContain("session-pooler");
  });

  it("runs on a production build with a migration URL", () => {
    const decision = migrationStepDecision({
      VERCEL_ENV: "production",
      MIGRATION_DATABASE_URL: "postgres://u:p@h:5432/db",
    });
    expect(decision).toEqual({ run: true, reason: "production build with MIGRATION_DATABASE_URL set" });
  });
});
