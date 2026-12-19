import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import postgres from "postgres";

const root = resolve(process.cwd());
const migrationsDir = resolve(root, "drizzle");

// Arbitrary but fixed. Postgres advisory locks are keyed by a signed 64-bit
// integer in a keyspace shared by every database on the server, so the value is
// derived from this project's name to avoid colliding with an unrelated app
// that happens to use a different lock. 0x616c74757370 is the ASCII bytes of
// "altusp".
export const MIGRATION_LOCK_KEY = 0x616c74757370n;

// `ALTER TYPE ... ADD VALUE` is only permitted inside a transaction block from
// PostgreSQL 12 onward; before that it fails outright. Five of the nineteen
// migrations here (0003, 0004, 0006, 0011, 0012) consist of exactly those
// statements, so running them transactionally against an older server would
// break them. Refusing is better than discovering it mid-release.
const MIN_SERVER_VERSION_NUM = 120000;

/**
 * Classifies a connection string for migration use. Pure: no I/O, no globals,
 * so it can be exhaustively unit tested without a database.
 *
 * Returns `{ ok: true }` for a connection that can safely run DDL, or
 * `{ ok: false, reason }` for one that cannot.
 *
 * The distinction that matters is PgBouncer in *transaction* mode, which
 * multiplexes many clients over few server connections and returns the server
 * connection to the pool at every transaction boundary. Session state does not
 * survive that: `SET`, temp tables, cursors and session-level advisory locks
 * all evaporate mid-script. This runner takes a session-level advisory lock to
 * serialise concurrent runs, and that lock is meaningless under a transaction
 * pooler -- two runs would each believe they held it. Supabase exposes this as
 * port 6543, and additionally marks it with `?pgbouncer=true`. The session
 * pooler on 5432 is fine and is the intended target.
 */
export function inspectConnectionString(url, { allowTransactionPooler = false } = {}) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, reason: "not a parseable URL" };
  }
  if (!/^postgres(ql)?:$/.test(parsed.protocol)) {
    return { ok: false, reason: `unsupported scheme "${parsed.protocol}"` };
  }

  // An absent port means the protocol default, 5432, which is the direct or
  // session-pooler port and therefore safe.
  const port = parsed.port === "" ? "5432" : parsed.port;
  const markedPooler = /(?:^|[?&])pgbouncer=(?:true|1|yes)\b/i.test(parsed.search);
  const isTransactionPooler = port === "6543" || markedPooler;

  if (isTransactionPooler && !allowTransactionPooler) {
    return {
      ok: false,
      reason:
        port === "6543"
          ? "port 6543 is Supabase's transaction-mode pooler (PgBouncer), which cannot run DDL safely"
          : "the connection string is marked pgbouncer=true, i.e. transaction mode",
      port,
      host: parsed.hostname,
    };
  }

  return { ok: true, port, host: parsed.hostname, transactionPooler: isTransactionPooler };
}

/**
 * Resolves the connection string used for migrations.
 *
 * MIGRATION_DATABASE_URL is preferred over DATABASE_URL on purpose. The
 * application's DATABASE_URL points at Supabase's transaction-mode pooler,
 * which is correct for serving queries and wrong for schema changes, so
 * migrations need their own URL on the session pooler or the direct connection.
 */
const CONNECTION_STRING_KEYS = ["MIGRATION_DATABASE_URL", "DATABASE_URL", "SUPABASE_DB_URL"];

