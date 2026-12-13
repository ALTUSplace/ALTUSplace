// Deploy-time migration step (#10, item 4).
//
// `vercel.json` used to build with `pnpm install && pnpm build` and never run a
// migration, so a migration could be committed, journaled, and sit unapplied in
// production forever -- which is exactly what happened with 0020, and how the
// reviews columns came to be missing while the application queried them.
//
// This script is the deploy hook. It is deliberately conservative, because a
// deploy hook that fires at the wrong moment is worse than none at all:
//
//  1. It only runs for a Vercel *production* build. Preview deployments share
//     the production database, so a preview build applying an unmerged branch's
//     migrations would mutate production from a pull request.
//  2. It only runs when MIGRATION_DATABASE_URL is set. That URL must be a
//     session-pooler (port 5432) or direct connection: scripts/migrate.mjs
//     refuses the transaction pooler on 6543, because the advisory lock it
//     relies on does not survive a transaction boundary.
//  3. Without the URL it skips with a loud warning and exits 0. Failing the
//     build instead would take the site down for a configuration that has not
//     been provisioned yet; the warning keeps the gap visible in every deploy
//     log rather than hiding it.
//  4. When it does run and fails, the build fails. A deploy that would serve
//     code against a schema it cannot read should not go out.
//
// Sequencing, stated plainly: migrations run BEFORE the build, so schema changes
// land before the new code serves traffic. That ordering is only safe while
// migrations are additive (expand/contract). A destructive migration in the same
// release as the code that stops using the old shape would break the running
// deployment for the length of the build. That is a deliberate architectural
// decision, not something this script can enforce, so it is recorded here and in
// the issue rather than silently assumed.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

/**
 * Pure decision function, so the guard rules can be tested without a deploy.
 * `env` is the process environment.
 */
export function migrationStepDecision(env = {}) {
  const vercelEnv = env.VERCEL_ENV ?? null;

  // Not a Vercel build at all (local, CI): do nothing. `pnpm db:migrate` is the
  // explicit entry point for those, and running DDL as a side effect of a build
  // would be a surprise.
  if (vercelEnv === null) {
    return { run: false, reason: "not a Vercel build (VERCEL_ENV unset)" };
  }
  if (vercelEnv !== "production") {
    return { run: false, reason: `VERCEL_ENV=${vercelEnv}, and only production builds may migrate` };
  }
  if (!env.MIGRATION_DATABASE_URL) {
    return {
      run: false,
      reason:
        "MIGRATION_DATABASE_URL is not set, so no migration was applied. Provision a " +
        "session-pooler (5432) or direct connection string in the Vercel project's " +
        "production environment to activate this step.",
    };
  }
  return { run: true, reason: "production build with MIGRATION_DATABASE_URL set" };
}

function main() {
  const decision = migrationStepDecision(process.env);
  if (!decision.run) {
    console.warn(`[deploy-migrate] skipped: ${decision.reason}`);
    return 0;
  }

  console.log("[deploy-migrate] applying pending migrations before the build ...");
  const result = spawnSync(process.execPath, [resolve(import.meta.dirname, "migrate.mjs")], {
    stdio: "inherit",
    env: process.env,
  });

  if (result.error) {
    console.error(`[deploy-migrate] could not start migrate.mjs: ${result.error.message}`);
    return 1;
  }
  if (result.status !== 0) {
    console.error(`[deploy-migrate] migrate.mjs exited ${result.status}; failing the build.`);
    return 1;
  }
  console.log("[deploy-migrate] migrations applied.");
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, "/")}`).href) {
  process.exit(main());
}
