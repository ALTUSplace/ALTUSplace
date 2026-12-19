import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * One money format and one date field per page.
 *
 * Measured on the live build: /car/22 printed «5.000» beside «1,250» in Arabic
 * and French while English read 5,000 and 1,250. The listing page and the
 * booking widget beside it were formatting the same amount two ways, because
 * the widget called `toLocaleString()` with no argument — which follows the
 * BROWSER's locale, not the page's — while the page around it called the shared
 * formatter with the page language.
 *
 * The same page also offered a different date control from /property/25: a text
 * field reading dd/mm/yyyy against a native `<input type="date">`, which renders
 * in the browser's locale and shows 12/20/2026 on an Arabic page. Both pages now
 * use the one field the site already had.
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("money is printed in the page language", () => {
  it("the booking widget formats every amount through the shared formatter", () => {
    const widget = read("client/src/components/ui/BookingWidget.tsx");
    expect(widget, "a bare toLocaleString() follows the browser, not the page").not.toMatch(/\.toLocaleString\(\)/);
    expect(widget).toContain("formatPriceAmount");
  });

  it.each(["client/src/pages/CarDetails.tsx", "client/src/pages/PropertyDetailWithVideo.tsx"])(
    "%s formats money with a language",
    (page) => {
      expect(read(page), `${page} formats money without a language`).not.toMatch(/\.toLocaleString\(\)/);
    },
  );
});

describe("both detail pages use one date field", () => {
  it("the property page uses the dd/mm/yyyy field, not a native date input", () => {
    const page = read("client/src/pages/PropertyDetailWithVideo.tsx");
    expect(page).toContain("DateInputDMY");
    expect(page, "a native date input renders in the browser's locale").not.toContain('type="date"');
  });

  it("the car page uses the same field", () => {
    expect(read("client/src/components/ui/BookingWidget.tsx")).toContain("DateInputDMY");
  });
});
