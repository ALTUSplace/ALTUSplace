import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * The first-come owner bootstrap must never be reachable from a public page.
 *
 * The endpoint has been token-gated for a while, but the page still offered a
 * claim form whenever no owner password existed, because /api/auth/owner-status
 * only reported `configured`. That reads to any visitor as "fill this and you
 * own the platform". These assertions keep both halves honest: the server says
 * whether the bootstrap is actually available, and the page never renders a
 * claim form when it is not.
 */
describe("owner bootstrap contract", () => {
  const serverSource = readFileSync(resolve(process.cwd(), "server/_core/directAuth.ts"), "utf8");
  const page = readFileSync(resolve(process.cwd(), "client/src/pages/DirectLogin.tsx"), "utf8");

  it("reports whether the bootstrap is available, without leaking the token", () => {
    // 2026-12-18: the flag now means "a claim can still succeed", so a
    // configured owner must switch it off even when a token is present.
    expect(serverSource).toMatch(/const tokenConfigured = Boolean\(normalizeSecret\(ENV\.ownerSetupToken\)\);/);
    expect(serverSource).toMatch(/res\.json\(\{ configured, setupAvailable: tokenConfigured && !configured \}\)/);
    // The token VALUE must never be serialised to a client; only the boolean is.
    expect(serverSource).not.toMatch(/res\.json\([^)]*(?:expectedToken|providedToken)/);
  });

  it("refuses every anonymous claim when no setup token is configured", () => {
    expect(serverSource).toMatch(/if \(!expectedToken\) \{\s*res\.status\(403\)\.json\(\{ error: "Owner setup is disabled\."/);
  });

  it("never offers a claim form the server would refuse", () => {
    expect(page).toMatch(/else if \(data\.setupAvailable\) setMode\("setup"\)/);
    expect(page).toMatch(/setError\(str\("setupDisabled"\)\)/);
  });
});
