import { describe, expect, it } from "vitest";
import { isSessionRevoked } from "@shared/sessionInvalidation";

/**
 * The rule that must not sign anybody out on deploy: an account that never
 * invalidated its sessions keeps every token it ever minted, including the ones
 * minted before this feature existed (they carry no `iat`).
 */
describe("session invalidation", () => {
  it("keeps every token valid while the account never invalidated sessions", () => {
    expect(isSessionRevoked(1_700_000_000, null)).toBe(false);
    expect(isSessionRevoked(null, null)).toBe(false);
    expect(isSessionRevoked(1_700_000_000, undefined)).toBe(false);
  });

  it("kills a token issued before the cutoff", () => {
    expect(isSessionRevoked(1_700_000_000, new Date(1_800_000_000_000))).toBe(true);
  });

  it("kills a token with no issued-at once sessions are invalidated", () => {
    expect(isSessionRevoked(null, new Date(1_800_000_000_000))).toBe(true);
  });

  it("keeps a token issued after the cutoff", () => {
    expect(isSessionRevoked(1_800_000_001, new Date(1_800_000_000_000))).toBe(false);
  });

  it("keeps the caller's own token minted in the cutoff second", () => {
    expect(isSessionRevoked(1_800_000_000, new Date(1_800_000_000_500))).toBe(false);
  });
});
