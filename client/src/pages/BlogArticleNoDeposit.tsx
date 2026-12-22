import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight, AlertTriangle, ExternalLink } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { RENTAL_TERMS_ARTICLE_PATH } from "./BlogArticleRentalTerms";
import { blogPostCopyFor, type BlogPostCopy } from "@shared/blogCopy";

/**
 * Fifth article: renting a car in Morocco without a deposit — what the deposit
 * is, when an agency reduces or waives it, and what has to be written before
 * signing.
 *
 * This is the first article written for a search rather than for the site.
 * Google autocomplete shows the demand in both languages ("location voiture
 * casablanca sans caution", "كراء سيارة بدون ضمانة", checked 2026-12-22), and
 * no page on the site used the phrase in any language.
 *
 * The law is cited only where the text was read: law 31-08 on consumer
 * protection, consolidated Arabic text published by the Secrétariat général du
 * gouvernement (version sealed 22 May 2025), which is the first source:
 *   - article 3: the supplier must inform the consumer of the service tariffs
 *     and conditions, including the duration of the guarantee and its terms;
 *   - article 8: where a contract is written in whole or in part, the supplier
 *     must hand at least one copy to the consumer.
 * Nothing beyond those two points is asserted as law.
 *
 * What the article never does, by instruction: no price, no amount, no promise,
 * and no claim that any agency on the platform waives a deposit. Each language
 * says explicitly that the agency decides. It stays true if an agency later
 * insists on a deposit, because it explains the mechanism rather than promising
 * an outcome.
 */
export const NO_DEPOSIT_ARTICLE_PATH = "/blog/location-voiture-sans-caution";
export const NO_DEPOSIT_ARTICLE_PUBLISHED_AT = "2026-12-22";

const SLUG = "location-voiture-sans-caution";

/**
 * The article's copy for one language.
 *
 * It lives in `shared/blogCopy.ts` with the other articles so the page and the
 * prerenderers render the same words. The Arabic fallback is the same one the
 * other articles use: a language with no translation shows the document that
 * exists instead of a blank page.
 */
const copyFor = (language: "ar" | "fr" | "en"): BlogPostCopy =>
  blogPostCopyFor(SLUG, language) ?? (blogPostCopyFor(SLUG, "ar") as BlogPostCopy);


export default function BlogArticleNoDepositPage() {
  const { direction, language } = useLanguage();
  const lang: "ar" | "fr" | "en" =
    language === "fr" || language === "en" ? language : "ar";
  const copy = copyFor(lang);
  // The trail ends with the article's own title, in the page's language.
  useBreadcrumbLabel(copy.title);

  useSEO({
    title: copy.title,
    description: copy.description,
    path: NO_DEPOSIT_ARTICLE_PATH,
    language: lang,
    type: "article",
  });

  useEffect(() => {
    const url = `${SITE_URL}${NO_DEPOSIT_ARTICLE_PATH}`;
    renderJsonLd("blog-no-deposit-jsonld", {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: copy.heading,
      description: copy.description,
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      datePublished: NO_DEPOSIT_ARTICLE_PUBLISHED_AT,
      dateModified: NO_DEPOSIT_ARTICLE_PUBLISHED_AT,
      author: {
        "@type": "Organization",
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
    });
    renderJsonLd("blog-no-deposit-breadcrumb-jsonld", {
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
                {copy.publishedLabel} {NO_DEPOSIT_ARTICLE_PUBLISHED_AT}
              </p>
            </div>
          </header>

          <div className="space-y-4">
            {(copy.blocks ?? []).map(block => (
              <section
                key={block.heading}
                className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm"
              >
                <h2 className="text-lg font-black text-ink-primary">
                  {block.heading}
                </h2>
                <p className="mt-3 text-sm leading-7 text-ink-secondary">
                  {block.body}
                </p>
                {block.items ? (
                  <ul className="mt-4 space-y-2">
                    {block.items.map(item => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-sm leading-6 text-ink-secondary"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-clay"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-accent-amber/30 bg-accent-amber-soft p-6">
            <p className="flex items-start gap-2 text-xs leading-6 text-ink-secondary">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-accent-amber"
                aria-hidden="true"
              />
              <span>{copy.disclaimer}</span>
            </p>
          </section>

          <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
            <h2 className="text-base font-black text-ink-primary">
              {copy.sourcesTitle}
            </h2>
            <ul className="mt-3 space-y-2">
              {(copy.sources ?? []).map(source => (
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
                {copy.termsLabel}
              </Link>
            </div>
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link href="/blog" className="text-ink-primary underline">
                {copy.backLabel}
              </Link>
              <Link
                href="/city/casablanca"
                className="text-ink-primary underline"
              >
                {lang === "ar" ? "الدار البيضاء" : "Casablanca"}
              </Link>
            </nav>
          </section>
        </article>
      </div>
    </div>
  );
}
