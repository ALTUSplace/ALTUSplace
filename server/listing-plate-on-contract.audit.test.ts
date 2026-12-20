import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The vehicle's plate gets its own field on the rental contract.
 *
 * Kamal, 19 December: «رقم لوحة ترقيم السيارة يتكتب فالحانة ديالو» - the plate is
 * written in its own field, not appended to the vehicle name or the model line.
 *
 * What already existed before this: no plate column on `listings`, and nothing on
 * the contract. The contract printed the listing title and a category line; a
 * Moroccan rental contract identifies the car by its plate, and nothing collected
 * it. So the column, the form field and the contract line are all new, and the
 * column is nullable so every row that predates it keeps the contract it has.
 */
const read = (relative: string) => readFileSync(resolve(import.meta.dirname, "..", relative), "utf8");

describe("the plate is stored on the listing", () => {
  it("has a column", () => {
    const schema = read("drizzle/schema.ts");
    expect(schema).toContain('plateNumber: varchar("plate_number", { length: 32 })');
  });

  it("has an additive migration that leaves existing rows alone", () => {
    const migration = read("drizzle/0027_listing_plate_number.sql");
    expect(migration).toContain('ALTER TABLE "listings" ADD COLUMN "plate_number" varchar(32)');
    // Nullable: no NOT NULL and no default, so nothing is invented for a row that
    // predates the field.
    expect(migration).not.toContain("NOT NULL");
  });

  it("is accepted on create and on edit", () => {
    const routers = read("server/routers.ts");
    const field = "plateNumber: z.string().trim().max(32).nullable().optional(),";
    // Three since 20 December: the partner create, the admin create and the
    // edit. The plate became required for a car on every save.
    expect((routers.match(new RegExp(field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length).toBe(3);
  });
});

describe("the contract prints it as its own labelled field", () => {
  const pdf = read("server/carRentalPdf.ts");

  it("carries the plate into the document", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain("plateNumber: listings.plateNumber");
    expect(routers).toContain("plateNumber: booking.plateNumber ?? null");
    expect(pdf).toContain("plateNumber?: string | null;");
  });

  it("prints it on its own line, labelled, in the document's two languages", () => {
    expect(pdf).toContain("رقم لوحة الترقيم: ${input.plateNumber}");
    expect(pdf).toContain("Immatriculation : ${input.plateNumber}");
  });

  it("never appends it to the vehicle name or the category line", () => {
    // The vehicle line stays the listing title on its own.
    expect(pdf).not.toContain("${input.vehicle} — ${input.plateNumber}");
    expect(pdf).not.toContain("${input.vehicle} (${input.plateNumber}");
  });

  it("prints nothing when the listing has no plate", () => {
    expect(pdf).toContain("...(input.plateNumber");
  });
});

describe("the agency can fill it in", () => {
  const dashboard = read("client/src/pages/AgencyDashboard.tsx");

  it("has a field on the car form", () => {
    expect(dashboard).toContain("رقم لوحة الترقيم");
    expect(dashboard).toContain("value={carForm.plate}");
  });

  it("sends it on create and on edit, and never as null", () => {
    // Required since 20 December: the form refuses an empty plate before the
    // request, so it sends the trimmed value rather than falling back to null.
    expect((dashboard.match(/plateNumber: carForm\.plate\.trim\(\),/g) ?? []).length).toBe(2);
    expect(dashboard).not.toContain("plateNumber: carForm.plate.trim() || null");
  });

  it("prefills it when the car already has one", () => {
    expect(dashboard).toContain('plate: car.plateNumber ?? ""');
  });
});
