/**
 * Runtime counters for the health payload.
 *
 * Nothing in the app recorded a deadline hit or a statement timeout, so every
 * stall so far was reconstructed from the outside. These counters cost nothing
 * and let the next one be read: they reset when the instance starts, which is
 * exactly the window a single stall lives in.
 */
type RuntimeCounters = {
  /** tRPC queries that hit the deadline middleware. */
  queryDeadlineHits: number;
  /** Mutations refused by the connection guard because no connection came back. */
  connectionGuardHits: number;
  /** Resume preflights that lost their race and recycled the pool. */
  preflightRecycles: number;
  /** When the counters were last reset (this instance's start). */
  since: string;
};

const counters: RuntimeCounters = {
  queryDeadlineHits: 0,
  connectionGuardHits: 0,
  preflightRecycles: 0,
  since: new Date().toISOString(),
};

export function recordQueryDeadlineHit(): void {
  counters.queryDeadlineHits += 1;
}

export function recordConnectionGuardHit(): void {
  counters.connectionGuardHits += 1;
}

export function recordPreflightRecycle(): void {
  counters.preflightRecycles += 1;
}

export function runtimeMetrics(): RuntimeCounters {
  return { ...counters };
}
