import { useState } from "react";
import { ShieldCheck, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/useMobile";
import { useLanguage } from "@/contexts/LanguageContext";
import { calculateCheckoutTotal, calculateRentalDays, formatPriceAmount, type AddOnId } from "@/lib/pricing";
import { currencyWord } from "@/lib/format";
import { isRangeBlocked } from "@/lib/bookingAvailability";
import DateInputDMY from "@/components/ui/DateInputDMY";

interface BookingWidgetProps {
  pricePerDay: number;
  minNights?: number;
  rating?: number;
  reviewCount?: number;
  /** Pre-fill from search dates threaded through the listing link. */
  initialCheckIn?: string;
  initialCheckOut?: string;
  /** Add-ons already selected on the detail page, mirrored in the price preview. */
  selectedAddOns?: readonly AddOnId[];
  /** Keeps page-level add-on prices and availability in sync with widget dates. */
  onDatesChange?: (data: { checkIn: string; checkOut: string }) => void;
  onReserve?: (data: { checkIn: string; checkOut: string }) => void;
  /** Fired when a quick-date chip is chosen, for conversion tracking. */
  onQuickDate?: (mode: "tomorrow" | "weekend") => void;
  /**
   * Days the agency blocked (holidays, maintenance, an off-platform rental).
   * A selection that touches one of them can no longer be reserved here — the
   * server rejects it anyway, so the widget must not promise otherwise.
   */
  blockedRanges?: readonly { start: string; end: string }[];
  className?: string;
}

const COPY = {
  ar: {
    perDay: "/ يوم",
    reviews: "مراجعة",
    checkIn: "الاستلام",
    checkOut: "الإرجاع",
    reserve: "احجز الآن",
    notCharged: "لن يتم خصم أي مبلغ الآن",
    daySingular: "يوم",
    dayPlural: "أيام",
    subtotal: "الإيجار",
    addOns: "الإضافات",
    total: "المجموع",
    secure: "الدفع عند الوكالة · الإلغاء ممكن حتى بداية الكراء",
    bookingDetails: "تفاصيل الحجز",
    tomorrow: "غداً",
    nextWeekend: "عطلة نهاية الأسبوع",
    customRange: "نطاق مخصص",
    datesBlocked: "الفترة اللي اختريتي فيها أيام محجوبة عند الوكالة. بدل التاريخ أو تواصل معاها مباشرة.",
  },
  fr: {
    perDay: "/ jour",
    reviews: "avis",
    checkIn: "Arrivée",
    checkOut: "Départ",
    reserve: "Réserver",
    notCharged: "Aucun montant prélevé maintenant",
    daySingular: "jour",
    dayPlural: "jours",
    subtotal: "Location",
    addOns: "Options",
    total: "Total",
    secure: "Paiement à l’agence · Annulation possible jusqu’au début de la location",
    bookingDetails: "Détails de la réservation",
    tomorrow: "Demain",
    nextWeekend: "Week-end prochain",
    customRange: "Période personnalisée",
    datesBlocked: "La période choisie comprend des jours bloqués par l'agence. Choisissez d'autres dates.",
  },
  en: {
    perDay: "/ day",
    reviews: "reviews",
    checkIn: "Check-in",
    checkOut: "Check-out",
    reserve: "Reserve",
    notCharged: "You won't be charged yet",
    daySingular: "day",
    dayPlural: "days",
    subtotal: "Rental",
    addOns: "Add-ons",
    total: "Total",
    secure: "Payment at the agency · Cancellation until the rental starts",
    bookingDetails: "Booking details",
    tomorrow: "Tomorrow",
    nextWeekend: "Next weekend",
    customRange: "Custom range",
    datesBlocked: "The dates you picked include days the agency has blocked. Choose different dates.",
  },
} as const;

export function BookingWidget(props: BookingWidgetProps) {
  const { pricePerDay, minNights = 1, rating, reviewCount, initialCheckIn, initialCheckOut, selectedAddOns = [], onDatesChange, onReserve, onQuickDate, blockedRanges = [], className } = props;
  const isMobile = useIsMobile();
  const { language, direction } = useLanguage();
  // Every amount on this widget goes through the shared formatter with the page
  // language. `toLocaleString()` with no argument follows the BROWSER, not the
  // page, so the same listing printed 5.000 here and 5,000 on the page around
  // it, in the language the visitor had chosen.
  const money = (value: number) => formatPriceAmount(value, language);
  // One currency word per language, from `format.ts`. This used to be a prop
  // that CarDetails passed as "MAD", so the Arabic dialog printed MAD while the
  // property dialog printed «درهم».
  const currency = currencyWord(language);
  const copy = COPY[language] ?? COPY.en;
  const [checkIn, setCheckIn] = useState(initialCheckIn ?? "");
  const [checkOut, setCheckOut] = useState(initialCheckOut ?? "");
  const updateDates = (next: { checkIn: string; checkOut: string }) => {
    setCheckIn(next.checkIn);
    setCheckOut(next.checkOut);
    onDatesChange?.(next);
  };

  // Quick-select drives the native date inputs (they remain the "custom" path).
  // Prices recompute instantly because nights/total derive from state below.
  const setQuickDates = (mode: "tomorrow" | "weekend") => {
    onQuickDate?.(mode);
    const offset = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return d.toISOString().slice(0, 10);
    };
    if (mode === "tomorrow") {
      updateDates({ checkIn: offset(1), checkOut: offset(2) });
      return;
    }
    const daysToFriday = (5 - new Date().getDay() + 7) % 7; // 0 when today is Friday
    updateDates({ checkIn: offset(daysToFriday), checkOut: offset(daysToFriday + 2) });
  };
  const nights = calculateRentalDays(checkIn, checkOut) || minNights;
  // Shared calculator keeps the preview identical to the authorized checkout
  // total, including any add-ons already chosen on the detail page.
  const { subtotal, addOnsTotal, total } = calculateCheckoutTotal(pricePerDay, nights, selectedAddOns);
  const dayLabel = nights > 1 ? copy.dayPlural : copy.daySingular;
  const datesBlocked = isRangeBlocked(checkIn, checkOut, blockedRanges);
  const canReserve = Boolean(checkIn && checkOut) && !datesBlocked;
  const handleReserve = () => { if (canReserve && onReserve) onReserve({ checkIn, checkOut }); };

  const widgetContent = (
    <div className="flex flex-col gap-4">
      {/* The daily price is the number the page is decided on, so it leads
          the card and is set apart from the controls. Same order and wording
          as the phone bar: price, currency, unit. */}
      <div className="flex items-baseline gap-1.5 border-b border-border-subtle pb-4">
        <span className="text-3xl font-black leading-none text-ink-primary">{money(pricePerDay)}</span>
        <span className="text-sm font-bold text-ink-secondary">{currency}</span>
        <span className="text-sm text-ink-tertiary">{copy.perDay}</span>
      </div>
      {rating != null && rating > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="flex items-center gap-0.5 text-accent-amber" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className={cn("size-3.5", i < Math.round(rating) ? "fill-accent-amber" : "text-ink-tertiary")} />
            ))}
          </span>
          <span className="font-semibold text-ink-primary">{rating.toFixed(1)}</span>
          {reviewCount != null && <span className="text-ink-tertiary">({reviewCount} {copy.reviews})</span>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setQuickDates("tomorrow")} className="rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-accent-clay hover:text-ink-primary">{copy.tomorrow}</button>
        <button type="button" onClick={() => setQuickDates("weekend")} className="rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-accent-clay hover:text-ink-primary">{copy.nextWeekend}</button>
        <button type="button" onClick={() => { document.getElementById("booking-checkin")?.focus(); }} className="rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-accent-clay hover:text-ink-primary">{copy.customRange}</button>
      </div>
      <div className="rounded-xl border border-border-default overflow-hidden">
        <div className="grid grid-cols-2 divide-x divide-x-reverse divide-border-default">
          <div className="px-3 py-2.5"><label className="block text-[10px] font-bold uppercase tracking-wider text-ink-tertiary">{copy.checkIn}</label><DateInputDMY id="booking-checkin" ariaLabel={copy.checkIn} value={checkIn} onChange={(iso) => updateDates({ checkIn: iso, checkOut })} className="mt-1 w-full bg-transparent text-sm font-medium text-ink-primary outline-none" /></div>
          <div className="px-3 py-2.5"><label className="block text-[10px] font-bold uppercase tracking-wider text-ink-tertiary">{copy.checkOut}</label><DateInputDMY ariaLabel={copy.checkOut} value={checkOut} min={checkIn} onChange={(iso) => updateDates({ checkIn, checkOut: iso })} className="mt-1 w-full bg-transparent text-sm font-medium text-ink-primary outline-none" /></div>
        </div>
      </div>
      {datesBlocked && (
        <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold leading-relaxed text-amber-900">
          {copy.datesBlocked}
        </p>
      )}
      <Button onClick={handleReserve} disabled={!canReserve} className="w-full rounded-xl bg-accent-clay py-3.5 text-sm font-bold text-[var(--primary-ink)] shadow-md transition-all duration-200 hover:bg-accent-clay-hover hover:shadow-lg disabled:opacity-50">{copy.reserve}</Button>
      <p className="text-center text-xs text-ink-tertiary">{copy.notCharged}</p>
      <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
        <div className="flex justify-between text-sm"><span className="text-ink-secondary underline decoration-dotted">{money(pricePerDay)} × {nights} {dayLabel}</span><span className="flex items-baseline gap-1 font-medium text-ink-primary"><span>{money(subtotal)}</span><span>{currency}</span></span></div>
        {addOnsTotal > 0 && (
          <div className="flex justify-between text-sm"><span className="text-ink-secondary">{copy.addOns}</span><span className="flex items-baseline gap-1 font-medium text-ink-primary"><span>{money(addOnsTotal)}</span><span>{currency}</span></span></div>
        )}
        <div className="flex justify-between border-t border-border-subtle pt-3"><span className="text-sm font-bold text-ink-primary">{copy.total}</span><span className="flex items-baseline gap-1 text-sm font-bold text-ink-primary"><span>{money(total)}</span><span>{currency}</span></span></div>
      </div>
      <div className="flex items-center gap-2 rounded-lg bg-bg-muted px-3 py-2.5"><ShieldCheck className="h-4 w-4 text-accent-green" aria-hidden="true" /><span className="text-xs text-ink-secondary">{copy.secure}</span></div>
    </div>
  );

  if (isMobile) {
    return (
      <div className={cn("fixed inset-x-0 bottom-0 z-50 border-t border-border-subtle bg-bg-surface px-4 py-3 shadow-card", className)}>
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-1"><span className="text-lg font-bold text-ink-primary">{money(pricePerDay)}</span><span className="text-xs font-medium text-ink-secondary">{currency}{copy.perDay}</span></div>
          <Sheet><SheetTrigger asChild><Button className="rounded-xl bg-accent-clay px-6 py-2.5 text-sm font-bold text-[var(--primary-ink)] shadow-md transition-all hover:bg-accent-clay-hover">{copy.reserve}</Button></SheetTrigger><SheetContent dir={direction} side="bottom" className="rounded-t-2xl px-5 pb-8 pt-4"><SheetHeader className="mb-4"><SheetTitle className="text-start text-lg font-bold text-ink-primary">{copy.bookingDetails}</SheetTitle></SheetHeader>{widgetContent}</SheetContent></Sheet>
        </div>
      </div>
    );
  }

  return (<div className={cn("sticky top-24 rounded-2xl border border-border-subtle bg-bg-surface p-5 shadow-card", className)}>{widgetContent}</div>);
}
