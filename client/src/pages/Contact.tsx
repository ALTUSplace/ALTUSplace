import { useLanguage } from "@/contexts/LanguageContext";
import { contactCopy } from "@/lib/contactCopy";
import { useAuth } from "@/_core/hooks/useAuth";
import { useSEO } from "@/lib/seo";
import { SUPPORT_EMAIL } from "@/config/brand";
import { Mail, LifeBuoy } from "lucide-react";
import { Link } from "wouter";

export default function Contact() {
  const { language, direction } = useLanguage();
  const copy = contactCopy(language);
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
        {/* The e-mail is the primary action, and it is the only channel that
            works for a visitor who is not signed in. A contact form is not an
            option here: outbound mail is refused until the domain exists, so a
            form would take the message and lose it. */}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="mt-3 inline-flex items-center gap-2 corner-cut-sm bg-accent-clay px-4 py-2 text-sm font-bold text-white hover:bg-accent-clay-hover"
        >
          <Mail className="w-4 h-4" />
          {copy.emailCta}
        </a>
        <p className="mt-3 text-sm text-ink-secondary" dir="ltr">
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-semibold text-accent-clay underline underline-offset-4 hover:text-accent-clay-hover"
          >
            {SUPPORT_EMAIL}
          </a>
        </p>
      </div>

      {/* The support form lives inside the account and sits behind the login
          guard, so it is offered only when it will actually open. */}
      {user && (
        <div className="mt-6 rounded-lg border border-border-subtle bg-bg-surface p-5 md:p-6">
          <p className="text-sm leading-relaxed text-ink-secondary">{copy.formLead}</p>
          <Link
            href="/support-tickets"
            className="mt-4 inline-flex items-center gap-2 corner-cut-sm border border-border-subtle px-4 py-2 text-sm font-bold text-ink-primary hover:border-accent-clay hover:text-accent-clay"
          >
            <LifeBuoy className="w-4 h-4" />
            {copy.formCta}
          </Link>
        </div>
      )}
    </div>
  );
}
