/**
 * Long-term rental leads: the row first, the email second.
 *
 * Kamal asked (20 December 2026) for a separate long-term rental section where
 * the request comes to him and he intermediates with the agencies. That request
 * is a lead, not a booking: nothing is reserved, nothing is priced, and the
 * person is not buying anything on the site.
 *
 * The order of operations is the whole point of this module:
 *
 *  1. INSERT the lead. A request that only exists as an email is lost the
 *     moment the mail provider refuses it — and on this deployment the provider
 *     has no verified sending domain, so a refusal is the normal state rather
 *     than the exception.
 *  2. THEN email it to the platform inbox, and record on the row whether that
 *     email went out. The page never claims an email was sent; it says the
 *     request was received, which is true as long as step 1 succeeded.
 *  3. If the row could not be written, the email becomes the delivery of last
 *     resort. When both fail the caller gets an error, so the visitor is told to
 *     try again or write to the support address instead of seeing a false
 *     "received".
 *
 * The dependencies are injectable so a test can drive every one of those
 * branches without a database or a mail provider.
 */

import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { longTermRentalLeads } from "../drizzle/schema";
import {
  adminAlertEmail,
  buildEmailContent,
  sendTransactionalEmail,
  type EmailDeliveryResult,
} from "./notificationService";
import { logger } from "./_core/logger";

export type LongTermRentalKind = "car" | "property";

export type LongTermLeadInput = {
  kind: LongTermRentalKind;
  city: string;
  /** `YYYY-MM`: the month the rental should start. */
  startMonth: string;
  months: number;
  /** What the person said they could pay per month, in dirhams. Optional. */
  budgetMad: number | null;
  name: string;
  email: string;
  /** Optional; stored as typed after normalisation when it is a Moroccan number. */
  phone: string | null;
};

export type LongTermLeadOutcome = {
  /** Always true on a resolved call: a false value is thrown, never returned. */
  received: true;
  /** The row's id, or null when only the email carried the lead. */
  leadId: number | null;
  stored: boolean;
  email: "sent" | "failed" | "skipped";
  emailReason?: string;
};

/** Neither the row nor the email survived: the lead does not exist anywhere. */
export class LongTermLeadNotDeliveredError extends Error {
  constructor(public readonly causes: string[]) {
    super(`long-term rental lead was not delivered: ${causes.join("; ")}`);
    this.name = "LongTermLeadNotDeliveredError";
  }
}

type LeadDb = NonNullable<Awaited<ReturnType<typeof getDb>>>;

export type LongTermLeadDeps = {
  /** `null` means "no database configured"; `undefined` means "look it up". */
  db?: LeadDb | null;
  sendEmail?: (input: { to: string; subject: string; html: string; text: string }) => Promise<EmailDeliveryResult>;
  /** Overridable so a test can pin the recipient instead of reading the env. */
  recipient?: () => string;
};

/** The one-line summary Kamal reads first, in the language he works in. */
function subjectFor(input: LongTermLeadInput): string {
  const kind = input.kind === "car" ? "سيارة" : "عقار";
  return `طلب كراء طويل الأمد — ${kind} — ${input.city}`;
}

/**
 * The email body: every field the person gave, nothing invented.
 *
 * Plain labelled lines rather than a table: this lands in a Gmail inbox that is
 * read on a phone, and the point of the email is that he can call or reply
 * without opening the database.
 */
export function buildLeadEmailBody(input: LongTermLeadInput, leadId: number | null, receivedAt: Date): string {
  const kind = input.kind === "car" ? "سيارة / voiture / car" : "عقار / logement / home";
  const lines = [
    leadId === null ? "رقم الطلب: لم يُسجَّل في قاعدة البيانات (وصل بالبريد فقط)" : `رقم الطلب: ${leadId}`,
    `نوع الكراء: ${kind}`,
    `المدينة: ${input.city}`,
    `تاريخ البداية: ${input.startMonth}`,
    `المدة: ${input.months} شهر`,
    `الميزانية الشهرية: ${input.budgetMad === null ? "لم يحددها" : `${input.budgetMad} درهم`}`,
    `الاسم: ${input.name}`,
    `البريد الإلكتروني: ${input.email}`,
    `الهاتف: ${input.phone ?? "لم يُدخل"}`,
    `وقت الوصول: ${receivedAt.toISOString()}`,
    "",
    "الطلب وصل من صفحة الكراء الطويل في ALTUSplace. الرد على البريد أو الهاتف أعلاه.",
  ];
  return lines.join("\n");
}

/**
 * Record the lead, then try to email it.
 *
 * Never returns a false success: if the row and the email both fail, this
 * throws `LongTermLeadNotDeliveredError` and the page shows its failure state.
 */
export async function submitLongTermLead(
  input: LongTermLeadInput,
  deps: LongTermLeadDeps = {},
): Promise<LongTermLeadOutcome> {
  const db = deps.db !== undefined ? deps.db : await getDb();
  const send = deps.sendEmail ?? sendTransactionalEmail;
  const recipient = (deps.recipient ?? adminAlertEmail)();
  const receivedAt = new Date();
  const causes: string[] = [];

  let leadId: number | null = null;
  if (db) {
    try {
      const [row] = await db
        .insert(longTermRentalLeads)
        .values({
          kind: input.kind,
          city: input.city,
          startMonth: input.startMonth,
          months: input.months,
          budgetMad: input.budgetMad,
          name: input.name,
          email: input.email,
          phone: input.phone,
          emailStatus: "not_sent",
          createdAt: receivedAt,
        })
        .returning({ id: longTermRentalLeads.id });
      leadId = Number(row?.id);
      if (!Number.isFinite(leadId)) {
        leadId = null;
        causes.push("insert_returned_no_id");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error("[LongTermRental] could not store the lead", { error: message });
      causes.push(`insert_failed: ${message}`);
      leadId = null;
    }
  } else {
    causes.push("database_unavailable");
  }

  const subject = subjectFor(input);
  const body = buildLeadEmailBody(input, leadId, receivedAt);
  let delivery: EmailDeliveryResult;
  try {
    delivery = await send({ to: recipient, subject, ...buildEmailContent(subject, body) });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    delivery = { status: "failed", reason: `send_threw: ${message}` };
  }

  if (leadId !== null) {
    try {
      await db!
        .update(longTermRentalLeads)
        .set({
          emailStatus: delivery.status,
          emailReason: delivery.status === "sent" ? null : delivery.reason ?? null,
          emailSentAt: delivery.status === "sent" ? new Date() : null,
        })
        .where(eq(longTermRentalLeads.id, leadId));
    } catch (error) {
      // The lead itself is stored, which is what matters; the email outcome on
      // the row is bookkeeping. Say so instead of failing the submission.
      logger.warn("[LongTermRental] could not record the email outcome", {
        leadId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  if (leadId === null && delivery.status !== "sent") {
    causes.push(delivery.reason);
    throw new LongTermLeadNotDeliveredError(causes);
  }

  logger.info("[LongTermRental] lead received", {
    leadId,
    stored: leadId !== null,
    email: delivery.status,
    city: input.city,
    kind: input.kind,
  });

  return {
    received: true,
    leadId,
    stored: leadId !== null,
    email: delivery.status,
    ...(delivery.status === "sent" ? {} : { emailReason: delivery.reason }),
  };
}
