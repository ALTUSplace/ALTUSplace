/**
 * Money is formatted the same way on the screens where it is paid.
 *
 * The sweep found the search filter printing "4,000 MAD" beside a site that
 * groups with a dot. The payment modals had the same defect, worse placed: the
 * amount in the confirm button, the amount held, the amount paid and the
 * contract total all went through a bare `toLocaleString()`, which follows the
 * BROWSER's locale rather than the page's. A French browser and an English page
 * could print the same payment two ways, and the number is the one thing on
 * those screens a person checks before paying.
 *
 * Money goes through `formatAmount` (digits unchanged, dot grouping) or
 * `formatMad` (that plus the currency word), per the 19 December ruling. Dates
 * keep their own formatter; only money is pinned here.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatAmount, formatMad } from "../client/src/lib/format";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const code = (path: string) =>
  read(path)
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join("\n");

const PAYMENT_SURFACES = [
  "client/src/components/PaymentCheckoutModal.tsx",
  "client/src/components/SecurePaymentModal.tsx",
  "client/src/components/DigitalContractModal.tsx",
  "client/src/components/CMIPaymentModal.tsx",
];

/** Money identifiers that must never be formatted with the browser's locale. */
const MONEY_CALL = /\b(amount|totalPrice|commission|subtotal|deposit|total|price|pricePerDay|amountMad|paid|fee)\.toLocaleString\(/;

describe("the amount on a payment screen", () => {
  it("groups with a dot in every language", () => {
    expect(formatAmount(4000)).toBe("4.000");
    expect(formatAmount(1250)).toBe("1.250");
    expect(formatMad(4000, "en")).toBe("4.000 MAD");
    expect(formatMad(4000, "fr")).toBe("4.000 dh");
    expect(formatMad(4000, "ar")).toBe("4.000 درهم");
  });

  it.each(PAYMENT_SURFACES)("%s formats money with the shared formatter", (path) => {
    const source = code(path);
    expect(source, `${path} does not use the money formatter`).toContain("formatAmount(");
    expect(source, `${path} formats money with the browser's locale`).not.toMatch(MONEY_CALL);
  });

  it("names every line that still reaches for the browser's locale on money", () => {
    // The check above is per file and says only that one is left. This one names
    // the line, so a future edit is a one-line fix rather than a hunt.
    const offenders: string[] = [];
    for (const path of PAYMENT_SURFACES) {
      code(path)
        .split("\n")
        .forEach((line, index) => {
          if (MONEY_CALL.test(line)) offenders.push(`${path}:${index + 1}`);
        });
    }
    expect(offenders, offenders.join(", ")).toEqual([]);
  });

  it("leaves dates on their own formatter", () => {
    // The contract's signature line and the payment's expiry are dates, and a
    // date is allowed to use a date formatter. This guards against a future
    // sweep "fixing" them into the money formatter.
    expect(code("client/src/components/DigitalContractModal.tsx")).toContain("new Date().toLocaleString");
  });
});
