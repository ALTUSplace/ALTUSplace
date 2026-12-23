import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Guard for the 2026-12-17 outage shape: database-backed requests that never
 * answered at all — no body, no headers, no error, 95 seconds and counting —
 * while every admin panel sat in a skeleton. Silence is not a loading state.
 */

const root = new URL("../", import.meta.url).pathname;
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("a query that cannot answer fails loudly", () => {
  it("wraps every procedure in a query deadline", () => {
    const trpc = read("server/_core/trpc.ts");
    // The chain may carry more middleware after these two, but the deadline and
    // the connection guard must still be the first two, in that order: a
    // procedure that answers must answer inside its deadline, and a mutation
    // must prove the pool before it writes anything.
    expect(trpc).toContain(
      "export const publicProcedure = t.procedure.use(queryDeadline).use(connectionGuard).use(readOnlyGuard);",
    );
    expect(trpc).toContain("export const QUERY_DEADLINE_MS");
    expect(trpc).toContain('if (opts.type !== "query") return opts.next();');
    expect(trpc).toContain('code: "TIMEOUT"');
  });

  it("keeps the deadline inside a sane band", () => {
    const trpc = read("server/_core/trpc.ts");
    expect(trpc).toContain("return 20_000;");
    expect(trpc).toContain("Math.min(60_000, Math.max(1_000,");
  });

  it("the super dashboard reports a failed or stalled load instead of showing skeletons forever", () => {
    const page = read("client/src/pages/SuperAdminDashboard.tsx");
    expect(page).toContain("useStalledQuery(");
    // 2026-12-18: `isError` alone missed a failed *refetch* (React Query keeps
    // status "success" and sets `isRefetchError`), so a loaded dashboard that
    // lost the database showed stale numbers with no banner.
    expect(page).toContain("query.isError || query.isRefetchError || stalled");
    expect(page).toContain("failedOf(kpis, kpisStalled)");
    expect(page).toContain("failedOf(queue, queueStalled)");
    expect(page).toContain("failedOf(health, healthStalled)");
    // 2026-12-18: the stall was watched on the union of the three queries, so one
    // slow KPI aggregate put the whole dashboard into its failed state and the
    // health card reported failure while its own request had answered in 532 ms.
    // Each query is watched on its own now, and the banner names the section.
    expect(page).toContain("useStalledQuery(kpis.isPending)");
    expect(page).toContain("useStalledQuery(queue.isPending)");
    expect(page).toContain("useStalledQuery(health.isPending)");
    expect(page).not.toContain("kpis.isPending || queue.isPending || health.isPending");
    expect(page).toContain("const loadFailed = sectionFailure.failed;");
    expect(page).toContain("تعذر تحميل {sectionFailure.what}");
    expect(page).toContain("إعادة المحاولة");
    expect(page).toContain('role="alert"');
  });

  it("the health card never renders a status it did not receive", () => {
    const page = read("client/src/pages/SuperAdminDashboard.tsx");
    // With no data and a failed read, the card used to fall through to
    // `data?.db.ok ? 'متصلة' : 'غير متاحة'` and announce the database was down.
    expect(page).toContain("failed && !data");
    expect(page).toContain("تعذر قراءة صحة النظام");
    expect(page).toContain("هادشي ماشي معناه أنهم طايحين");
  });

  it("the stall hook exists and clears when the query settles", () => {
    const hook = read("client/src/hooks/useStalledQuery.ts");
    expect(hook).toContain("export function useStalledQuery(");
    expect(hook).toContain("clearTimeout(timer)");
    expect(hook).toContain("setStalled(false)");
  });
});

describe("a caller that cannot get a connection fails before it writes", () => {
  it("checks the pool with a deadline before any mutation starts", () => {
    const trpc = read("server/_core/trpc.ts");
    expect(trpc).toContain('if (opts.type !== "mutation") return opts.next();');
    expect(trpc).toContain("await assertDatabaseReachable(5_000);");
    expect(trpc).toContain("t.procedure.use(queryDeadline).use(connectionGuard)");
    const db = read("server/db.ts");
    expect(db).toContain("export async function assertDatabaseReachable(");
    expect(db).toContain("DB_ACQUIRE_TIMEOUT");
  });

  it("retires pooled connections on a bounded lifetime", () => {
    const db = read("server/db.ts");
    expect(db).toContain("max_lifetime: connectionMaxLifetimeMs() / 1000,");
    expect(db).toContain("return 60_000;");
    // Limits that were already there must not be quietly relaxed.
    expect(db).toContain("connect_timeout: 10,");
    expect(db).toContain("idle_timeout: 10,");
    expect(db).toContain("keep_alive: 10,");
    // Transaction-pooler safe: prepared statements cannot survive a pooled hop.
    expect(db).toContain("prepare: false,");
    expect(db).toContain("return 15_000;");
  });
});

describe("the function runs beside the database", () => {
  it("pins the function region to Frankfurt", () => {
    const vercel = JSON.parse(read("vercel.json"));
    // Supabase lives in eu-central-1; the Hobby plan allows one region, and
    // iad1 (Washington) made every query cross the Atlantic.
    expect(vercel.regions).toEqual(["fra1"]);
  });
});

describe("a resumed instance does not reuse sockets that died while it slept", () => {
  it("probes liveness after an idle gap and recycles the pool when the probe loses", () => {
    const db = read("server/db.ts");
    expect(db).toContain("export async function preflightAfterResume(");
    expect(db).toContain("await preflightAfterResume();");
    expect(db).toContain("await recyclePool();");
    expect(db).toContain("_lastQueryAt = Date.now();");
    expect(db).toContain("DB_RESUME_PROBE_MS");
    expect(db).toContain("return 10_000;");
  });
});
