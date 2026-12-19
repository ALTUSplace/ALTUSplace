import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const routerSource = readFileSync(new URL("./routers.ts", import.meta.url), "utf-8");

describe("agency contract + WhatsApp alert audit contracts", () => {
  it("only lets an agency generate the car rental PDF for its own confirmed bookings", () => {
    // The confirmed-booking rule moved into the shared builder when the renter's
    // door was added, so it is checked there; the agency door keeps the ownership
    // check. Same two facts, one builder instead of two copies.
    expect(routerSource).toMatch(/async function buildCarRentalContract\([\s\S]*?bookingStatus !== "Confirmed"/);
    expect(routerSource).toMatch(/createForBooking: ownerProcedure[\s\S]*?eq\(listings\.ownerId, ctx\.user!\.id\)/);
    expect(routerSource).toMatch(/generateCarRentalContractPdf\(/);
    expect(routerSource).toMatch(/contracts\/car-rental\//);
    expect(routerSource).toMatch(/rental_contract\.generated/);
  });

  it("does not require an identity document before a booking reaches the agency", () => {
    // The gate that stood here is gone: the platform collects no identity
    // document, so requiring an approved one refused people for a document the
    // site no longer accepts. The agency checks the licence and the CIN itself.
    expect(routerSource).not.toMatch(/assertKycEligibleToBook\(/);
  });

  it("fires an instant WhatsApp alert to the agency phone when a booking is created", () => {
    expect(routerSource).toMatch(/sendWhatsAppText\(owner\[0\]\?\.whatsappPhone \?\? owner\[0\]\?\.agencyPhone/);
    expect(routerSource).toMatch(/type:\s*"booking_new"/);
  });
});