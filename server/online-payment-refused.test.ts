import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * payments.create must refuse before it can create anything.
 *
 * The platform takes no payment: the customer pays the agency, and no screen in
 * the app calls this procedure. It is still mounted, so anyone who guesses its
 * name can call it — and behind it sits a real provider charge, a payments row, an
 * invoice and an escrow entry. Until 19 December the only thing in the way was an
 * identity-document precondition that nobody could satisfy, because the KYC
 * submission path had been removed. That is a wall, not a policy.
 *
 * The refusal is now the first statement of the procedure and the provider
 * plumbing is kept behind a constant, so turning payment on later is one line and
 * nothing can reach the plumbing before then.
 */
const providerCharge = vi.fn();
vi.mock("./payments/providers", async () => {
  const actual = await vi.importActual<typeof import("./payments/providers")>("./payments/providers");
  return { ...actual, createProviderCharge: (...args: unknown[]) => providerCharge(...args) };
});

const { appRouter } = await import("./routers");

const ctx = {
  user: {
    id: 501,
    openId: "renter-payment-test",
    email: "renter@example.com",
    name: "Renter",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  },
  req: { protocol: "https", headers: {} },
  res: {},
} as unknown as Parameters<typeof appRouter.createCaller>[0];

describe("online payment is not offered", () => {
  it("refuses a payment attempt with a message that says where to pay", async () => {
    const caller = appRouter.createCaller(ctx);
    await expect(caller.payments.create({ bookingId: 1, method: "stripe_card", currency: "MAD" })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
      message: expect.stringContaining("الدفع الإلكتروني غير متاح"),
    });
    // Nothing downstream ran: no provider charge was attempted, and the test has
    // no database, so any row write would have failed loudly instead of this.
    expect(providerCharge, "a provider charge was attempted").not.toHaveBeenCalled();
  });

  it("refuses every method, not only the card ones", async () => {
    const caller = appRouter.createCaller(ctx);
    for (const method of ["payzone", "paytabs", "cashplus", "wafacash", "arrival", "bank_transfer"] as const) {
      await expect(caller.payments.create({ bookingId: 1, method, currency: "MAD" })).rejects.toMatchObject({
        code: "PRECONDITION_FAILED",
      });
    }
    expect(providerCharge).not.toHaveBeenCalled();
  });

  it("puts the refusal before the database and the provider, in that order", () => {
    const source = readFileSync(resolve(process.cwd(), "server/routers.ts"), "utf8");
    const payments = source.indexOf("payments: router({");
    const create = source.indexOf("create: protectedProcedure", payments);
    const body = source.slice(create, source.indexOf("\n      }),", create));
    const refusal = body.indexOf("ONLINE_PAYMENT_ENABLED");
    expect(refusal, "the refusal is not in payments.create").toBeGreaterThan(-1);
    expect(refusal, "the database is opened before the refusal").toBeLessThan(body.indexOf("await getDb()"));
    expect(refusal, "a provider charge is built before the refusal").toBeLessThan(body.indexOf("createProviderCharge"));
    expect(body, "the identity-document gate came back").not.toContain("assertKycEligibleToBook");
  });
});
