import { useEffect } from "react";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { Link } from "wouter";
import { AlertTriangle, ArrowRight, CheckCircle2, ExternalLink, HelpCircle } from "lucide-react";
import { getDirectionForLanguage, useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";
import { articleJsonLd } from "@shared/articleJsonLd";
import { blogPostAlternates, blogPostCopyFor, blogPostPath, localizedBlogPath } from "@shared/blogCopy";

/**
 * The first real article behind the blog index.
 *
 * Every claim here is one the site can stand behind today: each rental term
 * named below is a field the car page already shows (deposit, excess, mileage
 * policy, fuel policy, minimum age, licence years, cancellation policy, see
 * `CarDetails.tsx`), and the payment sentence matches the checkout's own
 * "deposit paid at the agency" note. No market-wide price is quoted, because
 * the catalogue is still demo inventory and inventing a range would be a
 * fabricated statistic.
 */
export const RENTAL_TERMS_ARTICLE_PATH = "/blog/conditions-location-voiture-maroc";
export const RENTAL_TERMS_ARTICLE_PUBLISHED_AT = "2026-12-13";

type Section = { heading: string; body: string; ask?: string; related?: { label: string; href: string } };

type ArticleCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  intro: string;
  sections: Section[];
  checklistTitle: string;
  checklist: string[];
  disclaimer?: string;
  sourcesTitle?: string;
  sources?: { label: string; href: string }[];
  askLabel: string;
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  backLabel: string;
  publishedLabel: string;
};

// The text lives in `shared/blogCopy.ts` so the client page and
// both prerenderers render the same words, and the article cannot be empty
// for a crawler while it is 2,951 characters for a browser.
const SLUG = "conditions-location-voiture-maroc";

/**
 * The article's copy for one language.
 *
 * `blogPostCopyFor(slug, language)` returns ONE language, not a map of all
 * three, so indexing its result by the current language gave `undefined` and
 * the page crashed on `copy.title` in every language. The fallback to Arabic
 * matters for the same reason it does in the prerenderer: a language with no
 * translation shows the document that exists instead of a blank page.
 */
const copyFor = (language: "ar" | "fr" | "en"): ArticleCopy =>
  (blogPostCopyFor(SLUG, language) ?? blogPostCopyFor(SLUG, "ar")) as ArticleCopy;

