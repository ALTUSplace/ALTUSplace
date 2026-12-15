/**
 * GA4 must count every page, not just the landing page.
 *
 * The SPA never reloads, so `gtag("config")` alone sends exactly one page_view
 * per session and every later route change is invisible. That is why the
 * property showed no navigation at all. The component now turns config's own
 * page_view off and sends one per route, after consent.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/components/ConsentAnalytics.tsx"), "utf8");

describe("ConsentAnalytics measures navigation", () => {
  it("turns off the automatic page_view on config", () => {
    expect(source).toContain("send_page_view: false");
  });

  it("sends a page_view with the path, the URL and the title", () => {
    expect(source).toContain('gtag("event", "page_view"');
    expect(source).toContain("page_path");
    expect(source).toContain("page_location");
    expect(source).toContain("page_title");
  });

  it("reacts to the router location, not only to mount", () => {
    expect(source).toContain("useLocation");
    expect(source).toMatch(/\}, \[location, ready\]\);/);
  });

  it("stays behind consent", () => {
    expect(source).toContain("hasLegalConsent()");
  });
});
