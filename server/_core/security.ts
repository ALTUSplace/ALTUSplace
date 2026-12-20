import type { Express, NextFunction, Request, Response } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { CSP_HEADER_VALUE, DEV_CSP_HEADER_VALUE } from "../../shared/security/csp";
import { ENV } from "./env";
import { logger } from "./logger";

export type RateLimitOptions = { windowMs: number; max: number; message?: string };
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function clientIp(req: Request): string {
  // Use Express's trust-proxy resolved address (app.set("trust proxy", 1))
  // instead of the client-supplied X-Forwarded-For header, whose left-most
  // entry can be spoofed to rotate the rate-limit bucket and bypass every
  // limit (auth/payment brute-force included). Exported so the in-router spam
  // guards (M-6) bucket on the exact same identifier as the HTTP tiers.
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function pruneBuckets(now: number): void {
  if (buckets.size < 5000) return;
  buckets.forEach((bucket, key) => {
    if (bucket.resetAt <= now) buckets.delete(key);
  });
}

/**
 * Query-stripped path of the ORIGINAL url, i.e. with the `/api` mount prefix
 * still attached.
 *
 * `app.use("/api/", fn)` strips the mount path from `req.url` (and therefore
 * from `req.path`), so a health check arrives with `req.path` equal to
 * "/health". That is exactly why the old health guard — which compared
 * `req.path` against the full `/api`-prefixed string — was dead code (audit
 * finding C6) and why `/api/health` returned 429 under load.
 * `originalUrl` is the only reliable input for a mount-agnostic matcher.
 */
function originalPath(req: { originalUrl?: string; url?: string; path?: string }): string {
  const raw = req.originalUrl || req.url || req.path || "";
  const q = raw.indexOf("?");
  return q === -1 ? raw : raw.slice(0, q);
}

/** Health probes are exempt from EVERY tier (monitoring must never be throttled). */
function isHealthProbe(req: { originalUrl?: string; url?: string; path?: string }): boolean {
  const p = originalPath(req);
  return p === "/api/health" || p === "/health" || p === "/healthz";
}

// ── Distributed limiter (audit finding M-4) ─────────────────────────────────
// The Map above is per-instance: on Vercel every serverless instance gets its
// own budget (`max x instances`), reset on cold starts and not shared across
// regions. When Upstash Redis is configured, rate limiting runs through
// @upstash/ratelimit (atomic sliding window on the shared store) so all
// instances/regions enforce ONE budget. Without Redis (local dev / CI) the
// Map stays as the fallback, with a loud one-time warning.
let cachedRedis: Redis | null | undefined;

function getSharedRedis(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  if (!ENV.redisUrl || !ENV.redisToken) {
    cachedRedis = null;
    return cachedRedis;
  }
  try {
    cachedRedis = new Redis({ url: ENV.redisUrl, token: ENV.redisToken });
  } catch (error) {
    cachedRedis = null;
    logger.error("[RateLimit] Failed to initialize Upstash Redis; using the in-memory fallback", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
  return cachedRedis;
}

const distributedLimiters = new Map<string, Ratelimit>();

function getDistributedLimiter(namespace: string, windowMs: number, max: number): Ratelimit | null {
  const redis = getSharedRedis();
  if (!redis) return null;
  let limiter = distributedLimiters.get(namespace);
  if (!limiter) {
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(max, `${windowSeconds} s` as Duration),
      prefix: namespace,
      // Bounded wait: a slow shared store must never stall API responses. On
      // timeout the SDK resolves with { success: true, reason: "timeout" } and
      // the middleware degrades to the per-instance bucket below.
      timeout: 1000,
      analytics: false,
    });
    distributedLimiters.set(namespace, limiter);
  }
  return limiter;
}

let warnedAboutMemoryFallback = false;

function warnMemoryFallback(reason: string): void {
  if (warnedAboutMemoryFallback) return;
  warnedAboutMemoryFallback = true;
  logger.warn(
    `[RateLimit] ${reason} Falling back to the in-memory Map: budgets are per-instance ` +
      "(max x instances) and reset on cold starts. Configure UPSTASH_REDIS_REST_URL / " +
      "UPSTASH_REDIS_REST_TOKEN for distributed enforcement.",
    { hint: "distributed_rate_limit" },
  );
}

/** Result of one counter check against a single (namespace, identifier) bucket. */
export type RateLimitCheck = {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
  count: number;
};

/**
 * Consume one token from the per-instance Map bucket. Pure counter — no
 * headers, no response — shared by the Express fallback middleware below and
 * the in-router tRPC spam guards (M-6, `checkRateLimit`), so every surface
 * enforces the same budget through one implementation.
 */
export function consumeLocalRateLimit(
  namespace: string,
  windowMs: number,
  max: number,
  identifier: string,
): RateLimitCheck {
  const now = Date.now();
  pruneBuckets(now);
  const key = `${namespace}:${identifier}`;
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, limit: max, remaining: max - 1, reset: now + windowMs, count: 1 };
  }
  current.count += 1;
  return {
    success: current.count <= max,
    limit: max,
    remaining: Math.max(0, max - current.count),
    reset: current.resetAt,
    count: current.count,
  };
}

