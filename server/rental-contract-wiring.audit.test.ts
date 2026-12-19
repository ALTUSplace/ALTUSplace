import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The renter's «Contrat de location» asked for a property lease.
 *
 * `commercialLeaseContracts.getByBooking` is a commercial lease, so every car
 * booking answered null and the renter was told the contract was not ready. The
 * car contract existed and worked, but only the agency could generate it, and
 * nothing recorded it, so the renter had no path to the document at all.
 *
 * These guards hold the two doors onto one builder, the deposit the listing
 * actually advertises, and the reference the storage proxy reads to decide who
 * may open the file.
 */
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

describe("car rental contract wiring", () => {
  const routers = read("server/routers.ts");
  const page = read("client/src/pages/MyBookings.tsx");

  it("builds the document once, for both doors", () => {
    const builderAt = routers.indexOf("async function buildCarRentalContract(");
    expect(builderAt).toBeGreaterThan(-1);
    // One template call in the whole router file, inside the builder.
    const pdfCalls = routers.match(/generateCarRentalContractPdf\(/g) ?? [];
    expect(pdfCalls).toHaveLength(1);
    expect(routers.indexOf("generateCarRentalContractPdf(")).toBeGreaterThan(builderAt);
    // Both procedures call the builder instead of carrying their own copy.
    const agencyDoor = routers.slice(routers.indexOf("createForBooking: ownerProcedure"), routers.indexOf("forMyBooking: protectedProcedure"));
    const renterDoor = routers.slice(routers.indexOf("forMyBooking: protectedProcedure"), routers.indexOf("requestListing: router({"));
    expect(agencyDoor).toContain("buildCarRentalContract(db, {");
    expect(renterDoor).toContain("buildCarRentalContract(db, {");
  });

  it("keeps each door's own authorization", () => {
    const agencyDoor = routers.slice(routers.indexOf("createForBooking: ownerProcedure"), routers.indexOf("forMyBooking: protectedProcedure"));
    expect(agencyDoor).toContain("eq(listings.ownerId, ctx.user!.id)");
    const renterDoor = routers.slice(routers.indexOf("forMyBooking: protectedProcedure"), routers.indexOf("requestListing: router({"));
    expect(renterDoor).toContain("row.renterId !== ctx.user!.id");
    expect(renterDoor).toContain('row.status !== "Confirmed"');
    expect(renterDoor).toContain("isCarCategory(row.category)");
  });

  it("prints the deposit the listing advertises, not a constant", () => {
    const builder = routers.slice(routers.indexOf("async function buildCarRentalContract("), routers.indexOf("export const appRouter"));
    expect(builder).toContain("depositAmount: listings.depositAmount");
    expect(builder).toContain("deposit: Number(booking.depositAmount ?? 0)");
    expect(builder).not.toContain("deposit: 0,");
  });

  it("writes the key the storage proxy authorises for both parties", () => {
    const builder = routers.slice(routers.indexOf("async function buildCarRentalContract("), routers.indexOf("export const appRouter"));
    expect(builder).toContain("const reference = `ALT-CAR-${booking.id}-");
    expect(builder).toContain("contracts/car-rental/${reference}.pdf");
    const proxy = read("server/_core/storageProxy.ts");
    expect(proxy).toContain("contracts\\/car-rental\\/ALT-CAR-(\\d+)-");
    expect(proxy).toContain("return bookingParties(Number(match[1]));");
  });

  it("asks the car document for a car booking and the lease for a stay", () => {
    expect(page).toContain("trpc.rentalContracts.forMyBooking.useQuery");
    expect(page).toContain("isCarCategory(listing?.category)");
    expect(page).toContain("enabled: contractBookingId !== null && !contractIsCarRental");
    expect(page).toContain("enabled: contractBookingId !== null && contractIsCarRental");
    expect(page).toContain("contractIsCarRental ? carContractQuery : leaseQuery");
  });
});
