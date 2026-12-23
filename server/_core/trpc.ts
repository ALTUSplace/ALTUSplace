import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { recordConnectionGuardHit, recordQueryDeadlineHit } from "./runtimeMetrics";
import { initTRPC, TRPCError, type TRPCDefaultErrorShape, type TRPCErrorFormatter } from "@trpc/server";
import superjson from "superjson";
import type { SpamGuardSurface } from "./security";
import type { TrpcContext } from "./context";
import { logger } from "./logger";
import { assertDatabaseReachable } from "../db";
import { ENV } from "./env";

/**
 * Generic client-facing message for unexpected (INTERNAL_SERVER_ERROR)
 * failures. Raw driver errors (e.g. Drizzle's `Failed query: ... params: ...`
 * wrapping a PostgresError) must never reach the browser: they leak table
 * and column names to unauthenticated callers. The full error — including
 * the `cause` chain with the driver's SQLSTATE/code/detail — is logged
 * server-side instead.
 *
 * The wording stays Arabic on purpose: it is the message main already
 * returned to clients before this change (see #111), and the UI is
 * Arabic-first. Only the wording is preserved; the error itself is still
 * masked and the stack is still stripped.
 */
export const INTERNAL_ERROR_MESSAGE = "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل.";

const LOGGED_ERROR_FIELDS = [
  "code",
  "severity",
  "detail",
  "hint",
  "position",
  "table_name",
  "column_name",
  "constraint_name",
  "file",
  "line",
  "routine",
] as const;

/** Plain, JSON-safe snapshot of an error and its `cause` chain (depth-capped). */
function serializeErrorForLog(error: unknown, depth = 0): Record<string, unknown> {
  if (error == null || typeof error !== "object" || depth > 5) {
    return { message: String(error) };
  }
  const err = error as Record<string, unknown> & Error;
  const snapshot: Record<string, unknown> = {
    name: err.name ?? error.constructor?.name,
    message: err.message,
  };
  if (typeof err.stack === "string") snapshot.stack = err.stack;
  for (const field of LOGGED_ERROR_FIELDS) {
    const value = err[field];
    if (typeof value === "string" || typeof value === "number") snapshot[field] = value;
  }
  if ("cause" in err && err.cause != null) {
    snapshot.cause = serializeErrorForLog(err.cause, depth + 1);
  }
  return snapshot;
}

/**
 * Single error boundary for every procedure (all tiers derive from `t`).
 * Deliberate errors keep their code/message (UNAUTHORIZED, FORBIDDEN,
 * BAD_REQUEST zod failures, NOT_FOUND, TOO_MANY_REQUESTS, ...). Anything
 * unexpected is logged in full server-side and returned to the client as a
 * generic message, with any stack stripped (tRPC attaches `data.stack`
 * outside production).
 */
export const trpcErrorFormatter: TRPCErrorFormatter<TrpcContext, TRPCDefaultErrorShape> = ({ shape, error, path }) => {
  if (error.code !== "INTERNAL_SERVER_ERROR") return shape;
  try {
    logger.error("tRPC internal error", { path, code: error.code, error: serializeErrorForLog(error) });
  } catch {
    // Logging must never break error shaping.
  }
  const { stack: _stack, ...safeData } = shape.data;
  return { ...shape, message: INTERNAL_ERROR_MESSAGE, data: safeData };
};

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter: trpcErrorFormatter,
});

export const router = t.router;

// L-4: tRPC inputs are stored VERBATIM. The old global input-escaping
// middleware HTML-escaped every string before zod even ran, which corrupted
// real data (`&` became `&amp;` inside URLs, e-mail addresses and passwords)
// while buying no XSS defense: React escapes on render, JSON-LD payloads
// escape `<` when serialized (client/src/lib/seo.ts), and server-rendered
// HTML (prerender, notification e-mails) escapes at its own boundary.
/**
 * Deadline for read-only procedures.
 *
 * On 2026-12-17 the platform's database-backed requests intermittently never
 * answered at all: no body, no headers, no error, for 95 seconds and counting,
 * because a query could wait forever for a database connection. The client has
 * no way to distinguish that from "still loading", so every admin panel sat in
 * a skeleton and the platform looked dead rather than degraded.
 *
 * A query that has not answered by this deadline now fails loudly instead.
 * Queries only, on purpose: a mutation that times out client-side while its
 * write still commits would invite a double submission, so mutations keep their
 * existing behaviour until that trade-off is decided deliberately.
 */
export const QUERY_DEADLINE_MS = (() => {
  const raw = Number(process.env.TRPC_QUERY_DEADLINE_MS ?? "");
  if (!Number.isFinite(raw) || raw <= 0) return 20_000;
  return Math.min(60_000, Math.max(1_000, Math.floor(raw)));
})();

const queryDeadline = t.middleware(async (opts) => {
  if (opts.type !== "query") return opts.next();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      recordQueryDeadlineHit();
      reject(new TRPCError({
        code: "TIMEOUT",
        message: "الخادم ما جاوبش على الطلب فهاد اللحظة. عاود المحاولة.",
      }));
    }, QUERY_DEADLINE_MS);
  });
  try {
    return await Promise.race([opts.next(), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
  }
});

/**
 * Mutations get a connection check, not a deadline.
 *
 * A mutation that times out after it started may still commit, which invites a
 * double submission. So the guard runs one trivial statement through the pool
 * with a five-second deadline BEFORE the mutation starts: if a connection cannot
 * be had, the caller is refused and nothing was written.
 */