/** Per-instance sliding window — the fallback when the shared store is absent. */
/**
 * Refuse a rate-limited request in the protocol the caller speaks.
 *
 * The tRPC client parses every response as a tRPC envelope. Answering a tRPC
 * call with `{error:"..."}` is what made the agency's Accept button say
 * "Unable to transform response from server" on a 429 while the server had done
 * nothing at all — a limiter doing its job, reported to the user as corruption.
 * REST routes keep the plain body they have always had.
 */
function rejectRateLimited(req: Request, res: Response, message: string): void {
  res.setHeader("Retry-After", "60");
  const path = `${req.path ?? ""}`;
  const url = `${req.originalUrl ?? req.url ?? ""}`;
  const isTrpc = path.startsWith("/trpc") || url.includes("/api/trpc/");
  if (!isTrpc) {
    res.status(429).json({ error: message });
    return;
  }
  const failure = {
    error: {
      json: {
        message,
        code: -32029, // TRPC_ERROR_CODE_KEY.TOO_MANY_REQUESTS
        data: { code: "TOO_MANY_REQUESTS", httpStatus: 429 },
      },
    },
  };
  // A batched call expects one result per procedure; anything else is, again, a
  // response the client cannot map.
  const batched = /[?&]batch=1\b/.test(url);
  if (!batched) {
    res.status(429).json(failure);
    return;
  }
  let count = 1;
  try {
    const raw = (req.query?.input as string | undefined) ?? "";
    if (raw) count = Math.max(1, Object.keys(JSON.parse(raw)).length);
  } catch {
    count = 1;
  }
  res.status(429).json(Array.from({ length: count }, () => failure));
}

function localRateLimit(namespace: string, windowMs: number, max: number, message: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = consumeLocalRateLimit(namespace, windowMs, max, clientIp(req));
    res.setHeader("RateLimit-Limit", String(result.limit));
    res.setHeader("RateLimit-Remaining", String(result.remaining));
    // A freshly opened bucket previously carried only limit + remaining; keep
    // that exact header shape (pinned by tests/integration/rate-limiter.test.ts).
    if (result.count > 1) {
      res.setHeader("RateLimit-Reset", String(Math.max(0, Math.ceil((result.reset - Date.now()) / 1000))));
    }
    if (!result.success) {
      rejectRateLimited(req, res, message);
      return;
    }
    next();
  };
}

/**
 * Rate limiter middleware factory.
 *
 * Redis-backed (M-4) when Upstash is configured, in-memory otherwise. The
 * fallback path is fully synchronous; the distributed path returns a promise
 * whose rejections are caught internally (degrade to the local bucket).
 */
