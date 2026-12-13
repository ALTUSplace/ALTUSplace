import { describe, expect, it } from "vitest";
import { ADDONS_CATALOG, calculateAddOnsTotal } from "./addons";
import { calculateInvoiceTotals, calculateStripeConnectSplit } from "./billing";
import { PLATFORM_COMMISSION_ENABLED, resolveEffectiveCommission } from "./escrow";

/**
 * Regression guard for the "no commission at all" decision: the Terms say
 * «لا عمولة على الحجوزات، ولا رسوم اشتراك», so a booking must charge exactly
 * the listing price plus the add-ons the renter picked. The tier rows stay in
 * the database (dormant) and are still resolved, but they must not add a
 * percentage to anything the customer or the agency sees.
 */

function fakeDb(rowsByTable: Record<string, () => unknown[]>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tableNameOf = (table: any) => (table && table[Symbol.for("drizzle:Name")]) as string;
  const chain = {
    select: () => ({
      from: (table: object) => {
        const rows = () => rowsByTable[tableNameOf(table)]?.() ?? [];
        return {
          where: () => ({ limit: (n: number) => Promise.resolve(rows().slice(0, n)) }),
          limit: (n: number) => Promise.resolve(rows().slice(0, n)),
        };
      },
    }),
  };
  return chain as never;
}

describe("bookings carry no platform commission", () => {
  it("keeps the commission engine switched off", () => {
    expect(PLATFORM_COMMISSION_ENABLED).toBe(false);
  });

  it("charges a demo listing exactly its price plus the add-ons the renter picked", async () => {
    // Demo listing 1: Dacia Logan 2024, 250 MAD/day. Tier and global rows still
    // say 6% / 10% — the booking must ignore both.
    const db = fakeDb({
      platform_settings: () => [{ commissionMode: "percent", commissionRateBasisPoints: 1000, flatCommissionAmount: 0 }],
      users: () => [{ vendorTier: "gold" }],
      commission_tiers: () => [{ mode: "percent", percentBasisPoints: 600, flatAmount: 0 }],
    });

    const pricePerDay = 250;
    const durationDays = 3;
    const subtotal = pricePerDay * durationDays;
    const addOnsTotal = calculateAddOnsTotal(["insurance"], durationDays);

    const commission = await resolveEffectiveCommission(db, 1, subtotal);
    const totalPrice = subtotal + addOnsTotal;
    const commissionFee = commission.fee;
    const netProfit = totalPrice - commissionFee;

    expect(addOnsTotal).toBe(ADDONS_CATALOG.insurance.fee * durationDays);
    expect(totalPrice).toBe(1_050);
    expect(commissionFee).toBe(0);
    // The agency keeps the whole booking amount.
    expect(netProfit).toBe(totalPrice);
  });

  it("adds no fee through the invoice or the Stripe split defaults", () => {
    const invoice = calculateInvoiceTotals(1_050);
    expect(invoice.commissionFee).toBe(0);
    expect(invoice.netPartnerAmount).toBe(1_050);

    const split = calculateStripeConnectSplit(1_050);
    expect(split.platformFee).toBe(0);
    expect(split.hostPayout).toBe(1_050);
  });
});