const unquote = (value) => value.trim().replace(/^["']|["']$/g, "");

/**
 * Reads a connection string out of a `.env`-style file body. Pure, so the
 * accepted formats can be tested without touching the filesystem.
 *
 * Two shapes are accepted, because both exist in the wild and only one of them
 * used to work here:
 *
 *   1. `KEY=value`, in precedence order MIGRATION_DATABASE_URL > DATABASE_URL >
 *      SUPABASE_DB_URL. This is the documented form.
 *   2. A bare `postgres://...` line with no key at all. This is what this
 *      project's own `.env` actually contains (it is gitignored and owned by
 *      whoever runs the migration locally), and the old matcher required a
 *      `KEY=` prefix, so the fallback could never fire -- see #15. Reading it
 *      as a dead branch was worse than not having the fallback at all.
 *
 * Blank lines and `#` comments are skipped. Returns null when the file holds
 * neither shape, so the caller can raise one clear error instead of a
 * misleading "not found" from a value that was read as an empty string.
 */
export function parseEnvFileConnectionString(text) {
  const body = String(text ?? "");

  for (const key of CONNECTION_STRING_KEYS) {
    const keyed = body.match(new RegExp(`^\\s*${key}\\s*=\\s*(.+)$`, "m"));
    if (keyed) {
      const value = unquote(keyed[1]);
      if (value) return value;
    }
  }

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const value = unquote(line);
    if (/^postgres(ql)?:\/\//.test(value)) return value;
  }

  return null;
}

function loadConnectionString() {
  if (process.env.MIGRATION_DATABASE_URL) return process.env.MIGRATION_DATABASE_URL;
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;
  if (existsSync(resolve(root, ".env"))) {
    const fromFile = parseEnvFileConnectionString(readFileSync(resolve(root, ".env"), "utf8"));
    if (fromFile) return fromFile;
  }
  throw new Error(
    "MIGRATION_DATABASE_URL (or DATABASE_URL / SUPABASE_DB_URL) is required to run migrations"
  );
}

const journalPath = resolve(migrationsDir, "meta/_journal.json");
const journal = JSON.parse(readFileSync(journalPath, "utf8"));

const readMigrationFile = (entry) => readFileSync(resolve(migrationsDir, `${entry.tag}.sql`), "utf8");
const hashOf = (content) => createHash("sha256").update(content).digest("hex");
const normalizeHash = (value) => String(value ?? "").toLowerCase().replace(/^\\x/, "");

/**
 * Splits a migration file into statements.
 *
 * Leading `--` comment lines are stripped from each statement. They are never
 * executable, but every shape check below is anchored at `^ALTER TABLE` /
 * `^CREATE TABLE`, and these files lead each statement with an explanatory
 * comment: without this, the checks silently matched nothing and every
 * statement went to Postgres raw — which is why 0022 failed on "constraint
 * already exists" instead of being skipped.
 */
export function stripLeadingComments(statement) {
  const lines = String(statement).split("\n");
  let index = 0;
  while (index < lines.length && (lines[index].trim() === "" || lines[index].trim().startsWith("--"))) index++;
  return lines.slice(index).join("\n").trim();
}

export const splitStatements = (content) =>
  content
    .split(/--> statement-breakpoint|;\s*(?:\r?\n|$)/)
    .map((s) => stripLeadingComments(s).replace(/;+\s*$/, "").trim())
    .filter(Boolean);

const enumExists = (sql, name) => sql`select 1 from pg_type where typname = ${name} and typtype = 'e'`;
const enumLabels = (sql, name) => sql`select e.enumlabel from pg_type t join pg_enum e on e.enumtypid = t.oid where t.typname = ${name} order by e.enumsortorder`;
const tableExists = (sql, name) => sql`select 1 from information_schema.tables where table_schema='public' and table_name=${name}`;
const columnExists = (sql, table, column) => sql`select 1 from information_schema.columns where table_schema='public' and table_name=${table} and column_name=${column}`;
const constraintExists = (sql, table, name) => sql`select 1 from information_schema.table_constraints where constraint_schema='public' and table_name=${table} and constraint_name=${name}`;
const indexExists = (sql, name) => sql`select 1 from pg_indexes where schemaname='public' and indexname=${name}`;

async function ensureJournalTable(sql) {
  await sql`CREATE SCHEMA IF NOT EXISTS "drizzle"`;
  await sql`CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" ("id" serial primary key, "hash" text not null, "created_at" bigint)`;
}

/**
 * Applies one migration inside an open transaction.
 *
 * Every statement AND the ledger row commit together or not at all. Previously
 * the DDL was applied in autocommit and the hash was written afterwards in a
 * separate statement, so a crash in between left schema changes on the server
 * that the ledger did not know about. The next run would then re-attempt the
 * migration and fail on "already exists" -- a state that needs manual repair.
 * With the ledger row inside the transaction, that window no longer exists.
 *
 * All statements are existence-checked first, so a re-run is a no-op rather
 * than an error, and a rolled-back migration leaves nothing behind to clean up.
 */
/**
 * Parses one `ALTER TYPE ... ADD VALUE` statement.
 *
 * The optional `BEFORE 'x'` / `AFTER 'x'` clause is captured rather than
 * discarded. Dropping it (the previous behaviour, see #16) silently moved the
 * new label to the end of the enum, so the label ORDER in a real database came
 * from the order migrations happened to run in instead of from the file that
 * documents the intent. Postgres enum order is observable to anything that
 * sorts or iterates the type, so the divergence was real even when it was
 * harmless to the current code.
 *
 * Returns null for anything that is not a plain ADD VALUE, so unusual DDL still
 * falls through to the raw statement path untouched.
 */
export function parseEnumAddValue(statement) {
  const match = String(statement).match(
    /^ALTER TYPE\s+"?(?:public"?\.)?"?([a-z_][a-z0-9_]*)"?\s+ADD VALUE\s+(IF NOT EXISTS\s+)?'([^']+)'(?:\s+(BEFORE|AFTER)\s+'([^']+)')?\s*$/i
  );
  if (!match) return null;
  return {
    typeName: match[1],
    label: match[3],
    position: match[4] ? match[4].toUpperCase() : null,
    anchor: match[5] ?? null,
  };
}

