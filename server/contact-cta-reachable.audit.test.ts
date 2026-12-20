/**
 * The contact page's primary action must work for the visitor reading it.
 *
 * It used to open /support-tickets, which sits behind the login guard: a
 * logged-out visitor asking for support was sent to a page they could not use.
 * The button then became a sign-in link, which still did not do the one thing
 * the page is for. The e-mail is the primary action now, and the support form
 * is offered only to a visitor who is signed in. No contact form is added: a
 * form would take a message the site cannot send yet.
 *
 * The same guarded destination is offered from the mobile drawer, so the guard
 * is asserted in both places: the defect was one page, then one drawer, and it
 * should not be able to come back a third time in a place nobody checked.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { renderContactBody } from "./_core/prerender";

const source = readFileSync(resolve(__dirname, "..", "client", "src", "pages", "Contact.tsx"), "utf8");
const navbar = readFileSync(resolve(__dirname, "..", "client", "src", "components", "Navbar.tsx"), "utf8");

describe("the contact page's primary action is the e-mail", () => {
  it("renders the mailto as a button, not only as a line of text", () => {
    expect(source).toContain("SUPPORT_EMAIL");
    expect(source).toContain("href={`mailto:${SUPPORT_EMAIL}`}");
    expect(source).toContain("copy.emailCta");
  });

  it("offers the support form only to a signed-in visitor", () => {
    expect(source).toContain("{user && (");
    const guard = source.indexOf("{user && (");
    expect(guard).toBeGreaterThan(-1);
    expect(source.indexOf('href="/support-tickets"')).toBeGreaterThan(guard);
  });

  it("does not send a signed-out visitor to the sign-in as the primary action", () => {
    expect(source).not.toContain('href="/login"');
    expect(source).not.toContain("signInCta");
  });

  it("adds no contact form: the site cannot send mail yet", () => {
    expect(source).not.toContain("<form");
    expect(source).not.toContain("<textarea");
  });

  it("writes the signed-out body for crawlers with the e-mail and no guarded link", () => {
    const html = renderContactBody();
    expect(html).toContain("mailto:");
    expect(html).not.toContain("/support-tickets");
    expect(html).not.toContain('href="/login"');
  });
});

describe("the drawer's support link is guarded too", () => {
  it("offers /support-tickets only when there is a session", () => {
    // The link itself stays in navLinks - a signed-in visitor still needs it -
    // and the filter is what keeps it away from a signed-out visitor.
    expect(navbar).toContain('{ href: "/support-tickets"');
    expect(navbar).toMatch(/if \(key === "help"\) return Boolean\(user\);/);
  });
});
