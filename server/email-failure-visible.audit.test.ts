import { describe, expect, it, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sendTransactionalEmail } from "./notificationService";

/**
 * Guard: a refused email is never reported as sent.
 *
 * The provider refusing a send used to be a console warning: the notification
 * row said `failed`, the mutation returned `{ success: true }`, and the person
 * who pressed the button saw a green toast over a message that never left. The
 * email itself cannot be fixed while the sending domain is unverified, but the
 * lie on screen can.
 *
 * Two assertions: the sender maps a provider refusal to `failed` with the
 * provider's own sentence as the reason (never to `sent`), and the booking
 * mutations hand that outcome back to the client instead of swallowing it.
 */
const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("a refused email is reported as refused", () => {
  it("maps a provider refusal to failed, with the provider's reason", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubEnv("RESEND_FROM_EMAIL", "no-reply@altusplace.test");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("domain is not verified", { status: 403 })));

    const result = await sendTransactionalEmail({ to: "someone@example.com", subject: "s", html: "<p>x</p>", text: "x" });

    expect(result.status).toBe("failed");
    if (result.status === "failed") expect(result.reason).toContain("domain is not verified");
  });

  it("maps a provider outage to failed, not sent", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubEnv("RESEND_FROM_EMAIL", "no-reply@altusplace.test");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("ECONNRESET"); }));

    const result = await sendTransactionalEmail({ to: "someone@example.com", subject: "s", html: "<p>x</p>", text: "x" });

    expect(result.status).toBe("failed");
  });

  it("hands the outcome back from the booking mutations", () => {
    const routers = read("server/routers.ts");
    // Accept/decline and both cancel doors must return the email outcome.
    expect(routers.match(/email: notifyDelivery\.email/g)?.length ?? 0).toBe(1);
    expect(routers.match(/email: cancelEmail/g)?.length ?? 0).toBe(2);
    expect(routers).toContain("safeNotifyUserDetailed");
  });

  it("shows the failure where it was triggered", () => {
    for (const page of ["client/src/pages/AgencyDashboard.tsx", "client/src/pages/HostDashboard.tsx"]) {
      const source = read(page);
      expect(source, `${page} ignores the email outcome`).toContain('data.email.status === "failed"');
      expect(source, `${page} has no wording for it`).toContain('t("emailNotDelivered")');
    }
  });
});
