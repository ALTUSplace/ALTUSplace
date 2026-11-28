import { useLanguage } from "@/contexts/LanguageContext";
import { cancellationRefundPolicy } from "@/lib/legalDisclosure";
import { useSEO } from "@/lib/seo";
import { Link } from "wouter";
import { CheckCircle2 } from "lucide-react";

/**
 * Refunds & Cancellations page. Content is sourced from
 * `cancellationRefundPolicy` (legalDisclosure.ts) — the same policy the
 * platform protection terms reference — so trust copy never drifts.
 */
export default function RefundsCancellations() {
  const { language, direction, t } = useLanguage();
  const policy = cancellationRefundPolicy[language];

  useSEO({
    title: `${policy.title} | ALTUSplace`,
    description: policy.summary,
    path: "/refunds-cancellations",
    language,
  });

  return (
    <div className="min-h-screen bg-background text-foreground pb-20" dir={direction}>
      <div className="container mx-auto max-w-3xl space-y-6 px-4 pt-8">
        <h1 className="text-2xl font-bold text-ink-primary">{policy.title}</h1>
        <p className="text-sm text-ink-secondary">{policy.summary}</p>
        <ul className="space-y-3">
          {policy.points.map((point, index) => (
            <li
              key={index}
              className="flex gap-3 rounded-2xl border border-border-subtle bg-bg-surface p-4 text-sm leading-relaxed text-ink-primary"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent-clay" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-secondary">
          {language === "ar" ? "راجع أيضاً" : language === "fr" ? "Voir aussi" : "See also"}{" "}
          <Link href="/conditions-utilisation" className="font-semibold text-accent-clay underline-offset-2 hover:underline">
            {t("termsOfService")}
          </Link>
        </p>
      </div>
    </div>
  );
}
