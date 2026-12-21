// A complete `users` row for tests.
//
// Every test that fakes a signed-in caller used to write its own partial row,
// and each new nullable column broke them all at once the moment tests were
// typechecked: the fixtures were never compiled, so nothing noticed. This is
// the real shape in one place - every column the table declares, with null
// where the column is nullable - and a test passes only what it cares about.
//
// Adding a column to `users` breaks this file, deliberately: that is the
// reminder to decide what the new column means for a test caller.

import type { TrpcContext } from "../_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

export function userFixture(overrides: Partial<AuthenticatedUser> & { id: number }): AuthenticatedUser {
  return {
    // Identity and session.
    openId: `test-user-${overrides.id}`,
    name: null,
    email: null,
    loginMethod: null,
    passwordHash: null,
    passwordSalt: null,
    sessionsInvalidBefore: null,
    role: "user",
    createdAt: new Date(0),
    updatedAt: new Date(0),
    lastSignedIn: new Date(0),
    legalConsentVersion: null,
    legalConsentAt: null,
    // Contact.
    whatsappPhone: null,
    whatsappNumber: null,
    // Agency / vendor profile.
    commercialRegister: null,
    agencyName: null,
    agencyLogoUrl: null,
    agencyPhone: null,
    agencyEmail: null,
    agencyAddress: null,
    agencyWebsite: null,
    agencyLatitude: null,
    agencyLongitude: null,
    agencyHours: null,
    agencyCity: null,
    vendorTier: "bronze",
    // Payments and verification.
    stripeAccountId: null,
    accountStatus: "active",
    kycVerificationStatus: "unverified",
    kycVerifiedAt: null,
    ...overrides,
  };
}
