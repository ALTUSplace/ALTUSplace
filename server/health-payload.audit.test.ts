import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { runtimeMetrics, recordQueryDeadlineHit, recordPreflightRecycle } from "./_core/runtimeMetrics";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("health payload instrumentation", () => {
  it("splits the database latency into preflight, query and pool age", () => {
    const app = read("server/_core/app.ts");
    // One opaque latencyMs could not say whether a slow first request was the
    // resume probe, the TCP connect or the query. These three can.
    expect(app).toContain("preflightMs: preflight.ms");
    expect(app).toContain("queryMs: Date.now() - queryStartedAt");
    expect(app).toContain("poolAgeMs: poolAgeMs()");
    expect(app).toContain("preflightRan: preflight.ran");
  });

  it("reports the deadline and preflight counters", () => {
    const app = read("server/_core/app.ts");
    expect(app).toContain("runtime: runtimeMetrics()");
    const before = runtimeMetrics();
    recordQueryDeadlineHit();
    recordPreflightRecycle();
    const after = runtimeMetrics();
    expect(after.queryDeadlineHits).toBe(before.queryDeadlineHits + 1);
    expect(after.preflightRecycles).toBe(before.preflightRecycles + 1);
    expect(typeof after.since).toBe("string");
  });

  it("stamps the pool age when the client is built and clears it on recycle", () => {
    const db = read("server/db.ts");
    expect(db).toContain("_poolCreatedAt = Date.now();");
    expect(db).toContain("_poolCreatedAt = 0;");
    expect(db).toContain("export function poolAgeMs()");
  });

  it("counts a deadline hit and a guard hit where they happen", () => {
    const trpc = read("server/_core/trpc.ts");
    expect(trpc).toContain("recordQueryDeadlineHit();");
    expect(trpc).toContain("recordConnectionGuardHit();");
  });

  it("probes with a one-second deadline, on the 2026-12-18 sample", () => {
    // latencyMs 4951 / preflightMs 4948 / queryMs 3 / poolAgeMs 15827: the
    // probe spent its whole five-second deadline being told a dead socket was
    // dead, then the database answered in 3 ms. One second, and the sample
    // stays next to the constant so nobody raises it back without reading it.
    const db = read("server/db.ts");
    expect(db).toContain("const PROBE_TIMEOUT_MS = 1_000;");
    expect(db).toContain("export async function preflightAfterResume(timeoutMs = PROBE_TIMEOUT_MS)");
    expect(db).toContain("preflightMs 4948");
    // The recycle behaviour is deliberately untouched.
    expect(db).toContain("{ recycleOnFailure: true }");
  });

  it("cannot probe twice for one request", () => {
    // The probe used to call getDb(), which runs the preflight, which calls the
    // probe: an unbounded loop that only stopped when the innermost timer fired.
    const db = read("server/db.ts");
    expect(db).toContain("if (_preflightInFlight) return;");
    const assertBlock = db.slice(db.indexOf("export async function assertDatabaseReachable"), db.indexOf("export async function preflightAfterResume"));
    expect(assertBlock).not.toContain("= await getDb();");
  });
});