export function createRateLimiter(options: RateLimitOptions & { namespace?: string }) {
  const { windowMs, max } = options;
  const message = options.message ?? "Too many requests, try again later.";
  const namespace = options.namespace ?? `rl:${max}:${windowMs}`;
  const local = localRateLimit(namespace, windowMs, max, message);

  return (req: Request, res: Response, next: NextFunction): void | Promise<void> => {
    if (req.method === "OPTIONS" || isHealthProbe(req)) return next();
    const distributed = getDistributedLimiter(namespace, windowMs, max);
    if (!distributed) {
      warnMemoryFallback("Upstash Redis is not configured.");
      return local(req, res, next);
    }
    return distributed
      .limit(clientIp(req))
      .then(result => {
        if (result.reason === "timeout") {
          warnMemoryFallback("The shared Redis limiter timed out.");
          return local(req, res, next);
        }
        res.setHeader("RateLimit-Limit", String(result.limit));
        res.setHeader("RateLimit-Remaining", String(Math.max(0, result.remaining)));
        res.setHeader("RateLimit-Reset", String(Math.max(0, Math.ceil((result.reset - Date.now()) / 1000))));
        if (!result.success) {
          rejectRateLimited(req, res, message);
          return;
        }
        next();
      })
      .catch(error => {
        // Hard failure (bad token, network error, ...): keep enforcing the
        // per-instance bucket instead of failing open with no limit at all.
        warnMemoryFallback("The shared Redis limiter is unreachable.");
        logger.error("[RateLimit] Upstash Redis limit check failed", {
          error: error instanceof Error ? error.message : String(error),
        });
        local(req, res, next);
      });
  };
}

/**
 * Identifier-only counter check (M-6): same store and fallback policy as
 * `createRateLimiter`, but callable outside Express — the tRPC spam guards
 * run inside the router, where there is no `req`/`res` pair to mutate.
 */
