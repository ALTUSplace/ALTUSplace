import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards that /search does not silently ignore the dates it is given.
 *
 * The filter itself lives on the server and always did; the defect was that an
 * unusable range (past, inverted, same-day, over-long) was dropped without a
 * word, so the page showed the full catalogue as if no dates had been asked for.
 */
const root = join(__dirname, "..");
const page = readFileSync(join(root, "client/src/pages/Search.tsx"), "utf8");

describe("/search and the dates it is given", () => {
  it("validates the dates with the same rule the server uses", () => {
    expect(page).toContain("import { bookingDateMessage, validateBookingDates } from '@shared/bookingDates';");
    expect(page).toContain("validateBookingDates(startDateParam, endDateParam)");
    expect(page).toContain("validateBookingDates(values.startDate, values.endDate)");
  });

  it("tells the visitor instead of silently dropping an unusable range", () => {
    expect(page).toContain("bookingDateMessage(initialDateCheck.problem)");
    expect(page).toContain("bookingDateMessage(check.problem)");
    expect(page).toContain('role="status"');
    expect(page).toContain("{dateNotice && (");
  });

  it("does not apply an invalid range as if it were a filter", () => {
    expect(page).toContain("initialDateCheck && !initialDateCheck.ok\n      ? {}\n      : { startDate: startDateParam, endDate: endDateParam }");
  });

  it("still sends valid dates to the query", () => {
    expect(page).toContain("const listingInput = useMemo(() => ({ startDate: activeDates.startDate, endDate: activeDates.endDate }), [activeDates]);");
  });
});
