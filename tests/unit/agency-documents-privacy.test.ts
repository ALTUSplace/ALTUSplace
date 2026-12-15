/**
 * Renter documents stay private.
 *
 * The storage proxy serves a private object only to the account that uploaded it
 * or to an admin, so the agency dashboard's <img> tags for a renter's licence and
 * CIN never loaded — they 404. The tempting fix, opening `users/<id>/checkout/*`
 * to the agency, would hand every agency a copy of every renter's identity
 * document. Identity is checked in person at handover instead, so the dashboard
 * shows the identity note and the renter's contact, never the document itself.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("the agency dashboard never renders a renter's identity document", () => {
  const dashboard = read("client/src/pages/AgencyDashboard.tsx");

  it("does not point at the private storage proxy", () => {
    expect(dashboard).not.toContain("/storage/");
  });

  it("has no document preview component left", () => {
    expect(dashboard).not.toContain("DocumentPreview");
  });

  it("tells the agency the documents are checked at handover, with contact instead", () => {
    expect(dashboard).toContain("HandoverIdentityPanel");
    expect(dashboard).toContain("renterPhone");
  });
});

describe("the storage proxy stays closed to other accounts", () => {
  it("keeps checkout and kyc documents to the owning user or an admin", () => {
    const proxy = read("server/_core/storageProxy.ts");
    expect(proxy).toContain("users\\/[^/]+\\/(kyc|checkout)");
    expect(proxy).toContain("super_admin");
  });
});