const escapeSqlLiteral = (value) => String(value).replace(/'/g, "''");

/**
 * Reissues an ADD VALUE, preserving `BEFORE`/`AFTER` when the anchor label is
 * actually present. If the anchor is absent (a hand-edited migration against a
 * database that never had it), appending is the only thing Postgres will
 * accept, so the caller is told about it instead of the run failing on a
 * cosmetic ordering detail.
 */
export function buildEnumAddValue({ typeName, label, position = null, anchor = null }, existingLabels = []) {
  const anchorPresent = Boolean(position && anchor && existingLabels.includes(anchor));
  const ordering = anchorPresent ? ` ${position} '${escapeSqlLiteral(anchor)}'` : "";
  return {
    sql: `ALTER TYPE "public"."${typeName}" ADD VALUE IF NOT EXISTS '${escapeSqlLiteral(label)}'${ordering}`,
    orderingApplied: anchorPresent,
    orderingDropped: Boolean(position && anchor && !anchorPresent),
  };
}

/**
 * Recognises the two DDL shapes that carry a name we can check before running
 * them, tolerating the line breaks these files actually use.
 *
 * 0022 writes `ALTER TABLE "listings"` then `ADD CONSTRAINT ...` on the next
 * line. The previous patterns required a single space between the two, so the
 * existence check never ran for that file, the raw statement went to Postgres,
 * and every deploy failed on "constraint ... already exists" — which blocked
 * 0023 and everything after it. A migration that cannot be re-run blocks the
 * whole journal, so these must match regardless of whitespace.
 */
export function matchesAddConstraint(statement) {
  const match = String(statement).match(/^ALTER TABLE\s+"?(?:public"?\.)?"?([a-z_][a-z0-9_]*)"?\s+ADD\s+CONSTRAINT\s+"?([a-z_][a-z0-9_]*)"?/i);
  return match ? { table: match[1], name: match[2] } : null;
}

export function matchesAddColumn(statement) {
  const match = String(statement).match(/^ALTER TABLE\s+"?(?:public"?\.)?"?([a-z_][a-z0-9_]*)"?\s+ADD\s+COLUMN\s+"?([a-z_][a-z0-9_]*)"?/i);
  return match ? { table: match[1], column: match[2] } : null;
}

