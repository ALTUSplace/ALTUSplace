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

  it("leaves the preflight deadline alone until the split measurement exists", () => {
    // Deliberate: the 5s probe deadline is only shortened once the split says
    // the seconds are in the probe rather than in the connect.
    const db = read("server/db.ts");
    expect(db).toContain("export async function preflightAfterResume(timeoutMs = 5_000)");
  });
});
