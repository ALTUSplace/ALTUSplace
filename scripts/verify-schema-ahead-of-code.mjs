#!/usr/bin/env node
/**
 * The build refuses to ship code whose schema is not there yet.
 *
 * `deploy-migrate.mjs` used to apply migrations inside the build, which meant a
 * build that was never promoted could write the production schema. That step is
 * gone (2026-12-19); what remains is the reason it existed: #10 shipped a build
 * whose code queried `reviews` columns the database did not have, and every
 * listing page failed with SQLSTATE 42703.
 *
 * This is the safety net without the DDL: read what `drizzle/schema.ts` declares,
 * read what the database actually has, and fail the build when a column the code
 * expects is missing. SELECT-only. Nothing here can change a schema.
 *
 * Skipped, with a loud banner, when DATABASE_URL is not set — a docs-only build
 * has no database to check, and failing there would block releases for a reason
 * that has nothing to do with them.
 */
import { readFileSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import postgres from "postgres";

/**
 * Pure: what the code expects but the database does not have.
 *
 * `expected` is `{ table: [column, ...] }`, `actual` is the same shape read from
 * `information_schema.columns`. A table missing entirely reports every one of its
 * columns, which is the truthful answer for the build.
 */
export function missingColumns(expected, actual) {
  const missing = [];
  for (const [table, columns] of Object.entries(expected)) {
    const have = new Set(actual[table] ?? []);
    if (!actual[table]) {
      missing.push({ table, columns: [...columns], tableMissing: true });
      continue;
    }
    const gone = columns.filter((column) => !have.has(column));
    if (gone.length) missing.push({ table, columns: gone, tableMissing: false });
  }
  return missing;
}

export function formatMissing(missing) {
  return missing
    .map(({ table, columns, tableMissing }) =>
      tableMissing
        ? `  table "${table}" is missing entirely (${columns.length} columns expected)`
        : `  ${table}: missing ${columns.join(", ")}`,
    )
    .join("\n");
}

/** Loads `drizzle/schema.ts` and returns `{ table: [column, ...] }`. */
export async function expectedSchema(root) {
  const outdir = resolve(root, ".schema-preflight");
  mkdirSync(outdir, { recursive: true });
  const outfile = resolve(outdir, "schema.mjs");
  buildSync({
    entryPoints: [resolve(root, "drizzle", "schema.ts")],
    bundle: true,
    platform: "node",
    packages: "external",
    format: "esm",
    outfile,
    logLevel: "silent",
  });
  try {
    const schema = await import(pathToFileURL(outfile).href);
    const { getTableConfig } = await import("drizzle-orm/pg-core");
    const expected = {};
    for (const value of Object.values(schema)) {
      if (!value || typeof value !== "object") continue;
      // `isPgTable` is not exported by this drizzle version; a table is whatever
      // `getTableConfig` accepts and returns a name and columns for.
      let config;
      try {
        config = getTableConfig(value);
      } catch {
        continue;
      }
      if (!config?.name || !Array.isArray(config.columns)) continue;
      expected[config.name] = config.columns.map((column) => column.name);
    }
    return expected;
  } finally {
    rmSync(outdir, { recursive: true, force: true });
  }
}

async function actualSchema(url) {
  const sql = postgres(url, { max: 1, prepare: false });
  try {
    const rows = await sql`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
    `;
    const actual = {};
    for (const row of rows) {
      (actual[row.table_name] ??= []).push(row.column_name);
    }
    return actual;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function main() {
  const root = resolve(import.meta.dirname, "..");
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.warn("!".repeat(78));
    console.warn("[schema-preflight] DATABASE_URL is not set: the schema check DID NOT RUN.");
    console.warn("[schema-preflight] A build with no database to compare against cannot be verified.");
    console.warn("!".repeat(78));
    return 0;
  }
  const expected = await expectedSchema(root);
  const actual = await actualSchema(url);
  const missing = missingColumns(expected, actual);
  if (missing.length) {
    console.error("!".repeat(78));
    console.error("[schema-preflight] THE DATABASE IS BEHIND THIS CODE.");
    console.error("[schema-preflight] These columns are declared in drizzle/schema.ts and absent in production:");
    console.error(formatMissing(missing));
    console.error("[schema-preflight] Run the migration deliberately before promoting this build:");
    console.error("[schema-preflight]   pnpm db:migrate:deploy");
    console.error("!".repeat(78));
    return 1;
  }
  console.log(`[schema-preflight] OK — ${Object.keys(expected).length} tables, every declared column present.`);
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, "/")}`).href) {
  process.exit(await main());
}
