/**
 * One support address, and it is the real one.
 *
 * The project's connected inbox is altussplace@gmail.com (two s). The site used
 * to publish ALTUSplace@gmail.com (one s), which is a different mailbox: a
 * customer writing there may be writing to a stranger. Every support surface now
 * reads SUPPORT_EMAIL, and this guard keeps the one-s address out of the source.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SUPPORT_EMAIL } from "../../client/src/config/brand";

const WRONG_ADDRESS = "ALTUSplace@gmail.com";
const SOURCE_ROOTS = ["client/src", "server"];

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      sourceFiles(full, found);
      continue;
    }
    if (/\.(ts|tsx|md)$/.test(entry) && !/\.test\.tsx?$/.test(entry)) found.push(full);
  }
  return found;
}

describe("the support address", () => {
  it("is the connected inbox, spelled with two s", () => {
    expect(SUPPORT_EMAIL).toBe("altussplace@gmail.com");
  });

  it("never appears in the one-s spelling anywhere in the source", () => {
    const offenders = SOURCE_ROOTS.flatMap((root) =>
      sourceFiles(resolve(process.cwd(), root)).filter((file) =>
        readFileSync(file, "utf8").includes(WRONG_ADDRESS),
      ),
    );
    expect(offenders).toEqual([]);
  });
});
