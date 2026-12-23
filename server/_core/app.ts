import express, { type NextFunction, type Request, type Response } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerDirectAuthRoutes } from "./directAuth";
import { registerPartnerAuthRoutes } from "./partnerAuth";
import { registerRenterAuthRoutes } from "./renterAuth";
import { registerPartnerApplicationRoutes } from "./partnerApplication";
import {
  createPaymentsWebhookHandler,
  paymentStrictLimiter,
  registerSecurity,
  storageProxyLimiter,
} from "./security";
import { createVerificationWebhookHandler } from "../verification/webhook";
import { configureProviderSecrets } from "../verification/provider";
import { createEscrowWebhookHandler } from "../escrow";
import {
  handleLocalCashWebhook,
  handlePaytabsWebhook,
  handlePayzoneWebhook,
  webhookResponder,
} from "../payments/webhooks";
import { ENV } from "./env";
import { READ_ONLY_MESSAGE } from "./trpc";
import { registerStorageProxy } from "./storageProxy";
import { registerSitemapRoutes, SEO_SITE_URL } from "./sitemap";
import { renderSpaDocument } from "./prerender";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { leaseEndReminderHandler } from "../leaseReminder";
import { icalExportHandler, icalSyncHandler as scheduledIcalSyncHandler } from "../ical";
import { verifyCron, verifyScheduledTask } from "../middleware/cronAuth";
import { icalSyncHandler } from "../cron/icalSync";
import { leaseRemindersHandler } from "../cron/leaseReminders";
import { demoCleanupHandler } from "../cron/demoCleanup";
import { logger } from "./logger";
import { getDb, lastPreflight, poolAgeMs } from "../db";
import { normalizeSecret, safeEqual } from "./secretUtils";
import { runtimeMetrics } from "./runtimeMetrics";
import { sql } from "drizzle-orm";

/**
 * Origin used only to fetch the SPA shell for prerendering. Restricted to
 * first-party hosts so the request host cannot become an SSRF vector.
 */
