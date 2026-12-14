import { describe, expect, it } from "vitest";
import {
  calculateInvoiceTotals,
  createInvoiceNumber,
  getSimulatedBookingStatus,
  getSimulatedPaymentStatus,
  MOROCCO_VAT_RATE_BASIS_POINTS,
} from "./billing";

describe("invoice totals", () => {
  it("carves Morocco VAT out of the amount paid and keeps commission separate", () => {
    const totals = calculateInvoiceTotals(1_000, 100);

    expect(totals.subtotal).toBe(1_000);
    expect(totals.commissionFee).toBe(100);
    expect(totals.vatRateBasisPoints).toBe(MOROCCO_VAT_RATE_BASIS_POINTS);
    // VAT included in the 1,000 paid at 20%: 1,000 - 1,000 / 1.2 = 167.
    expect(totals.vatAmount).toBe(167);
    // The invoice total is exactly what the customer paid.
    expect(totals.total).toBe(1_000);
    expect(totals.netPartnerAmount).toBe(900);
    expect(totals.currency).toBe("MAD");
  });

  it("supports a stored VAT rate and rejects invalid accounting inputs", () => {
    expect(calculateInvoiceTotals(999, 0, 1_500)).toMatchObject({
      vatAmount: 130,
      total: 999,
      vatRateBasisPoints: 1_500,
    });
    expect(() => calculateInvoiceTotals(-1)).toThrow();
    expect(() => calculateInvoiceTotals(100, 101)).toThrow();
    expect(() => calculateInvoiceTotals(100, 0, 10_001)).toThrow();
  });
});

describe("simulated payment policy", () => {
  it("confirms CMI card payments and leaves bank transfers pending", () => {
    expect(getSimulatedPaymentStatus("cmi_card")).toBe("Succeeded");
    expect(getSimulatedBookingStatus("cmi_card")).toBe("Confirmed");
    expect(getSimulatedPaymentStatus("bank_transfer")).toBe("Pending");
    expect(getSimulatedBookingStatus("bank_transfer")).toBe("Pending");
  });
});

describe("invoice references", () => {
  it("contains the booking id and UTC year while remaining unique", () => {
    const now = new Date("2026-08-22T12:00:00.000Z");
    const first = createInvoiceNumber(42, now);
    const second = createInvoiceNumber(42, now);

    expect(first).toMatch(/^ALT-2026-42-[A-Z0-9]{8}$/);
    expect(second).toMatch(/^ALT-2026-42-[A-Z0-9]{8}$/);
    expect(second).not.toBe(first);
  });
});
