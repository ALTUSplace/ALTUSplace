/**
 * `npx tsc --noEmit` has to check the tests.
 *
 * `tsconfig.json` used to exclude every test file and never included `tests`,
 * so the command everyone runs and reports as clean never compiled a single test
 * file. That is worse than no check: it converts "I did not verify" into "I
 * verified and it is fine". The exclude is gone and the count is zero; this test
 * is what keeps it gone.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const config = JSON.parse(readFileSync(join(import.meta.dirname, "..", "tsconfig.json"), "utf8")) as {
  include: string[];
  exclude: string[];
};

describe("the typecheck covers the test suite", () => {
  it("does not exclude test files", () => {
    const testExcludes = config.exclude.filter((entry) => entry.includes("test"));
    expect(testExcludes, "tsconfig.json excludes test files again").toEqual([]);
  });

  it("includes the tests/ directory, which the include list never covered", () => {
    expect(config.include).toContain("tests/**/*");
  });

  it("still includes the sources it has to check", () => {
    for (const entry of ["client/src/**/*", "shared/**/*", "server/**/*"]) {
      expect(config.include).toContain(entry);
    }
  });
});
