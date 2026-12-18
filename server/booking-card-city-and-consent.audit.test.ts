import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cityLabel } from "../client/src/data/moroccoCities";

const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

/**
 * Three measured defects from 18 Dec:
 *  - the booking card printed the stored Arabic city on French and English pages;
 *  - the booking-decision notification had no English line;
 *  - /register's consent control was a button with aria-checked in front of a
 *    hidden checkbox, so automated form-fillers and screen readers disagreed
 *    about whether it was ticked and the submit stayed disabled with no message.
 */
describe("booking card, notification and consent", () => {
  it("localizes the booking card's city", () => {
    const page = read("client/src/pages/MyBookings.tsx");
    expect(page).toContain('cityLabel(listing?.city ?? "", language)');
    expect(cityLabel("الدار البيضاء", "en")).toBe("Casablanca");
  });

  it("writes the booking decision in English too", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain("Booking accepted");
    expect(routers).toContain("Booking declined");
    expect(routers).toContain("has been accepted.");
    expect(routers).toContain("has been declined.");
  });

  it("uses one real checkbox for consent", () => {
    const page = read("client/src/pages/Register.tsx");
    expect(page).toContain('type="checkbox"');
    expect(page).toContain("onChange={(event) => setAccepted(event.target.checked)}");
    expect(page).not.toContain("<Checkbox");
    expect(page).not.toContain('from "@/components/ui/checkbox"');
  });
});
