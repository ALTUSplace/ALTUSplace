/**
 * A demo listing is seeded catalogue data with no agency behind it.
 *
 * `Approved` is in PUBLIC_LISTING_STATUSES, so a seeded listing in that state
 * is public and reaches the booking endpoint like any real offer. Before this
 * guard a visitor could request it, see a deposit and a contract, and the
 * request landed in front of nobody. The rule is pinned here so a later change
 * to the booking procedure cannot quietly drop it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const routers = readFileSync("server/routers.ts", "utf8");

describe("bookings.create refuses a demo listing", () => {
  it("asks listingOwnerFlags about the listing's owner inside the create mutation", () => {
    const createAt = routers.indexOf("bookings: router({");
    expect(createAt).toBeGreaterThan(-1);
    const body = routers.slice(createAt, createAt + 60000);
    expect(body).toMatch(/listingOwnerFlags\(\{ openId: demoOwner\[0\]\?\.openId \}\)\.isDemo/);
  });

  it("refuses with a message in the three site languages, not a bare error code", () => {
    const at = routers.indexOf("listingOwnerFlags({ openId: demoOwner[0]?.openId }).isDemo");
    expect(at).toBeGreaterThan(-1);
    const message = routers.slice(at, at + 900);
    expect(message).toContain("هذا الإعلان تجريبي");
    expect(message).toContain("démonstration");
    expect(message).toContain("demonstration, not a real agency offer");
  });

  it("keeps the guard after the public-status check, so a non-public listing is refused first", () => {
    const statusAt = routers.indexOf("!PUBLIC_LISTING_STATUSES.includes(listing[0].status)");
    const demoAt = routers.indexOf("listingOwnerFlags({ openId: demoOwner[0]?.openId }).isDemo");
    expect(statusAt).toBeGreaterThan(-1);
    expect(demoAt).toBeGreaterThan(statusAt);
  });
});
