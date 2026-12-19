/**
 * The user's identity-verification state, for `kyc.status` and the profile screen.
 *
 * It used to hold a second thing: a booking-and-payment eligibility guard, which
 * refused a booking or a payment unless the user held an approved document of the
 * type the listing category required. That guard was removed on 19 December. The platform
 * collects no identity document — the customer shows the licence and the CIN to
 * the agency in person at handover — and the KYC submission path no longer
 * exists, so the guard could only refuse people for a document nobody could file.
 * Reading the state stays; requiring a document as a precondition does not.
 */

import { and, eq, desc } from "drizzle-orm";
import type { getDb } from "../db";
import { kycSubmissions, users } from "../../drizzle/schema";
import { KYC_DOCUMENT_REQUIREMENTS } from "./requirements";

export type KycDb = NonNullable<Awaited<ReturnType<typeof getDb>>>;

type ApprovedDocumentRow = { documentType: string; expiryDate: Date | null };

/** Returns the approved document types the user holds (with expiry dates). */
async function approvedDocuments(db: KycDb, userId: number): Promise<ApprovedDocumentRow[]> {
  return db
    .select({ documentType: kycSubmissions.documentType, expiryDate: kycSubmissions.expiryDate })
    .from(kycSubmissions)
    .where(and(eq(kycSubmissions.userId, userId), eq(kycSubmissions.status, "Approved")));
}

/**
 * Aggregated KYC state for the authenticated user — powers `kyc.status` and the
 * client-side checkout gates. Never exposes storage keys or raw document numbers.
 */
export async function getKycStatusPayload(input: { db: KycDb; userId: number }) {
  const { db, userId } = input;

  const [userRow] = await db
    .select({ kycVerificationStatus: users.kycVerificationStatus, kycVerifiedAt: users.kycVerifiedAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!userRow) {
    return {
      status: "unverified" as const,
      kycVerifiedAt: null,
      requiredDocuments: { ...KYC_DOCUMENT_REQUIREMENTS },
      approvedDocumentTypes: [] as string[],
      pendingCount: 0,
      lastRejectionReason: null,
    };
  }

  const approvedRows = await approvedDocuments(db, userId);
  const pendingRows = await db
    .select({ id: kycSubmissions.id })
    .from(kycSubmissions)
    .where(and(eq(kycSubmissions.userId, userId), eq(kycSubmissions.status, "Pending")));
  const [rejectedRow] = await db
    .select({ rejectionReason: kycSubmissions.rejectionReason })
    .from(kycSubmissions)
    .where(and(eq(kycSubmissions.userId, userId), eq(kycSubmissions.status, "Rejected")))
    .orderBy(desc(kycSubmissions.reviewedAt))
    .limit(1);

  return {
    status: userRow.kycVerificationStatus ?? "unverified",
    kycVerifiedAt: userRow.kycVerifiedAt,
    requiredDocuments: { ...KYC_DOCUMENT_REQUIREMENTS },
    approvedDocumentTypes: approvedRows.map((row) => row.documentType).filter((value): value is string => Boolean(value)),
    pendingCount: pendingRows.length,
    lastRejectionReason: rejectedRow?.rejectionReason ?? null,
  };
}