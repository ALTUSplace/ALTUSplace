import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

/**
 * Marks a listing as demo catalog data (عرض تجريبي / Annonce de démonstration /
 * Demo listing).
 *
 * The seeded demo agency exists so a fresh database is not an empty
 * marketplace. It is not a real partner, so it must not wear the «وكالة موثقة»
 * badge, and a visitor should be able to tell what they are looking at. This is
 * the honest replacement for that badge: a neutral label, not a claim.
 *
 * The flag itself is decided on the server (server/listingOwnerFlags.ts), so
 * every surface agrees on which listings are demo.
 */
export function DemoListingBadge({ className }: { className?: string }) {
  const { t } = useLanguage();
  const label = t("demoListing");
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-bg-surface/90 px-2.5 py-1 text-[10px] font-bold text-ink-secondary shadow-sm ring-1 ring-border-default backdrop-blur-sm",
        className
      )}
    >
      <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
