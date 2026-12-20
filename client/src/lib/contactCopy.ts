/**
 * The /contact page's words, in the three site languages.
 *
 * Moved out of `Contact.tsx` so the runtime prerenderer can write the same words
 * a browser reads. /contact answered crawlers with a title and an empty root
 * because its copy lived only in the component.
 *
 * The page offers exactly two channels and this keeps it that way: the support
 * email address, and the support form inside the account. No phone number.
 */
import type { Language } from "@/contexts/LanguageContext";

export type ContactCopy = {
  title: string;
  description: string;
  heading: string;
  intro: string;
  emailLabel: string;
  /** The label on the e-mail button: the page's primary action. */
  emailCta: string;
  formLead: string;
  formCta: string;
};

export const CONTACT_COPY: Record<Language, ContactCopy> = {
  ar: {
    title: "اتصل بنا",
    description: "كيفاش تتواصل مع ALTUSplace: البريد الإلكتروني للدعم ونموذج الدعم من حسابك.",
    heading: "اتصل بنا",
    intro:
      "عندك سؤال على حجز، على إعلان ولا على حساب الوكالة؟ كتب لينا. كل رسالة كتوصل للفريق وكتجاوب فأقرب وقت ممكن.",
    emailLabel: "البريد الإلكتروني للدعم",
    emailCta: "راسلنا على البريد",
    formLead: "وإذا كان عندك حساب، تقدر تصيفط طلب الدعم من داخل الموقع باش تتبعو برقم المتابعة.",
    formCta: "فتح نموذج الدعم",
  },
  fr: {
    title: "Contact",
    description: "Comment joindre ALTUSplace : l'adresse e-mail du support et le formulaire de support depuis votre compte.",
    heading: "Contact",
    intro:
      "Une question sur une réservation, une annonce ou un compte agence ? Écrivez-nous. Chaque message arrive à l'équipe et reçoit une réponse dans les meilleurs délais.",
    emailLabel: "Adresse e-mail du support",
    emailCta: "Écrivez-nous un e-mail",
    formLead: "Si vous avez un compte, vous pouvez aussi envoyer une demande de support depuis le site et la suivre avec son numéro de référence.",
    formCta: "Ouvrir le formulaire de support",
  },
  en: {
    title: "Contact",
    description: "How to reach ALTUSplace: the support email address and the support form from your account.",
    heading: "Contact",
    intro:
      "A question about a booking, a listing or an agency account? Write to us. Every message reaches the team and gets an answer as soon as we can.",
    emailLabel: "Support email",
    emailCta: "Email us",
    formLead: "If you have an account you can also send a support request from the site and follow it with its reference number.",
    formCta: "Open the support form",
  },
};

export function contactCopy(language: Language): ContactCopy {
  return CONTACT_COPY[language] ?? CONTACT_COPY.ar;
}
