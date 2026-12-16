import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

/**
 * Email verification, softer rule (2026-12-16):
 *   an unverified agency can sign in and prepare its page, but nothing it creates
 *   goes public until the address is confirmed, and the dashboard has to say so
 *   plainly and offer a way to resend the link.
 */
describe("partner email verification contracts", () => {
  it("adds the columns and the missing notifications foreign key in a hand-written migration", () => {
    const migration = read("drizzle/0025_email_verification.sql");
    expect(migration).toContain('ADD COLUMN "email_verified_at" timestamp');
    expect(migration).toContain('ADD COLUMN "email_verification_token_hash" varchar(64)');
    expect(migration).toContain('ADD COLUMN "email_verification_sent_at" timestamp');
    expect(migration).toContain('FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE');
    const schema = read("drizzle/schema.ts");
    expect(schema).toContain('emailVerifiedAt: timestamp("email_verified_at")');
    expect(schema).toContain('emailVerificationTokenHash: varchar("email_verification_token_hash"');
  });

  it("stores only a hash of the token and never the token itself", () => {
    const auth = read("server/_core/partnerAuth.ts");
    expect(auth).toContain("function hashVerificationToken(token: string): string");
    expect(auth).toContain('createHash("sha256").update(token).digest("hex")');
    expect(auth).toContain("emailVerificationTokenHash: hashVerificationToken(token)");
    expect(auth).not.toContain("emailVerificationToken:");
  });

  it("exposes a single-use confirm endpoint and a rate-limited resend endpoint", () => {
    const auth = read("server/_core/partnerAuth.ts");
    expect(auth).toContain('app.post("/api/auth/partner/verify-email"');
    expect(auth).toContain('app.post("/api/auth/partner/resend-verification"');
    expect(auth).toContain("emailVerificationTokenHash: null");
    expect(auth).toContain("60_000");
    expect(auth).toContain("sdk.authenticateRequest(req)");
  });

  it("keeps an unverified agency's listing a draft and refuses to publish it", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain('status: ctx.user!.emailVerifiedAt ? "Available" : "Pending"');
    expect(routers).toContain("publish: partnerProcedure");
    const publish = routers.slice(routers.indexOf("publish: partnerProcedure"));
    expect(publish.slice(0, 1600)).toContain("if (!ctx.user!.emailVerifiedAt)");
    expect(publish.slice(0, 1600)).toContain('owned[0].status === "Rejected"');
    expect(routers).toContain("emailVerified: Boolean(user.emailVerifiedAt)");
  });

  it("tells the agency on the dashboard why publishing is blocked and how to resend", () => {
    const dashboard = read("client/src/pages/AgencyDashboard.tsx");
    expect(dashboard).toContain("!user.emailVerified");
    expect(dashboard).toContain("/api/auth/partner/resend-verification");
    expect(dashboard).toContain("عاود بعث رابط التأكيد");
    expect(dashboard).toContain("publishListing.mutate");
  });

  it("serves the confirmation link on its own page and reports what the server said", () => {
    const page = read("client/src/pages/VerifyEmailPage.tsx");
    expect(page).toContain('fetch("/api/auth/partner/verify-email"');
    expect(page).toContain("setState(\"done\")");
    expect(page).toContain("setState(\"failed\")");
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/verify-email"');
  });
});
