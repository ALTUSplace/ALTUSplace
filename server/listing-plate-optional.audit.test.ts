import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The plate is optional, and it is the contract that needs it, not the listing.
 *
 * Kamal, 20 December: a car must carry a plate, because the rental contract
 * names the vehicle by it. Kamal, 24 December: «ما ديرهاش إلزامية. الوكالة تقدر
 * تدخل اللوحة ولا ما تدخلها، المهم الإعلان يدوز» — then, later the same night,
 * that it is not required anywhere at all: a contract for a car without a plate
 * is generated without the plate line, with no block and no error.
 *
 * So the rule is inverted: nothing refuses a car for a missing plate, and the
 * contract prints the line only when there is one to print.
 */

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const routers = read("server/routers.ts");

describe("no path requires a plate", () => {
  it("has no plate validation left in the server", () => {
    expect(routers).not.toContain("plateIsMissing");
    expect(routers).not.toContain("PLATE_REQUIRED_MESSAGE");
    expect(routers).not.toMatch(/رقم لوحة الترقيم مطلوب/);
  });

  it("still accepts the field on create and on edit", () => {
    const field = "plateNumber: z.string().trim().max(32).nullable().optional(),";
    // partner create, admin create, edit.
    expect(routers.split(field).length - 1).toBe(3);
  });

  it("does not refuse a car in the form either", () => {
    const form = read("client/src/pages/AddCar.tsx");
    expect(form).not.toContain("if (!plateNumber.trim())");
    expect(form).not.toContain("رقم لوحة الترقيم مطلوب للسيارة");
    // Said plainly next to the field, so nobody wonders whether it blocks them.
    expect(form).toContain("(اختياري)");
    expect(form).toContain("العقد كيتولد بلاها");
  });
});

describe("the contract prints the plate only when the listing has one", () => {
  it("omits the whole line for a car without a plate", () => {
    const pdf = read("server/carRentalPdf.ts");
    // Spread on a conditional: no line, no empty label, no placeholder.
    expect(pdf).toContain("...(input.plateNumber");
    expect(pdf).not.toContain("رقم لوحة الترقيم: غير محدد");
  });

  it("keeps the plate flowing from the booking to the document", () => {
    expect(routers).toContain("plateNumber: listings.plateNumber");
    expect(routers).toContain("plateNumber: booking.plateNumber ?? null");
  });
});
