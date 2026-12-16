/**
 * The GA4 measurement id, resolved in one place.
 *
 * WHY THIS EXISTS
 *   The id is supplied through VITE_GA4_MEASUREMENT_ID, and a single typo there
 *   shipped a dead tag: the bundle carried G-6KE90DZ3W, which is not a valid
 *   measurement id, so analytics was silently off while everything looked
 *   wired up. A measurement id is G- followed by ten alphanumerics; anything
 *   else is not an id, and a build that cannot produce a valid one should use
 *   the known-good id rather than ship a tag that never loads.
 *
 *   The value is validated here, at build time, and again in the component that
 *   loads gtag. vite.config.ts logs a warning whenever the fallback is used, so
 *   a mistyped variable is visible in the build log instead of invisible in
 *   production.
 */
export const GA4_FALLBACK_MEASUREMENT_ID = "G-6KE9F0DZ3W";

const GA4_MEASUREMENT_ID_SHAPE = /^G-[A-Z0-9]{10}$/i;

export function isValidGa4MeasurementId(value: string | undefined | null): boolean {
  return GA4_MEASUREMENT_ID_SHAPE.test((value ?? "").trim());
}

export function resolveGa4MeasurementId(raw: string | undefined | null): { id: string; usedFallback: boolean } {
  const value = (raw ?? "").trim();
  if (isValidGa4MeasurementId(value)) {
    return { id: value.toUpperCase(), usedFallback: false };
  }
  return { id: GA4_FALLBACK_MEASUREMENT_ID, usedFallback: true };
}
