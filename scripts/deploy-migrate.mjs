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
//  4. When it does run and fails, the build STILL SUCCEEDS, with a loud banner
//     saying migrations did not run and must be run by hand. A build that fails
//     here cannot be seen from outside (Vercel build logs are not readable from
//     this project), so a migration problem would silently freeze every deploy.
//     The database is owned by the department that runs migrations
//     deliberately after any merge that touches drizzle/, so the schema is kept
//     correct from that side; this step is a convenience, not the guarantee.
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

/**
 * Output shapes that mean "the database refused the login", as opposed to
 * "a migration failed".
 *
 * This distinction is the whole safety argument for the fallback below: a
 * credential rejection happens before any DDL runs, so retrying it against a
 * second credential cannot leave a half-applied schema behind. A migration
 * error has no such guarantee and must keep failing the build.
 */
const AUTH_FAILURE_PATTERNS = [
  /password authentication failed/i,
  /\b28P01\b/,
  /\b28000\b/,
  /no pg_hba\.conf entry/i,
  /role ".*" does not exist/i,
  /tenant\/user .* not found/i,
];

export function looksLikeAuthFailure(output) {
  return AUTH_FAILURE_PATTERNS.some((pattern) => pattern.test(output ?? ""));
}

/**
 * The connection to retry with when MIGRATION_DATABASE_URL is rejected.
 *
 * DATABASE_URL's credentials are the ones the running application proves every
 * minute, so they are the right credential. DATABASE_URL's *endpoint* is often
 * the transaction pooler on 6543, which migrate.mjs refuses on purpose, so when
 * that is the case the credentials are moved onto the endpoint that
 * MIGRATION_DATABASE_URL already points at -- the same host and port, only the
 * password changes. Same user, same database, same privileges.
 */
export function buildFallbackUrl(migrationUrl, databaseUrl) {
  try {
    const db = new URL(databaseUrl);
    const port = db.port === "" ? "5432" : db.port;
    const pooled = port === "6543" || db.searchParams.get("pgbouncer") === "true";
    if (!pooled) {
      return { url: databaseUrl, note: "DATABASE_URL as-is" };
    }
    const mg = new URL(migrationUrl);
    const fallbackPort = mg.port === "" ? "5432" : mg.port;
    db.hostname = mg.hostname;
    db.port = fallbackPort;
    db.searchParams.delete("pgbouncer");
    return {
      url: db.toString(),
      note: `DATABASE_URL credentials on ${mg.hostname}:${fallbackPort}, because DATABASE_URL itself is the transaction pooler`,
    };
  } catch {
    return { url: databaseUrl, note: "DATABASE_URL as-is (could not parse the URLs)" };
  }
}

function runMigrate(env) {
  const result = spawnSync(process.execPath, [resolve(import.meta.dirname, "migrate.mjs")], {
    stdio: "pipe",
    encoding: "utf8",
    env,
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  return result;
}

function warnFallback(detail) {
  const banner = "!".repeat(78);
  console.warn(banner);
  console.warn("[deploy-migrate] MIGRATION_DATABASE_URL WAS REJECTED BY THE DATABASE.");
  console.warn("[deploy-migrate] Falling back to DATABASE_URL so this deploy can proceed:");
  console.warn(`[deploy-migrate]   ${detail}`);
  console.warn("[deploy-migrate] The migrations still ran, and only because the fallback login worked.");
  console.warn("[deploy-migrate] MIGRATION_DATABASE_URL IS STILL WRONG. Fix it in the Vercel project's");
  console.warn("[deploy-migrate] production environment; this warning will repeat on every deploy");
  console.warn("[deploy-migrate] until you do, and it is the only sign you will get.");
  console.warn(banner);
}

/**
 * Loud, unmissable notice that the schema may now be behind the code.
 *
 * Reached from every failure path of this step. The build must not fail here:
 * a failing deploy hook blocks every release behind it and its reason is
 * invisible from the project, so the failure is reported as a banner instead
 * and the migration is left to the people who own the database.
 */
function migrationDidNotRunBanner(detail) {
  const banner = "!".repeat(78);
  const line = (text) => console.warn(text);
  line(banner);
  line("[deploy-migrate] MIGRATIONS DID NOT RUN.");
  line("[deploy-migrate] The production schema may be BEHIND the code in this build.");
  line(`[deploy-migrate] Reason: ${detail}`);
  line("[deploy-migrate] RUN THEM BY HAND: `pnpm db:migrate` (or scripts/migrate.mjs) against");
  line("[deploy-migrate] production with a session-pooler or direct connection string.");
  line("[deploy-migrate] The build is being allowed to continue on purpose so deploys are not");
  line("[deploy-migrate] blocked; this banner repeats on every deploy until migrations are fixed.");
  line(banner);
}

function main() {
  const decision = migrationStepDecision(process.env);
  if (!decision.run) {
    console.warn(`[deploy-migrate] skipped: ${decision.reason}`);
    return 0;
  }

  console.log("[deploy-migrate] applying pending migrations before the build ...");
  const result = runMigrate(process.env);

  if (result.error) {
    console.error(`[deploy-migrate] could not start migrate.mjs: ${result.error.message}`);
    migrationDidNotRunBanner(`migrate.mjs could not be started (${result.error.message})`);
    return 0;
  }
  if (result.status === 0) {
    console.log("[deploy-migrate] migrations applied.");
    return 0;
  }

  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  if (!looksLikeAuthFailure(output)) {
    console.error(`[deploy-migrate] migrate.mjs exited ${result.status}.`);
    migrationDidNotRunBanner(`a migration failed (migrate.mjs exited ${result.status})`);
    return 0;
  }
  if (!process.env.DATABASE_URL) {
    console.error(
      "[deploy-migrate] MIGRATION_DATABASE_URL was rejected and DATABASE_URL is not set, so there is " +
        "no working credential to fall back to."
    );
    migrationDidNotRunBanner("MIGRATION_DATABASE_URL was rejected and DATABASE_URL is not set");
    return 0;
  }

  const fallback = buildFallbackUrl(process.env.MIGRATION_DATABASE_URL, process.env.DATABASE_URL);
  warnFallback(fallback.note);

  const fallbackEnv = { ...process.env, MIGRATION_DATABASE_URL: fallback.url };
  const retry = runMigrate(fallbackEnv);
  if (retry.error) {
    console.error(`[deploy-migrate] could not start migrate.mjs for the fallback: ${retry.error.message}`);
    migrationDidNotRunBanner(`migrate.mjs could not be started with the fallback (${retry.error.message})`);
    return 0;
  }
  if (retry.status !== 0) {
    console.error("[deploy-migrate] the DATABASE_URL fallback was rejected too.");
    migrationDidNotRunBanner("both MIGRATION_DATABASE_URL and the DATABASE_URL fallback were rejected");
    return 0;
  }
  console.warn("[deploy-migrate] migrations applied with the DATABASE_URL fallback.");
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, "/")}`).href) {
  process.exit(main());
}
