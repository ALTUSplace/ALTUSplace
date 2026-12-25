import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEmailContent, normalizeWhatsAppNumber, sendTransactionalEmail } from "./notificationService";

// The SMTP branch imports nodemailer lazily, so replacing the module keeps every
// test off the network without reaching into the service.
const smtp = vi.hoisted(() => ({ createTransport: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: smtp.createTransport } }));

describe("normalizeWhatsAppNumber", () => {
  it("converts local Moroccan numbers to the international 212 format", () => {
    expect(normalizeWhatsAppNumber("0612345678")).toBe("212612345678");
    expect(normalizeWhatsAppNumber("612345678")).toBe("212612345678");
  });

  it("keeps formatted international numbers and strips separators", () => {
    expect(normalizeWhatsAppNumber("+212 6 12 34 56 78")).toBe("212612345678");
    expect(normalizeWhatsAppNumber("212612345678")).toBe("212612345678");
  });

  it("keeps foreign numbers as-is when they are a valid 10-15 digit E.164 value", () => {
    expect(normalizeWhatsAppNumber("14155551234")).toBe("14155551234");
  });

  it("rejects empty or non-phone values", () => {
    expect(normalizeWhatsAppNumber("")).toBeNull();
    expect(normalizeWhatsAppNumber("  ")).toBeNull();
    expect(normalizeWhatsAppNumber("abc")).toBeNull();
    expect(normalizeWhatsAppNumber("1234567890123456")).toBeNull();
  });
});

