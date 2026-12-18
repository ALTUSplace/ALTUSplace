import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * On 18 Dec the agency's Accept button returned "Unable to transform response
 * from server". The server had answered 429 with `{error:"Too many booking
 * attempts."}` from the rate limiter — a correct refusal in the wrong protocol,
 * which the tRPC client can only read as corruption. A limiter must refuse in
 * the shape the caller parses.
 */
const security = readFileSync(join(process.cwd(), "server/_core/security.ts"), "utf8");

describe("rate limiter refusals", () => {
  it("answers a tRPC call with a tRPC error envelope", () => {
    expect(security).toContain("function rejectRateLimited(");
    expect(security).toContain('code: -32029');
    expect(security).toContain('code: "TOO_MANY_REQUESTS"');
    expect(security).toContain('httpStatus: 429');
  });

  it("keeps the plain body for REST routes", () => {
    const helper = security.slice(security.indexOf("function rejectRateLimited("), security.indexOf("function localRateLimit("));
    expect(helper).toContain('res.status(429).json({ error: message });');
    expect(helper).toContain('url.includes("/api/trpc/")');
  });

  it("answers a batched call with one entry per procedure", () => {
    const helper = security.slice(security.indexOf("function rejectRateLimited("), security.indexOf("function localRateLimit("));
    expect(helper).toContain("batch=1");
    expect(helper).toContain("Array.from({ length: count }");
  });

  it("no longer refuses with a bare JSON body on either limiter path", () => {
    const refusals = security.match(/res\.status\(429\)\.json\(\{ error: message \}\)/g) ?? [];
    expect(refusals.length).toBe(1); // only the REST branch inside the helper
  });

  it("gives the booking tier a workable budget", () => {
    expect(security).toMatch(/bookingStrictLimiter[\s\S]*?max:\s*20/);
  });
});
