/**
 * The blog index's article blocks are generated, never written by hand.
 *
 * Two content patches arrived on the same day, each appending its card to
 * `ui.cards` and then writing its own fifth block hardcoded to `ui.cards[4]`
 * with its own `href`. Merged, the page printed one article's heading over a
 * link to the other: a heading and a link that disagree is worse than a missing
 * card, because nothing looks broken until a reader clicks.
 *
 * The blocks come from `FEATURED_ARTICLES` now. This test fails if anyone writes
 * one out again, and it checks the list and the copy agree, so an article cannot
 * be listed with no card or a card with no block.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const code = (path: string) =>
  read(path)
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join("\n");

const page = code("client/src/pages/BlogPage.tsx");
const copy = read("shared/blogCopy.ts");

/** The article paths the index features, in order, from the list itself. */
function featuredPaths(): string[] {
  const block = page.slice(page.indexOf("export const FEATURED_ARTICLES"));
  const body = block.slice(0, block.indexOf("] as const"));
  return [...body.matchAll(/path:\s*([A-Z_]+_PATH)/g)].map((match) => match[1]);
}

describe("the blog index renders its article blocks from a list", () => {
  it("has a list of featured articles", () => {
    expect(page).toContain("export const FEATURED_ARTICLES");
    expect(featuredPaths().length).toBeGreaterThan(1);
  });

  it("maps over that list instead of writing a block per article", () => {
    expect(page).toContain("FEATURED_ARTICLES.map(");
    // The defect: a block whose card index is a literal, so two blocks can point
    // at the same card and at different articles. Cards 0-3 predate the list and
    // are untouched; nothing at or above the featured range may be written out.
    const literal = [...page.matchAll(/ui\.cards\[(\d+)\]/g)].map((match) => Number(match[1]));
    expect(literal.length, "no hand-written block at all?").toBeGreaterThan(0);
    expect(Math.max(...literal), "a featured card is written out by hand again").toBeLessThan(4);
  });

  it("gives every featured article its own card and no card goes unused", () => {
    const indexes = [...page.slice(page.indexOf("export const FEATURED_ARTICLES")).matchAll(/cardIndex:\s*(\d+)/g)].map(
      (m) => Number(m[1]),
    );
    expect(indexes.length).toBe(featuredPaths().length);
    expect(new Set(indexes).size, "two blocks share one card").toBe(indexes.length);
    // The first four cards belong to the hand-written blocks; the featured list
    // starts where they end.
    expect(Math.min(...indexes)).toBe(4);
  });

  it("points each featured entry at a path the router knows", () => {
    const app = code("client/src/App.tsx");
    const routers: Record<string, string> = {
      LONG_TERM_LEASE_ARTICLE_PATH: "/blog/location-longue-duree-maroc",
      NO_DEPOSIT_ARTICLE_PATH: "/blog/location-voiture-sans-caution",
      PAYMENT_ARTICLE_PATH: "/blog/location-voiture-sans-carte-credit",
    };
    for (const name of featuredPaths()) {
      const path = routers[name];
      expect(path, `${name} has no known route`).toBeTruthy();
      expect(app, `${path} is not routed`).toContain(`path={"${path}"}`);
      expect(copy, `${path} has no article copy`).toContain(`"${path.replace("/blog/", "")}": {`);
    }
  });
});
