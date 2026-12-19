import { useLanguage, type Language } from "@/contexts/LanguageContext";
import { useAuth } from "@/_core/hooks/useAuth";
import { useSEO } from "@/lib/seo";
import { SUPPORT_EMAIL } from "@/config/brand";
import { Mail, LifeBuoy } from "lucide-react";
import { Link } from "wouter";

type LocalizedText = Record<Language, string>;

const COPY: Record<
  Language,
  { title: string; description: string; heading: string; intro: string; emailLabel: string; formLead: string; formCta: string; signInCta: string }
> = {
  ar: {
    title: "اتصل بنا",
    description: "كيفاش تتواصل مع ALTUSplace: البريد الإلكتروني للدعم ونموذج الدعم من حسابك.",
    heading: "اتصل بنا",
    intro:
      "عندك سؤال على حجز، على إعلان ولا على حساب الوكالة؟ كتب لينا. كل رسالة كتوصل للفريق وكتجاوب فأقرب وقت ممكن.",
    emailLabel: "البريد الإلكتروني للدعم",
    formLead: "وإذا كان عندك حساب، تقدر تصيفط طلب الدعم من داخل الموقع باش تتبعو برقم المتابعة.",
    formCta: "فتح نموذج الدعم",
    signInCta: "دخل لحسابك باش تصيفط طلب دعم",
  },
  fr: {
    title: "Contact",
    description: "Comment joindre ALTUSplace : l'adresse e-mail du support et le formulaire de support depuis votre compte.",
    heading: "Contact",
    intro:
      "Une question sur une réservation, une annonce ou un compte agence ? Écrivez-nous. Chaque message arrive à l'équipe et reçoit une réponse dans les meilleurs délais.",
    emailLabel: "Adresse e-mail du support",
    formLead: "Si vous avez un compte, vous pouvez aussi envoyer une demande de support depuis le site et la suivre avec son numéro de référence.",
    formCta: "Ouvrir le formulaire de support",
    signInCta: "Connectez-vous pour envoyer une demande",
  },
  en: {
    title: "Contact",
    description: "How to reach ALTUSplace: the support email address and the support form from your account.",
    heading: "Contact",
    intro:
      "A question about a booking, a listing or an agency account? Write to us. Every message reaches the team and gets an answer as soon as we can.",
    emailLabel: "Support email",
    formLead: "If you have an account you can also send a support request from the site and follow it with its reference number.",
    formCta: "Open the support form",
    signInCta: "Sign in to send a request",
  },
};

export default function Contact() {
  const { language, direction } = useLanguage();
  const copy = COPY[language];
  const { user } = useAuth();

  useSEO({
    title: copy.title,
    description: copy.description,
    path: "/contact",
    language,
  });

  return (
    <div dir={direction} className="container mx-auto px-4 py-10 md:py-16 max-w-3xl">
      <h1 className="font-display text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
        {copy.heading}
      </h1>
      <p className="mt-4 text-base leading-relaxed text-ink-secondary">{copy.intro}</p>

      <div className="mt-8 rounded-lg border border-border-subtle bg-bg-elevated p-5 md:p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-ink-primary">
          <Mail className="w-4 h-4 text-accent-clay" />
          <span>{copy.emailLabel}</span>
        </div>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="mt-2 inline-block text-lg font-semibold text-accent-clay underline underline-offset-4 hover:text-accent-clay-hover"
          dir="ltr"
        >
          {SUPPORT_EMAIL}
        </a>
      </div>

      <div className="mt-6 rounded-lg border border-border-subtle bg-bg-surface p-5 md:p-6">
        <p className="text-sm leading-relaxed text-ink-secondary">{copy.formLead}</p>
        {/* /support-tickets sits behind the login guard, so sending a logged-out
            visitor there was a dead end for the one thing this page is for. The
            button appears only when it will work; otherwise the page offers the
            sign-in it actually needs. */}
        {user ? (
          <Link
            href="/support-tickets"
            className="mt-4 inline-flex items-center gap-2 corner-cut-sm bg-accent-clay px-4 py-2 text-sm font-bold text-white hover:bg-accent-clay-hover"
          >
            <LifeBuoy className="w-4 h-4" />
            {copy.formCta}
          </Link>
        ) : (
          <Link
            href="/login"
            className="mt-4 inline-flex items-center gap-2 corner-cut-sm bg-accent-clay px-4 py-2 text-sm font-bold text-white hover:bg-accent-clay-hover"
          >
            <LifeBuoy className="w-4 h-4" />
            {copy.signInCta}
          </Link>
        )}
      </div>
    </div>
  );
}
