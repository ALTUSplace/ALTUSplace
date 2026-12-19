import { Link } from "wouter";
import { ROUTE_PAGES, routePathFor, type RouteLocale } from "@shared/routes/routePages";
import { useLanguage } from "@/contexts/LanguageContext";

/**
 * The internal links that get the five route pages crawled.
 *
 * Google knew all fifteen route URLs from the sitemap and had crawled none of
 * them: Search Console said "Découverte: Sitemaps", "Aucune page d'origine
 * détectée", because `ROUTE_PAGES` was imported by exactly one file — the route
 * page itself. A sitemap-only URL on a site with no indexed pages can wait weeks;
 * one link from a page the crawler already visits fixes it.
 *
 * `originSlug` given: only the routes that start in that city (Casablanca has
 * two, Marrakech two, everything else none — and then this renders nothing at
 * all rather than an empty heading).
 */

const HEADING: Record<RouteLocale, string> = {
  ar: "صفحات الطريق",
  fr: "Trajets en voiture",
  en: "Driving routes",
};

export type RouteLink = { slug: string; href: string; label: string };

/** The links this block shows, in the given language. Exported so a test can walk them. */
export function routeLinksFor(originSlug: string | undefined, language: RouteLocale): RouteLink[] {
  const pages = originSlug ? ROUTE_PAGES.filter((page) => page.originSlug === originSlug) : ROUTE_PAGES;
  return pages.map((page) => {
    const labels = page.labels[language];
    return {
      slug: page.slug,
      href: routePathFor(page.slug, language),
      // Arabic reads right to left, so the origin sits on the right and the arrow
      // points left toward the destination. In French and English the same link
      // pointed left, which reads backwards.
      label: language === "ar"
        ? `${labels.origin} ← ${labels.destination}`
        : `${labels.origin} → ${labels.destination}`,
    };
  });
}

export default function RouteLinks({ originSlug }: { originSlug?: string }) {
  const { language } = useLanguage();
  const links = routeLinksFor(originSlug, language);
  if (links.length === 0) return null;

  return (
    <nav className="flex flex-wrap gap-3 text-sm" aria-label={HEADING[language]}>
      <span className="w-full font-bold text-[#1C1C1E]">{HEADING[language]}</span>
      {links.map((link) => (
        <Link key={link.slug} href={link.href} className="text-[#1C1C1E] underline">
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
