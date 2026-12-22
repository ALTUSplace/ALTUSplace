import { and, eq, inArray } from "drizzle-orm";
import { auditLogs, notifications, users } from "../drizzle/schema";
import { getDb } from "./db";
import { normalizeWhatsAppNumber } from "./whatsappNumber";

export { normalizeWhatsAppNumber };

export type NotificationType =
  | "booking_new"
  | "booking_accepted"
  | "booking_rejected"
  | "listing_approved"
  | "listing_rejected"
  | "lease_expiring"
  | "voucher_issued"
  | "system";

type EmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /**
   * Where a reply should go. A support ticket carries the visitor's own address
   * here, so the person reading the alert can answer it with one click instead of
   * opening the admin screen to find out who wrote.
   */
  replyTo?: string;
};

type NotificationInput = {
  userId: number;
  type: NotificationType;
  title: string;
  message: string;
  href?: string;
  entityType?: string;
  entityId?: number;
  dedupeKey?: string;
  email?: EmailInput;
};

export type EmailDeliveryResult =
  | { status: "sent" }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const isValidEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export async function sendTransactionalEmail(input: EmailInput): Promise<EmailDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    return { status: "skipped", reason: "email_provider_not_configured" };
  }
  if (!isValidEmail(input.to) || !isValidEmail(from)) {
    return { status: "failed", reason: "invalid_email_configuration" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.replyTo && isValidEmail(input.replyTo) ? { reply_to: input.replyTo.trim() } : {}),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(`[Email] Provider rejected message (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`);
      // The provider's own sentence is the only thing that says why (a
      // unverified domain, a bad sender, a rate limit). Keep it.
      const reason = `provider_${response.status}${detail ? `: ${detail.slice(0, 240)}` : ""}`;
      return { status: "failed", reason };
    }

    return { status: "sent" };
  } catch (error) {
    console.warn("[Email] Provider request failed:", error instanceof Error ? error.message : String(error));
    return { status: "failed", reason: "provider_network_error" };
  }
}

export type NotificationDelivery = {
  notificationId: number | null;
  /** What happened to the email, so the caller can tell the person who sent it. */
  email: { status: "sent" | "failed" | "skipped" | "not_sent"; reason?: string };
};

/**
 * Create the notification, send its email, and report what happened to both.
 *
 * `notifyUser` returns only the id because most callers only need the in-app
 * row. The booking lifecycle needs more than that: when the provider refuses an
 * email, the row says `failed` and the screen said "sent", which is a lie the
 * person who pressed the button could not see. This is the same work with the
 * delivery outcome handed back.
 */
export async function notifyUserDetailed(input: NotificationInput): Promise<NotificationDelivery> {
  const db = await getDb();
  if (!db) {
    console.warn("[Notification] Database unavailable; notification was not persisted");
    return { notificationId: null, email: { status: "skipped", reason: "database_unavailable" } };
  }

  if (input.dedupeKey) {
    const [existing] = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.userId, input.userId), eq(notifications.dedupeKey, input.dedupeKey)))
      .limit(1);
    if (existing) return { notificationId: existing.id, email: { status: "skipped", reason: "duplicate" } };
  }

  const [inserted] = await db.insert(notifications).values({
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.message,
    href: input.href,
    entityType: input.entityType,
    entityId: input.entityId,
    dedupeKey: input.dedupeKey,
    emailStatus: input.email ? "not_sent" : "skipped",
  }).returning({ insertId: notifications.id });

  const notificationId = Number(inserted.insertId);
  if (!input.email) return { notificationId, email: { status: "skipped" } };

  const delivery = await sendTransactionalEmail(input.email);
  if (delivery.status === "sent") {
    await db.update(notifications)
      .set({ emailStatus: "sent", emailSentAt: new Date() })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, input.userId)));
  } else {
    await db.update(notifications)
      .set({ emailStatus: delivery.status })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, input.userId)));
    // A failed send used to leave nothing behind but a console warning: the row
    // said `failed` and nobody looked. The reason goes where an admin reads
    // things, so the next outage is visible the same day.
    // actorId 0 is the system: no person performed this action.
    await db.insert(auditLogs).values({
      actorId: 0,
      action: "notification.email_failed",
      entityType: "notification",
      entityId: notificationId,
      notes: delivery.reason,
    }).catch((error: unknown) => {
      console.warn("[Notification] Could not record the email failure:", error instanceof Error ? error.message : String(error));
    });
  }

  return {
    notificationId,
    email: { status: delivery.status, ...(delivery.status === "failed" ? { reason: delivery.reason } : {}) },
  };
}

/** The id-only form, for callers that do not show the delivery to anyone. */
export async function notifyUser(input: NotificationInput): Promise<number | null> {
  return (await notifyUserDetailed(input)).notificationId;
}

