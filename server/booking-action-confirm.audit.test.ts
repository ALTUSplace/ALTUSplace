import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getTranslation } from "../shared/translations";

/**
 * Guard: accepting a booking is a decision, not a click.
 *
 * On /agency-dashboard the Accept button committed a rental through
 * `window.confirm` - a native dialog that says nothing about the consequence and
 * that automated testing dismisses without ever showing a person. The auditor
 * reported "one click, no confirmation" from exactly that: the dialog was there
 * and invisible.
 *
 * Now it is an in-app dialog that states the consequence, in the page's
 * language, with a way back. These assertions are about that shape: no native
 * confirm on this page, the dialog present, and its words existing in all three
 * languages.
 */
const root = resolve(import.meta.dirname, "..");
const page = readFileSync(resolve(root, "client/src/pages/AgencyDashboard.tsx"), "utf8");

describe("accepting a booking asks first", () => {
  it("uses no native confirm dialog on the agency dashboard", () => {
    expect(page).not.toContain("window.confirm");
  });

  it("renders an in-app confirmation with a way back", () => {
    expect(page).toContain("AlertDialogContent");
    expect(page).toContain("AlertDialogCancel");
    expect(page).toContain("setPendingBookingAction");
  });

  it("states the consequence in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      for (const key of ["bookingAcceptTitle", "bookingAcceptBody", "bookingActionConfirm", "bookingActionBack"]) {
        expect(getTranslation(language, key), `${language}.${key}`).toBeTruthy();
      }
      // The accept body must say what confirming does, not just ask "are you sure".
      expect(getTranslation(language, "bookingAcceptBody").length).toBeGreaterThan(30);
    }
  });
});
