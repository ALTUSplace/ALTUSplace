/**
 * Cancelling a booking: the button has to work, and the email has to be honest.
 *
 * A confirmed booking could not be cancelled from either dashboard. The click
 * looked dead — no dialog, no request, no state change — because both buttons
 * gated the mutation on `window.confirm`. A native confirm is dismissed without
 * a word in the browsers the site is opened from, and by any browser whose
 * visitor has ticked "prevent this page from creating additional dialogs"; the
 * handler then returns before it ever mutates. It is also the one form of
 * confirmation no end-to-end check can drive, which is why the dead button
 * survived a QA pass that pressed it three ways.
 *
 * The same two screens swallowed the email outcome: `cancelByRenter` and
 * `cancelByPartner` answer `{ success: true, email: { status: "failed" } }` when
 * the provider refuses the message, and the UI showed a plain green success.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { myBookingsCopy } from "../client/src/lib/myBookingsCopy";
import { AGENCY_BOOKINGS_COPY } from "../client/src/lib/agencyBookingsCopy";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

const RENTER_PAGE = "client/src/pages/MyBookings.tsx";
const PARTNER_PANEL = "client/src/components/AgencyBookingsPanel.tsx";

describe.each([
  ["the renter page", RENTER_PAGE],
  ["the agency panel", PARTNER_PANEL],
])("%s cancels through a dialog it owns", (_name, path) => {
  it("does not gate the mutation on window.confirm", () => {
    const source = read(path);
    expect(source, "a native confirm swallows the click").not.toContain("window.confirm(");
    expect(source, "the confirmation dialog is missing").toContain("<AlertDialog");
  });

  it("says when the cancellation email did not go out", () => {
    const source = read(path);
    expect(source, "the email outcome is ignored").toContain('data.email.status === "failed"');
  });
});

describe("the cancel dialog and its failure line exist in all three languages", () => {
  const keys = [
    "cancelDialogTitle",
    "cancelDialogConfirm",
    "cancelDialogBack",
    "cancelEmailFailed",
    "cancelClosed",
  ] as const;

  it.each(["ar", "fr", "en"] as const)("renter copy, %s", (language) => {
    const copy = myBookingsCopy(language) as unknown as Record<string, unknown>;
    for (const key of keys) expect(copy[key], `${language}.${key}`).toBeTruthy();
  });

  it.each(["ar", "fr", "en"] as const)("agency copy, %s", (language) => {
    const copy = AGENCY_BOOKINGS_COPY[language] as unknown as Record<string, unknown>;
    for (const key of keys) expect(copy[key], `${language}.${key}`).toBeTruthy();
  });
});
