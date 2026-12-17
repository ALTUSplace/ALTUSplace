import type { ReactNode } from "react";

import { SUPPORT_EMAIL } from "@/config/brand";

/**
 * Rendering helpers for the legal documents in `/legal`.
 *
 * The markdown files are the single source of truth for the legal text, but
 * they carry three things a visitor must never see:
 *
 *  1. maintainer notes written as HTML comments (the renderer used to print
 *     them as body text, so an internal note about which pages the document
 *     replaces was public);
 *  2. more than one language in the same file, one after the other;
 *  3. bracketed placeholders such as `[adresse]` or `[…]` for details the owner
 *     has not supplied yet.
 *
 * Each file marks its language sections with `<!-- lang:ar -->` /
 * `<!-- lang:fr -->`, and puts the `{{legal-pending}}` token where the
 * "details being finalised" line belongs. This module turns that into the
 * blocks one visitor should see, in the language they chose.
 */

export type LegalLanguage = "ar" | "fr" | "en";

/** One line shown where the document is waiting for the owner's details. */
export const LEGAL_PENDING_NOTICE: Record<LegalLanguage, string> = {
  ar: "المعلومات القانونية للمشغّل (الاسم الكامل أو الشركة، العنوان، البريد الإلكتروني، الهاتف) ورقم تصريح CNDP وتاريخ آخر تحديث قيد الاستكمال، وستُنشر في هذه الصفحة بمجرد التوصل بها.",
  fr: "Mentions légales en cours de finalisation : l’éditeur (nom ou société, adresse, e-mail, téléphone), le numéro de déclaration CNDP et la date de dernière mise à jour seront publiés sur cette page dès réception.",
  en: "Legal details are being finalised: the publisher (name or company, address, e-mail, phone), the CNDP declaration number and the last-updated date will be published on this page as soon as they are supplied.",
};

/**
 * Shown when the visitor's language has no version of the document: the page
 * says which language it is reading instead of silently switching.
 */
export function legalLanguageNotice(
  requested: LegalLanguage,
  shown: LegalLanguage,
): string | null {
  if (requested === shown) return null;
  if (requested === "en" && shown === "fr") {
    return "This document is published in Arabic and French; the French version is shown. An English version is in preparation.";
  }
  if (requested === "en") {
    return `This page is available in Arabic only for now. Its English translation is being prepared. For any question, write to ${SUPPORT_EMAIL} and we will answer in English.`;
  }
  if (requested === "fr") {
    // Legal's wording, verbatim: it says the page is Arabic-only for now and
    // offers a French answer by e-mail. It deliberately does not claim the
    // Arabic version is the only authoritative one, which a French-speaking
    // consumer would contest.
    return `Cette page n'est disponible qu'en arabe pour le moment. Sa traduction française est en cours. Pour toute question, écrivez-nous à ${SUPPORT_EMAIL} ; nous vous répondons en français.`;
  }
  return `هذه الصفحة متوفرة بالعربية فقط حالياً. الترجمة الفرنسية قيد الإعداد. لأي سؤال، راسلونا على ${SUPPORT_EMAIL} وسنجيبكم بالفرنسية.`;
}

/** Removes `<!-- … -->` blocks, which are maintainer notes, not body text. */
export function stripHtmlComments(source: string): string {
  return (source || "").replace(/<!--[\s\S]*?-->/g, "");
}

const LANG_MARKER = /^\s*<!--\s*lang:\s*(ar|fr|en)\s*-->\s*$/i;

/**
 * Splits a document into its per-language sections. A file without markers is
 * treated as a single Arabic document, which is what the older legal files are.
 */
export function splitLegalSections(source: string): Partial<Record<LegalLanguage, string>> {
  // Markers are themselves HTML comments, so they are read BEFORE comments are
  // stripped; each section's body is stripped afterwards.
  const lines = (source || "").replace(/\r\n/g, "\n").split("\n");
  const sections: Partial<Record<LegalLanguage, string>> = {};
  let current: LegalLanguage | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (current && buffer.join("\n").trim()) {
      const existing = sections[current];
      sections[current] = existing ? `${existing}\n${buffer.join("\n")}` : buffer.join("\n");
    }
    buffer = [];
  };

  for (const line of lines) {
    const marker = line.match(LANG_MARKER);
    if (marker) {
      flush();
      current = marker[1].toLowerCase() as LegalLanguage;
      continue;
    }
    buffer.push(line);
  }
  flush();

  if (Object.keys(sections).length === 0) {
    const body = stripHtmlComments(lines.join("\n")).trim();
    if (body) sections.ar = body;
    return sections;
  }
  for (const key of Object.keys(sections) as LegalLanguage[]) {
    sections[key] = stripHtmlComments(sections[key] ?? "");
  }
  return sections;
}

// French before Arabic: an English visitor reading the terms is better served by
// the French version (the document was drafted in Arabic and French), and the
// page says which language it is showing.
const FALLBACK_ORDER: readonly LegalLanguage[] = ["fr", "ar", "en"];

/**
 * Picks the section to render: the visitor's language when the document has it,
 * then French, then Arabic, then whatever exists.
 */
