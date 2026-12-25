/**
 * SPA route classifier — shared by the Vercel edge middleware and the Node
 * prerenderer.
 *
 * The SPA shell used to be served for EVERY non-file URL (soft-200), so
 * undeclared URLs like `/foo/bar` were indexable 200s and Google filed them as
 * soft-404s. This module answers the question "does the client router declare
 * this URL?" once, in one dependency-free place: `middleware.ts` (Vercel edge
 * runtime — no Node built-ins allowed here) and `server/_core/prerender.ts`
 * (Node) both consume it, so an unknown URL gets a real 404 and `noindex`
 * everywhere.
 *
 * The catalog mirrors `client/src/App.tsx` (`<Route path>`). A guard test
 * (`server/spa-paths.guard.test.ts`) re-reads App.tsx and fails the build if the
 * router and this classifier ever drift in either direction.
 *
 * MUST stay free of imports and Node runtime APIs (it is bundled into Vercel's
 * edge worker).
 */

export type SpaPathKind = "known" | "unknown";

/** Every static `<Route path>`, exactly as declared in client/src/App.tsx. */
export const SPA_STATIC_ROUTES: readonly string[] = [
  "/",
  "/search",
  "/properties/for-rent",
  // Long-term rental: a lead form with its own section, one URL per language.
  "/long-term-rental",
  "/fr/long-term-rental",
  "/en/long-term-rental",
  "/city/marrakech-car-rental",
  "/city/mohammed-v-airport-car-rental",
  "/locations/marrakech-car-rental",
  "/locations/mohammed-v-airport-car-rental",
  "/locations",
  "/reset-password",
  "/booking",
  "/success",
  "/dashboard",
  "/admin",
  "/admin/moderation",
  "/admin/super",
  "/admin/super/dashboard",
  "/admin/leads",
  "/dispute-resolution",
  "/terms",
  "/conditions-utilisation",
  "/politique-confidentialite",
  "/mentions-legales",
  "/faq",
  "/contact",
  "/refunds-cancellations",
  "/register",
  "/login",
  "/partner-login",
  "/owner-login",
  "/become-partner",
  "/become-partner/car-rental",
  "/become-partner/real-estate",
  "/become-agency",
  "/fr/become-agency",
  "/en/become-agency",
  "/agency/register",
  "/agency/login",
  "/privacy",
  "/host",
  "/host-dashboard",
  "/agency-dashboard",
  "/host/settings",
  "/partner",
  "/partner-dashboard",
  "/add-car",
  "/my-bookings",
  "/profile",
  "/checkout",
  "/help",
  "/support-tickets",
  "/notifications",
  "/favorites",
  "/about",
  "/blog",
  "/fr/blog",
  "/en/blog",
  "/blog/conditions-location-voiture-maroc",
  "/blog/reserver-voiture-en-ligne-maroc",
  "/blog/preparer-agence-location-altusplace",
  "/blog/permis-etranger-location-voiture-maroc",
  "/blog/location-longue-duree-maroc",
  "/blog/location-voiture-sans-caution",
  "/blog/location-voiture-sans-carte-credit",
  "/fr/blog/conditions-location-voiture-maroc",
  "/en/blog/conditions-location-voiture-maroc",
  "/fr/blog/reserver-voiture-en-ligne-maroc",
  "/en/blog/reserver-voiture-en-ligne-maroc",
  "/fr/blog/preparer-agence-location-altusplace",
  "/en/blog/preparer-agence-location-altusplace",
  "/fr/blog/permis-etranger-location-voiture-maroc",
  "/en/blog/permis-etranger-location-voiture-maroc",
  "/fr/blog/location-longue-duree-maroc",
  "/en/blog/location-longue-duree-maroc",
  "/fr/blog/location-voiture-sans-caution",
  "/en/blog/location-voiture-sans-caution",
  "/fr/blog/location-voiture-sans-carte-credit",
  "/en/blog/location-voiture-sans-carte-credit",
];

/**
 * Parameterised `<Route path>`s, collapsed by shape:
 *   /property/:id, /car/:id            -> one pattern (id == integer, but the
 *                                        router matches any non-empty segment
 *                                        and NotFound handles non-integers)
 *   /locations/:slug, /city/:slug      -> two patterns (distinct URL spaces)
 *   /voucher/:code, /messages/:bookingId -> one each
 *   /agency/:id                        -> one (the public agency page)
 *   /route/:slug                       -> one (the SEO route landing pages)
 *   /fr/route/:slug, /en/route/:slug   -> one pattern (the same pages per locale)
 * A parameterised route is only "known" when the URL actually carries the
 * parameter segment.
 */
export const SPA_DYNAMIC_ROUTE_PATTERNS: readonly RegExp[] = [
  /^\/(?:car|property)\/[^/?#]+$/,
  /^\/locations\/[^/?#]+$/,
  /^\/city\/[^/?#]+$/,
  /^\/route\/[^/?#]+$/,
  // Property landing pages per city: the counterpart of /city/<slug> for the
  // property side, so a city intent from the property surfaces has its own URL.
  /^\/properties\/for-rent\/[^/?#]+$/,
  /^\/(?:fr|en)\/route\/[^/?#]+$/,
  /^\/voucher\/[^/?#]+$/,
  /^\/reset-password\/[^/?#]+$/,
  /^\/messages\/[^/?#]+$/,
  /^\/agency\/[^/?#]+$/,
];

/** Strip query/fragment and any trailing slash (mirrors React Router matching). */
export function normalizeSpaPath(pathname: string): string {
  const clean = (pathname || "/").split(/[?#]/)[0] || "/";
  if (clean === "/") return "/";
  return clean.replace(/\/+$/, "") || "/";
}

export function classifySpaPath(pathname: string): SpaPathKind {
  const normalized = normalizeSpaPath(pathname);
  if (SPA_STATIC_ROUTES.includes(normalized)) return "known";
  for (const pattern of SPA_DYNAMIC_ROUTE_PATTERNS) {
    if (pattern.test(normalized)) return "known";
  }
  return "unknown";
}
