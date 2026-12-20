import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

describe("automated identity verification (kyc) audit", () => {
  it("tracks the provider, session and document metadata in the drizzle schema", () => {
    const schema = read("drizzle/schema.ts");
    expect(schema).toMatch(/pgTable\("kyc_submissions"/);
    expect(schema).toContain('provider: varchar("provider"');
    expect(schema).toContain('providerSessionId: varchar("provider_session_id"');
    expect(schema).toContain('documentNumberMasked: varchar("document_number_masked"');
    expect(schema).toContain('expiryDate: timestamp("expiry_date")');
    expect(schema).toContain('categoryContext: varchar("category_context"');
    expect(schema).toContain('documentType: varchar("document_type"');
  });

  it("no server procedure requires an identity document as a precondition", () => {
    // The platform collects no identity document: the customer shows the licence
    // and the CIN to the agency in person at handover. A precondition that
    // requires an approved document therefore refuses people for something they
    // cannot produce — the KYC submission path no longer exists — which is what
    // payments.create was doing until 19 December.
    const routers = read("server/routers.ts");
    expect(routers).not.toContain("assertKycEligibleToBook");
    expect(read("server/verification/eligibility.ts")).not.toContain("assertKycEligibleToBook");
    // Only parameterized ORM queries — never raw string-concat SQL.
    expect(routers).not.toMatch(/db\.execute\s*\(\s*[`'"]/);
  });

  it("keeps the status read and the admin review, and no longer accepts a document", () => {
    const routers = read("server/routers.ts");
    const kycStart = routers.indexOf("kyc: router({");
    const kycBlock = routers.slice(kycStart, routers.indexOf("\n  }),\n", kycStart));
    expect(kycBlock).toContain("status: protectedProcedure.query");
    expect(kycBlock).toContain("review: adminProcedure");
    // The submission path is gone: the platform must not accept an identity
    // image at all. `adminList`/`review` stay for the rows that already exist.
    expect(kycBlock).not.toContain("submit: protectedProcedure");
    expect(kycBlock).not.toContain("contentBase64");
  });

  it("mounts the signed verification webhook in the app entry point", () => {
    const entry = read("server/_core/app.ts");
    expect(entry).toContain("/api/v1/verification/webhook");
    expect(entry).toContain("createVerificationWebhookHandler");
    expect(entry).toContain("configureProviderSecrets");
  });

  it("gates the client checkout flow on the verification status", () => {
    // The old Booking.tsx carried the KYC gate, an upload prompt and the dead
    // upload block; nothing imported it, so it is deleted rather than kept as a
    // second, unreachable copy of the flow.
    expect(() => read("client/src/pages/Booking.tsx")).toThrow();

    // The request path itself is NOT gated, and neither is the payment path any
    // more: the customer shows the licence and the CIN to the agency in person at
    // handover, and payments.create refuses outright because the platform takes no
    // payment online.
    const checkoutPage = read("client/src/pages/Checkout.tsx");
    expect(checkoutPage).toContain("trpc.kyc.status.useQuery");
    expect(checkoutPage).toContain("isKycSatisfiedFor");
    expect(checkoutPage).toContain("checkoutKycNoteAtHandover");
    expect(checkoutPage).not.toContain("setLocation('/kyc')");
    const routers = read("server/routers.ts");
    expect(routers).not.toContain("assertKycEligibleToBook");
  });

  it("documents car vs property requirements in the verification module", () => {
    const requirements = read("server/verification/requirements.ts");
    expect(requirements).toContain('car: DRIVING_LICENCE_VALUES');
    expect(requirements).toContain('property: PROPERTY_ID_VALUES');
    expect(requirements).toContain('"driving_license"');
    expect(requirements).toContain('"passport"');
  });
});