export async function checkRateLimit(
  identifier: string,
  options: RateLimitOptions & { namespace: string },
): Promise<RateLimitCheck> {
  const { namespace, windowMs, max } = options;
  const distributed = getDistributedLimiter(namespace, windowMs, max);
  if (distributed) {
    try {
      const result = await distributed.limit(identifier);
      if (result.reason !== "timeout") {
        return {
          success: result.success,
          limit: result.limit,
          remaining: Math.max(0, result.remaining),
          reset: result.reset,
          count: Math.max(1, result.limit - result.remaining),
        };
      }
      warnMemoryFallback("The shared Redis limiter timed out.");
    } catch (error) {
      warnMemoryFallback("The shared Redis limiter is unreachable.");
      logger.error("[RateLimit] Upstash Redis limit check failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  } else {
    warnMemoryFallback("Upstash Redis is not configured.");
  }
  return consumeLocalRateLimit(namespace, windowMs, max, identifier);
}

/**
 * ---------------------------------------------------------------------------
 * TIERED API RATE LIMITING (audit findings C5 / C6 / C7)
 * ---------------------------------------------------------------------------
 *
 * C5 — the old design funnelled EVERY /api request through one 100-req/15-min
 *       bucket (~6.7 req/min/IP) *and* routed `auth.me` through the 5/min
 *       strict bucket. In the audit load test that produced 58% 429s on
 *       ordinary listing reads and 100% 429s on session checks: legitimate
 *       users were locked out while a brute-forcer got the same 5/min budget
 *       as a page load. It also meant a client polling `auth.me` on every
 *       mount could spend the whole shared budget and break every other API
 *       call on that IP.
 *
 * C6 — the health guard compared `req.path` against the full `/api`-prefixed
 *       path. That check was dead code: `app.use("/api/", fn)` strips the
 *       mount prefix, so health checks arrived as "/health" and were
 *       throttled. The audit's health probe returned 429.
 *
 * C7 — buckets used to live in process memory only: on Vercel each serverless
 *       instance had its own Map, so the effective ceiling was
 *       `max x instances`, reset on every cold start and was not shared
 *       across regions.
 *       FIXED (M-4): with Upstash Redis configured every tier runs on
 *       @upstash/ratelimit — one atomic sliding window on the shared store for
 *       all instances and regions. The in-memory Map remains only as the
 *       local-dev fallback (with a one-time warning).
 *
 * Tiers (per tier+IP bucket, independent of each other):
 *   exempt        OPTIONS, /api/health                 — never throttled
 *   media         /storage/* media proxy (GET only)    — 240/min
 *   public-read   listings.*, cities.* (GET only)      — 500/min
 *   session-read  auth.me, notifications.* (GET only)  — 300/min
 *   standard      everything else                      — 300/min
 *   strict-*      auth / booking / payment surfaces    — 5/min (own buckets)
 *   spam-guard    public side-effect mutations         — 5-60/min (M-6, in-router)
 *
 * Batches: tRPC GET batches arrive as `/api/trpc/a,b,c`, so a single HTTP
 * request can carry several procedures. One response cannot be half-throttled,
 * therefore the batch takes its MOST RESTRICTIVE member's tier. With the
 * client-side fix (`AUTH_ME_QUERY_OPTIONS`: staleTime 5min, no refetch on
 * mount) `auth.me` is fetched once per session, so real navigation stays out
 * of the session-read tier.
 */
export type ApiRateTier =
  | "exempt"
  | "public-read"
  | "session-read"
  | "standard"
  | "strict-auth"
  | "strict-booking"
  | "strict-payment";

/** Strict buckets per minute per IP: auth 5 (brute-force surface), booking 20 and
 *  payment 10 (a working agency or a paying renter, not an attacker). */
export const authStrictLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 5,
  namespace: "rl:strict:auth:5:60000",
  message: "Too many auth attempts. Try again in a minute.",
});
export const bookingStrictLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  // 5/min was below what one agency does while working a queue, and because the
  // in-memory fallback counts per instance the effective budget was unpredictable.
  max: 20,
  namespace: "rl:strict:booking:5:60000",
  message: "Too many booking attempts. Try again in a minute.",
});
export const paymentStrictLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  namespace: "rl:strict:payment:5:60000",
  message: "Too many payment attempts. Try again in a minute.",
});

/** Tier A — public catalogue reads. */
export const publicReadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 500,
  namespace: "rl:tier:public-read:500:60000",
  message: "Too many requests. Try again in a minute.",
});
/** Tier C — session reads (auth.me / notifications), its OWN bucket. */
export const sessionReadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  namespace: "rl:tier:session-read:300:60000",
  message: "Too many session checks. Try again in a minute.",
});
/** Residual bucket for everything else (replaces the old 100/15min budget). */
export const standardApiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  namespace: "rl:tier:standard:300:60000",
  message: "Too many requests. Try again in a minute.",
});

/**
 * Media bucket (audit finding M-5): `/storage/*` sits OUTSIDE the `/api/`
 * mount, so it never hit `apiRateLimit` — yet every request mints a Supabase
 * signed URL (paid API call) and the proxy marks the redirect `no-store`, so
 * browsers re-request every image on each navigation.
 *
 * 240/min/IP (4 req/s): a search page lazy-loads up to 50 images and heavy
 * multi-page browsing stays under the cap, while a scraper hammering the
 * proxy loses >95% of its throughput. Tighter limits (5/min) would break
 * galleries; the goal here is bounding cost, not credential-style throttling.
 */
export const storageProxyLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 240,
  namespace: "rl:tier:storage:240:60000",
  message: "Too many media requests. Try again in a minute.",
});

