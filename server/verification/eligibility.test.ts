import { describe, expect, it } from "vitest";
import { getKycStatusPayload } from "./eligibility";

/** Minimal drizzle-shaped stub: select({}).from().where() resolves to `rows`. */
function fakeDb(rows: Array<Record<string, unknown>>) {
  const db = {
    select: () => {
      const local = {
        from: () => local,
        where: () => local,
        orderBy: () => local,
        limit: () => Promise.resolve(rows),
        then: (onFulfilled: (value: typeof rows) => unknown, onRejected?: (reason: unknown) => unknown) =>
          Promise.resolve(rows).then(onFulfilled, onRejected),
      };
      return local;
    },
  };
  return db as unknown as Parameters<typeof getKycStatusPayload>[0]["db"];
}

const cniRow = { documentType: "cni", expiryDate: null };

/**
 * The booking/payment eligibility guard was removed on 19 December: the platform
 * collects no identity document, so a precondition that requires one can only
 * refuse people. What remains is the status read, which the profile and the
 * checkout label use.
 */
describe("kyc status", () => {
  it("returns an aggregated status payload", async () => {
    const payload = await getKycStatusPayload({ db: fakeDb([cniRow]), userId: 7 });
    expect(payload.status).toBe("unverified");
    expect(payload.approvedDocumentTypes).toEqual(["cni"]);
    expect(payload.requiredDocuments.car).toEqual(["driving_license"]);
  });
});
