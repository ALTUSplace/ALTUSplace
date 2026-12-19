/**
 * The one decision an owner-issued reset link makes: is this token still usable?
 *
 * Kept out of the router so the three dead states (unknown, already used,
 * expired) are decided in one place and can be tested without a database.
 */
export type ResetTokenState = "invalid" | "used" | "expired" | "valid";

export function evaluateResetToken(
  row: { usedAt: Date | null; expiresAt: Date } | null | undefined,
  now: Date = new Date(),
): ResetTokenState {
  if (!row) return "invalid";
  if (row.usedAt) return "used";
  if (row.expiresAt.getTime() <= now.getTime()) return "expired";
  return "valid";
}
