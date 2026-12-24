import { describe, expect, it } from "vitest";
import { isStripHiddenPath } from "./stripHiddenPaths";

/**
 * The visitor strip belongs on browse pages, not on a page built around one
 * action. This test exists because the first fix listed only the agency signup
 * routes and the strip stayed on `/owner-login`, `/login` and `/register`; an
 * auditor found it on a login screen after the fix shipped.
 */
describe("the seasonal strip is hidden on partner and account pages", () => {
  it("hides it on every sign-in and signup screen", () => {
    for (const path of [
      "/partner-login",
      "/owner-login",
      "/login",
      "/register",
      "/reset-password",
      "/reset-password/abc123",
      "/agency/login",
      "/agency/register",
      "/become-agency",
      "/fr/become-agency",
      "/en/become-agency",
      "/become-partner",
      "/become-partner/car-rental",
    ]) {
      expect(isStripHiddenPath(path), path).toBe(true);
    }
  });

  it("hides it in the partner workspace and the admin area", () => {
    for (const path of [
      "/add-car",
      "/agency-dashboard",
      "/host",
      "/host/settings",
      "/host-dashboard",
      "/partner-dashboard",
      "/dashboard",
      "/partner",
      "/admin",
      "/admin/moderation",
    ]) {
      expect(isStripHiddenPath(path), path).toBe(true);
    }
  });

  it("keeps it on the pages a visitor browses", () => {
    for (const path of ["/", "/search", "/car/9", "/property/13", "/city/marrakech", "/locations", "/faq", "/contact"]) {
      expect(isStripHiddenPath(path), path).toBe(false);
    }
  });

  it("ignores a query string, a hash and a trailing slash", () => {
    expect(isStripHiddenPath("/partner-login?redirect=%2Fhost")).toBe(true);
    expect(isStripHiddenPath("/partner-login/")).toBe(true);
    expect(isStripHiddenPath("/host/settings#fleet")).toBe(true);
    // A prefix must end at a path segment: /login-help is not /login.
    expect(isStripHiddenPath("/login-help")).toBe(false);
    expect(isStripHiddenPath("/partners-guide")).toBe(false);
  });

  it("matches a locale-prefixed route by its unprefixed path", () => {
    expect(isStripHiddenPath("/fr/become-agency")).toBe(true);
    expect(isStripHiddenPath("/en/become-agency")).toBe(true);
    expect(isStripHiddenPath("/fr/become-partner")).toBe(true);
    expect(isStripHiddenPath("/fr/partner-login")).toBe(true);
    // And a browse page in a locale still keeps the strip.
    expect(isStripHiddenPath("/fr/car/9")).toBe(false);
    expect(isStripHiddenPath("/en/search")).toBe(false);
    expect(isStripHiddenPath("/fr")).toBe(false);
  });
});
