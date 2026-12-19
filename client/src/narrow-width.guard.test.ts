import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Narrow-width guards (docs/NARROW_WIDTH_RULES.md).
 *
 * Three phone-width defects reached production one evening - a card laid out at
 * 462px, a carousel leaking its overflow, a nav label clipping in its slot -
 * and each was patched where it was seen. These tests pin the rules those
 * three were instances of, so the next one fails here instead of on a phone.
 */

const read = (...parts: string[]) =>
  readFileSync(resolve(import.meta.dirname, ...parts), "utf8");

describe("narrow-width rule 3: a nav item has a fixed slot, its label may shorten", () => {
  const css = read("index.css");
  const block = (selector: string) => {
    const start = css.indexOf(selector);
    expect(start, `${selector} must exist in index.css`).toBeGreaterThan(-1);
    return css.slice(start, start + 900);
  };

  it("shares one grid with shrinkable tracks", () => {
    const inner = block(".mobile-bottom-nav__inner");
    expect(inner).toMatch(/grid-template-columns:\s*repeat\(\s*5\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/);
  });

  it("lets the item shrink and keeps a 44px target", () => {
    const item = block(".mobile-bottom-nav__item");
    expect(item).toMatch(/min-width:\s*0/);
    const minHeight = item.match(/min-height:\s*([\d.]+)rem/);
    expect(minHeight, "the nav item must declare a min-height").toBeTruthy();
    expect(Number(minHeight![1]) * 16).toBeGreaterThanOrEqual(44);
  });

  it("lets the label shorten instead of clipping", () => {
    const label = block(".mobile-bottom-nav__label");
    expect(label).toMatch(/min-width:\s*0/);
    expect(label).toMatch(/max-width:\s*100%/);
    expect(label).toMatch(/white-space:\s*nowrap/);
    expect(label).toMatch(/overflow:\s*hidden/);
    expect(label).toMatch(/text-overflow:\s*ellipsis/);
    // rem, so a larger text size shortens the label rather than clipping it
    expect(label).toMatch(/font-size:\s*[\d.]+rem/);
  });
});

describe("narrow-width rules 1 and 2: owned cards and rows", () => {
  it("a card's actions stack and fill the width on a phone", () => {
    const search = read("pages", "SearchV2.tsx");
    // The listing card's contact control is full width, never a fixed column.
    expect(search).toMatch(/w-full[^"]*min-h-\[44px\]|min-h-\[44px\][^"]*w-full/);
  });

  it("a share row does not wrap its labels mid-word", () => {
    const car = read("pages", "CarDetails.tsx");
    // The copy pill is nowrap and shortens its own label at phone width.
    expect(car).toMatch(/whitespace-nowrap/);
    expect(car).toMatch(/copyLinkShort/);
  });

  it("owned pages do not open a multi-column card grid at the base width", () => {
    for (const file of [
      ["pages", "SearchV2.tsx"],
      ["pages", "CarDetails.tsx"],
      ["pages", "HomeE1.tsx"],
    ] as const) {
      const src = read(...file);
      const bad = src.match(/(?<![:\w-])grid-cols-(?:[3-9]|1[0-2])\b/);
      expect(bad, `${file.join("/")} must prefix multi-column grids with a breakpoint`).toBeNull();
    }
  });
});