const connectionGuard = t.middleware(async (opts) => {
  if (opts.type !== "mutation") return opts.next();
  try {
    await assertDatabaseReachable(5_000);
  } catch {
    recordConnectionGuardHit();
    throw new TRPCError({
      code: "TIMEOUT",
      message: "تعذر الوصول لقاعدة البيانات. ما تسجل والو — عاود المحاولة.",
    });
  }
  return opts.next();
});

/**
 * Browse-only mode: refuse every write.
 *
 * Placed on the base procedure so it covers every mutation the app mounts,
 * including the listing view event (`listings.trackEvent`) - a browse-only site
 * must write nothing at all, not even analytics rows. `auth.logout` stays
 * allowed so a signed-in visitor can still leave.
 *
 * The message is the one a person sees, so it says what they can do, not what
 * the server is doing.
 */
export const READ_ONLY_MESSAGE =
  "الموقع في وضع التصفح فقط حالياً: يمكنك تصفح كل الإعلانات، لكن إرسال الطلبات وإنشاء الحسابات متوقف مؤقتاً. الموقع في وضع القراءة فقط: التصفح متاح، والإرسال متوقف مؤقتاً. Browse only for now: you can look at every listing, but sending requests and creating accounts is paused.";

const READ_ONLY_ALLOWED_MUTATIONS = new Set(["auth.logout"]);

export const readOnlyGuard = t.middleware(async (opts) => {
  if (ENV.readOnlyMode && opts.type === "mutation" && !READ_ONLY_ALLOWED_MUTATIONS.has(opts.path)) {
    throw new TRPCError({ code: "FORBIDDEN", message: READ_ONLY_MESSAGE });
  }
  return opts.next();
});

export const publicProcedure = t.procedure.use(queryDeadline).use(connectionGuard).use(readOnlyGuard);

/**
 * M-6: per-IP guard for public, abuse-prone mutations. The HTTP tier
 * classifier can only bucket these as `standard` (300/min) — it sees the
 * path, not the side effect — so each surface gets its own budget here,
 * enforced on the same store as the Express tiers (Redis when configured,
 * in-memory fallback otherwise). Limits live in `SPAM_GUARD_LIMITS`
 * (server/_core/security.ts).
 */
export function spamGuard(surface: SpamGuardSurface) {
  return t.middleware(async opts => {
    const { checkRateLimit, clientIp, SPAM_GUARD_LIMITS } = await import("./security");
    const limits = SPAM_GUARD_LIMITS[surface];
    const result = await checkRateLimit(clientIp(opts.ctx.req), limits);
    if (!result.success) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: limits.message ?? "Too many requests. Try again in a minute.",
      });
    }
    return opts.next();
  });
}

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

    if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
    if (ctx.user.accountStatus && ctx.user.accountStatus !== "active") {
      throw new TRPCError({ code: "FORBIDDEN", message: "هذا الحساب غير نشط." });
    }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

/**
 * Signed-in procedures carry the browse-only guard too.
 *
 * The guard used to sit on `publicProcedure` only, and `protectedProcedure` is
 * its own base - so with READ_ONLY_MODE on, every public write was refused and
 * every write that needed a session (a booking, a review, a comment, a support
 * ticket, an upload) still went through. Browse-only means nothing is written,
 * whoever is asking.
 */
export const protectedProcedure = t.procedure.use(readOnlyGuard).use(requireUser);

// Owner tier: FULL rental-operator capabilities. `partner` accounts are
// self-registered and never admin-vetted (POSTing the partner signup form is
// enough — see _core/partnerAuth.ts), so they are deliberately EXCLUDED here.
// Anything that surfaces another person's data (bookings.ownerList → renter
// PII), money (ownerFinancials, payouts.request) or generated contracts
// (rentalContracts.createForBooking) stays on this tier and is therefore
// owner/admin/SUPER_ADMIN only.
export const ownerProcedure = protectedProcedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!['owner', 'admin', 'SUPER_ADMIN'].includes(ctx.user!.role)) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'هذه العملية مخصصة للملاك.' });
    }
    return next({ ctx: { ...ctx, user: ctx.user } });
  }),
);

// Partner tier (M-1): the widest tier a self-registered `partner` may reach.
// Every procedure behind it MUST scope its SQL to `ctx.user!.id` — own
// listings, own agency profile/settings, own media uploads — and must never
// return or mutate another account's rows. Cross-account procedures stay on
// `ownerProcedure` above.
export const partnerProcedure = protectedProcedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!['owner', 'admin', 'partner', 'SUPER_ADMIN'].includes(ctx.user!.role)) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'هذه العملية مخصصة للملاك والشركاء.' });
    }
    return next({ ctx: { ...ctx, user: ctx.user } });
  }),
);

// Composed off protectedProcedure (NOT t.procedure) so the admin tier runs the
// same requireUser gate as every other authenticated tier. Before this, a
// banned or suspended admin kept full access — including the ability to lift
// their own ban via admin.updateUserStatus.
export const adminProcedure = protectedProcedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || !['admin', 'SUPER_ADMIN'].includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

// Super-admin tier: the ONLY role that may query or view the executive
// financial dashboard, escrow/ledger monitor and dynamic commission
// controller. Enforced on every procedure of the `admin.super` router.
// Same requireUser gate as the admin tier: a suspended/banned SUPER_ADMIN must
// not retain the executive dashboard, escrow monitor or commission controller.
export const superAdminProcedure = protectedProcedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'SUPER_ADMIN') {
      throw new TRPCError({ code: "FORBIDDEN", message: "هذه العملية مخصصة لمديري المنصة الأساسيين (SUPER ADMIN) فقط." });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
