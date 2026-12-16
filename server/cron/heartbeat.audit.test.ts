import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

/**
 * A scheduled job that can fail silently is worse than no job. These contracts
 * pin the schedule to the repo (not a dashboard tab) and pin a heartbeat to
 * every run, so the daily health pass can alarm on silence.
 */
describe("cron scheduling and heartbeat contracts", () => {
  it("declares the schedules in vercel.json", () => {
    const vercel = JSON.parse(read("vercel.json")) as { crons?: Array<{ path: string; schedule: string }> };
    expect(vercel.crons?.length).toBeGreaterThanOrEqual(2);
    const byPath = new Map((vercel.crons ?? []).map((cron) => [cron.path, cron.schedule]));
    expect(byPath.get("/api/cron/ical-sync")).toBe("0 * * * *");
    expect(byPath.get("/api/cron/lease-reminders")).toBe("30 7 * * *");
  });

  it("answers Vercel Cron's GET as well as a manual POST", () => {
    const app = read("server/_core/app.ts");
    for (const path of ["ical-sync", "lease-reminders"]) {
      expect(app).toContain(`app.get("/api/cron/${path}"`);
      expect(app).toContain(`app.post("/api/cron/${path}"`);
    }
  });

  it("wraps every cron handler in the heartbeat", () => {
    const app = read("server/_core/app.ts");
    expect(app).toContain('withCronHeartbeat("ical-sync", icalSyncHandler)');
    expect(app).toContain('withCronHeartbeat("lease-reminders", leaseRemindersHandler)');
    expect(app).toContain('withCronHeartbeat("demo-cleanup", demoCleanupHandler)');
  });

  it("reports the newest heartbeat per job on /api/health", () => {
    const app = read("server/_core/app.ts");
    expect(app).toContain("const crons = await readCronHeartbeats();");
    expect(app).toMatch(/status: healthy \? "ok" : "degraded",\s*database,\s*crons,/);
  });

  it("records start, finish, counts and error, and never breaks the job", () => {
    const heartbeat = read("server/cron/heartbeat.ts");
    expect(heartbeat).toContain("startedAt: startedAt.toISOString()");
    expect(heartbeat).toContain("finishedAt: finishedAt.toISOString()");
    expect(heartbeat).toContain("durationMs:");
    expect(heartbeat).toContain("counts: outcome.counts");
    expect(heartbeat).toContain("error: outcome.error ?? null");
    expect(heartbeat).toContain("// Never let the heartbeat break the job it is watching.");
    expect(heartbeat).toContain('"ical-sync": 150');
    expect(heartbeat).toContain('"lease-reminders": 26 * 60');
  });
});
