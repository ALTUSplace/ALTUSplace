import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Email died quietly.
 *
 * The Resend account was in testing mode with no verified sending domain, so it
 * refused every recipient but one. `notifications.email_status` ended up
 * skipped 24, failed 17, sent 0 — and nobody saw anything, because the helper
 * logged a warning and the notification row was written anyway. The reset that
 * was "proven end to end" that morning had proven the token row, not delivery.
 *
 * These guards hold the two things that make the next outage visible: the
 * failure and the provider's own words are recorded, and an admin screen reads
 * them.
 */
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

describe("an email failure is visible", () => {
  const service = read("server/notificationService.ts");
  const routers = read("server/routers.ts");
  const dashboard = read("client/src/pages/SuperAdminDashboard.tsx");
  const page = read("client/src/pages/NotificationsPage.tsx");

  it("keeps the provider's own message when it refuses a message", () => {
    expect(service).toContain("provider_${response.status}${detail");
  });

  it("records the failure where an admin reads things", () => {
    expect(service).toContain('action: "notification.email_failed"');
    expect(service).toContain("notes: delivery.reason");
    // actorId 0 is the system: no person performed this action.
    expect(service).toContain("actorId: 0");
  });

  it("counts delivery from the notification rows, not from a log", () => {
    expect(routers).toContain("emailHealth: superAdminProcedure");
    const block = routers.slice(routers.indexOf("emailHealth: superAdminProcedure"), routers.indexOf("overviewKpis: superAdminProcedure"));
    expect(block).toContain("groupBy(notifications.emailStatus)");
    expect(block).toContain('eq(auditLogs.action, "notification.email_failed")');
  });

  it("shows the counts and the last reason on the dashboard", () => {
    expect(dashboard).toContain("trpc.admin.super.emailHealth.useQuery");
    expect(dashboard).toContain("email.data.lastFailure.reason");
    expect(dashboard).toContain("email.data.counts.failed");
  });

  it("stops promising that email is off until a key is added", () => {
    // The key was added; the promise was wrong, and it is the kind of line that
    // stays wrong for weeks because nothing checks it.
    expect(page).not.toContain("مفتاح مزود البريد");
    expect(page).not.toContain("clé du fournisseur");
    expect(page).not.toContain("mail provider key");
    expect(page).toContain("Sent to your account e-mail address.");
  });
});
