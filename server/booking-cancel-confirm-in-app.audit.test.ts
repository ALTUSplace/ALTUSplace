/**
 * The cancel button did nothing.
 *
 * Both cancel paths opened `window.confirm`. A native dialog is dismissed with
 * no trace in an automated browser, in an embedded webview, and for anyone who
 * has suppressed dialogs - so the click produced no dialog, no request and no
 * state change. A renter with a booking they want to cancel had no way out of
 * it, and nothing on screen said why.
 *
 * The rule: a destructive booking action confirms in the app, with a dialog that
 * renders, so the outcome is always one of "the request went" or "an error the
 * user can read".
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

const CANCEL_SURFACES = [
  "client/src/pages/MyBookings.tsx",
  "client/src/components/AgencyBookingsPanel.tsx",
];

describe("cancelling a booking confirms in the app, not in a native dialog", () => {
  for (const file of CANCEL_SURFACES) {
    it(`${file} uses an in-app confirmation`, () => {
      const source = read(file);
      // A call, not a mention: the comments in these files name the old
      // behaviour on purpose, so the guard looks for the invocation.
      expect(source, `${file} still calls window.confirm`).not.toMatch(/window\.confirm\s*\(/);
      expect(source, `${file} has no AlertDialog`).toContain("AlertDialog");
      expect(source, `${file} does not gate the cancel behind a pending id`).toContain("setPendingCancelId");
    });
  }
});
