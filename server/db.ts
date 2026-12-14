import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { InsertUser, users } from "../drizzle/schema";
import { normalizeWhatsAppNumber } from "./whatsappNumber";
import { ENV, resolveDatabaseUrlFromEnv } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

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
  if (!_db && databaseUrl) {
    try {
      const client = postgres(withStatementTimeout(databaseUrl, statementTimeoutMs()), {
        // Transaction-pooler safe.
        prepare: false,
        // Bounded pool per instance: Vercel scales out, so an uncapped default
        // (10 per instance) multiplied by instances exhausts Supabase's pooler.
        max: resolvePoolMax(),
        idle_timeout: 20,
        connect_timeout: 10,
      });
      _db = drizzle(client, { logger: false });
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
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
