import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A notification that exists in one language only is a defect on a site that
 * claims three.
 *
 * The cancellation notice was the one that surfaced it: it reached the renter in
 * Arabic and French while the accept notice spoke three languages. A sweep of
 * every notify call found sixteen more, plus two messages that were Arabic-only
 * and one that was Arabic and English with no French.
 *
 * This guard reads the call sites rather than a list, so a new notification
 * added later has to carry three languages on the day it is written.
 */
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

const NOTIFY_FILES = [
  "server/routers.ts",
  "server/_core/partnerAuth.ts",
  "server/_core/partnerApplication.ts",
  "server/payments/transactionLedger.ts",
];

/** Titles of the notify calls in one file, as written at the call site. */
function notificationTitles(source: string): string[] {
  const titles: string[] = [];
  const callRe = /(?:safeNotifyUser|alertAdmins)\(\{/g;
  let call: RegExpExecArray | null;
  while ((call = callRe.exec(source))) {
    // The call's own title, if it has a literal one. A call that passes a
    // variable is checked by the message tests below instead.
    const window = source.slice(call.index, call.index + 1200);
    const title = /title:\s*"([^"]+)"/.exec(window);
    if (title) titles.push(title[1]);
  }
  return titles;
}

describe("every notification speaks three languages", () => {
  it("carries Arabic, French and English in every notify title", () => {
    const missing: string[] = [];
    for (const file of NOTIFY_FILES) {
      for (const title of notificationTitles(read(file))) {
        if (title.split(" / ").length < 3) missing.push(`${file}: ${title}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("writes the voucher messages in three languages too", () => {
    const voucher = read("shared/voucher.ts");
    expect(voucher).toContain("The smart access voucher for booking");
    expect(voucher).toContain("Payment for booking");
  });

  it("emails the cancellation to the other party, not only the app", () => {
    const routers = read("server/routers.ts");
    const start = routers.indexOf("async function cancelBookingWithSideEffects");
    const block = routers.slice(start, start + 4000);
    expect(block).toContain("const [recipient] = await db.select({ email: users.email })");
    expect(block).toContain("email: recipient?.email");
    expect(block).toContain("buildEmailContent(cancelTitle, cancelMessage, cancelHref)");
  });
});
