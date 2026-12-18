import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MY_BOOKINGS_COPY } from "../client/src/lib/myBookingsCopy";

/**
 * The "Rental contract" button on /my-bookings was dead: `getByBooking` answers
 * 200 with `null` when no contract exists, so the click opened nothing and said
 * nothing. Measured on 18 Dec on both confirmed bookings. The screen must not
 * offer an action that does nothing — it says the contract is not ready instead.
 */
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

describe("my bookings contract action", () => {
  const page = read("client/src/pages/MyBookings.tsx");

  it("stops offering the button once the query answers with no contract", () => {
    expect(page).toContain("contractWithoutDocument");
    expect(page).toMatch(/isContractSuccess|contractQuery\.isSuccess/);
    expect(page).toContain("!contractWithoutDocument.has(booking.id)");
  });

  it("tells the renter in words instead of doing nothing", () => {
    expect(page).toContain("copy.contractNotReady");
    for (const language of ["ar", "fr", "en"] as const) {
      expect(MY_BOOKINGS_COPY[language].contractNotReady.trim().length).toBeGreaterThan(0);
    }
  });
});
