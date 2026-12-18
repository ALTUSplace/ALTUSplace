import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { recordPreflightRecycle } from "./_core/runtimeMetrics";
import postgres from "postgres";
import { InsertUser, users } from "../drizzle/schema";
import { normalizeWhatsAppNumber } from "./whatsappNumber";
import { ENV, resolveDatabaseUrlFromEnv } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;
let _client: ReturnType<typeof postgres> | null = null;
let _lastQueryAt = 0;

/**
 * Connection pool size per serverless instance. Read from the environment so
 * the limit can follow the plan without a code change; clamped to a sane band
 * because each instance opens its own pool.
 */
function resolvePoolMax(): number {
  const raw = Number(process.env.DB_POOL_MAX ?? "");
  if (!Number.isFinite(raw) || raw <= 0) return 5;
  return Math.min(20, Math.max(1, Math.floor(raw)));
}

/**
 * How long a pooled connection may live before postgres.js retires it.
 *
 * The nearest lever to "stop a wedged connection being reused": on 2026-12-17
 * requests hung with zero bytes for minutes while Supabase showed healthy
 * connections and queries dying at our own statement timeout, which is the
 * signature of an established-but-dead socket being handed out again. Recycling
 * every 60 seconds bounds how long such a socket can survive.
 */
function connectionMaxLifetimeMs(): number {
  const raw = Number(process.env.DB_MAX_LIFETIME_MS ?? "");
  if (!Number.isFinite(raw) || raw <= 0) return 60_000;
  return Math.min(600_000, Math.max(10_000, Math.floor(raw)));
}

/** Server-side statement timeout in milliseconds; 0 disables it. */
function statementTimeoutMs(): number {
  const raw = Number(process.env.DB_STATEMENT_TIMEOUT_MS ?? "");
  if (!Number.isFinite(raw) || raw < 0) return 15_000;
  return Math.floor(raw);
}

/**
 * Adds a server-side statement timeout to the connection URL.
 *
 * postgres.js forwards URL query parameters to the server as libpq-style
 * connection parameters, and its options type has no `connection` field, so the
 * timeout travels in the URL. Any existing `options` parameter is replaced: this
 * application sets no other, and a runaway statement holding a connection is the
 * failure this exists to stop.
 */