function prerenderFetchOrigin(req: Request): string {
  const host = (req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim();
  const proto = (req.get("x-forwarded-proto") || "https").split(",")[0].trim();
  const allowed = /^([a-z0-9-]+\.)*(altusplace\.ma|vercel\.app|localhost)(:\d+)?$/i;
  if (host && allowed.test(host)) return `${proto}://${host}`;
  return SEO_SITE_URL;
}

/**
 * Builds the Express application (all middleware + routes), without binding a
 * port. Used by both the standalone Node runtime (server/_core/index.ts) and
 * the Vercel serverless function (server/_core/api-handler.ts).
 */
export function createApp() {
  const app = express();

  // -----------------------------------------------------------------------
  // Cross-origin support: when VITE_APP_URL is configured (Vercel frontend
  // + separate Node backend) the SPA sends credentialed cross-origin requests.
  // Same-origin mode (default) needs no CORS headers; the middleware is
  // entirely skipped so existing dev/test flows are unchanged.
  // -----------------------------------------------------------------------
  const frontendOrigin = process.env.VITE_APP_URL?.trim();
  if (frontendOrigin) {
    app.use((_req, res, next) => {
      res.setHeader("Access-Control-Allow-Origin", frontendOrigin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET,HEAD,PUT,PATCH,POST,DELETE");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      if (_req.method === "OPTIONS") return res.sendStatus(204);
      next();
    });
  }

  // Identity verification (KYC): inject provider secrets so external
  // verification sessions (Stripe Identity / Persona) can be created, and
  // mount the signed webhook that resolves submissions asynchronously.
  configureProviderSecrets({
    stripeIdentitySecretKey: ENV.stripeIdentitySecretKey,
    personaApiKey: ENV.personaApiKey,
  });
  app.post(
    "/api/v1/verification/webhook",
    express.raw({ type: "*/*", limit: "1mb" }),
    createVerificationWebhookHandler({
      getSecret: () => ENV.verificationWebhookSecret || ENV.stripeIdentityWebhookSecret || ENV.personaWebhookSecret,
      getProvider: () => (ENV.verificationProvider as "manual" | "stripe_identity" | "persona") ?? "manual",
    }),
  );
  // Security shield: headers + CSRF guard + strict (5/min) then global (100/15min) rate limits.
  registerSecurity(app);
  // Payment webhook (Stripe/CMI): raw body + HMAC signature verification.
  // MUST stay before express.json() so req.body is the exact raw Buffer the
  // provider signed. Unverified payloads are rejected instantly with 400.
  app.post(
    "/api/v1/payments/webhook",
    paymentStrictLimiter,
    express.raw({ type: "*/*", limit: "1mb" }),
    createPaymentsWebhookHandler(async rawBody => {
      // No live provider is configured yet (payments are simulated in
      // server/billing.ts); acknowledge receipt and log for audit.
      logger.info("Payment webhook received and verified", { bytes: rawBody.length, path: "/api/v1/payments/webhook" });
    })
  );
  // Legacy alias used by older clients/docs.
  app.post(
    "/api/payments/webhook",
    paymentStrictLimiter,
    express.raw({ type: "*/*", limit: "1mb" }),
    createPaymentsWebhookHandler(async rawBody => {
      logger.info("Payment webhook received and verified (legacy)", { bytes: rawBody.length, path: "/api/payments/webhook" });
    })
  );
  // Stripe Connect escrow webhook: reconcile transfer and payment_intent
  // lifecycle events with the escrow ledger (freeze/release/mediation).
  app.post(
    "/api/v1/escrow/webhook",
    paymentStrictLimiter,
    express.raw({ type: "*/*", limit: "1mb" }),
    createEscrowWebhookHandler({
      getSecret: () => ENV.stripeWebhookSecret,
    })
  );
  // Moroccan gateway webhooks (PayZone / PayTabs / Cash Plus / Wafacash).
  // MUST stay before express.json() so req.body is the raw Buffer the provider
  // (or agency) signed. Every handler verifies then idempotently settles the
  // transaction, updating payment, invoice, booking and the escrow ledger.
  app.post(
    "/api/webhooks/payzone",
    paymentStrictLimiter,
    express.raw({ type: "*/*", limit: "1mb" }),
    webhookResponder(handlePayzoneWebhook)
  );
  app.post(
    "/api/webhooks/paytabs",
    paymentStrictLimiter,
    express.raw({ type: "*/*", limit: "1mb" }),
    webhookResponder(handlePaytabsWebhook)
  );
  app.post(
    "/api/webhooks/local-cash",
    paymentStrictLimiter,
    express.raw({ type: "*/*", limit: "1mb" }),
    webhookResponder(handleLocalCashWebhook)
  );
  // Configure body parser with larger size limit for file uploads
  // 16 MB: comfortably above the largest upload the API accepts (a 12 MB base64
  // document, ~16 MB once encoded) and well below the 50 MB this used to allow,
  // which let one request allocate tens of MB per instance.
  app.use(express.json({ limit: "16mb" }));
  app.use(express.urlencoded({ limit: "16mb", extended: true }));
  // Media proxy tier (M-5): /storage/* sits outside the /api/ mount, so it
  // must be throttled explicitly — every request mints a Supabase signed URL.
  app.use("/storage/", storageProxyLimiter);
  registerStorageProxy(app);
  // Browse-only mode: the four raw auth endpoints write to the database
  // outside tRPC, so the tRPC guard cannot see them. /api/auth/owner-status is
  // a GET and stays reachable.
  if (ENV.readOnlyMode) {
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === "POST" && req.path.startsWith("/api/auth/")) {
        res.status(403).json({ error: READ_ONLY_MESSAGE });
        return;
      }
      next();
    });
  }
  registerOAuthRoutes(app);
  registerDirectAuthRoutes(app);
  registerPartnerAuthRoutes(app);
  registerRenterAuthRoutes(app);
  registerPartnerApplicationRoutes(app);
  // Platform heartbeat callbacks. verifyScheduledTask applies the route-level
  // guard (CRON_SECRET bearer, or a signed platform cron session); the handlers
  // still re-verify `isCron && taskUid` (L-5, defense in depth).
  app.post("/api/scheduled/lease-end-reminder", verifyScheduledTask, leaseEndReminderHandler);
  app.post("/api/scheduled/ical-sync", verifyScheduledTask, scheduledIcalSyncHandler);
  // Vercel Cron endpoints — guarded by verifyCron, which accepts only the
  // CRON_SECRET bearer Vercel attaches to its own scheduled calls. The
  // x-vercel-cron header is client-spoofable and is not a credential.
  app.post("/api/cron/ical-sync", verifyCron, icalSyncHandler);
  app.post("/api/cron/lease-reminders", verifyCron, leaseRemindersHandler);
  app.post("/api/cron/demo-cleanup", verifyCron, demoCleanupHandler);
  // A health check that answers "ok" without touching the database is worse
  // than no health check: an uptime monitor stays green while the app cannot
  // serve a single page that needs data. One cheap round-trip, a 503 when it
  // fails, and the reason in the body.
  app.get("/api/health", async (req, res) => {
    const startedAt = Date.now();
    let database: {
      status: "up" | "down";
      latencyMs: number;
      preflightMs: number;
      preflightRan: boolean;
      queryMs: number;
      poolAgeMs: number;
      error?: string;
    };
    try {
      const db = await getDb();
      if (!db) throw new Error("no database connection string configured");
      // `getDb()` runs the resume preflight when the instance has been idle, so
      // the split below separates that wait from the query itself. Without it a
      // slow first request is one opaque number.
      const preflight = lastPreflight();
      const queryStartedAt = Date.now();
      await db.execute(sql`select 1`);
      database = {
        status: "up",
        latencyMs: Date.now() - startedAt,
        preflightMs: preflight.ms,
        preflightRan: preflight.ran,
        queryMs: Date.now() - queryStartedAt,
        poolAgeMs: poolAgeMs(),
      };
    } catch (error) {
      database = {
        status: "down",
        latencyMs: Date.now() - startedAt,
        preflightMs: lastPreflight().ms,
        preflightRan: lastPreflight().ran,
        queryMs: 0,
        poolAgeMs: poolAgeMs(),
        error: error instanceof Error ? error.message : String(error),
      };
    }
    const healthy = database.status === "up";
    res.setHeader("Cache-Control", "no-store");
    // Public signal only: up or degraded. The latency split, the pool age and
    // the runtime counters told any anonymous caller how the database layer is
    // wired and when it is struggling. They stay reachable for the operator on
    // this same route with the detail token, so diagnosing a stall is unchanged
    // for us and closed to everyone else.
    const detailToken = normalizeSecret(process.env.HEALTH_DETAIL_TOKEN);
    const provided = typeof req.query.token === "string" ? normalizeSecret(req.query.token) : "";
    const wantDetail = Boolean(detailToken) && provided.length > 0 && safeEqual(provided, detailToken);
    const publicBody = { status: healthy ? "ok" : "degraded", timestamp: new Date().toISOString() };
    res.status(healthy ? 200 : 503).json(
      wantDetail
        ? { ...publicBody, database, runtime: runtimeMetrics() }
        : publicBody,
    );
  });
  app.get("/api/ical/export/:token", icalExportHandler);
  // Sitemap sub-indexes generated from live inventory (static parts are built
  // by scripts/generate-sitemap.ts into client/public).
  registerSitemapRoutes(app);
  // Prerender proxy target for edge middleware: returns the SPA shell with
  // route-specific meta tags so crawlers/social bots get real previews.
  app.get("/api/prerender", async (req, res) => {
    const requested = typeof req.query.path === "string" ? req.query.path : "/";
    const targetPath = requested.startsWith("/") ? requested : `/${requested}`;
    // The edge middleware forwards the query string: `/search?type=car` and
    // `/search?type=property` are different pages and must not share metadata.
    const requestedQuery = typeof req.query.query === "string" ? req.query.query : "";
    try {
      // Fetch the site root, not `/index.html`.
      //
      // `vercel.json`'s catch-all rewrites `/(.*)` to `/index.html`, so a request
      // for `/index.html` matched that rule and rewrote to itself, and Vercel
      // refused the loop with a 404. That made this fetch throw on every request
      // and the endpoint answer 502 for every path - the runtime prerender was
      // dead in production from the moment that rewrite shipped, and every page
      // that looked right was the build-time static shell. `/` resolves to the
      // same document through the same rewrite, without the loop.
      const shellUrl = `${prerenderFetchOrigin(req)}/`;
      const indexResponse = await fetch(shellUrl);
      if (!indexResponse.ok) throw new Error(`shell ${shellUrl} responded ${indexResponse.status}`);
      const template = await indexResponse.text();
      const rendered = await renderSpaDocument(template, targetPath, SEO_SITE_URL, requestedQuery);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      if (rendered.status === 404) {
        // Undeclared URLs and missing listings: noindex and cache briefly so
        // crawlers stop treating soft-404s as indexable canonicals.
        res.setHeader("X-Robots-Tag", "noindex");
        res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300");
      } else {
        // A prerendered page can change without a deploy: a listing is deleted,
        // unpublished, repriced or retitled. The origin was right immediately and
        // the edge kept the old copy for an hour, which is how /car/30 served a
        // deleted listing while the function returned 404 for it. One minute is
        // the whole point of this header; the stale-while-revalidate window lets
        // a crawler take the old copy once while the fresh one is built.
        //
        // The lesson, in one line: the origin being right is not the same claim as
        // the crawler seeing the right thing, and an hour is long enough that
        // nobody notices which one they measured.
        res.setHeader(
          "Cache-Control",
          "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
        );
      }
      res.status(rendered.status).send(rendered.html);
    } catch (error) {
      logger.warn("Prerender request failed", {
        error: error instanceof Error ? error.message : String(error),
        path: targetPath,
      });
      res.status(502).json({ error: "prerender_unavailable" });
    }
  });
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // Anything under /api that fell through is a real 404 (JSON, never HTML).
  // Keep this BEFORE any SPA/static fallback so unmatched API paths cannot
  // be served the SPA document.
  app.use("/api", (_req, res) => {
    if (!res.headersSent) res.status(404).json({ error: "API route not found" });
  });

  return app;
}
