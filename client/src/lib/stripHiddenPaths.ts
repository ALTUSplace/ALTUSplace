/**
 * Routes where the seasonal destinations strip is not shown.
 *
 * The strip is a browse affordance: it invites a visitor to pick a destination
 * and go look at listings. On a partner or account page there is nothing to
 * browse - the page exists for one action (sign up, sign in, publish a listing,
 * manage the fleet) - and the strip only pushes that action down. Measured
 * 2026-12-24: about 200px between the nav and the form on `/become-agency`.
 *
 * Kept out of `Navbar.tsx` so the list can be tested without rendering the
 * whole navigation: the first version listed only `/become-agency`, and the
 * strip stayed on `/owner-login`, `/login` and `/register` because nobody could
 * see the list and the routes side by side.
 *
 * Matched by prefix, so a locale variant (`/fr/become-agency`) or a child route
 * (`/host/settings`) needs no second entry.
 */
export const STRIP_HIDDEN_PREFIXES: readonly string[] = [
  // Partner entry and signup
  "/become-agency",
  "/become-partner",
  "/partner-login",
  "/agency/register",
  "/agency/login",
  // Partner workspace
  "/add-car",
  "/agency-dashboard",
  "/host",
  "/host-dashboard",
  "/partner-dashboard",
  "/dashboard",
  "/partner",
  // Accounts: sign in, sign up, password, and the owner door the header links to
  "/login",
  "/owner-login",
  "/register",
  "/reset-password",
  // Internal
  "/admin",
];

/** Locale prefixes the router serves the same pages under (`/fr/become-agency`). */
const LOCALE_PREFIXES: readonly string[] = ["fr", "en"];

/**
 * The path with any locale prefix removed, so `/fr/become-agency` is matched by
 * the same `/become-agency` entry. The first version of this list matched the
 * full path and lost the two locale variants the old hardcoded set had covered.
 */
function withoutLocale(path: string): string {
  for (const locale of LOCALE_PREFIXES) {
    if (path === `/${locale}`) return "/";
    if (path.startsWith(`/${locale}/`)) return path.slice(locale.length + 1);
  }
  return path;
}

/** True when the current location is a page the visitor strip does not belong on. */
export function isStripHiddenPath(location: string): boolean {
  const raw = location.split("?")[0].split("#")[0].replace(/\/+$/, "");
  const path = withoutLocale(raw);
  return STRIP_HIDDEN_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
