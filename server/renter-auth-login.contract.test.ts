import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Regression contract for the renter login body.
 *
 * The login page sends `next` only when the URL carries a ?next= target; when
 * it does not, the field used to arrive as `next: null`. The endpoint's schema
 * was `z.string().optional()`, which rejects null, so every login from a page
 * with no ?next= answered 400 invalid_input while the credentials were correct,
 * and the page told the customer «حدث خطأ ما». Both halves are pinned here: the
 * server must accept null, and the client must stop sending it.
 */
describe("renter login body contract", () => {
  const serverSource = readFileSync(resolve(process.cwd(), "server/_core/renterAuth.ts"), "utf8");
  const loginPage = readFileSync(resolve(process.cwd(), "client/src/pages/Login.tsx"), "utf8");

  it("accepts a null next target instead of rejecting the whole body", () => {
    expect(serverSource).toMatch(/next:\s*z\.string\(\)\.nullish\(\)/);
    expect(serverSource).not.toMatch(/next:\s*z\.string\(\)\.optional\(\)/);
  });

  it("never sends a null next target from the login page", () => {
    expect(loginPage).not.toMatch(/JSON\.stringify\(\{\s*email,\s*password,\s*next\s*\}\)/);
    expect(loginPage).toMatch(/next \? \{ email, password, next \} : \{ email, password \}/);
  });
});
