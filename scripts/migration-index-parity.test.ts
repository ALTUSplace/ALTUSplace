import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every index a migration creates must be declared in `drizzle/schema.ts`, and
 * every index the schema declares must exist in some migration.
 *
 * Why this test exists: CI rejected a patch whose migration created
 * `password_reset_tokens_user_idx` while the schema declared the table with no
 * index. `scripts/verify-migration-schema-parity.mjs` does compare indexes — but
 * it needs a live Postgres and drizzle-kit, so nothing in the local suite ever
 * ran it, and `verify-migration-schema-parity.test.ts` only exercises the
 * helper functions. A green local run therefore said nothing about the gate
 * that failed. This test closes that gap with no database: it reads the SQL
 * files and the schema source and compares the index names directly.
 *
 * Names only, on purpose. Column lists, uniqueness and methods are compared by
 * the catalog gate against a real Postgres; what is cheap to check here is the
 * disagreement that made the two files describe different databases at all.
 */
const root = resolve(__dirname, "..");
const migrationsDir = join(root, "drizzle");
const schema = readFileSync(join(migrationsDir, "schema.ts"), "utf8");

function indexesCreatedByMigrations(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const file of readdirSync(migrationsDir).filter((name) => name.endsWith(".sql")).sort()) {
    const sql = readFileSync(join(migrationsDir, file), "utf8");
    for (const line of sql.split("\n")) {
      const match = line.match(/^\s*CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?"?([a-zA-Z0-9_]+)"?/);
      if (!match) continue;
      const name = match[1];
      found.set(name, [...(found.get(name) ?? []), file]);
    }
  }
  return found;
}

function indexesDeclaredBySchema(): string[] {
  const names = new Set<string>();
  for (const match of schema.matchAll(/\b(?:index|uniqueIndex)\("([a-zA-Z0-9_]+)"\)/g)) {
    names.add(match[1]);
  }
  return [...names].sort();
}

describe("migration and schema index parity", () => {
  const created = indexesCreatedByMigrations();
  const declared = indexesDeclaredBySchema();

  it("finds indexes on both sides, so an empty comparison cannot pass", () => {
    expect(created.size).toBeGreaterThan(20);
    expect(declared.length).toBeGreaterThan(20);
  });

  it("declares in the schema every index a migration creates", () => {
    const missing = [...created.entries()]
      .filter(([name]) => !declared.includes(name))
      .map(([name, files]) => `${name} (created by ${files.join(", ")})`);
    expect(missing, `created by a migration but not declared in drizzle/schema.ts:\n  ${missing.join("\n  ")}`).toEqual([]);
  });

  it("creates in a migration every index the schema declares", () => {
    const missing = declared.filter((name) => !created.has(name));
    expect(missing, `declared in drizzle/schema.ts but no migration creates it:\n  ${missing.join("\n  ")}`).toEqual([]);
  });
});
