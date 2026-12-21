/**
 * The profile page's colours come from the theme, not from a fixed palette.
 *
 * Kamal, 21 December 2026, with two screenshots: in light mode the «حفظ بيانات
 * الحساب» button rendered as a dark navy pill with dark text, so its label was
 * invisible, and the avatar block lost its fill. The cause is the palette
 * kill-switch in index.css: `bg-amber-500` resolves to the brand navy ramp, so
 * the old `bg-amber-500 text-slate-950` pair measured 1.19:1 in light mode while
 * it happened to read correctly in dark mode.
 *
 * Every colour on the page now comes from a design token (bg-bg-surface,
 * text-ink-primary, bg-accent-warm-soft, text-accent-amber, …), which resolves
 * the same way in both themes. This test is what keeps a stock palette class
 * from coming back.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(join(import.meta.dirname, "..", "client", "src", "pages", "Profile.tsx"), "utf8");

/** Tailwind's stock palette ramps, which the kill-switch re-points at brand hues. */
const STOCK_PALETTE =
  /\b(?:bg|text|border|ring|from|via|to|divide|outline|fill|stroke)-(?:slate|gray|grey|zinc|neutral|stone|amber|emerald|indigo|blue|purple|pink|rose|teal|cyan|lime|orange|yellow|violet|fuchsia)-\d{2,3}\b/g;

describe("the profile page resolves its colours through the theme", () => {
  it("carries no stock palette utility", () => {
    const found = [...page.matchAll(STOCK_PALETTE)].map((match) => match[0]);
    expect([...new Set(found)], "stock palette class on the profile page").toEqual([]);
  });

  it("carries no hard-coded hex colour", () => {
    expect(page).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("keeps the theme toggle and the save action on tokens", () => {
    expect(page).toContain("toggleTheme");
    expect(page).toContain('type="submit"');
    expect(page).toContain("bg-bg-surface");
    expect(page).toContain("text-ink-primary");
  });
});
