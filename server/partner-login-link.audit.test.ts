import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SPA_STATIC_ROUTES } from "../shared/routes/spaPaths";

/**
 * "Already registered? Enter the partner space" pointed at a page that does not
 * exist.
 *
 * The no-JS fallback of /become-partner linked to /partner/login, which returns
 * 404 with a blank page; the route is /partner-login. The rendered page linked
 * to /partner, which is the agency dashboard behind an access guard — so an
 * agency with no session was sent to a sign-in that refuses agency addresses
 * («هذا البريد مسجل كحساب غير مستأجر»). Both now point at the login.
 */

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("the already-registered link", () => {
  it("points at a route that exists", () => {
    expect(SPA_STATIC_ROUTES).toContain("/partner-login");
    expect(SPA_STATIC_ROUTES).not.toContain("/partner/login");
  });

  it("is right in the raw HTML a crawler reads", () => {
    const prerender = read("server/_core/prerender.ts");
    expect(prerender).toContain('href="/partner-login"');
    expect(prerender).not.toContain('href="/partner/login"');
  });

  it("is right in the static body the build writes, not only the runtime one", () => {
    // The served HTML for /become-partner comes from scripts/prerender.mjs, and
    // its fallback body still pointed at the dead route while the runtime
    // prerender was already correct. Found on the staged build of dcd4afe,
    // 2026-12-20: the page a crawler read carried <a href="/partner/login">.
    const staticPrerender = read("scripts/prerender.mjs");
    expect(staticPrerender).toContain('href="/partner-login"');
    expect(staticPrerender).not.toContain('href="/partner/login"');
  });

  it("is right on the rendered page, and goes to the login rather than the guarded dashboard", () => {
    const page = read("client/src/pages/PartnerWithUs.tsx");
    const at = page.indexOf("existingAgencyCta");
    expect(at).toBeGreaterThan(-1);
    const around = page.slice(Math.max(0, at - 300), at);
    expect(around).toContain('href="/partner-login"');
    expect(around).not.toContain('href="/partner"');
  });

  it("leaves the auth API path alone", () => {
    // `/api/auth/partner/login` is the endpoint the form posts to, not a page.
    expect(read("client/src/pages/PartnerLogin.tsx")).toContain('fetch("/api/auth/partner/login"');
  });
});
