import { logger } from "./logger";

/**
 * Resolve the PostgreSQL connection string from the environment.
 *
 * Empty strings are common placeholders in `.env` files and hosted env UIs.
 * A plain `??` treats `DATABASE_URL=""` as present, so it shadows the
 * documented `SUPABASE_DB_URL` fallback and leaves the API with no database.
 */
export function resolveDatabaseUrlFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): string {
  return env.DATABASE_URL?.trim() || env.SUPABASE_DB_URL?.trim() || "";
}

/**
 * READ_ONLY_MODE parsing, exported so the switch can be tested without
 * reloading the module.
 */
export function readOnlyModeFromEnv(raw: string | undefined): boolean {
  return (raw ?? "").trim().toLowerCase() === "true";
}

export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  // Session-signing secret. STRICTLY JWT_SECRET (M-2): the old
  // `?? DIRECT_LOGIN_PASSWORD` fallback let the static break-glass password
  // double as the HMAC key for every session cookie, so rotating the backdoor
  // silently invalidated all sessions and leaking it forged them. With no
  // JWT_SECRET, resolveSessionSecret() falls back to a random secret persisted
  // in platform_settings (sessionSecret.ts) instead of a human-chosen one.
  cookieSecret: process.env.JWT_SECRET ?? "",
  // Password for the fallback direct owner login (/api/auth/direct-login).
  // Empty = the endpoint is disabled (404). See server/_core/directAuth.ts.
  directLoginPassword: process.env.DIRECT_LOGIN_PASSWORD ?? "",
  // Shared secret that gates the one-shot first-run owner bootstrap
  // (POST /api/auth/owner-setup). Empty = setup is disabled, so an unclaimed
  // deployment cannot be hijacked by an anonymous caller. See directAuth.ts.
  ownerSetupToken: process.env.OWNER_SETUP_TOKEN ?? "",
  databaseUrl: resolveDatabaseUrlFromEnv(),
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  ownerWhatsappPhone: process.env.OWNER_WHATSAPP_PHONE ?? "",
  // Comma-separated openIds that are always synced to SUPER_ADMIN on login.
  // The owner account (OWNER_OPEN_ID) is implicitly elevated too.
  superAdminOpenIds: (process.env.SUPER_ADMIN_OPEN_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean),
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  // Supabase Storage (object uploads + signed reads). The service-role key is
  // required because server-side uploads bypass Row Level Security.
  supabaseUrl: process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  // Identity verification provider: "manual" (secure upload + admin review),
  // "stripe_identity", or "persona". See server/verification/provider.ts.
  verificationProvider: process.env.VERIFICATION_PROVIDER ?? "manual",
  verificationWebhookSecret: process.env.VERIFICATION_WEBHOOK_SECRET ?? "",
  stripeIdentitySecretKey: process.env.STRIPE_IDENTITY_SECRET_KEY ?? "",
  stripeIdentityWebhookSecret: process.env.STRIPE_IDENTITY_WEBHOOK_SECRET ?? "",
  personaApiKey: process.env.PERSONA_API_KEY ?? "",
  personaWebhookSecret: process.env.PERSONA_WEBHOOK_SECRET ?? "",
  // Stripe Connect split payments (multi-vendor escrow & payouts)
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  // Redis cache configuration (Upstash Redis)
  redisUrl: process.env.UPSTASH_REDIS_REST_URL ?? "",
  redisToken: process.env.UPSTASH_REDIS_REST_TOKEN ?? "",
  redisEnabled: process.env.REDIS_ENABLED !== "false",
  // Translation service configuration
  translationProvider: (process.env.TRANSLATION_PROVIDER as "aws" | "google" | "deepl" | "none") ?? "aws",
  awsRegion: process.env.AWS_REGION ?? "us-east-1",
  awsTranslateAccessKeyId: process.env.AWS_TRANSLATE_ACCESS_KEY_ID ?? "",
  awsTranslateSecretAccessKey: process.env.AWS_TRANSLATE_SECRET_ACCESS_KEY ?? "",
  googleTranslateApiKey: process.env.GOOGLE_TRANSLATE_API_KEY ?? "",
  deeplApiKey: process.env.DEEPL_API_KEY ?? "",
  translationEnabled: process.env.TRANSLATION_ENABLED !== "false",
  /**
   * Browse-only mode. Off unless READ_ONLY_MODE is exactly "true".
   *
   * While the legal gates are open the site can still be shown to people, but
   * nothing may be collected. In this mode every tRPC mutation is refused, the
   * four raw /api/auth write endpoints are refused, and the client hides the
   * entry points (register, login, booking, the lead and request forms, review
   * and comment boxes, uploads). Queries keep working, so every page renders.
   *
   * It is a switch, not a policy: unset the variable, redeploy, and the site
   * behaves exactly as it does today.
   */
  readOnlyMode: readOnlyModeFromEnv(process.env.READ_ONLY_MODE),
};

// M-2: cookieSecret is no longer derived from DIRECT_LOGIN_PASSWORD. A
// deployment that still only sets the direct-login password gets NO session
// secret from it — warn loudly (error level) instead of silently booting with
// a human-chosen key. In production the JWT_SECRET boot guard below is fatal.
if (process.env.DIRECT_LOGIN_PASSWORD && !process.env.JWT_SECRET) {
  logger.error(
    "SECURITY: DIRECT_LOGIN_PASSWORD is set but JWT_SECRET is not. The " +
      "direct-login password is NOT a session secret and must never be used " +
      "to sign session cookies in production. Set a dedicated JWT_SECRET " +
      "(>= 32 chars); until then sessions use the persisted random fallback.",
    { hint: "decouple_session_secret" },
  );
}

/**
 * Production guard: a deployment with no owner credential is claimable through
 * the first-run bootstrap. With OWNER_SETUP_TOKEN required by that route an
 * anonymous caller can no longer claim it, but an unconfigured production site
 * still deserves a loud, explicit warning at boot.
 *
 * Non-fatal by design: it runs from module scope in every server process, and a
 * transient database blip must not take the whole site down.
 */
export async function assertProductionOwnerConfigured(): Promise<void> {
  if (!ENV.isProduction) return;
  try {
    // Dynamic import avoids a module cycle (ownerAuth imports this file).
    const { isOwnerConfigured } = await import("./ownerAuth");
    if (await isOwnerConfigured()) return;
    logger.error(
      "SECURITY: no platform-owner credential is configured in production. " +
        "Set DIRECT_LOGIN_PASSWORD, or set OWNER_SETUP_TOKEN and complete " +
        "POST /api/auth/owner-setup before exposing this deployment.",
      { hint: "unconfigured_owner" },
    );
  } catch (error) {
    logger.error("SECURITY: owner-configured boot check failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// ── Production security boot guards ─────────────────────────────────────────
// Runs on first import so every server process (API functions, cron handlers,
// local `pnpm start`) refuses to boot with an insecure production
// configuration instead of silently running with a weak secret.
if (process.env.NODE_ENV === "production") {
  if (ENV.directLoginPassword) {
    logger.warn("SECURITY: direct-login backdoor enabled in production", {
      hint: "remove DIRECT_LOGIN_PASSWORD before general availability",
    });
  }
  const secret = process.env.JWT_SECRET ?? "";
  if (secret.length < 32) {
    throw new Error(
      "SECURITY: FATAL — JWT_SECRET is missing or shorter than 32 characters. " +
        "Refusing to boot in production. Set a strong JWT_SECRET (>= 32 chars) and redeploy.",
    );
  }
  // Fire-and-forget: surface an unconfigured owner without blocking boot.
  void assertProductionOwnerConfigured();
}
