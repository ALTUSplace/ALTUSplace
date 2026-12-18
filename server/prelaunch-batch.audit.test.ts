import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Three defects the pre-launch audit and its follow-up found on 2026-12-17/18.
 *
 * 1. The super-dashboard error banner only checked `isError`. React Query v5
 *    keeps `status: "success"` when a refetch fails with cached data, so a
 *    dashboard that loaded once and then lost the database showed stale numbers
 *    with no banner. Proven by rejecting `admin.super.*` on a loaded page: no
 *    banner appeared.
 * 2. The route announcer kept the previous language's page name in its live
 *    region, so a screen-reader user on the English site was handed the Arabic
 *    label «إتمام الحجز».
 * 3. `/api/auth/owner-status` reported `setupAvailable: true` whenever a token
 *    was configured, even with an owner already created, so /owner-login still
 *    offered a claim form that every attempt had refused since the owner existed.
 */

const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("pre-launch batch", () => {
  it("the dashboard banner treats a failed refetch as a failure", () => {
    const page = read("client/src/pages/SuperAdminDashboard.tsx");
    // The per-query failure test lives in one helper now; every dashboard query
    // must go through it, so a failed refetch still counts as a failure.
    expect(page).toContain("query.isError || query.isRefetchError || stalled");
    for (const query of ["kpis", "queue", "health"]) {
      expect(page, `${query} does not use the failure helper`).toContain(`failedOf(${query}, ${query}Stalled)`);
    }
    expect(page).toMatch(/loadFailed = sectionFailure\.failed/);
  });

  it("the live region is cleared when the language changes", () => {
    const hook = read("client/src/hooks/useRouteAnnouncer.ts");
    expect(hook).toContain("const { t, language } = useLanguage()");
    expect(hook).toContain("announcedLanguage");
    expect(hook).toMatch(/\[language\]\);/);
    expect(hook).toMatch(/first: "", second: ""/);
  });

  it("setupAvailable is false once an owner exists", () => {
    const server = read("server/_core/directAuth.ts");
    expect(server).toContain("setupAvailable: tokenConfigured && !configured");
  });
});
