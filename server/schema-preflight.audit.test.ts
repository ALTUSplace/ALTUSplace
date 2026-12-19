import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { missingColumns, expectedSchema } from "../scripts/verify-schema-ahead-of-code.mjs";

/**
 * The build must refuse to ship code whose schema is not in the database yet.
 *
 * #10 shipped a build that queried `reviews` columns the database did not have,
 * and every listing page failed with SQLSTATE 42703. The deploy hook that was
 * meant to prevent it also ran DDL from inside the build, which made a staged
 * deployment capable of writing production; that step is gone. This is the part
 * worth keeping: a read-only comparison, and a failed build when the code is
 * ahead of the database.
 */
describe("the schema preflight", () => {
  it("reports a missing column", () => {
    expect(missingColumns({ reviews: ["id", "rating"] }, { reviews: ["id"] })).toEqual([
      { table: "reviews", columns: ["rating"], tableMissing: false },
    ]);
  });

  it("reports a missing table with all of its columns", () => {
    expect(missingColumns({ reviews: ["id"] }, {})).toEqual([
      { table: "reviews", columns: ["id"], tableMissing: true },
    ]);
  });

  it("passes when the database has everything, including extra columns", () => {
    expect(missingColumns({ reviews: ["id"] }, { reviews: ["id", "legacy"] })).toEqual([]);
  });

  it("reads the declared schema out of drizzle/schema.ts", async () => {
    const expected = await expectedSchema(join(process.cwd()));
    const tables = Object.keys(expected);
    expect(tables.length, "no tables parsed from drizzle/schema.ts").toBeGreaterThan(5);
    for (const table of ["listings", "users", "bookings"]) {
      expect(tables, `${table} missing from the parsed schema`).toContain(table);
    }
    expect(expected.listings.length).toBeGreaterThan(5);
  });

  it("runs in the build, after the build, and is read-only", () => {
    const config = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8"));
    expect(config.buildCommand).toContain("node scripts/verify-schema-ahead-of-code.mjs");
    expect(config.buildCommand.indexOf("verify-schema-ahead-of-code")).toBeGreaterThan(
      config.buildCommand.indexOf("pnpm build"),
    );
    const source = readFileSync(join(process.cwd(), "scripts", "verify-schema-ahead-of-code.mjs"), "utf8");
    // No DDL anywhere in this file: it reads information_schema and nothing else.
    for (const statement of ["CREATE ", "ALTER ", "DROP ", "TRUNCATE "]) {
      expect(source.toUpperCase()).not.toContain(statement);
    }
  });
});
