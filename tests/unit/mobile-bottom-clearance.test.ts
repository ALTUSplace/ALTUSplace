/**
 * The fixed bottom navigation must never cover the last row of a page, and the
 * floating assistant must never sit on a form field.
 *
 * Measured at 390x844 on 2026-12-24: the `<main>` reserved `pb-16` (64px) while
 * the nav is about 4.25rem plus the safe-area inset, so on `/add-car` the
 * «رقم لوحة الترقيم» label was clipped by the bar; and the assistant bubble,
 * anchored to the inline edge, sat on top of the «السعر اليومي» label.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("the fixed bottom bar cannot cover page content", () => {
  it("reserves the bar's height plus the safe-area inset on the page wrapper", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain("pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0");
    // The old 64px reservation is what clipped the last label.
    expect(app).not.toContain('b2-main-content flex-1 pb-16');
  });
});

describe("the floating assistant stays off forms", () => {
  const widget = read("client/src/components/AIChatWidget.tsx");

  it("hides on the pages built around a form", () => {
    expect(widget).toContain("FORM_PATHS");
    for (const path of ["/add-car", "/host", "/agency-dashboard", "/checkout"]) {
      expect(widget, path).toContain(`\\/${path.replace("/", "")}`);
    }
  });

  it("checks the path before rendering the bubble", () => {
    expect(widget).toContain("if (FORM_PATHS.some((pattern) => pattern.test(path))) return null;");
  });
});
