import { describe, expect, it } from "vitest";
import { evaluateResetToken } from "@shared/passwordReset";

const now = new Date("2026-12-19T10:00:00.000Z");

describe("evaluateResetToken", () => {
  it("rejects a token that is not in the table", () => {
    expect(evaluateResetToken(null, now)).toBe("invalid");
    expect(evaluateResetToken(undefined, now)).toBe("invalid");
  });

  it("rejects a token that has already been used, even before it expires", () => {
    const row = { usedAt: new Date("2026-12-19T09:30:00.000Z"), expiresAt: new Date("2026-12-19T11:00:00.000Z") };
    expect(evaluateResetToken(row, now)).toBe("used");
  });

  it("rejects a token whose expiry has passed", () => {
    const row = { usedAt: null, expiresAt: new Date("2026-12-19T09:59:59.000Z") };
    expect(evaluateResetToken(row, now)).toBe("expired");
  });

  it("treats the exact expiry instant as expired", () => {
    const row = { usedAt: null, expiresAt: new Date("2026-12-19T10:00:00.000Z") };
    expect(evaluateResetToken(row, now)).toBe("expired");
  });

  it("accepts an unused token that has not expired", () => {
    const row = { usedAt: null, expiresAt: new Date("2026-12-19T10:00:01.000Z") };
    expect(evaluateResetToken(row, now)).toBe("valid");
  });
});