describe("notificationService", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("escapes user-controlled content in the bilingual email template", () => {
    const content = buildEmailContent("<حجز>", "رسالة & تفاصيل\nLigne française", "https://altusplace.vercel.app/my-bookings");

    expect(content.html).toContain("&lt;حجز&gt;");
    expect(content.html).toContain("رسالة &amp; تفاصيل");
    expect(content.html).toContain("https://altusplace.vercel.app/my-bookings");
    expect(content.text).toContain("Ligne française");
  });

  it("supports the listing approval and rejection notification types in bilingual content", () => {
    const approved = buildEmailContent(
      "تم نشر إعلانك / Annonce publiée",
      "تم نشر إعلان السيارة بنجاح.\n\nVotre annonce est publiée.",
    );
    const rejected = buildEmailContent(
      "تم رفض صورة الإعلان / Image refusée",
      "يرجى رفع صورة أصلية.\n\nVeuillez téléverser une image originale.",
    );

    expect(approved.text).toContain("Annonce publiée");
    expect(rejected.text).toContain("Image refusée");
    expect(approved.html).toContain("ALTUSplace Morocco");
    expect(rejected.html).toContain("ALTUSplace Morocco");
  });

  it("does not attempt external delivery until the provider is configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("GMAIL_SMTP_USER", "");
    vi.stubEnv("GMAIL_SMTP_APP_PASSWORD", "");

    const result = await sendTransactionalEmail({
      to: "tenant@example.com",
      subject: "Test",
      html: "<p>Test</p>",
      text: "Test",
    });

    expect(result).toEqual({ status: "skipped", reason: "email_provider_not_configured" });
  });

  it("rejects invalid sender configuration before making a network request", async () => {
    vi.stubEnv("RESEND_API_KEY", "resend_test_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "not-an-email");
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const result = await sendTransactionalEmail({
      to: "tenant@example.com",
      subject: "Test",
      html: "<p>Test</p>",
      text: "Test",
    });

    expect(result).toEqual({ status: "failed", reason: "invalid_email_configuration" });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

/**
 * The interim sender.
 *
 * Resend refuses every recipient but one until its domain is verified, so the
 * project's own Gmail account sends over SMTP while that is true. These hold the
 * order (Resend first, Gmail only when Resend has nothing), the failure reason
 * that reaches the audit row, and the skip when neither is configured.
 */
describe("email sender selection", () => {
  const message = { to: "tenant@example.com", subject: "Test", html: "<p>Test</p>", text: "Test" };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    smtp.createTransport.mockReset();
  });

  it("uses Resend when its key and from-address exist, even with Gmail configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "resend_test_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "no-reply@altusplace.test");
    vi.stubEnv("GMAIL_SMTP_USER", "contact.altusplace@gmail.com");
    vi.stubEnv("GMAIL_SMTP_APP_PASSWORD", "abcdefghijklmnop");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));

    const result = await sendTransactionalEmail(message);

    expect(result).toEqual({ status: "sent" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(smtp.createTransport).not.toHaveBeenCalled();
  });

  it("falls back to the project Gmail over SMTP when Resend is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("GMAIL_SMTP_USER", "contact.altusplace@gmail.com");
    vi.stubEnv("GMAIL_SMTP_APP_PASSWORD", "abcdefghijklmnop");
    const sendMail = vi.fn().mockResolvedValue({ messageId: "<1@localhost>" });
    smtp.createTransport.mockReturnValue({ sendMail });
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const result = await sendTransactionalEmail({ ...message, replyTo: "visitor@example.com" });

    expect(result).toEqual({ status: "sent" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(smtp.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: "contact.altusplace@gmail.com", pass: "abcdefghijklmnop" },
        pool: false,
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "contact.altusplace@gmail.com",
        to: "tenant@example.com",
        subject: "Test",
        replyTo: "visitor@example.com",
      }),
    );
  });

  it("keeps Gmail's own words when it refuses the message", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("GMAIL_SMTP_USER", "contact.altusplace@gmail.com");
    vi.stubEnv("GMAIL_SMTP_APP_PASSWORD", "wrongwrongwrongw");
    const sendMail = vi.fn().mockRejectedValue(
      Object.assign(new Error("Invalid login"), { code: "EAUTH", response: "535-5.7.8 Username and Password not accepted" }),
    );
    smtp.createTransport.mockReturnValue({ sendMail });

    const result = await sendTransactionalEmail(message);

    expect(result.status).toBe("failed");
    if (result.status === "failed") {
      expect(result.reason).toContain("EAUTH");
      expect(result.reason).toContain("535-5.7.8 Username and Password not accepted");
    }
  });

  it("strips the spaces Google puts between the groups of an app password", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("GMAIL_SMTP_USER", "contact.altusplace@gmail.com");
    vi.stubEnv("GMAIL_SMTP_APP_PASSWORD", "abcd efgh ijkl mnop");
    smtp.createTransport.mockReturnValue({ sendMail: vi.fn().mockResolvedValue({}) });

    const result = await sendTransactionalEmail(message);

    expect(result).toEqual({ status: "sent" });
    expect(smtp.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ auth: { user: "contact.altusplace@gmail.com", pass: "abcdefghijklmnop" } }),
    );
  });

  it("stays skipped when Gmail has only half a credential", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("GMAIL_SMTP_USER", "contact.altusplace@gmail.com");
    vi.stubEnv("GMAIL_SMTP_APP_PASSWORD", "");

    const result = await sendTransactionalEmail(message);

    expect(result).toEqual({ status: "skipped", reason: "email_provider_not_configured" });
    expect(smtp.createTransport).not.toHaveBeenCalled();
  });

  it("lets EMAIL_PROVIDER pin Gmail even while Resend is configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "resend_test_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "no-reply@altusplace.test");
    vi.stubEnv("GMAIL_SMTP_USER", "contact.altusplace@gmail.com");
    vi.stubEnv("GMAIL_SMTP_APP_PASSWORD", "abcdefghijklmnop");
    vi.stubEnv("EMAIL_PROVIDER", "smtp");
    smtp.createTransport.mockReturnValue({ sendMail: vi.fn().mockResolvedValue({}) });
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const result = await sendTransactionalEmail(message);

    expect(result).toEqual({ status: "sent" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(smtp.createTransport).toHaveBeenCalledTimes(1);
  });
});
