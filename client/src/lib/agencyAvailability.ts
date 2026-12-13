/**
 * Availability maths for the agency "block dates" panel.
 *
 * A car's blocked days live in two JSON columns: `availability` (ranges the
 * agency blocked by hand) and `icalImportedRanges` (ranges pulled from an
 * external calendar). Both store half-open day ranges `{ start, end }`, where
 * `end` is the first day that is free again — the same rule the server's
 * `isRangeAvailable` uses, so a blocked range and a booking that ends on its
 * first day never contradict each other.
 *
 * Kept pure so the merge rules are unit-tested without rendering the dashboard.
 */

export type BlockedRange = { start: string; end: string };

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export function isIsoDay(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DAY.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Reads one stored column, dropping anything that is not a usable range. */
export function parseStoredRanges(value: string | null | undefined): BlockedRange[] {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const start = String((entry as { start?: unknown }).start ?? "").slice(0, 10);
    const end = String((entry as { end?: unknown }).end ?? "").slice(0, 10);
    if (!isIsoDay(start) || !isIsoDay(end) || end <= start) return [];
    return [{ start, end }];
  });
}

/** Validates one range typed by the agency. `end` is the first free day. */
export function normalizeRange(start: string, end: string): BlockedRange | null {
  if (!isIsoDay(start) || !isIsoDay(end) || end <= start) return null;
  return { start, end };
}

/** Sorts and folds overlapping or touching ranges so no day is stored twice. */
export function mergeRanges(ranges: readonly BlockedRange[]): BlockedRange[] {
  const sorted = [...ranges].sort((left, right) => (left.start < right.start ? -1 : left.start > right.start ? 1 : 0));
  const merged: BlockedRange[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      if (range.end > last.end) last.end = range.end;
      continue;
    }
    merged.push({ ...range });
  }
  return merged;
}

/** Drops the exact range the agency asked to delete, leaving the rest alone. */
export function removeRange(ranges: readonly BlockedRange[], target: BlockedRange): BlockedRange[] {
  return ranges.filter((range) => !(range.start === target.start && range.end === target.end));
}

/**
 * Every blocked day as `YYYY-MM-DD`. The range end is exclusive, so
 * `2026-12-20 → 2026-12-23` blocks the 20th, 21st and 22nd.
 */
export function blockedDays(ranges: readonly BlockedRange[]): Set<string> {
  const days = new Set<string>();
  for (const range of ranges) {
    if (!isIsoDay(range.start) || !isIsoDay(range.end)) continue;
    let cursor = new Date(`${range.start}T00:00:00Z`).getTime();
    const end = new Date(`${range.end}T00:00:00Z`).getTime();
    // A guard keeps a corrupt stored range from spinning: 400 days is longer
    // than any single block an agency can reasonably set.
    for (let guard = 0; guard < 400 && cursor < end; guard += 1) {
      days.add(new Date(cursor).toISOString().slice(0, 10));
      cursor += DAY_MS;
    }
  }
  return days;
}

/** Nights in a range, counted the way the site counts a rental day. */
export function rangeDays(range: BlockedRange): number {
  const start = new Date(`${range.start}T00:00:00Z`).getTime();
  const end = new Date(`${range.end}T00:00:00Z`).getTime();
  return Number.isFinite(start) && Number.isFinite(end) && end > start ? Math.round((end - start) / DAY_MS) : 0;
}
