// A tRPC context for tests, with the two Express objects stubbed.
//
// The routers only ever touch `res.clearCookie` and read `req.protocol` and
// `req.headers`, so the stubs are those three things and nothing else. The cast
// is deliberate and narrow: building a real Express Request/Response in a unit
// test means pulling in a server and a socket for behaviour no procedure here
// uses. If a procedure starts reading another field, this stub is where it will
// fail, loudly, rather than in production.

import type { TrpcContext } from "../_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

export function contextFixture(
  user: AuthenticatedUser | null,
  overrides: { clearCookie?: (name: string, options?: Record<string, unknown>) => void } = {},
): TrpcContext {
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: overrides.clearCookie ?? (() => {}) } as unknown as TrpcContext["res"],
  };
}
