import { describe, expect, it } from "vitest";
import {
  calculateInvoiceTotals,
  createInvoiceNumber,
  getSimulatedPaymentStatus,
  getSimulatedBookingStatus,
  getTaxRateForCity,
  calculateTaxForCity,
  convertCurrency,
  formatCurrency,
  calculateStripeConnectSplit,
  PLATFORM_COMMISSION_RATE_BASIS_POINTS,
  CITY_TAX_RATES,
} from "../../server/billing";

describe("pricing calculator - calculateInvoiceTotals", () => {
  it("keeps the paid amount as the total with no tax or fee of ours added", () => {
    const totals = calculateInvoiceTotals(1_000, 0);
    expect(totals.subtotal).toBe(1_000);
    expect(totals.commissionFee).toBe(0);
    expect(totals.total).toBe(1_000);
    expect(totals.netPartnerAmount).toBe(1_000);
    expect(totals.currency).toBe("MAD");
    expect(totals).not.toHaveProperty("vatAmount");
  });

  it("applies no commission when the caller does not pass one", () => {
    // Commission is off (see PLATFORM_COMMISSION_ENABLED in server/escrow.ts):
    // the default must not reintroduce the old 10%.
    expect(PLATFORM_COMMISSION_RATE_BASIS_POINTS).toBe(0);
    const totals = calculateInvoiceTotals(5_000);
    expect(totals.commissionFee).toBe(0);
    expect(totals.netPartnerAmount).toBe(5_000);
  });

  it("handles zero subtotal correctly", () => {
    const totals = calculateInvoiceTotals(0, 0);
    expect(totals.subtotal).toBe(0);
    expect(totals.total).toBe(0);
    expect(totals.netPartnerAmount).toBe(0);
  });

  it("rejects negative subtotal", () => {
    expect(() => calculateInvoiceTotals(-1)).toThrow();
  });

  it("rejects commission fee exceeding subtotal", () => {
    expect(() => calculateInvoiceTotals(100, 101)).toThrow();
  });

  it("rejects negative commission fee", () => {
    expect(() => calculateInvoiceTotals(100, -1)).toThrow();
  });

  it("rejects NaN subtotal", () => {
    expect(() => calculateInvoiceTotals(NaN, 0)).toThrow();
  });

  it("rejects infinite subtotal", () => {
    expect(() => calculateInvoiceTotals(Infinity, 0)).toThrow();
  });
});
