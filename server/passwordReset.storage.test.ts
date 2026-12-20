import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards for the owner-issued reset link. The site cannot send email, so a link
 * handed over by the owner is a credential in transit. These tests fail if the
 * token is ever stored in the clear, if a used token can be redeemed twice, or
 * if the reset page/route disappears.
 */
const root = join(__dirname, "..");
const routers = readFileSync(join(root, "server/routers.ts"), "utf8");
const migration = readFileSync(join(root, "drizzle/0025_password_reset_tokens.sql"), "utf8");
const app = readFileSync(join(root, "client/src/App.tsx"), "utf8");
const page = readFileSync(join(root, "client/src/pages/ResetPassword.tsx"), "utf8");

function block(source: string, startMarker: string, endMarker: string): string {
  const start = source.indexOf(startMarker);
  expect(start, `missing ${startMarker}`).toBeGreaterThan(-1);
  const end = source.indexOf(endMarker, start);
  expect(end, `missing ${endMarker} after ${startMarker}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

const createBlock = block(routers, "createPasswordResetLink: adminProcedure", "redeemPasswordReset: publicProcedure");
const redeemBlock = block(routers, "redeemPasswordReset: publicProcedure", "\n  }),\n  notifications: router({");

describe("owner-issued reset link storage", () => {
  it("stores only the hash, never the token", () => {
    const insert = block(createBlock, "db.insert(passwordResetTokens).values({", "});");
    expect(insert).toContain("tokenHash");
    // A `token:` key (or the plaintext variable) inside the insert would store a
    // working link in the database.
    expect(insert).not.toMatch(/\btoken\s*:/);
    expect(insert).not.toMatch(/\btoken,/);
    expect(insert).not.toMatch(/\btoken\b(?!Hash)/);
    expect(migration).toMatch(/token_hash varchar\(64\) NOT NULL UNIQUE/);
    expect(migration).not.toMatch(/^\s*token\s+varchar/m);
  });

  it("hashes with sha256 over the token the owner is given", () => {
    expect(createBlock).toContain('createHash("sha256").update(token).digest("hex")');
    expect(redeemBlock).toContain('createHash("sha256").update(input.token).digest("hex")');
  });

  it("cannot redeem the same token twice", () => {
    // The claim is conditional on used_at still being null, and the password is
    // only written inside that claim.
    expect(redeemBlock).toContain("isNull(passwordResetTokens.usedAt)");
    expect(redeemBlock).toContain('if (!claimed) return { ok: false as const, reason: "used" as const };');
    const claimIndex = redeemBlock.indexOf("isNull(passwordResetTokens.usedAt)");
    // The prefix, not the whole argument object: the write also carries
    // sessionsInvalidBefore now, and adding a field must not defeat the guard.
    const writeIndex = redeemBlock.indexOf("tx.update(users).set({ passwordHash");
    expect(writeIndex).toBeGreaterThan(claimIndex);
    // The reset also kills every session minted before it, so a stolen cookie
    // cannot outlive the password change that was meant to evict it.
    expect(redeemBlock).toContain("sessionsInvalidBefore: new Date()");
  });

  it("refuses to mint a link for a staff account", () => {
    expect(createBlock).toContain('["admin", "SUPER_ADMIN"].includes(target.role)');
    expect(createBlock).toContain("adminProcedure");
  });

  it("targets the token's own account only", () => {
    // No user id comes in on the redeem input: the token names the account.
    const input = block(redeemBlock, ".input(z.object({", "}))");
    expect(input).not.toContain("userId");
    expect(redeemBlock).toContain("eq(users.id, row.userId)");
  });

  it("keeps its own page, reachable only with a token, in three languages", () => {
    expect(app).toContain('path="/reset-password/:token"');
    for (const phrase of ["كلمة السر", "mot de passe", "password"]) {
      expect(page).toContain(phrase);
    }
    for (const state of ["invalid", "used", "expired"]) {
      expect(page).toContain(state);
    }
  });
});
