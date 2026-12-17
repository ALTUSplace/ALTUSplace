import { useEffect, useState } from 'react';

/**
 * True once a query has been pending for longer than `timeoutMs`.
 *
 * Why this exists: on 2026-12-17 the platform's database-backed requests
 * intermittently never answered at all — zero bytes, no error, no 504 — and
 * every admin panel sat in a skeleton forever with nothing to tell the operator
 * that anything had failed. A pending query is not the same thing as a query
 * that is working, and a screen that cannot tell them apart reads as a broken
 * platform. This turns silence into a visible failure the user can retry.
 */
export function useStalledQuery(pending: boolean, timeoutMs = 20_000): boolean {
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    if (!pending) {
      setStalled(false);
      return;
    }
    const timer = setTimeout(() => setStalled(true), timeoutMs);
    return () => clearTimeout(timer);
  }, [pending, timeoutMs]);

  return stalled;
}