export async function safeNotifyUserDetailed(input: NotificationInput): Promise<NotificationDelivery> {
  try {
    return await notifyUserDetailed(input);
  } catch (error) {
    console.error("[Notification] Failed to create notification:", error);
    return { notificationId: null, email: { status: "failed", reason: "notification_failed" } };
  }
}

export async function safeNotifyUser(input: NotificationInput): Promise<number | null> {
  try {
    return await notifyUser(input);
  } catch (error) {
    console.error("[Notification] Failed to create notification:", error);
    return null;
  }
}

/**
 * Admin inbox that receives partner/listing alerts. Defaults to the platform's
 * operations address; override with ADMIN_ALERT_EMAIL.
 */
export function adminAlertEmail(): string {
  return process.env.ADMIN_ALERT_EMAIL?.trim() || "contact.altusplace@gmail.com";
}

export type AdminAlertInput = {
  title: string;
  message: string;
  href?: string;
  /** Reply-To for the email, when the alert is about a person who expects an answer. */
  replyTo?: string;
  type?: NotificationType;
  entityType?: string;
  entityId?: number;
  dedupeKey?: string;
};

/**
 * Lightweight admin alert: emits ONE transactional email (Resend) to the admin
 * inbox and persists an in-app notification for every operator account.
 * Never throws — alerts must never block the business flow (mirrors the
 * audit-logging contract).
 */
export async function alertAdmins(input: AdminAlertInput): Promise<void> {
  try {
    await sendTransactionalEmail({
      to: adminAlertEmail(),
      subject: input.title,
      ...buildEmailContent(input.title, input.message, input.href),
      replyTo: input.replyTo,
    });

    const db = await getDb();
    if (!db) return;
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.role, ["admin", "SUPER_ADMIN"]))
      .limit(50);
    for (const admin of admins) {
      await safeNotifyUser({
        userId: admin.id,
        type: input.type ?? "system",
        title: input.title,
        message: input.message,
        href: input.href,
        entityType: input.entityType,
        entityId: input.entityId,
        dedupeKey: input.dedupeKey ? `admin:${input.dedupeKey}` : undefined,
      });
    }
  } catch (error) {
    console.error("[AdminAlert] failed:", error instanceof Error ? error.message : String(error));
  }
}

export type WhatsAppDeliveryResult =
  | { status: "sent"; messageId?: string }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

/**
 * Sends an instant WhatsApp Business Cloud API text message to a Moroccan
 * number. Skips cleanly when the provider is not configured so the booking
 * flow is never blocked.
 */
export async function sendWhatsAppText(to: string | null | undefined, body: string): Promise<WhatsAppDeliveryResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const normalized = to ? normalizeWhatsAppNumber(to) : null;
  if (!token || !phoneNumberId) {
    return { status: "skipped", reason: "whatsapp_provider_not_configured" };
  }
  if (!normalized) {
    return { status: "skipped", reason: "invalid_recipient_number" };
  }
  try {
    const version = process.env.WHATSAPP_API_VERSION || "v20.0";
    const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: normalized,
        type: "text",
        text: { body },
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      if (response.status === 401) {
        console.error(
          `[WhatsApp] auth rejected (HTTP 401): WHATSAPP_ACCESS_TOKEN is present but Graph refused it — it is expired, revoked, or stale. Replace it with a fresh token from Meta (App > WhatsApp > API Setup).`,
        );
        return { status: "failed", reason: "provider_401_invalid_whatsapp_token" };
      }
      console.warn(`[WhatsApp] Provider rejected message (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`);
      return { status: "failed", reason: `provider_${response.status}` };
    }
    const json = (await response.json().catch(() => null)) as { messages?: Array<{ id?: string }> } | null;
    return { status: "sent", messageId: json?.messages?.[0]?.id };
  } catch (error) {
    console.warn("[WhatsApp] Provider request failed:", error instanceof Error ? error.message : String(error));
    return { status: "failed", reason: "provider_network_error" };
  }
}

export function buildEmailContent(title: string, message: string, actionUrl?: string) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message).replaceAll("\n", "<br />");
  const safeActionUrl = actionUrl && /^https:\/\//.test(actionUrl) ? actionUrl : undefined;
  const action = safeActionUrl
    ? `<p><a href="${safeActionUrl}" style="background:#E57C23;color:#fff;padding:10px 16px;text-decoration:none;border-radius:8px;display:inline-block">فتح المنصة / Ouvrir la plateforme</a></p>`
    : "";

  return {
    html: `<div dir="auto" style="font-family:Arial,sans-serif;line-height:1.7;color:#0B3C5D"><h2>${safeTitle}</h2><p>${safeMessage}</p>${action}<hr /><small>ALTUSplace Morocco</small></div>`,
    text: `${title}\n\n${message}${safeActionUrl ? `\n\n${safeActionUrl}` : ""}\n\nALTUSplace Morocco`,
  };
}
