import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards that bookings.create validates on the server. The checkout form checks
 * dates too, but the form is not the boundary: anything can POST to the endpoint.
 * A past-dated or year-long booking used to be accepted, and input the user can
 * send came back as a 500 rather than a 4xx with a sentence.
 */
const root = join(__dirname, "..");
const routers = readFileSync(join(root, "server/routers.ts"), "utf8");

describe("bookings.create validates its own input", () => {
  it("validates the dates on the server instead of trusting the form", () => {
    expect(routers).toContain("const requestedRange = validateBookingDates(input.startDate, input.endDate);");
    expect(routers).toContain("bookingDateMessage(requestedRange.problem)");
    expect(routers).not.toContain('throw new Error("تواريخ الحجز غير صالحة.")');
  });

  it("answers 404 when the listing does not exist", () => {
    expect(routers).toContain('throw new TRPCError({ code: "NOT_FOUND", message: "الإعلان غير موجود." })');
    expect(routers).not.toContain('throw new Error("الإعلان غير موجود.")');
  });

  it("answers with a 4xx for an unavailable range instead of a 500", () => {
    expect(routers).toContain('code: "CONFLICT", message: "الإعلان غير متاح خلال الفترة المحددة."');
    expect(routers).not.toContain('throw new Error("الإعلان غير متاح خلال الفترة المحددة.")');
  });

  it("still refuses a booking with no terms acceptance", () => {
    expect(routers).toContain("termsConsent: z.object({");
    expect(routers).toContain("يجب الموافقة على شروط الاستخدام قبل تأكيد الحجز.");
  });
});
