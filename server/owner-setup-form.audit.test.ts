import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

/**
 * The claim form could never succeed: the endpoint is gated on
 * OWNER_SETUP_TOKEN and the form had no way to send it. And /owner-status
 * announced "setupAvailable: true" to anyone, which tells a stranger the owner
 * account is unclaimed.
 */
describe("owner setup form contracts", () => {
  it("sends the bootstrap token in the claim request", () => {
    const page = read("client/src/pages/DirectLogin.tsx");
    expect(page).toContain('"x-owner-setup-token": setupToken');
    expect(page).toContain("body: JSON.stringify(mode === \"setup\" ? { password, setupToken } : { password })");
    expect(page).toContain('id="direct-setup-token"');
    expect(page).toContain('setError(str("setupTokenRequired"))');
  });

  it("only answers setupAvailable to a request carrying the operator's intent cookie", () => {
    const server = read("server/_core/directAuth.ts");
    expect(server).toContain("const hasAuthIntent = parseCookieHeader(req.headers.cookie ?? \"\")[AUTH_INTENT_COOKIE] === \"1\";");
    expect(server).toContain("const setupAvailable = hasAuthIntent && Boolean(normalizeSecret(ENV.ownerSetupToken));");
    expect(server).toContain("res.json(hasAuthIntent ? { configured, setupAvailable } : { configured });");
  });

  it("still refuses a claim without the token", () => {
    const server = read("server/_core/directAuth.ts");
    const claim = server.slice(server.indexOf('app.post("/api/auth/owner-setup"'));
    expect(claim.slice(0, 1200)).toContain('res.status(403).json({ error: "Owner setup is disabled.", reason: "setup_disabled" });');
    expect(claim.slice(0, 1200)).toContain("invalid_setup_token");
  });
});
