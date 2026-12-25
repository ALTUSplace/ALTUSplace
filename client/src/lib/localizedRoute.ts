/**
 * Where a language switch should take the visitor.
 *
 * A few pages take their language from the URL, not from the visitor's saved UI
 * language: /long-term-rental and /route/<slug> exist once per language, and the
 * URL decides `lang`, `dir`, the canonical and the hreflang alternates. Switching
 * language in the navbar only changed the UI language, so a French visitor who
 * switched on /long-term-rental stayed on the Arabic URL and read French chrome
 * around an Arabic page.
 *
 * This answers the one question the navbar needs: given the current path and the
 * language being switched to, is there a same-page URL in that language? It
 * returns null for every page whose URL does not carry a language, so those pages
 * keep their behaviour (the UI language changes, the URL stays).
 *
 * Pure and exported so it can be tested without a router.
 */
import {
  longTermRentalLocaleFromPath,
  longTermRentalPath,
  type LongTermRentalLocale,
} from "@shared/longTermRental";
import { routePageFromSlug, routePathFor, type RouteLocale } from "@shared/routes/routePages";
import { BLOG_POSTS, blogIndexPath, blogPostPath, type BlogLanguage } from "@shared/blogCopy";

export type SwitchLanguage = "ar" | "fr" | "en";

const asLocale = (language: SwitchLanguage): "ar" | "fr" | "en" =>
  language === "fr" ? "fr" : language === "en" ? "en" : "ar";

/** The same page in the new language, or null when the URL carries no language. */
export function localizedPathForSwitch(pathname: string, next: SwitchLanguage): string | null {
  const path = (pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const locale = asLocale(next);

  if (longTermRentalLocaleFromPath(path)) {
    const target = longTermRentalPath(locale as LongTermRentalLocale);
    return target === path ? null : target;
  }

  const routeMatch = path.match(/^\/(?:(?:fr|en)\/)?route\/([^/]+)$/);
  if (routeMatch) {
    const slug = decodeURIComponent(routeMatch[1]);
    if (!routePageFromSlug(slug)) return null;
    const target = routePathFor(slug, locale as RouteLocale);
    return target === path ? null : target;
  }

  // The blog: the index and every article exist once per language. Switching on
  // `/blog` used to leave the visitor on the Arabic page reading French chrome,
  // and the Arabic URL is the canonical one, so a redirect would be wrong: the
  // switch navigates instead (auditor item 34).
  const blogMatch = path.match(/^\/(?:(fr|en)\/)?blog(?:\/([a-z0-9-]+))?$/);
  if (blogMatch) {
    const slug = blogMatch[2];
    if (slug && !BLOG_POSTS.some((post) => post.slug === slug)) return null;
    const target = slug ? blogPostPath(slug, locale as BlogLanguage) : blogIndexPath(locale as BlogLanguage);
    return target === path ? null : target;
  }

  return null;
}
