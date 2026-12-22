import { useEffect } from "react";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, Info } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";
import { RENTAL_TERMS_ARTICLE_PATH } from "./BlogArticleRentalTerms";
import { blogPostCopyFor } from "@shared/blogCopy";

/**
 * Second article: the booking flow end to end.
 *
 * Everything described here is what the shipped code does — dates and terms on
 * the car page, the documents shown to the agency in person (ID + licence for a
 * car, ID only for a property) with no identity gate in the flow, per-agency instant-vs-request confirmation, the
 * deposit settled at the agency rather than on the platform, the `ALT-<id>`
 * booking reference on the success page, and the per-booking message thread.
 * No price, no phone number and no commission figure is published.
 */
export const BOOKING_STEPS_ARTICLE_PATH = "/blog/reserver-voiture-en-ligne-maroc";
export const BOOKING_STEPS_ARTICLE_PUBLISHED_AT = "2026-12-15";

type Step = { title: string; body: string };

type ArticleCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  intro: string;
  steps: Step[];
  notesTitle: string;
  notes: string[];
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  termsLabel: string;
  backLabel: string;
  publishedLabel: string;
};

// The text lives in `shared/blogCopy.ts` so the client page and
// both prerenderers render the same words, and the article cannot be empty
// for a crawler while it is 2,951 characters for a browser.
const SLUG = "reserver-voiture-en-ligne-maroc";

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

export default function BlogArticleBookingStepsPage() {
  const { direction, language } = useLanguage();
  const lang: "ar" | "fr" | "en" =
    language === "fr" || language === "en" ? language : "ar";
  const copy = copyFor(lang);
  // The trail ends with the article's own title.
  useBreadcrumbLabel(copy.title);

  useSEO({
    title: copy.title,
    description: copy.description,
    path: BOOKING_STEPS_ARTICLE_PATH,
    language: lang,
    type: "article",
  });

  useEffect(() => {
    const url = `${SITE_URL}${BOOKING_STEPS_ARTICLE_PATH}`;
    renderJsonLd("blog-booking-jsonld", {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: copy.heading,
      description: copy.description,
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      datePublished: BOOKING_STEPS_ARTICLE_PUBLISHED_AT,
      dateModified: BOOKING_STEPS_ARTICLE_PUBLISHED_AT,
      author: {
        "@type": "Organization",
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
    });
    renderJsonLd("blog-booking-breadcrumb-jsonld", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "ALTUSplace",
          item: `${SITE_URL}/`,
        },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
        { "@type": "ListItem", position: 3, name: copy.heading, item: url },
      ],
    });
  }, [copy, lang]);

  return (
    <div
      className="min-h-screen bg-bg-muted px-4 py-12 text-ink-primary"
      dir={direction}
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
                {copy.publishedLabel} {BOOKING_STEPS_ARTICLE_PUBLISHED_AT}
              </p>
            </div>
          </header>

          <ol className="space-y-4">
            {copy.steps.map((step, index) => (
              <li
                key={step.title}
                className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-bg-surface text-xs font-black text-[var(--brand-panel-ink)]">
                    {index + 1}
                  </span>
                  <div>
                    <h2 className="text-lg font-black text-ink-primary">
                      {step.title}
                    </h2>
                    <p className="mt-2 text-sm leading-7 text-ink-secondary">
                      {step.body}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-black text-ink-primary">
              {copy.notesTitle}
            </h2>
            <ul className="mt-4 space-y-3">
              {copy.notes.map(note => (
                <li
                  key={note}
                  className="flex items-start gap-2 text-sm leading-6 text-ink-secondary"
                >
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent-clay"
                    aria-hidden="true"
                  />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </section>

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
                href={RENTAL_TERMS_ARTICLE_PATH}
                className="inline-flex items-center gap-2 rounded-xl border border-border-subtle px-5 py-3 font-bold text-ink-primary hover:bg-bg-muted"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {copy.termsLabel}
              </Link>
            </div>
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link href="/blog" className="text-ink-primary underline">
                {copy.backLabel}
              </Link>
              <Link href="/city/casablanca" className="text-ink-primary underline">
                Casablanca
              </Link>
              <Link
                href="/city/marrakech-car-rental"
                className="text-ink-primary underline"
              >
                Marrakech
              </Link>
            </nav>
          </section>
        </article>
      </div>
    </div>
  );
}
