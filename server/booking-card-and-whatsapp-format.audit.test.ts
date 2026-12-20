import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatMad } from "../client/src/lib/format";

/**
 * Two findings from the three-language sweep on 19 December, on the live build.
 *
 * 1. Every booking card on /profile read "Booking for listing 22" / «حجز إعلان رقم
 *    22» / «Réservation de l'annonce n° 22»: the renter saw a number, not the
 *    vehicle or the property, so two bookings could not be told apart.
 * 2. The pre-filled WhatsApp message printed the raw ISO date - «الاستلام:
 *    2026-12-20» - while the fields beside it read 20/12/2026, so the customer
 *    pasted a message that looked like it came from another system.
 *
 * Both are source-level checks: the list query must carry the title, the card
 * must show it, and both message builders must format the dates the page's way.
 */
const read = (relative: string) => readFileSync(resolve(import.meta.dirname, "..", relative), "utf8");

describe("a booking card names the listing", () => {
  it("the renter's booking list carries the listing title", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain("listingTitle: listings.title");
    // It must be on the renter list's projection, the one that joins the agency.
    const list = routers.slice(routers.indexOf("agencyWhatsApp: users.whatsappNumber"), routers.indexOf("getById: protectedProcedure"));
    expect(list).toContain("listingTitle: listings.title");
  });

  it("the card shows the title and keeps the reference", () => {
    const profile = read("client/src/pages/Profile.tsx");
    expect(profile).toContain("booking.listingTitle || copy.bookingListing(booking.listingId)");
    expect(profile).toContain("BK-{booking.id}");
  });
});

describe("the WhatsApp message reads like the page", () => {
  const checkout = read("client/src/pages/Checkout.tsx");

  it("formats the message dates the way the fields show them", () => {
    const details = checkout.slice(checkout.indexOf("const bookingMessageDetails"), checkout.indexOf("const whatsappMessage"));
    expect(details).toContain("formatIsoDate(bookingStart, language)");
    expect(details).toContain("formatIsoDate(bookingEnd, language)");
    expect(details).not.toMatch(/startDate: bookingStart,\n\s*endDate: bookingEnd,/);
  });

  it("formats the guest inquiry dates the same way", () => {
    const guest = checkout.slice(checkout.indexOf("const guestInquiryMessage"), checkout.indexOf("const guestWhatsappUrl"));
    expect(guest).toContain("formatIsoDate(bookingStart, language)");
    expect(guest).toContain("formatIsoDate(bookingEnd, language)");
  });

  it("takes the amount from the same formatter the summary uses", () => {
    expect(checkout).toContain("formatAmount: formatMAD");
    expect(checkout).toContain("const showTotalDisplay = formatMAD(totals.total)");
  });
});

describe("the renter's cancel dialog says what is being cancelled", () => {
  const myBookings = read("client/src/pages/MyBookings.tsx");

  it("finds the row behind the confirm", () => {
    expect(myBookings).toContain("const cancelRow = cancelTarget === null ? null : dbBookings.find");
  });

  it("names the listing, the dates and the total", () => {
    const dialog = myBookings.slice(myBookings.indexOf("{cancelRow && ("), myBookings.indexOf("<AlertDialogFooter>"));
    expect(dialog).toContain("copy.cancelDialogListing");
    expect(dialog).toContain("copy.cancelDialogDates");
    expect(dialog).toContain("copy.cancelDialogTotal");
    expect(dialog).toContain("formatDate(cancelRow.startDate)");
    expect(dialog).toContain("formatMoney(cancelRow.totalPrice)");
  });

  it("has the three labels in all three languages", () => {
    const copy = read("client/src/lib/myBookingsCopy.ts");
    for (const key of ["cancelDialogDates", "cancelDialogListing", "cancelDialogTotal"]) {
      expect((copy.match(new RegExp(`${key}:`, "g")) ?? []).length).toBe(4); // type + ar + fr + en
    }
  });
});

describe("one money formatter on both renter pages", () => {
  it("neither page formats money with its own locale", () => {
    const profile = read("client/src/pages/Profile.tsx");
    const myBookings = read("client/src/pages/MyBookings.tsx");
    expect(profile).not.toContain('new Intl.NumberFormat("fr-MA")');
    expect(myBookings).not.toContain("new Intl.NumberFormat(locale).format(value)");
  });

  it("both go through the shared formatter with the page language", () => {
    const profile = read("client/src/pages/Profile.tsx");
    const myBookings = read("client/src/pages/MyBookings.tsx");
    expect(profile).toContain("formatMad(value, language)");
    expect(myBookings).toContain("formatMad(value, language)");
  });
});

describe("the currency word follows the language, the digits do not", () => {
  it("reads درهم, dh, MAD with the same grouping", () => {
    expect(formatMad(1250, "ar")).toBe("1.250 درهم");
    expect(formatMad(1250, "fr")).toBe("1.250 dh");
    expect(formatMad(1250, "en")).toBe("1.250 MAD");
  });

  it("rounds and never prints a broken number", () => {
    expect(formatMad(1249.6, "en")).toBe("1.250 MAD");
    expect(formatMad(Number.NaN, "fr")).toBe("0 dh");
  });
});
