/**
 * One support address, and it is the real one.
 *
 * The owner decided on 2026-12-15 that contact.altusplace@gmail.com is the one
 * and only support address, for customers and agencies alike. The site used to
 * publish ALTUSplace@gmail.com (one s) and then altussplace@gmail.com (two s);
 * both are wrong now, and a customer writing to either may reach nobody. Every
 * support surface reads SUPPORT_EMAIL, and this guard keeps the old spellings
 * out of the source.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SUPPORT_EMAIL } from "../../client/src/config/brand";

const RETIRED_ADDRESSES = ["ALTUSplace@gmail.com", "altussplace@gmail.com"];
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
  it("is the single address the owner named", () => {
    expect(SUPPORT_EMAIL).toBe("contact.altusplace@gmail.com");
  });

  it("is the only support address in the source", () => {
    const offenders = SOURCE_ROOTS.flatMap((root) =>
      sourceFiles(resolve(process.cwd(), root)).flatMap((file) => {
        const text = readFileSync(file, "utf8");
        return RETIRED_ADDRESSES.filter((address) => text.includes(address)).map(
          (address) => `${file}: ${address}`,
        );
      }),
    );
    expect(offenders).toEqual([]);
  });
});
