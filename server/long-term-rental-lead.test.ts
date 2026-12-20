/**
 * The long-term rental lead contract: the row first, the email second, and no
 * false success.
 *
 * On this deployment the mail provider has no verified sending domain, so a
 * refused email is the normal case rather than the exception. That makes the
 * order of operations the thing worth testing: a request that only ever existed
 * as an email is lost the moment the provider says no.
 *
 * The database and the mailer are injected, so each branch is driven directly:
 * stored + sent, stored + refused, row lost but email sent, and both lost.
 */
import { describe, expect, it } from "vitest";
import {
  LongTermLeadNotDeliveredError,
  buildLeadEmailBody,
  submitLongTermLead,
  type LongTermLeadInput,
} from "./longTermRentalLeads";
import type { EmailDeliveryResult } from "./notificationService";

const input: LongTermLeadInput = {
  kind: "car",
  city: "الدار البيضاء",
  startMonth: "2027-01",
  months: 6,
  budgetMad: 3500,
  name: "اختبار الطلب",
  email: "test@example.com",
  phone: "+212668065387",
};

/** The narrow slice of the drizzle client the module uses. */
function fakeDb(options: { failInsert?: boolean } = {}) {
  const inserted: Record<string, unknown>[] = [];
  const updated: Record<string, unknown>[] = [];
  const db = {
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        inserted.push(values);
        return {
          returning: async () => {
            if (options.failInsert) throw new Error("relation does not exist");
            return [{ id: 41 }];
          },
        };
      },
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          updated.push(values);
        },
      }),
    }),
  };
  return { db, inserted, updated };
}

const sent = async (): Promise<EmailDeliveryResult> => ({ status: "sent" });
const skipped = async (): Promise<EmailDeliveryResult> => ({
  status: "skipped",
  reason: "email_provider_not_configured",
});

describe("submitLongTermLead", () => {
  it("stores the row and reports the email that went out", async () => {
    const { db, inserted, updated } = fakeDb();
    const outcome = await submitLongTermLead(input, {
      db: db as never,
      sendEmail: sent,
      recipient: () => "contact.altusplace@gmail.com",
    });

    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      kind: "car",
      city: "الدار البيضاء",
      startMonth: "2027-01",
      months: 6,
      budgetMad: 3500,
      email: "test@example.com",
      emailStatus: "not_sent",
    });
    expect(outcome).toMatchObject({ received: true, stored: true, leadId: 41, email: "sent" });
    expect(updated.at(-1)).toMatchObject({ emailStatus: "sent", emailSentAt: expect.any(Date) });
  });

  it("still receives the lead when the provider refuses the email", async () => {
    const { db, updated } = fakeDb();
    const outcome = await submitLongTermLead(input, { db: db as never, sendEmail: skipped });

    expect(outcome).toMatchObject({ received: true, stored: true, email: "skipped" });
    expect(outcome.emailReason).toBe("email_provider_not_configured");
    // The refusal is recorded on the row, so a lost email is visible later.
    expect(updated.at(-1)).toMatchObject({
      emailStatus: "skipped",
      emailReason: "email_provider_not_configured",
      emailSentAt: null,
    });
  });

  it("delivers by email alone when the row could not be written", async () => {
    const { db } = fakeDb({ failInsert: true });
    const outcome = await submitLongTermLead(input, { db: db as never, sendEmail: sent });

    expect(outcome).toMatchObject({ received: true, stored: false, leadId: null, email: "sent" });
  });

  it("throws instead of claiming success when neither the row nor the email survived", async () => {
    const { db } = fakeDb({ failInsert: true });
    await expect(submitLongTermLead(input, { db: db as never, sendEmail: skipped })).rejects.toBeInstanceOf(
      LongTermLeadNotDeliveredError,
    );
  });

  it("throws when there is no database and the provider is not configured", async () => {
    await expect(submitLongTermLead(input, { db: null, sendEmail: skipped })).rejects.toBeInstanceOf(
      LongTermLeadNotDeliveredError,
    );
  });

  it("treats a mailer that throws as a failed send, not a crash", async () => {
    const { db } = fakeDb();
    const outcome = await submitLongTermLead(input, {
      db: db as never,
      sendEmail: async () => {
        throw new Error("socket hang up");
      },
    });
    expect(outcome).toMatchObject({ received: true, stored: true, email: "failed" });
    expect(outcome.emailReason).toContain("socket hang up");
  });
});

describe("buildLeadEmailBody", () => {
  it("carries every field the person gave, and the row id", () => {
    const body = buildLeadEmailBody(input, 41, new Date("2026-12-20T15:00:00Z"));
    expect(body).toContain("رقم الطلب: 41");
    expect(body).toContain("الدار البيضاء");
    expect(body).toContain("2027-01");
    expect(body).toContain("6 شهر");
    expect(body).toContain("3500 درهم");
    expect(body).toContain("test@example.com");
    expect(body).toContain("+212668065387");
    expect(body).toContain("2026-12-20T15:00:00.000Z");
  });

  it("says so when the lead exists only as an email", () => {
    const body = buildLeadEmailBody(input, null, new Date("2026-12-20T15:00:00Z"));
    expect(body).toContain("لم يُسجَّل في قاعدة البيانات");
  });

  it("says plainly when the optional fields were left empty", () => {
    const body = buildLeadEmailBody({ ...input, budgetMad: null, phone: null }, 7, new Date());
    expect(body).toContain("الميزانية الشهرية: لم يحددها");
    expect(body).toContain("الهاتف: لم يُدخل");
  });
});
