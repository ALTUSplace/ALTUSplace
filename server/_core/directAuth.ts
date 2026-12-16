import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";
import { ENV } from "./env";
import { logger } from "./logger";
import { parse as parseCookieHeader } from "cookie";
import { AUTH_INTENT_COOKIE } from "./routeGuard";
import { normalizeSecret, safeEqual } from "./secretUtils";
import { claimOwnerPassword, isOwnerConfigured, verifyOwnerPassword } from "./ownerAuth";

// Stable openId used for the fallback owner account when OWNER_OPEN_ID is not
// configured. The account is always persisted as SUPER_ADMIN.
export const DIRECT_OWNER_OPEN_ID = "owner-direct-login";
export const DIRECT_OWNER_NAME = "Platform Owner";
const MIN_PASSWORD_LENGTH = 8;

export { normalizeSecret } from "./secretUtils";

/**
 * Extract the candidate password from every place a runtime/framework might
 * put it:
 *  1. a pre-parsed JSON object on req.body (Vercel populates this before the
 *     Express handler runs);
 *  2. a raw string body (JSON, urlencoded, or plain text);
 *  3. the `x-owner-password` header — immune to serverless body-parsing quirks.
 */
export function extractPassword(req: Request): string | null {
  const body = (req as unknown as { body?: unknown }).body;

  if (typeof body === "string") {
    const text = body.trim();
    if (text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text) as { password?: unknown };
        if (typeof parsed?.password === "string") return parsed.password;
      } catch {
        // fall through to other strategies
      }
    }
    const match = /(?:^|&)password=([^&]*)/.exec(body);
    if (match) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
    if (text) return text;
  } else if (body && typeof body === "object") {
    const candidate = (body as { password?: unknown }).password;
    if (typeof candidate === "string") return candidate;
  }

  const header = req.headers["x-owner-password"];
  if (typeof header === "string" && header) return header;
  if (Array.isArray(header) && header[0]) return header[0];

  return null;
}

/** Header name carrying the first-run owner-setup token. */
export const OWNER_SETUP_TOKEN_HEADER = "x-owner-setup-token";

/**
 * Extract the one-shot bootstrap token from the request. Mirrors
 * `extractPassword`: prefers an explicit header, then a pre-parsed or raw body,
 * because hosting frameworks may consume the body before the handler runs.
 */
function extractSetupToken(req: Request): string | null {
  const header = req.headers[OWNER_SETUP_TOKEN_HEADER];
  if (typeof header === "string" && header) return header;
  if (Array.isArray(header) && header[0]) return header[0];

  const body = req.body as unknown;
  if (typeof body === "string") {
    const text = body.trim();
    if (text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text) as { setupToken?: unknown; ownerSetupToken?: unknown };
        const candidate = parsed?.setupToken ?? parsed?.ownerSetupToken;
        if (typeof candidate === "string") return candidate;
      } catch {
        // fall through to other strategies
      }
    }
    const match = /(?:^|&)(?:setupToken|ownerSetupToken)=([^&]*)/.exec(body);
    if (match) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
  } else if (body && typeof body === "object") {
    const parsed = body as { setupToken?: unknown; ownerSetupToken?: unknown };
    const candidate = parsed.setupToken ?? parsed.ownerSetupToken;
    if (typeof candidate === "string") return candidate;
  }

  return null;
}

/** Upsert the owner as SUPER_ADMIN and mint the standard session cookie. */
async function issueOwnerSession(req: Request, res: Response): Promise<void> {
  const openId = ENV.ownerOpenId || DIRECT_OWNER_OPEN_ID;
  await db.upsertUser({
    openId,
    name: DIRECT_OWNER_NAME,
    role: "SUPER_ADMIN",
    lastSignedIn: new Date(),
  });
  const sessionToken = await sdk.createSessionToken(openId, {
    name: DIRECT_OWNER_NAME,
    expiresInMs: ONE_YEAR_MS,
  });
  res.cookie(COOKIE_NAME, sessionToken, {
    ...getSessionCookieOptions(req),
    maxAge: ONE_YEAR_MS,
  });
}

