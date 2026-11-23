import { useLanguage } from "@/contexts/LanguageContext";
import { legalDisclosure } from "@/lib/legalDisclosure";
import { Link } from "wouter";

/**
 * Marketplace-vs-direct disclaimer, shown on every listing detail page and on
 * the checkout summary. Renders section 0 ("Nature of the service" /
 * "طبيعة الخدمة") from the legally-agreed disclosure with a link to the full
 * terms page. Copy is sourced from legalDisclosure.ts so the detail pages, the
 * checkout preview and the legal page can never drift apart.
 */
export function MarketplaceDisclaimer({ className }: { className?: string }) {
  const { language, t } = useLanguage();
  const section = legalDisclosure[language].sections[0];
  return (
    <div className={className}>
      <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
        <h2 className="text-xs font-bold text-ink-primary">{section.title}</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">{section.body}</p>
        <Link
          href="/conditions-utilisation"
          className="mt-2 inline-block text-[11px] font-semibold text-accent-clay underline-offset-2 hover:underline"
        >
          {t("termsOfService")}
        </Link>
      </div>
    </div>
  );
}
