import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Measured on 18 Dec: an English visitor read a French notifications page —
 * "Historique des notifications", "Toutes", "Non lues (2)", "Tout marquer comme
 * lu", "Ouvrir", "Lire", "Besoin d'aide ?" — because every label was written as
 * `language === "ar" ? arabic : french`. English was never a branch.
 */
const page = readFileSync(join(process.cwd(), "client/src/pages/NotificationsPage.tsx"), "utf8");

describe("notifications page languages", () => {
  it("has no Arabic-or-French-only ternary left", () => {
    const offenders = page
      .split("\n")
      .filter((line) => line.includes('language === "ar" ?') && !line.includes('language === "fr"'))
      .filter((line) => !line.trim().startsWith("*"));
    expect(offenders).toEqual([]);
  });

  it("carries complete copy in all three languages", () => {
    const blocks = page.match(/^  (ar|fr|en): \{[\s\S]*?^  \},$/gm) ?? [];
    expect(blocks.length).toBe(3);
    const keysOf = (block: string) => (block.match(/^    [a-zA-Z0-9]+:/gm) ?? []).map((k) => k.trim());
    const [ar, fr, en] = blocks.map(keysOf);
    expect(fr).toEqual(ar);
    expect(en).toEqual(ar);
  });
});
