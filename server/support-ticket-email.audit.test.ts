/**
 * A support ticket has to reach a human, with a way back.
 *
 * /contact tells people every message reaches the team and gets an answer, and
 * the ticket form promises a reply. Until 2026-12-22 it did neither: the create
 * mutation wrote a row and notified nobody, so a stranger's TCK-2 sat unseen.
 *
 * The fix has three parts that all have to hold at once, which is why this test
 * reads the source instead of calling the mutation (no DB, no mail provider):
 *
 *  1. the visitor's address is required and validated on the server;
 *  2. the create path alerts the admins, with that address as Reply-To, so the
 *     person reading the mail can answer it directly;
 *  3. the form asks for the address (prefilled from the account) and refuses to
 *     submit without a valid one, so the field cannot be skipped in the UI.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

const routers = read("server/routers.ts");
const notificationService = read("server/notificationService.ts");
const page = read("client/src/pages/SupportTickets.tsx");
const copy = read("client/src/lib/supportTicketsCopy.ts");

/** The `supportTickets: router({ ... })` block, so assertions cannot match another router. */
function supportTicketsRouter(): string {
  const start = routers.indexOf("supportTickets: router({");
  expect(start, "supportTickets router is missing").toBeGreaterThan(-1);
  const next = routers.indexOf("\n  disputes: router({", start);
  expect(next, "could not find the end of the supportTickets router").toBeGreaterThan(start);
  return routers.slice(start, next);
}

/** The `create:` mutation inside that router. */
function createMutation(): string {
  const block = supportTicketsRouter();
  const start = block.indexOf("create: protectedProcedure");
  expect(start, "supportTickets.create is missing").toBeGreaterThan(-1);
  return block.slice(start);
}

describe("supportTickets.create takes the visitor's address", () => {
  it("requires a validated contactEmail and does not accept a missing one", () => {
    const create = createMutation();
    expect(create).toMatch(/contactEmail:\s*z\.string\(\)\.trim\(\)\.email\(\)\.max\(255\)/);
    // `.optional()` or `.nullish()` on that line would let an addressless ticket through.
    const line = create.split("\n").find((entry) => entry.includes("contactEmail:")) ?? "";
    expect(line).not.toMatch(/optional\(|nullish\(\)|\.default\(/);
  });

  it("alerts the admins with the visitor's address as Reply-To", () => {
    const create = createMutation();
    expect(create).toContain("alertAdmins(");
    expect(create).toMatch(/replyTo:\s*input\.contactEmail/);
    // The alert body has to carry the address and the description in plain text:
    // the reader answers from the mail, without opening the admin screen.
    expect(create).toMatch(/input\.description/);
    expect(create).toMatch(/TCK-\$\{ticketId\}/);
  });

  it("does not go back to notifying users instead of the team", () => {
    const create = createMutation();
    expect(create).not.toContain("safeNotifyUser");
  });
});

describe("the notification path carries Reply-To to the provider", () => {
  it("accepts replyTo on a transactional email and sends it as reply_to", () => {
    expect(notificationService).toMatch(/type EmailInput = \{[\s\S]*?replyTo\?: string;/);
    expect(notificationService).toMatch(/reply_to:\s*input\.replyTo\.trim\(\)/);
  });

  it("forwards an alert's replyTo into the email", () => {
    expect(notificationService).toMatch(/type AdminAlertInput = \{[\s\S]*?replyTo\?: string;/);
    expect(notificationService).toMatch(/async function alertAdmins[\s\S]*?replyTo:\s*input\.replyTo/);
  });
});

describe("the form asks for the address", () => {
  it("has a required email input bound to contactEmail", () => {
    expect(page).toMatch(/type="email"/);
    expect(page).toMatch(/value=\{contactEmail\}/);
    const input = page.slice(page.indexOf('type="email"'));
    expect(input.slice(0, 600)).toMatch(/required/);
  });

  it("sends contactEmail with the mutation", () => {
    expect(page).toMatch(/contactEmail:\s*contactEmail\.trim\(\)/);
  });

  it("refuses to submit an invalid address", () => {
    expect(page).toMatch(/test\(contactEmail\.trim\(\)\)[\s\S]{0,120}toast\.error\(copy\.toastMissingEmail\)/);
  });

  it("has the new words in all three languages", () => {
    for (const key of ["replyEmail", "replyEmailPlaceholder", "replyEmailHint", "toastMissingEmail"]) {
      const hits = copy.match(new RegExp(`^\\s*${key}:`, "gm")) ?? [];
      // one in the type, one per language.
      expect(hits.length, `${key} is not declared and translated three times`).toBe(4);
    }
  });
});