/**
 * In-router spam guards (audit finding M-6). These mutations are public or
 * user-facing and their HTTP tier can only ever be `standard` (300/min): the
 * path classifier sees `/api/trpc/...` and cannot know that one call floods
 * every admin mailbox or writes analytics rows. Each surface therefore gets
 * its own per-IP bucket, enforced inside the tRPC router (`spamGuard` in
 * `_core/trpc.ts`) against the same store as the HTTP tiers — Redis when
 * configured, in-memory fallback otherwise.
 *
 *   leadRequest    requestListing.create   — 10/min/IP: public lead form;
 *                  rotating phone numbers floods every admin mailbox.
 *   supportTicket  supportTickets.create   — 5/min/IP: notifies EVERY admin.
 *   comment        comments.create         — 10/min/IP: authored content.
 *   listingEvent   listings.trackEvent     — 60/min/IP: every listing view /
 *                  WhatsApp click writes a row. A browsing visitor must never
 *                  be blocked; a script cannot exceed one write per second.
 */
export type SpamGuardSurface = "leadRequest" | "supportTicket" | "comment" | "listingEvent" | "longTermLead";

export const SPAM_GUARD_LIMITS: Record<SpamGuardSurface, RateLimitOptions & { namespace: string }> = {
  leadRequest: {
    windowMs: 60 * 1000,
    max: 10,
    namespace: "rl:spam:lead-request:10:60000",
    message: "Too many requests. Try again in a minute.",
  },
  supportTicket: {
    windowMs: 60 * 1000,
    max: 5,
    namespace: "rl:spam:support-ticket:5:60000",
    message: "Too many support tickets. Try again in a minute.",
  },
  comment: {
    windowMs: 60 * 1000,
    max: 10,
    namespace: "rl:spam:comment:10:60000",
    message: "Too many comments. Try again in a minute.",
  },
  listingEvent: {
    windowMs: 60 * 1000,
    max: 60,
    namespace: "rl:spam:listing-event:60:60000",
    message: "Too many requests. Try again in a minute.",
  },
  // The long-term rental form is the one public surface that writes a row and
  // emails the owner on every submit, and it has no login in front of it. A
  // real visitor sends one; five a minute is already a person correcting
  // themselves, and anything above it is a script filling the inbox.
  longTermLead: {
    windowMs: 60 * 1000,
    max: 5,
    namespace: "rl:spam:long-term-lead:5:60000",
    message: "Too many requests. Try again in a minute.",
  },
};

/**
 * Least -> most restrictive. A batch takes the max over its members, and
 * `exempt` is dropped as soon as anything else in the batch needs a bucket.
 */
const TIER_RESTRICTIVENESS: Record<ApiRateTier, number> = {
  exempt: 0,
  "public-read": 1,
  standard: 2,
  "session-read": 3,
  "strict-auth": 4,
  "strict-booking": 4,
  "strict-payment": 4,
};

function mostRestrictive(tiers: ApiRateTier[]): ApiRateTier {
  let best: ApiRateTier = "exempt";
  for (const tier of tiers) {
    if (TIER_RESTRICTIVENESS[tier] > TIER_RESTRICTIVENESS[best]) best = tier;
  }
  return best;
}

