import * as React from "react";
import { useState, useCallback, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { Car, Home, MapPin, Star, Heart, Fuel, Settings, Users, Award, Zap, CheckCircle2, Calendar, Ruler, ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { OptimizedImage } from "@/components/OptimizedImage";
import { useCurrency } from "@/contexts/CurrencyContext";
import { currencyWord } from "@/lib/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { PartnerVerifiedBadge } from "@/components/ui/PartnerVerifiedBadge";
import { DemoListingBadge } from "@/components/ui/DemoListingBadge";
import { hasValidPrice, PRICE_UNIT_SUFFIX_KEY, type PriceUnit } from "@/lib/pricing";
import { cityLabel } from "@/data/moroccoCities";
import { localizeTaxonomyValue } from "@/lib/i18n/taxonomy";
import { localizedTitle, originalLanguageProps } from "@/lib/i18n/listingContent";

export interface ListingCardProps {
  id: string;
  title: string;
  titleFr?: string;
  titleEn?: string;
  city: string;
  pricePerDay: number;
  /** Optional resolved unit; overrides `unitLabel` and falls back to per-day. */
  priceUnit?: PriceUnit;
  /** True when the listing has no publishable price — renders "price on request" instead of `0 MAD`. */
  priceOnRequest?: boolean;
  unitLabel?: string;
  /** Optional currency override; defaults to the active currency (context). */
  currency?: string;
  images: string[];
  type: "car" | "property";
  badges?: Array<"top-host" | "premium" | "instant-book" | "featured" | "superhost">;
  /** True when the listing owner is a partner agency that passed KYC review. */
  providerVerified?: boolean;
  /** True when the listing is seeded demo catalog data rather than a real agency. */
  isDemo?: boolean;
  rating?: number;
  reviewCount?: number;
  hostName?: string;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  specs?: { transmission?: string; fuel?: string; seats?: number; rooms?: number; area?: string; year?: number };
  /** Optional search dates carried through to the detail page for 1-tap booking. */
  startDate?: string;
  endDate?: string;
  className?: string;
  style?: React.CSSProperties;
}

const BADGE_CONFIG: Record<
  string,
  { labelKey: string; icon: typeof Award; className: string }
> = {
  "top-host": { labelKey: "badgeTopHost", icon: Award, className: "bg-ink-primary/85 dark:bg-[#1C1C1E]/85 text-white" },
  premium: { labelKey: "badgePremium", icon: Star, className: "bg-accent-clay/90 text-[var(--primary-ink)]" },
  "instant-book": { labelKey: "badgeInstant", icon: Zap, className: "bg-accent-green/90 text-[var(--brand-navy)]" },
  featured: { labelKey: "badgeFeatured", icon: CheckCircle2, className: "bg-brand-gold-light text-brand-gold-dark" },
  superhost: { labelKey: "badgeSuperhost", icon: Award, className: "bg-accent-clay/90 text-[var(--primary-ink)]" },
};

export function ListingCard(props: ListingCardProps) {
  const { id, title, titleFr, titleEn, city, pricePerDay, priceUnit, priceOnRequest, unitLabel, currency, images, type,
    badges, providerVerified, isDemo, rating, reviewCount, hostName, isFavorite, onToggleFavorite, specs, startDate, endDate, className, style } = props;
  const [, setLocation] = useLocation();
  const { language, direction, t } = useLanguage();
  const [activeSlide, setActiveSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const { currency: activeCurrency, formatAmount } = useCurrency();
  const [imgError, setImgError] = useState<Record<number, boolean>>({});
  const hasImages = images.length > 0;
  const displayImages = hasImages ? images : [""];
  const totalSlides = displayImages.length;
  const safePrice = Number.isFinite(Number(pricePerDay)) ? Number(pricePerDay) : 0;
  // The title is user-entered copy: it comes from the listing's translation when
  // one exists, and otherwise stays in its original language, flagged as such.
  const localizedTitleField = localizedTitle({ title, titleFr, titleEn }, language);
  const displayTitle = localizedTitleField.text;
  const titleLanguageProps = originalLanguageProps(localizedTitleField.isOriginal);
  const displayCity = cityLabel(city, language);
  // A listing is "on request" when the caller flags it OR the price is not
  // publishable (zero/NaN) — the card must never render `0 MAD`.
  const priceOnRequestMode = priceOnRequest === true || !hasValidPrice(safePrice);
  // Currency label shown in the chip: caller override, else the active currency.
  // A dirham price says «درهم» in Arabic rather than the ISO code, from the same
  // map the prices use; EUR and USD keep their codes because there is no word
  // for them here.
  const activeCurrencyCode = currency ?? activeCurrency;
  const displayCurrency =
    activeCurrencyCode === "MAD" ? currencyWord(language) : activeCurrencyCode;
  // Resolved (currency-free) unit suffix first, then the caller-provided label,
  // then per-day. The currency is rendered separately in the chip, so the
  // suffix must NOT repeat it.
  const unitText = priceUnit ? t(PRICE_UNIT_SUFFIX_KEY[priceUnit]) : (unitLabel ?? t("unitPerDay"));

  const goTo = useCallback((dir: number) => {
    setActiveSlide((prev) => {
      const next = prev + dir;
      if (next < 0) return totalSlides - 1;
      if (next >= totalSlides) return 0;
      return next;
    });
  }, [totalSlides]);

  useEffect(() => {
    if (!isHovered || totalSlides <= 1) return;
    const interval = setInterval(() => setActiveSlide((p) => (p + 1) % totalSlides), 3500);
    return () => clearInterval(interval);
  }, [isHovered, totalSlides]);

  const detailHref = (() => {
    const basePath = type === "property" ? `/property/${id}` : `/car/${id}`;
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  })();

  const handleCardClick = () => setLocation(detailHref);

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{
        duration: 0.45,
        ease: [0.22, 1, 0.36, 1],
        scale: { type: "spring", stiffness: 400, damping: 26 },
      }}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-bg-surface",
        // Same hover idiom as the Home hot-deal card: lift, deepen the shadow
        // and warm the border. The standalone `translate` keeps its own CSS
        // transition; Framer owns `transform` for the reveal and the tap/hover
        // scale, so `transition-all` must not smooth Framer's frames.
        "shadow-sm transition-[translate,background-color,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-border-default hover:shadow-lg cursor-pointer",
        className,
      )}
      style={style}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleCardClick}
      role="link" tabIndex={0} aria-label={`${displayTitle} — ${displayCity}`}
      onKeyDown={(e) => { if (e.key === "Enter") handleCardClick(); }}
    >
      <div className="absolute inset-x-0 top-0 h-0.5 bg-accent-clay scale-x-0 origin-start transition-transform duration-300 ease-out group-hover:scale-x-100" aria-hidden="true" />
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-bg-muted">
        <div className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ transform: `translateX(${activeSlide * -100}%)` }}>
          {displayImages.map((src, i) => (
            <div key={i} className="relative h-full w-full shrink-0">
              {src && !imgError[i] ? (
                <OptimizedImage src={src} alt={`${displayTitle} — photo ${i + 1}`} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" width={640} height={480} onError={() => setImgError((p) => ({ ...p, [i]: true }))} />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-bg-muted">
                  {type === "car" ? <Car className="h-12 w-12 text-ink-tertiary/60" /> : <Home className="h-12 w-12 text-ink-tertiary/60" />}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-primary/35 via-transparent to-transparent" />
        {(providerVerified || isDemo || (badges && badges.length > 0)) && (
          // `end-16` bounds the row so a long badge ("Annonce de démonstration")
          // wraps onto a second line instead of being clipped by the card's
          // rounded corner, and keeps clear of the favourite button.
          <div className="absolute start-3 top-3 end-16 flex flex-wrap items-center gap-1.5">
            {providerVerified && <PartnerVerifiedBadge />}
            {isDemo && <DemoListingBadge />}
            {badges && badges.length > 0 && badges.slice(0, 2).map((badge) => {
              const cfg = BADGE_CONFIG[badge];
              const Icon = cfg.icon;
              return (<span key={badge} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide shadow-md ring-1 ring-white/20 backdrop-blur-md", cfg.className)}><Icon className="h-3 w-3" />{t(cfg.labelKey)}</span>);
            })}
          </div>
        )}
        {onToggleFavorite && (
          <button onClick={(e) => { e.stopPropagation(); onToggleFavorite?.(); }} className="absolute end-3 top-3 grid size-11 place-items-center rounded-full bg-bg-surface/85 backdrop-blur-sm shadow-sm transition-all duration-200 hover:bg-bg-surface hover:scale-110 active:scale-95" aria-label={isFavorite ? t("ariaRemoveFavorite") : t("ariaAddFavorite")}>
            <Heart className={cn("h-4 w-4 transition-colors", isFavorite ? "fill-accent-red text-accent-red" : "text-ink-secondary")} />
          </button>
        )}
        {totalSlides > 1 && (<>
          {/* The visible pill stays 32px, but `after:inset-[-6px]` adds a 44x44 hit area
              around it (32 + 6 + 6) without disturbing the card layout or the
              arrow's optical position over the photo. */}
          <button onClick={(e) => { e.stopPropagation(); goTo(-1); }} className="absolute start-2 top-1/2 -translate-y-1/2 after:absolute after:inset-[-6px] after:content-[''] flex h-8 w-8 items-center justify-center rounded-full bg-bg-surface/85 shadow-sm backdrop-blur-sm transition-all duration-200 opacity-0 group-hover:opacity-100 hover:bg-bg-surface hover:scale-110" aria-label={t("ariaPreviousImage")}>
            <svg className="h-4 w-4 text-ink-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d={direction === "rtl" ? "M9 5l7 7-7 7" : "M15 19l-7-7 7-7"} /></svg>
          </button>
          <button onClick={(e) => { e.stopPropagation(); goTo(1); }} className="absolute end-2 top-1/2 -translate-y-1/2 after:absolute after:inset-[-6px] after:content-[''] flex h-8 w-8 items-center justify-center rounded-full bg-bg-surface/85 shadow-sm backdrop-blur-sm transition-all duration-200 opacity-0 group-hover:opacity-100 hover:bg-bg-surface hover:scale-110" aria-label={t("ariaNextImage")}>
            <svg className="h-4 w-4 text-ink-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d={direction === "rtl" ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"} /></svg>
          </button>
          {/* Dots expand to the 44px touch floor VERTICALLY only: padding grows
              the border-box that hit-testing uses, and the matching negative
              margin keeps the laid-out row at its original 6px height so the
              overlay does not move. A 44px horizontal target is geometrically
              impossible here — five of them would need 220px, while a
              two-column card at 360px is ~160px wide, so adjacent hit areas
              would overlap and mis-tap each other. The dots stay a secondary,
              redundant control: the card itself is tappable and the arrows
              (now 44px) do the same job. */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {displayImages.map((_, i) => (<button key={i} onClick={(e) => { e.stopPropagation(); setActiveSlide(i); }} className={cn("h-1.5 rounded-full py-[19px] -my-[19px] transition-all duration-300", i === activeSlide ? "w-4 bg-white" : "w-1.5 bg-white/50 hover:bg-white/80")} aria-label={t("ariaGoToImage").replace("{n}", String(i + 1))} />))}
          </div>
        </>)}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-6 sm:p-8">
        <h3 className="line-clamp-3 text-[15px] font-bold leading-snug text-ink-primary transition-colors group-hover:text-accent-clay" title={displayTitle} {...titleLanguageProps}>{displayTitle}</h3>
        {localizedTitleField.isOriginal && (
          // No translation exists for this listing's copy: show the original and
          // say so, instead of leaving Arabic unannounced in a French page.
          <span className="inline-flex w-fit items-center rounded-full bg-bg-muted px-2 py-0.5 text-[10px] font-semibold text-ink-tertiary" data-original-language="ar">
            {t("originalLanguageTag")}
          </span>
        )}
        <div className="flex items-center gap-1 text-xs text-ink-secondary"><MapPin className="h-3 w-3 text-ink-tertiary" /><span className="line-clamp-1" dir="auto">{displayCity}</span></div>
        {/* The car columns exist on every listing row (the schema gives them
            defaults), so a property card used to advertise "أوتوماتيك ديزل".
            Each card now shows only the specs that belong to its own type. */}
        {specs && type === "car" && (specs.transmission || specs.fuel || specs.seats || specs.year) && (
          <div className="flex flex-wrap gap-2 text-[11px] text-ink-tertiary">
            {specs.transmission && <span className="inline-flex items-center gap-1 rounded-full bg-bg-muted px-2 py-0.5"><Settings className="h-3 w-3" /> {localizeTaxonomyValue(specs.transmission, language)}</span>}
            {specs.fuel && <span className="inline-flex items-center gap-1 rounded-full bg-bg-muted px-2 py-0.5"><Fuel className="h-3 w-3" /> {localizeTaxonomyValue(specs.fuel, language)}</span>}
            {specs.seats && <span className="inline-flex items-center gap-1 rounded-full bg-bg-muted px-2 py-0.5"><Users className="h-3 w-3" /> {specs.seats} {t("seatsShort")}</span>}
            {specs.year && <span className="inline-flex items-center gap-1 rounded-full bg-bg-muted px-2 py-0.5"><Calendar className="h-3 w-3" /> {specs.year}</span>}
          </div>
        )}
        {specs && type === "property" && (specs.rooms || specs.area) && (
          <div className="flex flex-wrap gap-2 text-[11px] text-ink-tertiary">
            {specs.rooms && specs.rooms > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-bg-muted px-2 py-0.5"><Home className="h-3 w-3" /> {specs.rooms} {specs.rooms === 1 ? t("roomsShortOne") : t("roomsShort")}</span>}
            {specs.area && <span className="inline-flex items-center gap-1 rounded-full bg-bg-muted px-2 py-0.5"><Ruler className="h-3 w-3" /> {specs.area}</span>}
          </div>
        )}
        {hostName && (<div className="pt-2 border-t border-border-subtle"><span className="text-[11px] text-ink-tertiary">{t("hostedBy")} <span className="font-medium text-ink-secondary">{hostName}</span></span></div>)}

        <div className="mt-auto flex flex-col gap-3 pt-2">
          <div className="flex items-end justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span key={activeCurrency} className="price-figure text-xl font-extrabold text-brand-primary animate-fade-in">{priceOnRequestMode ? t("priceOnRequest") : formatAmount(safePrice)}</span>
              {!priceOnRequestMode && <span className="rounded-md bg-accent-clay/12 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-accent-clay dark:text-accent-clay-hover" aria-label={displayCurrency}>{displayCurrency}</span>}
              {!priceOnRequestMode && <span className="text-xs font-normal text-ink-tertiary">{unitText}</span>}
            </div>
            {rating && rating > 0 ? (
              <div className="flex shrink-0 items-center gap-1 text-xs font-medium text-ink-secondary">
                <Star className="h-3.5 w-3.5 fill-accent-warm text-accent-warm" />
                <span>{rating.toFixed(1)}</span>
                {reviewCount ? <span className="text-ink-tertiary">({reviewCount})</span> : null}
              </div>
            ) : (
              <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-bg-muted px-2 py-0.5 text-[10px] font-semibold leading-tight text-ink-tertiary">{t("reviewsNewEmpty")}</span>
            )}
          </div>
          {/* Explicit CTA. The whole card is already clickable, but a labelled
              control makes the destination unambiguous and gives touch users one
              obvious 44px target instead of the photo or a 15px title. The
              arrow mirrors with the direction, like every other forward glyph. */}
          <Link
            href={detailHref}
            onClick={(event) => event.stopPropagation()}
            className="b2-press inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-accent-clay px-4 text-xs font-extrabold text-[var(--primary-ink)] shadow-[var(--shadow-clay)] transition-colors hover:bg-accent-clay-hover"
          >
            {t("viewDetails")}
            <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

// ── Skeleton Variant ─────────────────────────────────────────────────────────

export function ListingCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-bg-surface", className)}>
      <div className="aspect-[4/3] animate-shimmer bg-skeleton-from" />
      <div className="flex flex-col gap-3 p-6 sm:p-8">
        <div className="flex justify-between">
          <div className="h-4 w-2/3 animate-shimmer rounded bg-skeleton-from" />
          <div className="h-4 w-12 animate-shimmer rounded bg-skeleton-from" />
        </div>
        <div className="h-3 w-1/2 animate-shimmer rounded bg-skeleton-from" />
        <div className="flex gap-2">
          <div className="h-5 w-16 animate-shimmer rounded bg-skeleton-from" />
          <div className="h-5 w-16 animate-shimmer rounded bg-skeleton-from" />
        </div>
        <div className="mt-2 border-t border-border-subtle pt-2">
          <div className="h-3 w-1/3 animate-shimmer rounded bg-skeleton-from" />
        </div>
      </div>
    </div>
  );
}