export default function BlogArticleRentalTermsPage({ locale }: { locale?: "ar" | "fr" | "en" } = {}) {
  const { language } = useLanguage();
  // The URL names the language, so a French reader landing on /fr/blog/<slug>
  // gets French even when the stored preference says Arabic.
  const lang: "ar" | "fr" | "en" = locale ?? (language === "fr" || language === "en" ? language : "ar");
  const copy = copyFor(lang);
  // The trail ends with the article's own title.
  useBreadcrumbLabel(copy.title);

  useSEO({
    title: copy.title,
    description: copy.description,
    path: blogPostPath(SLUG, lang),
    alternates: blogPostAlternates(SLUG),
    language: lang,
    type: "article",
  });

  useEffect(() => {
    // One builder for all three renderers: shared/articleJsonLd.ts.
    const payload = articleJsonLd({ path: blogPostPath(SLUG, lang), origin: SITE_URL, language: lang });
    if (payload) renderJsonLd("blog-article-jsonld", payload);
  }, [lang]);

  return (
    <div
      className="min-h-screen bg-bg-muted px-4 py-12 text-ink-primary"
      dir={getDirectionForLanguage(lang)}
    >
      <div className="container mx-auto max-w-3xl space-y-8">
        <article className="space-y-8">
          <header className="relative overflow-hidden rounded-3xl bg-brand-panel p-8 text-brand-panel-ink shadow-2xl md:p-12">
            <div className="pointer-events-none absolute bottom-0 left-0 h-96 w-96 rounded-full bg-accent-clay-soft blur-3xl" />
            <div className="relative z-10 space-y-4">
              <span className="inline-block rounded-full bg-accent-clay px-3 py-1 text-xs font-bold uppercase tracking-widest text-[var(--primary-ink)]">
                {copy.kicker}
              </span>
              <h1
                className="text-3xl font-black leading-tight tracking-tight md:text-4xl"
                style={{ color: "var(--brand-panel-ink)" }}
              >
                {copy.heading}
              </h1>
              <p className="text-sm leading-8 text-brand-panel-ink-2 md:text-base">
                {copy.intro}
              </p>
              <p className="text-xs text-brand-panel-ink-2">
                {copy.publishedLabel} {RENTAL_TERMS_ARTICLE_PUBLISHED_AT}
              </p>
            </div>
          </header>

          <div className="space-y-4">
            {copy.sections.map(section => (
              <section
                key={section.heading}
                className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm"
              >
                <h2 className="text-lg font-black text-ink-primary">
                  {section.heading}
                </h2>
                <p className="mt-3 text-sm leading-7 text-ink-secondary">
                  {section.body}
                </p>
                {section.related ? (
                  <p className="mt-3 text-sm leading-6">
                    <Link
                      href={localizedBlogPath(section.related.href, lang)}
                      className="inline-flex items-center gap-1.5 font-bold text-ink-primary underline"
                    >
                      {section.related.label}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </p>
                ) : null}
                {section.ask ? (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-bg-muted p-4 text-xs leading-6 text-ink-secondary">
                    <HelpCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-clay"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-bold text-ink-primary">
                        {copy.askLabel}:
                      </strong>{" "}
                      {section.ask}
                    </span>
                  </p>
                ) : null}
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-black text-ink-primary">
              {copy.checklistTitle}
            </h2>
            <ul className="mt-4 space-y-3">
              {copy.checklist.map(item => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-sm leading-6 text-ink-secondary"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent-green"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {copy.disclaimer ? (
            <section className="rounded-2xl border border-accent-amber/30 bg-accent-amber-soft p-6">
              <p className="flex items-start gap-2 text-xs leading-6 text-ink-secondary">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-amber"
                  aria-hidden="true"
                />
                <span>{copy.disclaimer}</span>
              </p>
            </section>
          ) : null}

          {copy.sources?.length ? (
            <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
              <h2 className="text-base font-black text-ink-primary">
                {copy.sourcesTitle}
              </h2>
              <ul className="mt-3 space-y-2">
                {copy.sources.map(source => (
                  <li key={source.href} className="text-sm leading-6">
                    <a
                      href={source.href}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1.5 text-ink-primary underline"
                    >
                      {source.label}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="rounded-3xl border border-border-subtle bg-bg-surface p-8 text-center shadow-sm">
            <h2 className="text-xl font-black md:text-2xl">{copy.ctaTitle}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-ink-secondary">
              {copy.ctaBody}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/search"
                className="inline-flex items-center gap-2 rounded-xl bg-ink-primary px-5 py-3 font-bold text-bg-surface hover:bg-ink-primary/90"
              >
                {copy.ctaLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={localizedBlogPath("/blog", lang)}
                className="inline-flex items-center gap-2 rounded-xl border border-border-subtle px-5 py-3 font-bold text-ink-primary hover:bg-bg-muted"
              >
                {copy.backLabel}
              </Link>
            </div>
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link href="/city/casablanca" className="text-ink-primary underline">
                Casablanca
              </Link>
              <Link
                href="/city/marrakech-car-rental"
                className="text-ink-primary underline"
              >
                Marrakech
              </Link>
              <Link
                href="/city/mohammed-v-airport-car-rental"
                className="text-ink-primary underline"
              >
                {lang === "ar" ? "مطار محمد الخامس" : "Aéroport Mohammed V"}
              </Link>
            </nav>
          </section>
        </article>
      </div>
    </div>
  );
}
