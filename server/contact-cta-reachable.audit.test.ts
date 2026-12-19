/**
 * The contact page's primary button must work for the visitor reading it.
 *
 * It opened /support-tickets, which sits behind the login guard: a logged-out
 * visitor asking for support was sent to a page they could not use, with the
 * e-mail beside it as the only working route.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(__dirname, "..", "client", "src", "pages", "Contact.tsx"), "utf8");

describe("the support button is reachable", () => {
  it("offers the support form only to a signed-in visitor", () => {
    expect(source).toContain('href="/support-tickets"');
    expect(source).toMatch(/\{user \? \(/);
    expect(source).toContain("useAuth");
  });

  it("sends a signed-out visitor to the sign-in instead", () => {
    expect(source).toContain('href="/login"');
    expect(source).toContain("signInCta");
  });

  it("keeps the e-mail route on the page", () => {
    expect(source).toContain("SUPPORT_EMAIL");
  });
});
