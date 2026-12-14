import { describe, expect, it } from "vitest";
import {
  calculateInvoiceTotals,
  createInvoiceNumber,
  getSimulatedBookingStatus,
  getSimulatedPaymentStatus,
} from "./billing";

describe("invoice totals", () => {
  it("keeps the invoice total equal to the amount paid and adds nothing on top", () => {
    const totals = calculateInvoiceTotals(1_000, 0);

    expect(totals.subtotal).toBe(1_000);
    expect(totals.commissionFee).toBe(0);
    // The invoice carries the amount paid and no tax or fee line of ours.
    expect(totals.total).toBe(1_000);
    expect(totals.netPartnerAmount).toBe(1_000);
    expect(totals.currency).toBe("MAD");
    expect(totals).not.toHaveProperty("vatAmount");
    expect(totals).not.toHaveProperty("vatRateBasisPoints");
  });

  it("rejects invalid accounting inputs", () => {
    expect(() => calculateInvoiceTotals(-1)).toThrow();
    expect(() => calculateInvoiceTotals(100, 101)).toThrow();
    expect(() => calculateInvoiceTotals(Number.NaN)).toThrow();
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