/** tRPC procedure names carried by a request path (`a,b` for GET batches). */
function trpcProcedures(path: string): string[] | null {
  const m = /^\/api\/trpc\/([^/?#]+)/.exec(path);
  if (!m?.[1]) return null;
  return m[1].split(",").map(s => s.trim()).filter(Boolean);
}

/**
 * Tier for a single tRPC procedure. Read-only procedures only ever classify
 * into a read tier — mutations fall through to `standard`, so `listings.create`
 * cannot ride the public-read budget.
 */
function classifyProcedure(name: string): ApiRateTier {
  const n = name.toLowerCase();
  // Tier C: session reads. Deliberately NOT `auth.*` — auth.logout /
  // auth.updateProfile are user-initiated and sit in `standard`.
  if (n === "auth.me" || n.startsWith("notifications.")) return "session-read";
  // Tier A: public catalogue reads.
  if (n === "payments.exchangerates") return "public-read";
  if (n.startsWith("listings.") || n.startsWith("cities.")) return "public-read";
  // Strict surfaces (unchanged from the original policy).
  if (n.startsWith("bookings.") || n.startsWith("messages.")) return "strict-booking";
  if (n.startsWith("payments.") || n.startsWith("invoices.") || n.startsWith("refunds.")) return "strict-payment";
  // Privilege-elevation mutation (H1 fix gates it on an approved application;
  // the 5/min bucket is defence in depth).
  if (n === "auth.becomeagency") return "strict-auth";
  return "standard";
}

/** Tier for a legacy REST /api path. */
function classifyRestPath(path: string, method: string): ApiRateTier {
  const p = path.toLowerCase();
  if (p === "/api/health" || p === "/health" || p === "/healthz") return "exempt";
  // Credential endpoints — POST only; GETs under /api/auth are status reads.
  if (method !== "GET" && method !== "HEAD" && p.startsWith("/api/auth/")) return "strict-auth";
  // OAuth start/callback are credential exchanges regardless of method.
  if (p.startsWith("/api/oauth/")) return "strict-auth";
  if (p.startsWith("/api/bookings") || p.startsWith("/api/messages")) return "strict-booking";
  if (
    p.startsWith("/api/payments") ||
    p.startsWith("/api/v1/payments") ||
    p.startsWith("/api/invoices") ||
    p.startsWith("/api/refunds") ||
    p.startsWith("/api/escrow")
  ) return "strict-payment";
  // SEO/prerender is a public read used by the edge bot proxy.
  if (p.startsWith("/api/prerender")) return "public-read";
  return "standard";
}

/**
 * Pure classifier: which bucket does this request belong to?
 * Exported so guard tests can assert the policy without spinning up Express.
 */
export function classifyApiRequest(req: {
  method?: string;
  originalUrl?: string;
  url?: string;
  path?: string;
}): ApiRateTier {
  const method = (req.method ?? "GET").toUpperCase();
  if (method === "OPTIONS") return "exempt";
  const path = originalPath(req);
  if (isHealthProbe(req)) return "exempt";

  const procedures = trpcProcedures(path);
  if (procedures && procedures.length > 0) {
    const isRead = method === "GET" || method === "HEAD";
    const tiers = procedures.map(name => {
      const tier = classifyProcedure(name);
      // tRPC GET = query, POST = mutation. A mutation must never ride a
      // read-only tier's budget, so `listings.create` cannot spend the
      // public-read 500/min allowance.
      if (!isRead && (tier === "public-read" || tier === "session-read")) return "standard" as const;
      return tier;
    });
    return mostRestrictive(tiers);
  }
  return classifyRestPath(path, method);
}

const TIER_LIMITERS: Record<Exclude<ApiRateTier, "exempt">, ReturnType<typeof createRateLimiter>> = {
  "public-read": publicReadLimiter,
  "session-read": sessionReadLimiter,
  standard: standardApiLimiter,
  "strict-auth": authStrictLimiter,
  "strict-booking": bookingStrictLimiter,
  "strict-payment": paymentStrictLimiter,
};

/** Single mount: `app.use("/api/", apiRateLimit)`. */
export function apiRateLimit(req: Request, res: Response, next: NextFunction) {
  const tier = classifyApiRequest(req);
  if (tier === "exempt") return next();
  return TIER_LIMITERS[tier](req, res, next);
}
/** Helmet-equivalent secure headers (compatible with Maps + Vite HMR). */
export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  // L-10: the "XSS auditor" was removed from every current browser and could
  // itself introduce vulnerabilities where it still exists. Explicitly
  // disabled — byte-identical value in vercel.json (cspParity.test.ts).
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self), payment=()");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  // Single source of truth: identical to the vercel.json edge policy so server
  // and edge responses can never drift (enforced by server/cspParity.test.ts).
  // Development gets the derived dev policy instead: Vite's dev server cannot
  // run under the production policy, and relaxing the shared constant would
  // have relaxed production with it.
  res.setHeader(
    "Content-Security-Policy",
    process.env.NODE_ENV === "development" ? DEV_CSP_HEADER_VALUE : CSP_HEADER_VALUE,
  );
  res.removeHeader("X-Powered-By");
  next();
}

