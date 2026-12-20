/**
 * Session invalidation rule.
 *
 * A session cookie is a stateless JWT with a one-year expiry, so before this
 * rule a stolen cookie survived a password change. `users.sessions_invalid_before`
 * marks the instant an account's older sessions stop counting.
 *
 * NULL means the account has never invalidated its sessions, so every token
 * minted before this feature existed stays valid: deploying it must not sign
 * anybody out. A token with no `iat` was minted before this change, so it is
 * treated as old and dies the first time the account invalidates sessions.
 *
 * One second of grace: the token minted in the same second as the cutoff (the
 * caller's own fresh cookie after "sign out of all devices") still passes.
 */
export function isSessionRevoked(
  issuedAt: number | null,
  invalidBefore: Date | null | undefined,
): boolean {
  if (!invalidBefore) return false;
  const cutoffSeconds = Math.floor(invalidBefore.getTime() / 1000);
  if (issuedAt === null) return true;
  return issuedAt < cutoffSeconds;
}