export function withStatementTimeout(databaseUrl: string, timeoutMs: number): string {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return databaseUrl;
  try {
    const parsed = new URL(databaseUrl);
    parsed.searchParams.set("options", `-c statement_timeout=${Math.floor(timeoutMs)}`);
    return parsed.toString();
  } catch {
    return databaseUrl;
  }
}

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  const databaseUrl = resolveDatabaseUrlFromEnv();
  if (!databaseUrl) {
    if (process.env.DB_STRICT === "1") {
      throw new Error(
        "DB_STRICT=1 but neither DATABASE_URL nor SUPABASE_DB_URL is set",
      );
    }
    console.warn("[Database] no connection string — running degraded");
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL");
  }
  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error(`DATABASE_URL must be postgresql://, got ${parsed.protocol}`);
  }
  await preflightAfterResume();
  if (!_db && databaseUrl) {
    try {
      const client = postgres(withStatementTimeout(databaseUrl, statementTimeoutMs()), {
        // Transaction-pooler safe.
        prepare: false,
        // Bounded pool per instance: Vercel scales out, so an uncapped default
        // (10 per instance) multiplied by instances exhausts Supabase's pooler.
        max: resolvePoolMax(),
        // Recycle before the far end can close a socket underneath us. Supabase
        // drops idle connections; postgres.js then believes they are alive, and
        // a query issued on a dead socket does not error — TCP retransmits in
        // silence for minutes. That is the 2026-12-17 signature: zero bytes, no
        // headers, no connection error in any log, a one-millisecond query
        // killed at our 15s statement timeout, then full recovery.
        idle_timeout: 10,
        max_lifetime: connectionMaxLifetimeMs() / 1000,
        // TCP keepalive probes, so a peer that vanished is detected instead of
        // waited on.
        keep_alive: 10,
        connect_timeout: 10,
      });
      _client = client;
      _poolCreatedAt = Date.now();
      _db = drizzle(client, { logger: false });
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

/**
 * How long an instance may sit without touching the database before the next
 * call assumes its sockets may have died underneath it.
 *
 * Supabase's own guidance for postgres-js in serverless functions: a frozen
 * function pauses the client's keepalive timers while the pooler or NAT drops
 * the idle socket, and on resume the client reuses a dead socket and hangs until
 * the execution limit. Their documented fix is a liveness preflight that races a
 * trivial statement against a few seconds and recycles the client if it loses.
 */
/**
 * How long the liveness probe waits before calling the socket dead.
 *
 * One second, not five. Measured 2026-12-18 16:01 UTC on the first request
 * after an idle gap: `latencyMs 4951, preflightMs 4948, queryMs 3,
 * poolAgeMs 15827`. The probe waited out its entire five-second deadline and
 * the database then answered in 3 ms, so those five seconds bought nothing —
 * a dead socket never answers, it does not answer slowly. A healthy socket on
 * the same machine answers in single-digit milliseconds, so anything that has
 * not answered in a second is already a failure, and the extra four seconds
 * were only lengthening the visitor's first page load.
 *
 * The recycle behaviour below is deliberately unchanged: the probe is right,
 * only its patience was wrong. Do not raise this back to 5s without reading
 * the sample above.
 */
const PROBE_TIMEOUT_MS = 1_000;

function resumeProbeIdleMs(): number {
  const raw = Number(process.env.DB_RESUME_PROBE_MS ?? "");
  if (!Number.isFinite(raw) || raw <= 0) return 10_000;
  return Math.min(300_000, Math.max(1_000, Math.floor(raw)));
}

/** Drop the pool so the next call builds a fresh client with fresh sockets. */
async function recyclePool(): Promise<void> {
  const client = _client;
  _client = null;
  _db = null;
  _lastQueryAt = 0;
  _poolCreatedAt = 0;
  recordPreflightRecycle();
  if (!client) return;
  try {
    await client.end({ timeout: 1 });
  } catch {
    // A client that cannot close cleanly is already unusable; dropping the
    // reference is what matters.
  }
}

/**
 * Prove, cheaply and within a deadline, that the pool can hand out a connection.
 *
 * postgres.js 3.4.9 has no queue or acquire timeout: a caller that cannot get a
 * connection waits forever, and on 2026-12-17 that is what turned a wedged pool
 * into requests that never answered at all. This runs one trivial statement
 * through the same pool with a hard deadline, so a caller that is about to write
 * can fail BEFORE anything starts — which is the only place a timeout is safe on
 * a mutation, because nothing has been committed if nothing has run.
 *
 * Reads do not need this: their tRPC deadline already turns a stall into an
 * error, and a second round trip per read would cost more than it is worth.
 */
export async function assertDatabaseReachable(
  timeoutMs = PROBE_TIMEOUT_MS,
  options?: { recycleOnFailure?: boolean },
): Promise<void> {
  // Reads the module state directly instead of calling getDb(): getDb() runs
  // the resume preflight, which calls back into this function, so the old
  // `await getDb()` here was an unbounded re-entrancy loop. It only stopped
  // when the innermost timer fired, which meant several probes and several
  // recycles for one request. Degraded mode is handled by the caller.
  if (!_client) return;
  const client = _client;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      client`select 1`,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("DB_ACQUIRE_TIMEOUT")), timeoutMs);
      }),
    ]);
    _lastQueryAt = Date.now();
  } catch (error) {
    if (options?.recycleOnFailure) await recyclePool();
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Liveness preflight for a resumed instance.
 *
 * Runs before the first statement after an idle gap: if the trivial probe loses
 * its race, the pool is recycled so the caller builds fresh sockets. Called from
 * getDb(), so every procedure gets it, not only mutations.
 */
export async function preflightAfterResume(timeoutMs = PROBE_TIMEOUT_MS): Promise<void> {
  if (!_client) return;
  // One probe per resume, never a nested one.
  if (_preflightInFlight) return;
  if (_lastQueryAt && Date.now() - _lastQueryAt < resumeProbeIdleMs()) {
    _lastPreflightMs = 0;
    _lastPreflightRan = false;
    return;
  }
  const startedAt = Date.now();
  _lastPreflightRan = true;
  _preflightInFlight = true;
  try {
    await assertDatabaseReachable(timeoutMs, { recycleOnFailure: true });
  } catch {
    // recyclePool() has already run; the caller builds a fresh client.
  } finally {
    _preflightInFlight = false;
    _lastPreflightMs = Date.now() - startedAt;
  }
}

/**
 * The last resume preflight, so a health sample can say where the seconds went.
 *
 * The 2026-12-18 sample (6.66s, 0.34s, 0.27s, 0.40s, 0.36s) proved the first
 * request after an idle gap pays and the rest do not, but the single
 * `latencyMs` number could not say whether the time was the preflight probe, the
 * TCP connect, or the query. These three are reported separately now.
 */
let _lastPreflightMs = 0;
let _lastPreflightRan = false;
let _preflightInFlight = false;

export function lastPreflight(): { ms: number; ran: boolean } {
  return { ms: _lastPreflightMs, ran: _lastPreflightRan };
}

/**
 * How long the current pool has existed, in ms, or 0 when there is none.
 *
 * A stall that only ever appears on a pool older than the idle threshold
 * confirms the frozen-socket mechanism in one field.
 */
let _poolCreatedAt = 0;

export function poolAgeMs(): number {
  return _poolCreatedAt ? Date.now() - _poolCreatedAt : 0;
}

/**
 * Execute a callback inside a database transaction.
 * Automatically rolls back on any thrown error.
 * Returns the callback's return value.
 */
export async function withTransaction<T>(
  fn: (tx: any) => Promise<T>,
): Promise<T> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    return fn(tx);
  });
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    if (user.name !== undefined) {
      values.name = user.name;
      updateSet.name = user.name;
    }
    if (user.email !== undefined) {
      values.email = user.email;
      updateSet.email = user.email;
    }

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.legalConsentVersion !== undefined) {
      values.legalConsentVersion = user.legalConsentVersion;
      updateSet.legalConsentVersion = user.legalConsentVersion;
    }
    if (user.legalConsentAt !== undefined) {
      values.legalConsentAt = user.legalConsentAt;
      updateSet.legalConsentAt = user.legalConsentAt;
    }
    // Authoritative operator elevation: the platform owner (OWNER_OPEN_ID) and
    // any openIds listed in SUPER_ADMIN_OPEN_IDS are always synced to
    // SUPER_ADMIN on login. This is what lets /admin/super/* recognise the
    // operator session as super admin.
    const superAdminOpenIds = new Set<string>(
      [...ENV.superAdminOpenIds, ENV.ownerOpenId].filter(Boolean),
    );
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (superAdminOpenIds.has(user.openId)) {
      values.role = 'SUPER_ADMIN';
      updateSet.role = 'SUPER_ADMIN';
    }

    // Persist the profile phone when provided. For the owner/admin account,
    // fall back to OWNER_WHATSAPP_PHONE so the platform operator's number is
    // stored automatically on their first login.
    const providedPhone =
      user.whatsappPhone !== undefined
        ? (user.whatsappPhone ? normalizeWhatsAppNumber(user.whatsappPhone) : null)
        : undefined;
    const resolvedPhone =
      providedPhone !== undefined
        ? providedPhone
        : user.openId === ENV.ownerOpenId && ENV.ownerWhatsappPhone
          ? normalizeWhatsAppNumber(ENV.ownerWhatsappPhone)
          : undefined;
    if (resolvedPhone !== undefined) {
      values.whatsappPhone = resolvedPhone;
      updateSet.whatsappPhone = resolvedPhone;
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onConflictDoUpdate({
      target: [users.openId],
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// TODO: add feature queries here as your schema grows.
export const db = new Proxy({} as any, {
  get(_, prop) {
    // يتم توجيه الطلبات تلقائياً لقاعدة البيانات
    return (async () => {
      const database = await getDb();
      return (database as any)[prop];
    })();
  }
});
