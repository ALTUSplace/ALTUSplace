/**
 * The `{{legal-pending}}` token and the one sentence that replaces it.
 *
 * The markdown in `legal/*.md` marks the place where the owner's legal details
 * (publisher, CNDP number, last-updated date) will go with that token. Three
 * renderers read those files — the browser page, the server's prerender and the
 * build-time prerender — and each one has to put the same sentence there. They
 * used to compute it separately, and the server ones did not compute it at all,
 * so a crawler read the raw token. This module is the single source for both.
 */
export type LegalPendingLanguage = "ar" | "fr" | "en";

/** The token as it appears in the markdown. */
export const LEGAL_PENDING_TOKEN = "{{legal-pending}}";

/** One line shown where the document is waiting for the owner's details. */
export const LEGAL_PENDING_NOTICE: Record<LegalPendingLanguage, string> = {
  ar: "المعلومات القانونية للمشغّل (الاسم الكامل أو الشركة، العنوان، البريد الإلكتروني، الهاتف) ورقم تصريح CNDP وتاريخ آخر تحديث قيد الاستكمال، وستُنشر في هذه الصفحة بمجرد التوصل بها.",
  fr: "Mentions légales en cours de finalisation : l’éditeur (nom ou société, adresse, e-mail, téléphone), le numéro de déclaration CNDP et la date de dernière mise à jour seront publiés sur cette page dès réception.",
  en: "Legal details are being finalised: the publisher (name or company, address, e-mail, phone), the CNDP declaration number and the last-updated date will be published on this page as soon as they are supplied.",
};

/** Anything else inside double braces, so a stray token can never reach a visitor. */
export const LEGAL_STRAY_TOKEN = /\{\{[^}]*\}\}/g;

/** The sentence for a language, falling back to Arabic (the default language). */
export function legalPendingNotice(language: LegalPendingLanguage = "ar"): string {
  return LEGAL_PENDING_NOTICE[language] ?? LEGAL_PENDING_NOTICE.ar;
}