/**
 * Owner authentication without the external OAuth portal.
 *
 *  GET  /api/auth/owner-status  -> { configured }
 *  POST /api/auth/owner-setup   -> first-run password claim (only when unset)
 *  POST /api/auth/direct-login  -> password login (env or DB hash)
 *
 * No credential is stored in the repository: the password hash and the session
 * signing secret live in the database (see ownerAuth.ts / sessionSecret.ts).
 */
export function registerDirectAuthRoutes(app: Express) {
  app.get("/api/auth/owner-status", async (req: Request, res: Response) => {
    // "setupAvailable: true" is free intelligence for anyone hunting the
    // bootstrap token: it announces that the owner account is still unclaimed.
    // It is answered only to a request that arrived through the operator's own
    // login intent (the short-lived b2_auth_intent cookie set by
    // startOwnerLogin), never to a bare unauthenticated GET.
    const hasAuthIntent = parseCookieHeader(req.headers.cookie ?? "")[AUTH_INTENT_COOKIE] === "1";
    const setupAvailable = hasAuthIntent && Boolean(normalizeSecret(ENV.ownerSetupToken));
    try {
      const configured = await isOwnerConfigured();
      res.json(hasAuthIntent ? { configured, setupAvailable } : { configured });
    } catch (error) {
      logger.warn("[DirectAuth] owner-status failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      res.json(hasAuthIntent ? { configured: false, setupAvailable } : { configured: false });
    }
  });

  app.post("/api/auth/owner-setup", async (req: Request, res: Response) => {
    // Gate the one-shot bootstrap behind a shared secret only the operator
    // knows. Without OWNER_SETUP_TOKEN the endpoint is closed, so an anonymous
    // caller can never claim SUPER_ADMIN during the deploy window.
    const expectedToken = normalizeSecret(ENV.ownerSetupToken);
    if (!expectedToken) {
      res.status(403).json({ error: "Owner setup is disabled.", reason: "setup_disabled" });
      return;
    }
    const providedToken = normalizeSecret(extractSetupToken(req));
    if (!providedToken || !safeEqual(providedToken, expectedToken)) {
      logger.warn("[DirectAuth] owner-setup rejected: bad or missing setup token");
      res.status(403).json({
        error: "Invalid or missing owner setup token.",
        reason: "invalid_setup_token",
      });
      return;
    }

    if (await isOwnerConfigured()) {
      res.status(403).json({ error: "Owner login is already configured.", reason: "already_configured" });
      return;
    }

    const provided = normalizeSecret(extractPassword(req));
    if (provided.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
        reason: "weak_password",
      });
      return;
    }

    try {
      const claimed = await claimOwnerPassword(provided);
      if (!claimed) {
        res.status(403).json({ error: "Owner login is already configured.", reason: "already_configured" });
        return;
      }
      await issueOwnerSession(req, res);
      logger.warn("[DirectAuth] owner password set via first-run setup");
      res.json({ success: true, role: "SUPER_ADMIN", redirectTo: "/admin/super/dashboard" });
    } catch (error) {
      logger.error("Owner setup failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(500).json({ error: "Owner setup failed.", reason: "server_error" });
    }
  });

  app.post("/api/auth/direct-login", async (req: Request, res: Response) => {
    const configured = await isOwnerConfigured();
    if (!configured) {
      res.status(404).json({ error: "Direct login is disabled.", reason: "not_configured" });
      return;
    }

    const provided = normalizeSecret(extractPassword(req));
    const match = provided.length > 0 && (await verifyOwnerPassword(provided));

    // Diagnostic log (masked): never logs the secret, only shapes/lengths.
    // logger.warn (not .info) because info is suppressed when NODE_ENV=production
    // on Vercel; warn always reaches the function logs.
    logger.warn("[DirectAuth] login attempt", {
      hasProvided: provided.length > 0,
      providedLength: provided.length,
      match,
    });

    if (!match) {
      const reason = provided.length > 0 ? "password_mismatch" : "missing_password";
      res.status(401).json({ error: "Invalid credentials.", reason });
      return;
    }

    try {
      await issueOwnerSession(req, res);
      res.json({ success: true, role: "SUPER_ADMIN", redirectTo: "/admin/super/dashboard" });
    } catch (error) {
      logger.error("Direct login failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(500).json({ error: "Direct login failed.", reason: "server_error" });
    }
  });
}
