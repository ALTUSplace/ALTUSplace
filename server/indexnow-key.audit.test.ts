import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * IndexNow needs one file at the root: `/<key>.txt` containing the key itself.
 *
 * With it in place every URL in the sitemap can be submitted to Bing, Yandex,
 * Seznam and Naver directly — no account, no cost — which is the only discovery
 * channel left while Google refuses the site. The middleware matcher has to let
 * this one `.txt` through while every other unknown `.txt` is a 404, so both
 * halves are checked here.
 */
const root = join(process.cwd());
const PUBLIC = join(root, "client", "public");

function keyFiles(): string[] {
  return readdirSync(PUBLIC).filter((name) => /^[a-f0-9]{32}\.txt$/.test(name));
}

function matcherPattern(): RegExp {
  const source = readFileSync(join(root, "middleware.ts"), "utf8");
  const raw = source.match(/matcher:\s*\n?\s*"((?:[^"\\]|\\.)*)"/)?.[1];
  expect(raw, "middleware.ts has no matcher").toBeTruthy();
  return new RegExp(`^${(raw ?? "").replace(/\\\\/g, "\\")}$`);
}

describe("the IndexNow key", () => {
  it("is published as exactly one 32-hex .txt file at the site root", () => {
    const files = keyFiles();
    expect(files, "expected exactly one IndexNow key file in client/public").toHaveLength(1);
    expect(files[0].length).toBe(36);
  });

  it("contains the key and nothing else", () => {
    const file = keyFiles()[0];
    const key = file.replace(/\.txt$/, "");
    const contents = readFileSync(join(PUBLIC, file), "utf8");
    expect(contents).toBe(key);
    expect(contents.trim()).toBe(contents);
    expect(contents.length).toBe(32);
  });

  it("is served rather than swallowed by the middleware", () => {
    const file = keyFiles()[0];
    expect(matcherPattern().test(`/${file}`)).toBe(false);
  });

  it("is not in any sitemap", () => {
    // `robots.txt` appears in a comment there; the key itself must not.
    const sitemap = readFileSync(join(root, "shared", "sitemap.ts"), "utf8");
    expect(sitemap).not.toContain(keyFiles()[0].replace(/\.txt$/, ""));
  });
});
