import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * On 18 Dec at 22:28 the agency's Accept button returned HTTP 500 with a generic
 * "unexpected error". The real reason was a domain refusal — listing 30 had been
 * unpublished minutes earlier — thrown as a bare `Error`, which tRPC masks as
 * INTERNAL_SERVER_ERROR. A refusal the agency can act on must reach it in words.
 */
const routers = readFileSync(join(process.cwd(), "server/routers.ts"), "utf8");
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

describe("agency answer errors", () => {
  const start = routers.indexOf("async function answerBookingAsAgency");
  const block = routers.slice(start, routers.indexOf("\n}\n", start));

  it("never throws a bare Error the API would mask as a 500", () => {
    expect(block).not.toMatch(/throw new Error\(/);
    expect(block).toContain("throw new TRPCError(");
  });

  it("names the refusal the agency can act on", () => {
    expect(block).toContain("لا يمكن قبول الحجز لأن الإعلان لم يعد متاحاً.");
    expect(block).toMatch(/code: "CONFLICT"/);
    expect(block).toMatch(/code: "NOT_FOUND"/);
  });

  it("shows the server's words on the panel instead of a generic message", () => {
    const panel = read("client/src/components/AgencyBookingsPanel.tsx");
    expect(panel).toContain("toast.error(error.message)");
  });

  it("translates the tab labels a partner sees", () => {
    const dashboard = read("client/src/pages/AgencyDashboard.tsx");
    expect(dashboard).toContain("PARTNER_TAB_LABELS[language]");
    for (const label of ["Demandes", "Flotte et tarifs", "Requests", "Fleet & pricing"]) {
      expect(dashboard).toContain(label);
    }
  });
});
