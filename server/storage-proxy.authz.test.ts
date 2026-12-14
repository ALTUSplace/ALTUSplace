import { describe, expect, it } from "vitest";
import { canReadDisputeOrContract } from "./_core/storageProxy";

/**
 * Authorization matrix for the two storage prefixes whose key shape is
 * guessable: `disputes/<id>/<file>` and `contracts/...`. A signed-in caller is
 * not enough; the row that owns the key names the parties.
 *
 * The fake db returns one row per table (the shape each query asks for), so the
 * test exercises the decision, not SQL.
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

const RENTER = 11;
const OWNER = 22;
const OPENER = 33;
const STRANGER = 99;

function disputeDb() {
  return fakeDb({
    dispute_attachments: () => [{ disputeId: 5 }],
    disputes: () => [{ bookingId: 7, openedBy: OPENER }],
    bookings: () => [{ renterId: RENTER, listingId: 3 }],
    listings: () => [{ ownerId: OWNER }],
  });
}

describe("dispute attachments", () => {
  const key = "disputes/5/identity-document.pdf_ab12cd34.pdf";

  it("allows the dispute opener, the renter and the listing owner", async () => {
    expect(await canReadDisputeOrContract(disputeDb(), OPENER, key)).toBe(true);
    expect(await canReadDisputeOrContract(disputeDb(), RENTER, key)).toBe(true);
    expect(await canReadDisputeOrContract(disputeDb(), OWNER, key)).toBe(true);
  });

  it("refuses a signed-in stranger who guessed the key", async () => {
    expect(await canReadDisputeOrContract(disputeDb(), STRANGER, key)).toBe(false);
  });

  it("refuses a key that matches no attachment row", async () => {
    const db = fakeDb({
      dispute_attachments: () => [],
      disputes: () => [{ bookingId: 7, openedBy: OPENER }],
      bookings: () => [{ renterId: RENTER, listingId: 3 }],
      listings: () => [{ ownerId: OWNER }],
    });
    expect(await canReadDisputeOrContract(db, OPENER, key)).toBe(false);
  });
});

describe("contracts", () => {
  it("allows only the booking parties for a car-rental contract", async () => {
    const key = "contracts/car-rental/ALT-CAR-7-2026-12-14.pdf";
    expect(await canReadDisputeOrContract(disputeDb(), RENTER, key)).toBe(true);
    expect(await canReadDisputeOrContract(disputeDb(), OWNER, key)).toBe(true);
    expect(await canReadDisputeOrContract(disputeDb(), STRANGER, key)).toBe(false);
  });

  it("allows only the landlord and tenant for a commercial lease", async () => {
    const db = fakeDb({
      commercial_lease_contracts: () => [{ landlordId: OWNER, tenantId: RENTER }],
    });
    const key = "contracts/ALT-LEASE-7-ABC123.pdf";
    expect(await canReadDisputeOrContract(db, RENTER, key)).toBe(true);
    expect(await canReadDisputeOrContract(db, OWNER, key)).toBe(true);
    expect(await canReadDisputeOrContract(db, STRANGER, key)).toBe(false);
  });

  it("refuses an unparseable car-rental reference", async () => {
    const db = fakeDb({});
    expect(await canReadDisputeOrContract(db, RENTER, "contracts/car-rental/random.pdf")).toBe(false);
  });
});
