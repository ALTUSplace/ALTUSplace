import { useLanguage, type Language } from "@/contexts/LanguageContext";
import { useSEO } from "@/lib/seo";
import {
  legalLanguageNotice,
  renderLegalMarkdown,
  resolveLegalSection,
} from "@/lib/legalDoc";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";

type LocalizedText = Record<Language, string>;

type LegalDocPageProps = {
  /** Raw markdown source (the single source of truth for the page content). */
  source: string;
  /** SEO <title> per language (without the brand suffix). */
  titles: LocalizedText;
  /** SEO meta description per language. */
  descriptions: LocalizedText;
  /** H1 used when the document has no section in the visitor's language. */
  headings: LocalizedText;
  /** Canonical path, e.g. "/conditions-utilisation". */
  path: string;
};

/** Drops the document's own `# Title` line (used when we render our own H1). */
function withoutLeadingH1(body: string): string {
  return body.replace(/^\s*#\s+.*(\r?\n|$)/, "");
}

/**
 * Prerenderable legal page: renders one markdown document in the visitor's
 * language, as the single source of truth for the legal text.
 *
 * Three things are deliberately not rendered: the maintainer notes written as
 * HTML comments, the language sections the visitor did not choose, and the
 * bracketed placeholders for details the owner has not supplied yet.
 */
export default function LegalDocPage({
  source,
  titles,
  descriptions,
  headings,
  path,
}: LegalDocPageProps) {
  const { language, direction, t } = useLanguage();
  const { body, shownLanguage } = resolveLegalSection(source, language);

  useSEO({
    title: titles[language],
    description: descriptions[language],
    path,
    language,
  });

  const otherLanguageNotice = legalLanguageNotice(language, shownLanguage);
  const documentBody =
    shownLanguage === language ? body : withoutLeadingH1(body);

  return (
    <div className="b2-page-shell" dir={direction}>
      <section className="b2-container b2-section max-w-4xl">
        <Link
          href="/"
          className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-accent-clay hover:underline"
        >
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {t("backToHome")}
        </Link>
        <article className="space-y-6 rounded-[1.75rem] border border-border-subtle bg-card p-6 text-foreground leading-relaxed sm:p-10">
          {shownLanguage !== language && (
            <h1 className="text-3xl font-black sm:text-4xl">{headings[language]}</h1>
          )}
          {otherLanguageNotice && (
            <p className="rounded-xl border border-border-subtle bg-bg-muted p-4 text-sm leading-relaxed text-ink-secondary">
              {otherLanguageNotice}
            </p>
          )}
          {renderLegalMarkdown(documentBody, shownLanguage)}
        </article>
      </section>
    </div>
  );
}
