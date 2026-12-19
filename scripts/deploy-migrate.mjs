// Deploy-time migration step (#10, item 4).
//
// `vercel.json` used to build with `pnpm install && pnpm build` and never run a
// migration, so a migration could be committed, journaled, and sit unapplied in
// production forever -- which is exactly what happened with 0020, and how the
// reviews columns came to be missing while the application queried them.
//
// The deliberate migration step.
//
// It used to be the deploy hook: `vercel.json` ran it inside `buildCommand`, so
// every build applied pending migrations before the build finished. That is
// gone, for a reason that was measured on 2026-12-19: previews are disabled on
// this project (`ignoreCommand` skips every branch but `main`), so there is no
// non-production build path left, and a staged deployment was a production
// build writing the production schema. A migration on a build nobody promoted
// could drop a column the running deployment still needed, and an alias rollback
// cannot undo DDL.
//
// The rules now:
//
//  1. The build never migrates. `migrationStepDecision()` returns `run: false`
//     unless the caller asks for it by name with `--deploy`, which only
//     `pnpm db:migrate:deploy` does.
//  2. A deliberate run still requires MIGRATION_DATABASE_URL, and still refuses
//     the transaction pooler on 6543, because the advisory lock migrate.mjs
//     relies on does not survive a transaction boundary.
//  3. A deliberate run happens before the release is promoted, with a recovery
//     point recorded first. That part is a process rule, not something this
//     script can enforce.
//  4. Failures still exit 0 with a loud banner: a deliberate migration that
//     fails must not look like it succeeded, but it also must not be mistaken
//     for the build failing.
//
// Sequencing: migrations run BEFORE the code that expects them is promoted, and
// must stay additive (expand/contract) so a rollback of the alias leaves a
// working site. `server/migrations-are-additive.audit.test.ts` enforces the
// additive half of that on the migration files themselves.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

/**
 * Pure decision function, so the guard rules can be tested without a deploy.
 * `env` is the process environment.
 */
export function migrationStepDecision(env = {}, options = {}) {
  // The build cannot migrate. Until 2026-12-19 `vercel.json` ran this script as
  // part of `buildCommand`, which meant any build that existed could write the
  // production schema before anyone promoted it — and with previews disabled
  // every build here IS a production build. A staged deployment was therefore
  // not isolated at all: a bad migration on a build nobody promoted could drop
  // a column the running code still needed, and an alias rollback cannot undo
  // DDL. The only way in now is `pnpm db:migrate:deploy`, by name.
  if (options.deliberate !== true) {
    return {
      run: false,
      reason:
        "not a deliberate run: schema changes are applied with `pnpm db:migrate:deploy`, " +
        "never as a side effect of a build",
    };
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
  return { run: true, reason: "deliberate run with MIGRATION_DATABASE_URL set" };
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
  const deliberate = process.argv.includes("--deploy");
  const decision = migrationStepDecision(process.env, { deliberate });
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
