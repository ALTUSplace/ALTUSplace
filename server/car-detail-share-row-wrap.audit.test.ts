import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The share row on the car page (label + favourite + WhatsApp + Facebook + copy
 * link) is wider than a 390px phone in French and English. Without wrapping it
 * pushed the whole page's layout viewport out to 425px (FR) and 405px (EN) and
 * clipped the copy-link label, so every section below it scrolled sideways.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const page = read("client/src/pages/CarDetails.tsx");

describe("car detail share row wraps on a phone", () => {
  it("wraps instead of forcing the layout viewport wider", () => {
    const start = page.indexOf("{/* Share Buttons");
    expect(start).toBeGreaterThan(-1);
    const row = page.slice(start, start + 600);
    expect(row).toContain("flex flex-wrap items-center gap-2");
    expect(row).not.toContain('className="flex items-center gap-2"');
  });

  it("keeps every share control in that one row", () => {
    const start = page.indexOf("{/* Share Buttons");
    const row = page.slice(start, page.indexOf("</div>", page.indexOf("copy.copyLink")) + 6);
    expect(row).toContain("handleShare('whatsapp')");
    expect(row).toContain("handleShare('facebook')");
    expect(row).toContain("handleShare('copy')");
    expect(row).toContain("FavoriteButton");
  });
});
