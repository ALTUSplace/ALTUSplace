import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight, AlertTriangle, ExternalLink } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { RENTAL_TERMS_ARTICLE_PATH } from "./BlogArticleRentalTerms";
import { blogPostCopyFor, type BlogPostCopy } from "@shared/blogCopy";

/**
 * Fourth article: driving and renting in Morocco on a foreign licence.
 *
 * The legal part is quoted from the text of Article 2 of law 52.05 (code de la
 * route, consolidated 11 August 2016) as published by madda.ma, which links the
 * official PDF on adala.justice.gov.ma:
 *   - Moroccans living abroad may drive on a valid foreign licence for at most
 *     one year from their residence in Morocco;
 *   - foreign drivers may drive on a valid foreign licence for at most one year
 *     from their temporary residence in Morocco;
 *   - article 3: after that period they must sit the Moroccan licence exams;
 *   - article 4: international driving permits are issued under the
 *     international road traffic convention.
 * Nothing beyond that text is asserted as law; what the agency adds (minimum
 * age, licence years, documents) is described as agency terms, and the page
 * says it is information, not legal advice.
 */
export const FOREIGN_LICENCE_ARTICLE_PATH = "/blog/permis-etranger-location-voiture-maroc";
export const FOREIGN_LICENCE_ARTICLE_PUBLISHED_AT = "2026-12-17";

const SLUG = "permis-etranger-location-voiture-maroc";

/**
 * The article's copy for one language.
 *
 * It lives in `shared/blogCopy.ts` with the other three articles so the page
 * and the prerenderers render the same words — until 2026-12-20 this one kept
 * its own copy here, which is why it was the only article whose prerendered
 * shell had no heading and no body. The Arabic fallback is the same one the
 * other articles use: a language with no translation shows the document that
 * exists instead of a blank page.
 */
const copyFor = (language: "ar" | "fr" | "en"): BlogPostCopy =>
  blogPostCopyFor(SLUG, language) ?? (blogPostCopyFor(SLUG, "ar") as BlogPostCopy);


export default function BlogArticleForeignLicencePage() {
  const { direction, language } = useLanguage();
  const lang: "ar" | "fr" | "en" =
    language === "fr" || language === "en" ? language : "ar";
  const copy = copyFor(lang);
  // The trail ends with the article's own title, in the page's language. Without
  // this the shell falls back to the slug, so the Arabic and English pages both
  // showed a French label derived from the URL.
  useBreadcrumbLabel(copy.title);

  useSEO({
    title: copy.title,
    description: copy.description,
    path: FOREIGN_LICENCE_ARTICLE_PATH,
    language: lang,
    type: "article",
  });

  useEffect(() => {
    const url = `${SITE_URL}${FOREIGN_LICENCE_ARTICLE_PATH}`;
    renderJsonLd("blog-licence-jsonld", {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: copy.heading,
      description: copy.description,
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      datePublished: FOREIGN_LICENCE_ARTICLE_PUBLISHED_AT,
      dateModified: FOREIGN_LICENCE_ARTICLE_PUBLISHED_AT,
      author: {
        "@type": "Organization",
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
    });
    renderJsonLd("blog-licence-breadcrumb-jsonld", {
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
      className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900"
      dir={direction}
    >
      <div className="container mx-auto max-w-3xl space-y-8">
        <article className="space-y-8">
          <header className="relative overflow-hidden rounded-3xl bg-[#1C1C1E] p-8 text-white shadow-2xl md:p-12">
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
              <p className="text-sm leading-8 text-slate-200 md:text-base">
                {copy.intro}
              </p>
              <p className="text-xs text-slate-300">
                {copy.publishedLabel} {FOREIGN_LICENCE_ARTICLE_PUBLISHED_AT}
              </p>
            </div>
          </header>

          <div className="space-y-4">
            {(copy.blocks ?? []).map(block => (
              <section
                key={block.heading}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h2 className="text-lg font-black text-ink-primary">
                  {block.heading}
                </h2>
                <p className="mt-3 text-sm leading-7 text-slate-700">
                  {block.body}
                </p>
                {block.items ? (
                  <ul className="mt-4 space-y-2">
                    {block.items.map(item => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-sm leading-6 text-slate-700"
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

          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <p className="flex items-start gap-2 text-xs leading-6 text-slate-700">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <span>{copy.disclaimer}</span>
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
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
                    className="inline-flex items-center gap-1.5 text-[#1C1C1E] underline"
                  >
                    {source.label}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-xl font-black md:text-2xl">{copy.ctaTitle}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-600">
              {copy.ctaBody}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/search"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-bold text-slate-950 hover:bg-amber-400"
              >
                {copy.ctaLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={RENTAL_TERMS_ARTICLE_PATH}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 font-bold text-ink-primary hover:bg-slate-100"
              >
                {copy.termsLabel}
              </Link>
            </div>
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link href="/blog" className="text-[#1C1C1E] underline">
                {copy.backLabel}
              </Link>
              <Link
                href="/city/mohammed-v-airport-car-rental"
                className="text-[#1C1C1E] underline"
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