/** CSRF origin guard for state-changing /api/* requests. */
export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return next();
  if (!req.path.startsWith("/api/")) return next();
  // Bearer-authenticated requests (sessionStorage fallback or pure token auth)
  // carry no cookies and are immune to CSRF; skip the origin check.
  if (req.headers.authorization?.startsWith("Bearer ")) return next();
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  if (!origin && !referer) return next();
  const host = (req.headers.host ?? "").toLowerCase();
  const allowed = new Set<string>();
  if (host) {
    allowed.add(host);
    allowed.add(`https://${host}`);
    allowed.add(`http://${host}`);
  }
  const candidate = origin ?? referer ?? "";
  let candidateHost = "";
  try {
    candidateHost = new URL(candidate).host.toLowerCase();
  } catch {
    res.status(403).json({ error: "CSRF check failed: invalid origin." });
    return;
  }
  if (candidateHost && candidateHost !== host) {
    if (req.path.startsWith("/api/oauth/")) return next();
    res.status(403).json({ error: "CSRF check failed: origin not allowed." });
    return;
  }
  next();
}


/** Defense-in-depth text sanitizer (XSS): strip NUL + control chars, trim, cap length. */
export function sanitizeText(value: string, maxLength = 5000): string {
  return value
    .replace(/\0/g, "")
    // Strip ASCII control chars (except \n \r \t which are legitimate in descriptions)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

/** HTML-escape user content before DB persistence / email / hydration. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

/**
 * Sanitize + escape in one step for fields explicitly bound to HTML output
 * (profile text stored for notification e-mails / admin views). Deliberately
 * NOT applied to whole tRPC inputs anymore (audit L-4): global input escaping
 * corrupted real data — URLs, e-mails, even passwords — while React, the
 * JSON-LD serializer, the prerenderer and the notification templates all
 * escape at their own render boundary.
 */
export function sanitizeUserContent(value: string, maxLength = 5000): string {
  return escapeHtml(sanitizeText(value, maxLength));
}

/** Open-redirect guard: only allow same-origin absolute paths. */
export function isSafeRedirectPath(value: string): boolean {
  return /^\/(?!\/)[^\s]*$/.test(value);
}

/** Register all security middleware in the correct order. */
export function registerSecurity(app: Express) {
  app.set("trust proxy", 1);
  app.use(securityHeaders);
  app.use(csrfProtection);
  // One tiered bucket per request: see `classifyApiRequest`. Replaces the old
  // `strictRateLimitDispatcher` + `sensitiveApiLimiter` pair, whose mount-stripped
  // `req.path` matching (C6) and shared 100/15min budget (C5) mis-classified
  // almost every route.
  app.use("/api/", apiRateLimit);
}

/** Test helper: reset in-memory buckets between unit tests. */
export function __resetRateLimitBucketsForTests() {
  buckets.clear();
}

// ---------------------------------------------------------------------------
// Payment webhook signature verification (anti-spoofing).
//
// This codebase currently simulates CMI/bank-transfer payments server-side
// (see server/billing.ts + payments.create in server/routers.ts) and has no
// live Stripe webhook. When a live provider webhook is enabled at
// POST /api/v1/payments/webhook, it MUST:
//   1. mount with express.raw({ type: "application/json" }) BEFORE any
//      express.json() body parser so `req.body` is the exact raw Buffer the
//      provider signed;
//   2. verify the HMAC signature with a timing-safe compare against the
//      provider secret (STRIPE_WEBHOOK_SECRET / CMI secret) and reject any
//      unverified payload instantly with 400;
//   3. sit behind paymentStrictLimiter (5/min/IP).
// verifyWebhookSignature() implements step 2 in a provider-agnostic way so
// the future route handler only needs to pass the raw body + signature.
// ---------------------------------------------------------------------------

export type WebhookVerifyResult = { ok: true } | { ok: false; reason: string };

export function verifyWebhookSignature(input: {
  rawBody: Buffer | string;
  signatureHeader: string | string[] | undefined;
  secret: string | undefined;
}): WebhookVerifyResult {
  const { rawBody, signatureHeader, secret } = input;
  if (!secret) return { ok: false, reason: "webhook_secret_not_configured" };
  const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  if (!signature) return { ok: false, reason: "missing_signature" };
  const body = typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody;
  // Support both `t=` timestamped Stripe-style headers ("t=...,v1=...") and
  // plain hex HMAC digests. The digest is always computed over the raw body.
  // `expectedDigests` holds ONLY server-computed HMACs; the claimed header
  // value is kept separate in `claimedHex` so it can never match itself.
  const expectedDigests: string[] = [];
  const v1Match = /v1=([a-fA-F0-9]+)/.exec(signature);
  const bareHex = signature.trim().toLowerCase();
  // Timestamped payload variant: HMAC(secret, `${t}.${rawBody}`).
  const tMatch = /t=(\d+)/.exec(signature);
  if (tMatch?.[1]) {
    const tsPayload = Buffer.concat([Buffer.from(`${tMatch[1]}.`, "utf8"), body]);
    expectedDigests.push(createHmac("sha256", secret).update(tsPayload).digest("hex"));
  }
  expectedDigests.push(createHmac("sha256", secret).update(body).digest("hex"));
  const claimedHex =
    v1Match?.[1]?.toLowerCase() ?? (/^[a-f0-9]+$/.test(bareHex) ? bareHex : null);
  if (!claimedHex) return { ok: false, reason: "invalid_signature" };
  let claimed: Buffer;
  try {
    claimed = Buffer.from(claimedHex, "hex");
  } catch {
    return { ok: false, reason: "invalid_signature" };
  }
  // timingSafeEqual requires equal-length buffers; compare each computed
  // digest against the claimed digest in constant time.
  for (const candidate of Array.from(new Set(expectedDigests))) {
    try {
      const expected = Buffer.from(candidate, "hex");
      if (expected.length !== claimed.length) continue;
      if (timingSafeEqual(expected, claimed)) return { ok: true };
    } catch {
      continue;
    }
  }
  return { ok: false, reason: "invalid_signature" };
}

/** Express handler factory for POST /api/v1/payments/webhook. */
export function createPaymentsWebhookHandler(onVerified: (rawBody: Buffer) => Promise<void> | void) {
  return async (req: Request, res: Response) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET ?? process.env.CMI_WEBHOOK_SECRET;
    const rawBody: Buffer = Buffer.isBuffer((req as unknown as { body: unknown }).body)
      ? ((req as unknown as { body: Buffer }).body)
      : Buffer.from(
          typeof (req as unknown as { body: unknown }).body === "string"
            ? ((req as unknown as { body: string }).body as string)
            : JSON.stringify((req as unknown as { body: unknown }).body ?? ""),
          "utf8"
        );
    const signatureHeader = req.headers["stripe-signature"] ?? req.headers["x-webhook-signature"];
    const check = verifyWebhookSignature({ rawBody, signatureHeader, secret });
    if (!check.ok) {
      res.status(400).json({ error: "Invalid webhook signature." });
      return;
    }
    try {
      await onVerified(rawBody);
    } catch (error) {
      console.error("[Webhook] handler failed", error);
      res.status(400).json({ error: "Webhook processing failed." });
      return;
    }
    res.json({ received: true });
  };
}
