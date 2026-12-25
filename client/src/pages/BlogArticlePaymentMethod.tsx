import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight, AlertTriangle, ExternalLink } from "lucide-react";
import { getDirectionForLanguage, useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { RENTAL_TERMS_ARTICLE_PATH } from "./BlogArticleRentalTerms";
import { blogPostAlternates, blogPostCopyFor, blogPostPath, type BlogPostCopy, localizedBlogPath } from "@shared/blogCopy";

/**
 * Sixth article: paying for a rental without a credit card — what a card hold
 * is, why a debit card may not support one, and what to ask before booking.
 *
 * Written for a search, like the one before it. Google autocomplete returns
 * "louer une voiture au maroc sans carte de credit", "location voiture marrakech
 * sans carte de credit", "location voiture maroc carte debit" and the Marrakech
 * airport variant (checked 2026-12-24). The rental-terms article covers payment
 * in one sentence — the deposit is paid at the agency, not on the platform — so
 * this is a gap rather than a duplicate.
 *
 * What it does not do, by instruction: no price, no promise, and no claim that
 * any agency accepts a debit card or waives a hold. The copy says in each
 * language that the agency decides. It also does not describe what Moroccan
 * banks do with a given card, because that is the bank's and the agency's
 * answer, not something the site can state.
 *
 * The law is cited only where the text was read: law 31-08 on consumer
 * protection, consolidated Arabic text from the Secrétariat général du
 * gouvernement (version sealed 22 May 2025):
 *   - article 3: the supplier must inform the consumer of the service tariffs
 *     and conditions, including the duration of the guarantee and its terms;
 *   - article 8: where a contract is written, at least one copy goes to the
 *     consumer.
 */
export const PAYMENT_ARTICLE_PATH = "/blog/location-voiture-sans-carte-credit";
export const PAYMENT_ARTICLE_PUBLISHED_AT = "2026-12-24";

const SLUG = "location-voiture-sans-carte-credit";

/**
 * The article's copy for one language.
 *
 * It lives in `shared/blogCopy.ts` with the other articles so the page and the
 * prerenderers render the same words. The Arabic fallback is the same one the
 * other articles use.
 */
const copyFor = (language: "ar" | "fr" | "en"): BlogPostCopy =>
  blogPostCopyFor(SLUG, language) ?? (blogPostCopyFor(SLUG, "ar") as BlogPostCopy);


export default function BlogArticlePaymentMethodPage({ locale }: { locale?: "ar" | "fr" | "en" } = {}) {
  const { language } = useLanguage();
  // The URL names the language, so a French reader landing on /fr/blog/<slug>
  // gets French even when the stored preference says Arabic.
  const lang: "ar" | "fr" | "en" = locale ?? (language === "fr" || language === "en" ? language : "ar");
  const copy = copyFor(lang);
  // The trail ends with the article's own title, in the page's language.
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
    const url = `${SITE_URL}${blogPostPath(SLUG, lang)}`;
    renderJsonLd("blog-payment-jsonld", {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: copy.heading,
      description: copy.description,
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      datePublished: PAYMENT_ARTICLE_PUBLISHED_AT,
      dateModified: PAYMENT_ARTICLE_PUBLISHED_AT,
      author: {
        "@type": "Organization",
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
    });
    renderJsonLd("blog-payment-breadcrumb-jsonld", {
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
                {copy.publishedLabel} {PAYMENT_ARTICLE_PUBLISHED_AT}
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
                {block.related ? (
                  <p className="mt-3 text-sm leading-6">
                    <Link
                      href={localizedBlogPath(block.related.href, lang)}
                      className="inline-flex items-center gap-1.5 font-bold text-ink-primary underline"
                    >
                      {block.related.label}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </p>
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
                href={localizedBlogPath(RENTAL_TERMS_ARTICLE_PATH, lang)}
                className="inline-flex items-center gap-2 rounded-xl border border-border-subtle px-5 py-3 font-bold text-ink-primary hover:bg-bg-muted"
              >
                {copy.termsLabel}
              </Link>
            </div>
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link href={localizedBlogPath("/blog", lang)} className="text-ink-primary underline">
                {copy.backLabel}
              </Link>
              <Link href="/city/marrakech" className="text-ink-primary underline">
                {lang === "ar" ? "مراكش" : "Marrakech"}
              </Link>
            </nav>
          </section>
        </article>
      </div>
    </div>
  );
}