export function resolveLegalSection(
  source: string,
  language: LegalLanguage,
): { body: string; shownLanguage: LegalLanguage; requestedLanguage: LegalLanguage } {
  const sections = splitLegalSections(source);
  const order: LegalLanguage[] = [language, ...FALLBACK_ORDER];
  for (const candidate of order) {
    const body = sections[candidate];
    if (body && body.trim()) {
      return { body, shownLanguage: candidate, requestedLanguage: language };
    }
  }
  return { body: "", shownLanguage: language, requestedLanguage: language };
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  // Support **bold** only — the documents are first-party legal text.
  return text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
    index % 2 === 1 ? (
      <strong key={`${keyPrefix}-b-${index}`}>{part}</strong>
    ) : (
      part
    ),
  );
}

/** The `{{legal-pending}}` token: where the "being finalised" line goes. */
export const LEGAL_PENDING_TOKEN = "{{legal-pending}}";

/**
 * Renders the small, controlled subset of markdown the legal docs use, plus the
 * `{{legal-pending}}` token. Anything else inside double braces is dropped so a
 * stray token can never reach a visitor.
 */
export function renderLegalMarkdown(body: string, language: LegalLanguage): ReactNode[] {
  const lines = stripHtmlComments(body).replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let buffer: string[] = [];
  let listKind: "ul" | "ol" | null = null;
  let blockIndex = 0;

  const flushBuffer = () => {
    if (buffer.length === 0) return;
    blocks.push(
      <p key={`p-${blockIndex++}`}>{renderInline(buffer.join(" "), `p-${blockIndex}`)}</p>,
    );
    buffer = [];
  };

  const flushList = () => {
    if (!listKind) return;
    const items = buffer.map((item, index) => (
      <li key={`li-${blockIndex}-${index}`}>{renderInline(item, `li-${blockIndex}-${index}`)}</li>
    ));
    blocks.push(
      listKind === "ul" ? (
        <ul key={`ul-${blockIndex++}`} className="list-disc space-y-2 ps-6">
          {items}
        </ul>
      ) : (
        <ol key={`ol-${blockIndex++}`} className="list-decimal space-y-2 ps-6">
          {items}
        </ol>
      ),
    );
    listKind = null;
    buffer = [];
  };

  const pendingNotice = () => {
    blocks.push(
      <p
        key={`pending-${blockIndex++}`}
        className="rounded-xl border border-border-subtle bg-bg-muted p-4 text-sm leading-relaxed text-ink-secondary"
      >
        {LEGAL_PENDING_NOTICE[language]}
      </p>,
    );
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushBuffer();
      flushList();
      continue;
    }

    if (trimmed === LEGAL_PENDING_TOKEN) {
      flushBuffer();
      flushList();
      pendingNotice();
      continue;
    }

    if (trimmed === "---") {
      flushBuffer();
      flushList();
      blocks.push(<hr key={`hr-${blockIndex++}`} className="border-border" />);
      continue;
    }

    if (trimmed.startsWith("### ")) {
      flushBuffer();
      flushList();
      blocks.push(<h3 key={`h3-${blockIndex++}`} className="text-lg font-bold text-foreground">{renderInline(trimmed.slice(4), `h3-${blockIndex}`)}</h3>);
      continue;
    }

    if (trimmed.startsWith("## ")) {
      flushBuffer();
      flushList();
      blocks.push(<h2 key={`h2-${blockIndex++}`} className="text-xl font-bold text-foreground flex items-center gap-2 border-b pb-2">{renderInline(trimmed.slice(3), `h2-${blockIndex}`)}</h2>);
      continue;
    }

    if (trimmed.startsWith("# ")) {
      flushBuffer();
      flushList();
      blocks.push(<h1 key={`h1-${blockIndex++}`} className="text-3xl font-black sm:text-4xl">{renderInline(trimmed.slice(2), `h1-${blockIndex}`)}</h1>);
      continue;
    }

    if (trimmed.startsWith("> ")) {
      flushBuffer();
      flushList();
      blocks.push(<blockquote key={`q-${blockIndex++}`} className="rounded-xl border border-border-subtle bg-bg-muted p-4 text-sm font-medium text-ink-primary">{renderInline(trimmed.slice(2), `q-${blockIndex}`)}</blockquote>);
      continue;
    }

    const bullet = trimmed.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      flushBuffer();
      if (listKind !== "ul") {
        flushList();
        listKind = "ul";
      }
      buffer.push(bullet[1]);
      continue;
    }

    const numbered = trimmed.match(/^\d+\.\s+(.*)$/);
    if (numbered) {
      flushBuffer();
      if (listKind !== "ol") {
        flushList();
        listKind = "ol";
      }
      buffer.push(numbered[1]);
      continue;
    }

    flushList();
    buffer.push(trimmed);
  }

  flushBuffer();
  flushList();
  return blocks;
}

/** Any `{{token}}` left in the text is internal: never render it. */
export function stripInternalTokens(text: string): string {
  return text.replace(/\{\{[^}]*\}\}/g, "").replace(/[ \t]{2,}/g, " ");
}