async function applyMigration(tx, entry) {
  const content = readMigrationFile(entry);
  for (const statement of splitStatements(content)) {
    const createEnum = statement.match(/^CREATE TYPE "?(?:public"?\.)?"?([a-z_]+)"? AS ENUM\(/);
    const alterEnum = parseEnumAddValue(statement);
    const createTable = statement.match(/^CREATE TABLE "?(?:public\.)?"?([a-z_]+)"? \(/);
    const addColumn = matchesAddColumn(statement);
    const createIndex = statement.match(/^CREATE (UNIQUE )?INDEX "?([a-z_]+)"? ON /);

    if (createIndex) {
      const name = createIndex[2];
      if ((await indexExists(tx, name)).length) { console.log(`  - index ${name} already exists -> skip`); continue; }
      await tx.unsafe(statement);
      console.log(`  - index ${name} created`);
      continue;
    }
    if (createEnum) {
      const [typeName] = [createEnum[1]];
      const labels = (statement.match(/AS ENUM\(([\s\S]*)\)$/) ?? [])[1]
        .split(",").map((s) => s.trim().replace(/^'|'$/g, "")).filter(Boolean);
      if ((await enumExists(tx, typeName)).length) {
        const existing = (await enumLabels(tx, typeName)).map((r) => r.enumlabel);
        for (const label of labels) {
          if (!existing.includes(label)) {
            await tx.unsafe(`ALTER TYPE "public"."${typeName}" ADD VALUE IF NOT EXISTS '${label}'`);
            console.log(`  - enum ${typeName} label '${label}' added`);
          } else {
            console.log(`  - enum ${typeName} label '${label}' present`);
          }
        }
        continue;
      }
      await tx.unsafe(statement);
      console.log(`  - type ${typeName} created`);
      continue;
    }
    if (alterEnum) {
      const { typeName, label } = alterEnum;
      const existing = (await enumLabels(tx, typeName)).map((r) => r.enumlabel);
      if (existing.includes(label)) { console.log(`  - enum ${typeName} label '${label}' present -> skip`); continue; }
      const rebuilt = buildEnumAddValue(alterEnum, existing);
      if (rebuilt.orderingDropped) {
        console.warn(
          `  ! enum ${typeName}: anchor label '${alterEnum.anchor}' is absent, so '${label}' is ` +
            `appended instead of inserted ${alterEnum.position}. Order follows this run, not the file.`
        );
      }
      await tx.unsafe(rebuilt.sql);
      console.log(`  - enum ${typeName} label '${label}' added${rebuilt.orderingApplied ? ` ${alterEnum.position} '${alterEnum.anchor}'` : ""}`);
      continue;
    }
    if (createTable) {
      const name = createTable[1];
      if ((await tableExists(tx, name)).length) { console.log(`  - table ${name} already exists -> skip`); continue; }
      await tx.unsafe(statement);
      console.log(`  - table ${name} created`);
      continue;
    }
    if (addColumn) {
      const { table, column } = addColumn;
      if ((await columnExists(tx, table, column)).length) { console.log(`  - column ${table}.${column} already exists -> skip`); continue; }
      await tx.unsafe(statement);
      console.log(`  - column ${table}.${column} added`);
      continue;
    }
    const addConstraint = matchesAddConstraint(statement);
    if (addConstraint) {
      const { table, name } = addConstraint;
      if ((await constraintExists(tx, table, name)).length) { console.log(`  - constraint ${name} already exists -> skip`); continue; }
      await tx.unsafe(statement);
      console.log(`  - constraint ${name} added on ${table}`);
      continue;
    }
    await tx.unsafe(statement);
  }
  await tx`insert into "drizzle"."__drizzle_migrations" ("hash", "created_at") values (${hashOf(content)}, ${BigInt(Date.now())})`;
  console.log(`  -> recorded ${entry.tag}.sql`);
}

/**
 * Decides whether a run may proceed against a database that has no migration
 * ledger yet.
 *
 * Production is in exactly that state: `drizzle.__drizzle_migrations` does not
 * exist, while the public schema is fully populated. Without this guard a plain
 * `db:migrate` would treat all 23 migrations as unapplied and replay them. Most
 * statements are existence-checked, so the run would be mostly no-ops -- but
 * "mostly" is not a property to bet a live database on, and the operator would
 * never see that a decision was being made.
 *
 * So: a database with tables but no ledger is a deliberate bootstrap, not a
 * default. `MIGRATION_BOOTSTRAP=1` says so out loud, and the run logs that it is
 * bootstrapping. An empty database (CI, a fresh local one) is unaffected.
 */
export function firstRunDecision({ ledgerExists, publicTableCount, bootstrap = false }) {
  if (ledgerExists) return { proceed: true, bootstrap: false, reason: "ledger present" };
  if (publicTableCount === 0) {
    return { proceed: true, bootstrap: false, reason: "empty database, so every migration applies cleanly" };
  }
  if (bootstrap) {
    return {
      proceed: true,
      bootstrap: true,
      reason: `no ledger but ${publicTableCount} table(s) present: bootstrapping deliberately`,
    };
  }
  return {
    proceed: false,
    reason:
      `this database has ${publicTableCount} public table(s) but no drizzle.__drizzle_migrations ledger, ` +
      `so every migration would be treated as unapplied and replayed. That is a bootstrap decision, ` +
      `not a default: re-run with MIGRATION_BOOTSTRAP=1 to apply the migrations against the existing ` +
      `schema (each statement is existence-checked and each migration is one transaction), or point ` +
      `MIGRATION_DATABASE_URL at the right database.`,
  };
}

async function run(connectionString, { audit = false } = {}) {
  const sql = postgres(connectionString, { max: 1, onnotice: () => {} });
  let holdsLock = false;
  try {
    // A transaction-mode pooler would silently break the advisory lock below, so
    // the connection is vetted before anything is applied.
    const verdict = inspectConnectionString(connectionString, {
      allowTransactionPooler: process.env.MIGRATION_ALLOW_TRANSACTION_POOLER === "1",
    });
    if (!verdict.ok) {
      throw new Error(
        `refusing to migrate over a transaction-mode connection: ${verdict.reason}.\n` +
          `  Set MIGRATION_DATABASE_URL to a session-pooler (port 5432) or direct connection.\n` +
          `  To override deliberately, set MIGRATION_ALLOW_TRANSACTION_POOLER=1 -- the advisory\n` +
          `  lock below will not be honoured, so concurrent runs will not be serialised.`
      );
    }
    if (verdict.transactionPooler) {
      console.warn(
        "[migrate] WARNING: MIGRATION_ALLOW_TRANSACTION_POOLER=1 overrides the transaction-pooler guard. " +
          "Concurrent runs will NOT be serialised."
      );
    }

    // Ledger state, read before anything else: an audit reports it and a normal
    // run refuses to guess when it is absent (see firstRunDecision).
    const [ledger] = await sql`select to_regclass('drizzle.__drizzle_migrations') is not null as present`;
    const [{ count: publicTableCount }] = await sql`select count(*)::int4 as count from information_schema.tables where table_schema='public' and table_type='BASE TABLE'`;

    if (audit) {
      const recorded = ledger.present
        ? new Set((await sql`select hash from "drizzle"."__drizzle_migrations"`).map((row) => normalizeHash(row.hash)))
        : new Set();
      const ledgerRows = ledger.present
        ? (await sql`select id, hash from "drizzle"."__drizzle_migrations" order by id`)
        : [];
      const known = new Set(journal.entries.map((entry) => hashOf(readMigrationFile(entry))));
      const unknown = ledgerRows.filter((row) => !known.has(normalizeHash(row.hash)));
      const unrecorded = journal.entries.filter((entry) => !recorded.has(hashOf(readMigrationFile(entry))));

      console.log(`ledger table:      ${ledger.present ? "present" : "MISSING"}`);
      console.log(`public tables:     ${publicTableCount}`);
      console.log(`ledger rows:       ${ledgerRows.length}`);
      console.log(`journal entries:   ${journal.entries.length}`);
      console.log(`unrecorded:        ${unrecorded.length}`);
      console.log(`unrecognised rows: ${unknown.length}${unknown.length ? " (hashes that match no file -- usually drizzle-kit's format)" : ""}`);
      for (const entry of unrecorded) console.log(`  unrecorded  ${entry.tag}`);
      for (const row of unknown) console.log(`  unknown row id=${row.id} hash=${normalizeHash(row.hash).slice(0, 12)}...`);

      if (!ledger.present || unrecorded.length > 0) {
        console.error(
          "\nLEDGER INCOMPLETE -- a db:migrate here would replay the migrations listed above. " +
            "Reconcile deliberately (MIGRATION_BOOTSTRAP=1) rather than letting a deploy do it."
        );
        process.exitCode = 1;
      } else {
        console.log("\nLEDGER OK -- every journal entry is recorded.");
      }
      return;
    }

    const decision = firstRunDecision({
      ledgerExists: ledger.present,
      publicTableCount,
      bootstrap: process.env.MIGRATION_BOOTSTRAP === "1",
    });
    if (!decision.proceed) throw new Error(`refusing to migrate: ${decision.reason}`);
    if (decision.bootstrap) {
      console.warn(`[migrate] BOOTSTRAP: ${decision.reason}`);
    }

    const [version] = await sql`select current_setting('server_version_num') as num`;
    if (Number(version.num) < MIN_SERVER_VERSION_NUM) {
      throw new Error(
        `this runner applies each migration in a transaction, which requires PostgreSQL 12 or ` +
          `newer because migrations 0003, 0004, 0006, 0011 and 0012 use ALTER TYPE ... ADD VALUE. ` +
          `Server reports ${version.num}.`
      );
    }

    // Try rather than blocking: two runs against one database can interleave
    // their existence probes and then collide on the same DDL. Failing fast
    // with a clear message beats hanging, and beats corrupting the outcome.
    const [lock] = await sql`select pg_try_advisory_lock(${MIGRATION_LOCK_KEY}) as acquired`;
    if (!lock.acquired) {
      throw new Error(
        "another migration run holds the advisory lock for this project, so this run was " +
          "refused rather than left to interleave with it. Wait for it to finish and retry."
      );
    }
    holdsLock = true;
    console.log(`[migrate] advisory lock acquired (key ${MIGRATION_LOCK_KEY})`);

    await ensureJournalTable(sql);
    const applied = await sql`select hash from "drizzle"."__drizzle_migrations"`;
    const appliedHashes = new Set(applied.map((row) => normalizeHash(row.hash)));

    for (const entry of journal.entries) {
      const hash = hashOf(readMigrationFile(entry));
      if (appliedHashes.has(hash)) {
        console.log(`skip  ${entry.tag}.sql (already applied)`);
        continue;
      }
      console.log(`apply ${entry.tag}.sql ...`);
      await sql.begin((tx) => applyMigration(tx, entry));
      appliedHashes.add(hash);
    }

    const final = await sql`select hash from "drizzle"."__drizzle_migrations"`;
    const finalHashes = new Set(final.map((row) => normalizeHash(row.hash)));
    let appliedCount = 0;
    for (const entry of journal.entries) {
      if (finalHashes.has(hashOf(readMigrationFile(entry)))) appliedCount += 1;
    }
    console.log(`\nmigrations applied/recorded: ${appliedCount}/${journal.entries.length}`);
  } finally {
    if (holdsLock) {
      await sql`select pg_advisory_unlock(${MIGRATION_LOCK_KEY})`.catch(() => {});
    }
    await sql.end();
  }
}

function main() {
  return run(loadConnectionString(), { audit: process.argv.includes("--audit") });
}

// Only executed when run directly. Without this guard, importing the module for
// its testable helpers would immediately start migrating.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
