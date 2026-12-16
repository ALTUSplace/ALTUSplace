import type { Request, Response } from "express";
import { desc, like } from "drizzle-orm";

import { auditLogs } from "../../drizzle/schema";
import { getDb } from "../db";
import { logger } from "../_core/logger";

/**
 * A scheduled job that can fail silently is worse than no job at all: nobody
 * watches a dashboard tab, so a 401 from a missing secret, a schedule that was
 * never created, and a thrown handler all look exactly like a quiet night. Every
 * cron run now records what it did, and /api/health reports the newest record
 * per job so the daily health pass can alarm on silence.
 *
 * The record is an `audit_logs` row with actor_id 0 (the system actor: the table
 * has no foreign key on actor_id and no nullable actor), action `cron.<job>`.
 */
export type CronJobName = "ical-sync" | "lease-reminders" | "demo-cleanup";

export const CRON_HEARTBEAT_ACTIONS: Record<CronJobName, string> = {
  "ical-sync": "cron.ical-sync",
  "lease-reminders": "cron.lease-reminders",
  "demo-cleanup": "cron.demo-cleanup",
};

/** How stale a heartbeat may be before it counts as silence. */
export const CRON_MAX_AGE_MINUTES: Record<CronJobName, number> = {
  "ical-sync": 150, // hourly schedule
  "lease-reminders": 26 * 60, // daily schedule
  "demo-cleanup": 26 * 60,
};

type CronCounts = Record<string, number>;

function numericFields(body: unknown): CronCounts {
  if (!body || typeof body !== "object") return {};
  const counts: CronCounts = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (typeof value === "number" && Number.isFinite(value)) counts[key] = value;
  }
  return counts;
}

export async function recordCronRun(
  job: CronJobName,
  startedAt: Date,
  outcome: { ok: boolean; counts: CronCounts; error?: string | null },
): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    const finishedAt = new Date();
    await db.insert(auditLogs).values({
      actorId: 0,
      action: CRON_HEARTBEAT_ACTIONS[job],
      entityType: "cron",
      entityId: null,
      afterData: JSON.stringify({
        startedAt: startedAt.toISOString(),
        finishedAt: finishedAt.toISOString(),
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        ok: outcome.ok,
        counts: outcome.counts,
        error: outcome.error ?? null,
      }),
    });
  } catch (error) {
    // Never let the heartbeat break the job it is watching.
    logger.error("[cron] heartbeat write failed", {
      job,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Wrap a cron handler so every run leaves a record, whether it answered, threw,
 * or wrote nothing. Counts are read off the JSON body the handler sent.
 */
export function withCronHeartbeat(
  job: CronJobName,
  handler: (req: Request, res: Response) => Promise<unknown>,
): (req: Request, res: Response) => Promise<void> {
  return async (req: Request, res: Response) => {
    const startedAt = new Date();
    let payload: unknown = null;
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      payload = body;
      return originalJson(body);
    }) as Response["json"];
    let failure: string | null = null;
    try {
      await handler(req, res);
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
      throw error;
    } finally {
      await recordCronRun(job, startedAt, {
        ok: failure === null,
        counts: numericFields(payload),
        error: failure,
      });
    }
  };
}

export type CronHeartbeat = {
  job: CronJobName;
  lastRunAt: string | null;
  ok: boolean | null;
  counts: CronCounts;
  error: string | null;
  staleAfterMinutes: number;
  stale: boolean;
};

/** Newest heartbeat per job, for /api/health and the daily health pass. */
export async function readCronHeartbeats(now: Date = new Date()): Promise<CronHeartbeat[]> {
  const jobs = Object.keys(CRON_HEARTBEAT_ACTIONS) as CronJobName[];
  const empty: CronHeartbeat[] = jobs.map((job) => ({
    job,
    lastRunAt: null,
    ok: null,
    counts: {},
    error: null,
    staleAfterMinutes: CRON_MAX_AGE_MINUTES[job],
    stale: true,
  }));
  try {
    const db = await getDb();
    if (!db) return empty;
    const rows = await db
      .select({ action: auditLogs.action, afterData: auditLogs.afterData, createdAt: auditLogs.createdAt })
      .from(auditLogs)
      .where(like(auditLogs.action, "cron.%"))
      .orderBy(desc(auditLogs.createdAt))
      .limit(50);
    return jobs.map((job) => {
      const action = CRON_HEARTBEAT_ACTIONS[job];
      const row = rows.find((candidate) => candidate.action === action);
      const fallback = empty.find((item) => item.job === job)!;
      if (!row) return fallback;
      let parsed: { ok?: boolean; counts?: CronCounts; error?: string | null } = {};
      try {
        parsed = row.afterData ? JSON.parse(row.afterData) : {};
      } catch {
        parsed = {};
      }
      const ageMinutes = (now.getTime() - row.createdAt.getTime()) / 60_000;
      return {
        job,
        lastRunAt: row.createdAt.toISOString(),
        ok: parsed.ok ?? null,
        counts: parsed.counts ?? {},
        error: parsed.error ?? null,
        staleAfterMinutes: CRON_MAX_AGE_MINUTES[job],
        stale: ageMinutes > CRON_MAX_AGE_MINUTES[job],
      };
    });
  } catch {
    return empty;
  }
}
