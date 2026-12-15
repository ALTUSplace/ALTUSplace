import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { sdk } from "../_core/sdk";

/**
 * Guards Vercel Cron endpoints (/api/cron/*).
 *
 * The only header credential accepted in production is the shared secret Vercel
 * attaches to its own scheduled invocations when CRON_SECRET is configured:
 * `Authorization: Bearer <CRON_SECRET>`.
 *
 * The `x-vercel-cron` header is NOT a credential. Any client can send it, and it
 * used to be trusted on its own: `POST /api/cron/ical-sync` with
 * `x-vercel-cron: 1` ran the job for an anonymous caller. It is now ignored.
 *
 * The guard fails closed. With no CRON_SECRET in production every scheduled
 * request is rejected, because an endpoint anyone can trigger is worse than a
 * job that stops: the misconfiguration is logged once so it is visible instead
 * of silent.
 *
 * @param req  Incoming HTTP request
 * @param res  HTTP response
 * @param next Next middleware in the chain
 */
export function verifyCron(req: Request, res: Response, next: NextFunction): void {
  if (hasSchedulerCredential(req)) {
    next();
    return;
  }

  res.status(401).json({ error: "Unauthorized" });
}

/**
 * Defense-in-depth route guard for platform scheduled-task callbacks
 * (/api/scheduled/*, L-5).
 *
 * These endpoints are invoked by the Manus heartbeat scheduler with a signed
 * cron session (`cron_*` openId + `task_uid`), NOT by Vercel Cron, so
 * verifyCron alone would reject every production callback. This guard accepts
 * the shared CRON_SECRET bearer AND a valid platform cron session; the handler
 * still re-verifies `isCron && taskUid` before doing any work, so the route can
 * never run unauthenticated in production.
 *
 * @param req  Incoming HTTP request
 * @param res  HTTP response
 * @param next Next middleware in the chain
 */
export async function verifyScheduledTask(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (hasSchedulerCredential(req)) {
    next();
    return;
  }

  try {
    const user = await sdk.authenticateRequest(req);
    if (user.isCron && user.taskUid) {
      next();
      return;
    }
  } catch {
    // Invalid or expired platform session: fall through to a 401 below.
  }

  res.status(401).json({ error: "Unauthorized" });
}

let warnedMissingSecret = false;

/**
 * Shared scheduler trust signal. Outside production the check is bypassed so
 * cron flows can be exercised locally and in tests. In production only the
 * CRON_SECRET bearer counts: a spoofable header never does.
 */
function hasSchedulerCredential(req: Request): boolean {
  // Development / test: allow unauthenticated cron pings.
  if (process.env.NODE_ENV !== "production") return true;

  const secret = process.env.CRON_SECRET;
  if (!secret) {
    if (!warnedMissingSecret) {
      warnedMissingSecret = true;
      console.error(
        "[cron] CRON_SECRET is not configured: scheduled jobs are rejected until it is set in the environment",
      );
    }
    return false;
  }

  return bearerMatches(req.headers.authorization, secret);
}

/** Constant-time comparison of `Authorization: Bearer <secret>`. */
function bearerMatches(header: string | undefined, secret: string): boolean {
  const prefix = "Bearer ";
  if (typeof header !== "string" || !header.startsWith(prefix)) return false;
  const provided = Buffer.from(header.slice(prefix.length), "utf8");
  const expected = Buffer.from(secret, "utf8");
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}
