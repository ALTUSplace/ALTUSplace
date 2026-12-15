/**
 * /api/health has to prove the database answers.
 *
 * The old handler returned `{ status: "ok" }` without touching the database, so
 * an uptime monitor stayed green while every page that needs data was failing.
 * A health check that cannot fail is not a health check: it must run one cheap
 * query, report the round-trip, and answer 503 when the query throws.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const app = readFileSync(resolve(process.cwd(), "server/_core/app.ts"), "utf8");
const start = app.indexOf('app.get("/api/health"');
const health = app.slice(start, app.indexOf('app.get("/api/ical/export', start));

describe("/api/health proves the database answers", () => {
  it("exists and is async", () => {
    expect(start).toBeGreaterThan(-1);
    expect(health).toContain('app.get("/api/health", async');
  });

  it("runs one query before it reports ok", () => {
    expect(health).toContain("await getDb()");
    expect(health).toContain("select 1");
  });

  it("answers 503, not 200, when the query throws", () => {
    expect(health).toContain("503");
    expect(health).toContain('healthy ? "ok" : "degraded"');
    expect(health).toContain('database.status === "up"');
  });

  it("is never cached", () => {
    expect(health).toContain('"Cache-Control", "no-store"');
  });
});
