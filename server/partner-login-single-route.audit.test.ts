import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * One password check, not two.
 *
 * `/api/auth/partner/login` was registered twice: a hand-written body in
 * partnerAuth.ts and the shared handlePasswordLogin in renterAuth.ts. Express
 * takes the first registration, so the hand-written one was live and the shared
 * one had never executed - and the hand-written one ignored `next`.
 *
 * These guards fail if a second registration appears again, and pin the two
 * things the shared handler must keep doing: land on the agency dashboard when
 * no `next` is supplied, and refuse the wrong door.
 */
const root = join(__dirname, "..");
const coreDir = join(root, "server/_core");

function sources(): Array<{ file: string; text: string }> {
  return readdirSync(coreDir)
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .map((name) => ({ file: name, text: readFileSync(join(coreDir, name), "utf8") }));
}

describe("the partner login door is registered once", () => {
  it("registers /api/auth/partner/login exactly once across server/_core", () => {
    const hits = sources().flatMap(({ file, text }) => {
      const matches = text.match(/app\.post\(\s*["'`]\/api\/auth\/partner\/login["'`]/g) ?? [];
      return matches.map(() => file);
    });
    expect(hits, `registered in: ${hits.join(", ")}`).toHaveLength(1);
    expect(hits[0]).toBe("renterAuth.ts");
  });

  it("sends the partner door through the shared password check", () => {
    const renter = readFileSync(join(coreDir, "renterAuth.ts"), "utf8");
    const partnerRoute = renter.slice(renter.indexOf('"/api/auth/partner/login"'));
    expect(partnerRoute).toContain("handlePasswordLogin(req, res");
    expect(partnerRoute).toContain('allowedRole: "partner"');
    expect(partnerRoute).toContain('defaultRedirect: "/agency-dashboard"');
  });

  it("lands on the agency dashboard when no next is supplied", () => {
    const renter = readFileSync(join(coreDir, "renterAuth.ts"), "utf8");
    expect(renter).toContain("const redirectTo = safeNext(next) ?? options.defaultRedirect;");
  });

  it("keeps the wrong-door refusal for a renter at the partner door", () => {
    const renter = readFileSync(join(coreDir, "renterAuth.ts"), "utf8");
    const partnerRoute = renter.slice(renter.indexOf('"/api/auth/partner/login"'));
    expect(partnerRoute).toContain("not_partner");
    expect(partnerRoute).toContain("/login");
  });

  it("leaves no hand-written partner login body behind", () => {
    const partner = readFileSync(join(coreDir, "partnerAuth.ts"), "utf8");
    expect(partner).not.toContain('"/api/auth/partner/login"');
    expect(partner).not.toContain("[PartnerAuth] login failed");
  });
});
