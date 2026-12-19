/**
 * The page title rule: trim, fall back to the site default, append the brand
 * suffix exactly once.
 *
 * It lives here, free of imports, because two very different consumers need the
 * same answer: the client (`client/src/lib/seo.ts`, which also reads the Vite
 * environment for the site URL) and the server prerenderer, which runs in a Node
 * bundle where that environment object does not exist. Importing the client
 * module from the server crashed every `/api/*` invocation on boot
 * (FUNCTION_INVOCATION_FAILED, 2026-12-19), so the rule moved to a file both
 * sides can load.
 */

export const DEFAULT_TITLE = "كراء السيارات والعقارات في المغرب | ALTUSplace";

/** Brand suffix appended to every document title. */
export const TITLE_SUFFIX = " | ALTUSplace";

/**
 * Normalizes a page title: trims it, falls back to the site default when empty
 * or missing, and appends the brand suffix exactly once (callers may pass
 * either a bare title or one that already carries the suffix).
 */
export function formatTitle(title?: string | null, suffix: string = TITLE_SUFFIX): string {
  const raw = (title ?? "").trim() || DEFAULT_TITLE;
  // Collapse a suffix the caller wrote more than once ("… | ALTUSplace |
  // ALTUSplace"), then append it exactly once. Two callers can build the same
  // title — the page and the route fallback — and a doubled brand suffix is
  // the visible result.
  // `suffix` is " | ALTUSplace"; the pipe is stripped so the collapse pattern
  // below does not require the caller to have written two pipes. Without this
  // the "collapse a doubled suffix" promise was never kept: the pattern expected
  // `| | ALTUSplace`, which no title contains.
  const brand = suffix.trim().replace(/^\|\s*/, "");
  const doubled = new RegExp(`(?:\\s*\\|\\s*${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})+\\s*$`);
  const base = raw.replace(doubled, "").trim() || DEFAULT_TITLE;
  if (base === brand) return brand;
  return base.endsWith(suffix) ? base : `${base}${suffix}`;
}
