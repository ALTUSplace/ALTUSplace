import { useEffect, useMemo, useState } from "react";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { useIsMobile } from "@/hooks/useMobile";
import { Link, useLocation, useParams, useSearch } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Bed,
  Building2,
  CalendarDays,
  Calendar,
  Layers,
  Lock,
  MapPin,
  MessageCircle,
  Ruler,
  Share2,
  ShieldCheck,
  Star,
  Navigation,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ListingUnavailable from "@/components/ListingUnavailable";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { trpc } from "@/lib/trpc";
import { StoredValue, StoredValueChip } from "@/components/StoredValue";
import { formatAmount, formatDate, formatMad } from "@/lib/format";
import DateInputDMY from "@/components/ui/DateInputDMY";
import { calculateRentalDays, calculateRentalSubtotal, formatPriceAmount, hasValidPrice, PRICE_UNIT_LABEL_KEY, resolvePriceUnit } from "@/lib/pricing";
import { useLanguage } from "@/contexts/LanguageContext";
import { listingStatusLabel, officeTypeLabel, propertyTypeLabel, rentalPeriodLabel } from "@/lib/listingLabels";
import { useSEO, SITE_URL, serializeJsonLd } from "@/lib/seo";
import { trackEvent } from "@/lib/analytics";
import { isTrackableListingId, LISTING_VIEW_EVENT, useListingViewEvent } from "@/lib/listingViewEvent";
import { isRangeBlocked, normalizeBlockedRanges } from "@/lib/bookingAvailability";
import { LISTINGS, type ListingItem } from "@/data/altusplace";
import { toast } from "sonner";
import CommentSection from "@/components/CommentSection";
import RatingBreakdownBar, { breakdownToScores, canShowBreakdown } from "@/components/RatingBreakdownBar";
import { PartnerVerifiedBadge } from "@/components/ui/PartnerVerifiedBadge";
import { DemoListingBadge } from "@/components/ui/DemoListingBadge";
import { FavoriteButton } from "@/components/FavoriteButton";
import { PropertyGallery } from "@/components/PropertyGallery";
import { PropertyLocationMap, buildPropertyDirectionsUrl } from "@/components/PropertyLocationMap";
import { MarketplaceDisclaimer } from "@/components/MarketplaceDisclaimer";
import { buildContactWhatsAppUrl, contactableWhatsAppNumber } from "@/lib/whatsapp";
import type { LatLng } from "@/lib/mapbox";
import { cityLabel } from "@/data/moroccoCities";

type PropertyDetailShape = {
  id: number | string;
  title: string;
  titleFr?: string | null;
  description: string | null;
  descriptionFr?: string | null;
  imageUrl: string | null;
  images?: string[] | null;
  area?: number | null;
  floor?: number | null;
  city: string;
  status: string;
  pricePerDay: number;
  pricePerMonth: number | null;
  officeType: string | null;
  propertyType: string | null;
  category: string;
  rooms: number | null;
  rentalPeriod: "daily" | "monthly" | "yearly" | null;
  agencyPhone?: string | null;
  whatsappPhone?: string | null;
  /** Public WhatsApp number used for the wa.me click-to-chat CTA. */
  whatsappNumber?: string | null;
  /** Owner role, kept for display logic that is not about verification. */
  ownerRole?: string | null;
  /** Decided server-side: partner agency that passed KYC review. */
  providerVerified?: boolean | null;
  /** Decided server-side: seeded demo catalog row. */
  isDemo?: boolean | null;
  /** Owner-supplied coordinates. Null for most listings — the map is hidden then. */
  lat?: number | null;
  lng?: number | null;
};

function mapStaticToDetail(item: ListingItem): PropertyDetailShape {
  const roomsNumber = Number.parseInt(String(item.specs?.rooms ?? "").replace(/[^0-9]/g, ""), 10);
  return {
    id: item.id,
    title: item.title,
    titleFr: item.titleFr ?? null,
    description: item.description,
    descriptionFr: item.descriptionFr ?? null,
    imageUrl: item.image,
    images: item.images?.length ? item.images : item.image ? [item.image] : [],
    city: item.city,
    status: "متاح",
    pricePerDay: item.pricePerUnit,
    pricePerMonth: null,
    officeType: item.officeType ?? null,
    propertyType: null,
    category: item.category,
    rooms: Number.isNaN(roomsNumber) ? null : roomsNumber,
    rentalPeriod: (["daily", "monthly", "yearly"] as const).find((p) => p === item.rentalTerms?.[0]) ?? null,
  };
}



/**
 * Residential listings map to the concrete schema.org type Google understands;
 * non-residential categories keep `RealEstateListing` (valid, just not a
 * Product/Apartment rich-result target). Kept in sync with the server
 * prerender so SSR and client JSON-LD never disagree.
 */
const RESIDENTIAL_SCHEMA_TYPE: Record<string, string> = {
  apartment: "Apartment",
  apartment_share: "Apartment",
  studio: "Apartment",
  villa: "House",
  riad: "House",
};

const isIsoDay = (value: string | null): value is string => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "");

/**
 * A usable pin needs both coordinates to be finite numbers. A single null is
 * treated as "no location" rather than silently substituting a city centroid —
 * see the precision contract in `PropertyLocationMap`.
 */
function toExactCoords(lat?: number | null, lng?: number | null): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat: lat as number, lng: lng as number };
}

/**
 * The three reassurance lines under the booking button.
 *
 * They were written as `language === "fr" ? french : arabic`, so English read
 * Arabic while the rest of the page was English. They are copy, so they live in
 * one map per language rather than in three inline ternaries.
 */
const BOOKING_SIDEBAR_NOTES = {
  ar: {
    contactDirect: "التواصل والدفع مباشرة مع الوكالة",
    identityCheck: "التحقق من الهوية وإرفاق الوثائق الإلزامية مطلوب قبل تأكيد الحجز.",
    finalPrice: "هذا هو سعرك النهائي. لا رسوم إضافية.",
  },
  fr: {
    contactDirect: "Contact et paiement directement auprès de l'agence",
    identityCheck: "Identité et pièces obligatoires requises avant confirmation.",
    finalPrice: "C'est votre prix final. Aucun frais supplémentaire.",
  },
  en: {
    contactDirect: "Contact and pay the agency directly",
    identityCheck: "Identity and the required documents are checked before confirmation.",
    finalPrice: "This is your final price. No extra fees.",
  },
} as const;

export default function PropertyDetailWithVideo() {
  const params = useParams<{ id?: string }>();
  const [, setLocation] = useLocation();
  const searchParams = new URLSearchParams(useSearch());
  const { language, direction, t } = useLanguage();
  const isRtl = direction === "rtl";
  const isMobile = useIsMobile();

  // Safely parse listing ID — reject missing, non-numeric, or non-positive values
  const parsedId = Number(params.id);
  const listingId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
  const listingQuery = trpc.listings.getById.useQuery({ id: listingId! }, { enabled: listingId !== null });
  const bookedDatesQuery = trpc.listings.getBookedDates.useQuery({ listingId: listingId! }, { enabled: listingId !== null });
  const reviewListQuery = trpc.reviews.listByListing.useQuery({ listingId: listingId! }, { enabled: listingId !== null });
  const summaryQuery = trpc.reviews.summary.useQuery({ listingId: listingId! }, { enabled: listingId !== null });
  const trackListingEvent = trpc.listings.trackEvent.useMutation();
  const propertyReviews = reviewListQuery.data ?? [];
  const summary = summaryQuery.data ?? { average: 0, count: 0 };
  const staticItem = listingId === null ? LISTINGS.find((item) => item.id === params.id && item.type !== "car") : undefined;
  const listing = (listingQuery.data ?? (staticItem ? mapStaticToDetail(staticItem) : undefined)) as PropertyDetailShape | undefined;
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const galleryImages = listing?.images?.length
    ? listing.images
    : listing?.imageUrl
      ? [listing.imageUrl]
      : [];
  const imageUrl = galleryImages[0] ?? "";
  const title = language === "fr" && listing?.titleFr
    ? listing.titleFr
    : (listing?.title || (language === "fr" ? "Détails de l'annonce" : language === "en" ? "Listing details" : "تفاصيل الإعلان"));
  const arabicTitle = listing?.title || "";
  useBreadcrumbLabel(title || arabicTitle);
  const description = language === "fr" && listing?.descriptionFr
    ? listing.descriptionFr
    : (listing?.description || (language === "fr" ? "Aucune description fournie par le propriétaire." : language === "en" ? "No description provided by the owner." : "لم يضف المالك وصفاً لهذا الإعلان بعد."));
  const rawPrice = Number(listing?.pricePerDay);
  const safePrice = Number.isFinite(rawPrice) ? rawPrice : 0;
  const exactCoords = toExactCoords(listing?.lat, listing?.lng);
  // One cadence for every surface: `resolvePriceUnit` is the shared source of
  // truth used by cards and search rows, so the detail header cannot drift.
  const priceUnit = resolvePriceUnit({
    type: "property",
    category: listing?.category ?? null,
    rentalPeriod: listing?.rentalPeriod ?? null,
  });
  const unitLabel = staticItem?.unitLabel ?? t(PRICE_UNIT_LABEL_KEY[priceUnit]);

  // SEO runs before the loading/not-found early returns so stale or invalid
  // listing ids still get a canonical + noindex instead of inheriting the hub's.
  // A missing or unpublished listing still needs a real tab title: it used to
  // fall through to the bare brand name (and, with an empty listing title, to
  // " — city | ALTUSplace").
  const seoTitle = listing && title.trim()
    ? `${title.trim()} — ${listing.city} | ALTUSplace`
    : `${t("listingUnavailableTitle")} | ALTUSplace`;
  const seoDescription = listing
    ? description
    : language === "fr"
      ? "Découvrez des biens immobiliers à louer partout au Maroc avec ALTUSplace."
      : language === "en"
        ? "Find property to rent across Morocco with ALTUSplace."
        : "اكتشف عقارات للإيجار في جميع مدن المغرب عبر ALTUSplace.";
  useSEO({
    title: seoTitle,
    description: seoDescription,
    path: `/property/${params.id}`,
    language,
    image: imageUrl || undefined,
    type: "place",
    robots: listing ? "index, follow, max-image-preview:large" : "noindex, follow",
  });

  // Booking state
  const [startDate, setStartDate] = useState(() => {
    const param = searchParams.get("startDate");
    if (isIsoDay(param)) return param;
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return date.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => {
    const param = searchParams.get("endDate");
    if (isIsoDay(param)) return param;
    const date = new Date();
    date.setDate(date.getDate() + 6);
    return date.toISOString().slice(0, 10);
  });

  const daysCount = useMemo(
    () => calculateRentalDays(startDate, endDate) || 1,
    [startDate, endDate],
  );

  // Blocked date ranges from confirmed bookings, manual availability blocks
  // and iCal imports — used to warn renters, stop checkout on overlaps and
  // derive the JSON-LD Offer availability.
  const blockedRanges = useMemo(
    () => normalizeBlockedRanges(bookedDatesQuery.data ?? []),
    [bookedDatesQuery.data],
  );
  const rangeBlocked = useMemo(
    () => isRangeBlocked(startDate, endDate, blockedRanges),
    [blockedRanges, startDate, endDate],
  );

  // Conversion funnel: a listing view, fired once the listing resolves.
  useEffect(() => {
    if (!listing) return;
    trackEvent("view_listing", {
      listing_id: listingId ?? listing.id,
      listing_type: "property",
      city: listing.city,
    });
  }, [listing?.id]);

  // The same view, for the platform's own table: the partner dashboard reads
  // «المشاهدات» from `listing_analytics_events`, and GA4 never writes a row.
  const viewListingId = listingId ?? (listing?.id != null ? Number(listing.id) : null);
  useListingViewEvent(isTrackableListingId(viewListingId) ? viewListingId : null, Boolean(listing), (id) =>
    trackListingEvent.mutate({ listingId: id, eventType: LISTING_VIEW_EVENT }),
  );

  // The WhatsApp CTA on this page fired nothing at all, while the same action on
  // the car page records a whatsapp_click; one customer action belongs in one
  // bucket or the dashboard counts one page's contact and not the other's.
  const trackWhatsAppContact = () => {
    if (listingId === null) return;
    trackListingEvent.mutate({ listingId, eventType: "whatsapp_click" });
  };

  const monthlyPrice = Number(listing?.pricePerMonth) || 0;

  // Monthly booking mode — surfaced only when the partner published a monthly
  // price. Defaults to monthly exactly when the listing's rental period is
  // monthly (parity with monthly-priced car rows); daily mode keeps the classic
  // date picker.
  const supportsMonthly = monthlyPrice > 0;
  const [periodMode, setPeriodMode] = useState<"daily" | "monthly">(() =>
    listing?.rentalPeriod === "monthly" && monthlyPrice > 0 ? "monthly" : "daily",
  );
  const monthPresets = [1, 3, 6, 12] as const;
  const [months, setMonths] = useState<number>(1);

  // The listing arrives asynchronously, so the lazy initializer above sees
  // `undefined` on the first render. Promote to monthly once the published
  // rental period resolves; keyed by id so a manual daily choice survives
  // refetches of the same listing.
  useEffect(() => {
    if (listing?.rentalPeriod === "monthly" && monthlyPrice > 0) {
      setPeriodMode("monthly");
    }
  }, [listing?.id, listing?.rentalPeriod, monthlyPrice]);

  if (listingQuery.isLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-ink-secondary">{t("loading")}</div>;
  }

  // Missing or invalid listing ID — show friendly message before query
  // This branch returns before the real listing <h1> renders, so the document
  // it produces needs its own <h1> — demoting it would leave the page with no
  // top-level heading at all.
  if (listingId === null && !staticItem) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-4 text-center" dir={direction}>
        <h1 className="text-2xl font-bold text-ink-primary">معرّف الإعلان غير صالح</h1>
        <p className="text-ink-secondary">لم يتم العثور على معرّف الإعلان في الرابط. يرجى اختيار إعلان من صفحة البحث.</p>
        <Button onClick={() => setLocation("/search")}>{t("back")}</Button>
      </div>
    );
  }

  // A failed load is not a removed listing. Telling a customer that a live flat
  // was removed because one request stalled reads as a permanent fact about the
  // property, which is the same defect class as a loading skeleton that says
  // "no agencies". A failed request gets an error and a retry; only the server
  // answering "no such listing" earns the removed screen.
  if (listingQuery.isError) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-4 text-center" dir={direction}>
        <h1 className="text-2xl font-bold text-ink-primary">{t("listingsLoadError")}</h1>
        <p className="text-ink-secondary">
          {language === "fr"
            ? "Impossible de charger cette annonce. Rien n'a changé côté annonce : réessayez."
            : language === "en"
              ? "This listing could not be loaded. Nothing about the listing has changed: try again."
              : "تعذر تحميل الإعلان. ما تبدّل والو فـ الإعلان — هادشي غير العرض، عاود جرب."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button onClick={() => void listingQuery.refetch()}>
            {language === "fr" ? "Réessayer" : language === "en" ? "Try again" : "إعادة المحاولة"}
          </Button>
          <Button variant="outline" onClick={() => setLocation("/search")}>{t("back")}</Button>
        </div>
      </div>
    );
  }

  // A property that does not exist is a 404, not a loading failure: the query
  // above already renders the retry state for a genuine error.
  if (!listing) {
    return <ListingUnavailable type="property" />;
  }

  const schemaType = RESIDENTIAL_SCHEMA_TYPE[String(listing.propertyType ?? "").toLowerCase()] ?? "RealEstateListing";
  const schema = {
    "@context": "https://schema.org",
    "@type": schemaType,
    name: listing.title,
    description,
    image: galleryImages.length ? galleryImages : [],
    address: {
      "@type": "PostalAddress",
      addressLocality: listing.city,
      addressCountry: "MA",
      ...(exactCoords
        ? { geo: { "@type": "GeoCoordinates", latitude: exactCoords.lat, longitude: exactCoords.lng } }
        : {}),
    },
    offers: {
      "@type": "Offer",
      priceCurrency: "MAD",
      price: safePrice,
      availability: rangeBlocked ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      validFrom: startDate,
      priceValidUntil: endDate,
      url: `${SITE_URL}/property/${listing.id}`,
    },
    ...(summary.count > 0 && Number(summary.average) > 0
      ? {
          "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": Number(summary.average) || 0,
            "reviewCount": summary.count,
          },
        }
      : {}),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "ALTUSplace", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": "عقارات للكراء في المغرب", "item": `${SITE_URL}/search` },
      { "@type": "ListItem", "position": 3, "name": listing.title, "item": `${SITE_URL}/property/${listing.id}` },
    ],
  };

  const totalPrice = calculateRentalSubtotal(safePrice, daysCount) || safePrice * daysCount;
  const monthlyTotal = supportsMonthly ? monthlyPrice * months : 0;
  // No reachable number means no button: a demo listing's placeholder number is
  // not a destination, and a dead contact button reads as a broken site.
  const whatsappUrl = buildContactWhatsAppUrl(
    contactableWhatsAppNumber(listing),
    t("waMessage").replace("{title}", listing.title).replace("{city}", listing.city),
  );
  // Why there is no contact button, or null when there is one. Null, not a
  // string, so the desktop card and the phone bar cannot print this sentence on
  // a live listing that has a working number.
  const contactNote = whatsappUrl
    ? null
    : listing.isDemo
      ? language === "fr"
        ? "Annonce de démonstration : le contact avec l'agence n'est pas actif."
        : language === "en"
          ? "Demo listing: contact with the agency is not active."
          : "هاد الإعلان عرض تجريبي، والتواصل مع الوكالة ماشي خدام فيه."
      : language === "fr"
        ? "Aucun numéro d'agence n'est publié sur cette annonce."
        : language === "en"
          ? "No agency number is published on this listing."
          : "ما كاينش رقم ديال الوكالة فهاد الإعلان.";

  const handleProceedToCheckout = () => {
    if (periodMode === "monthly") {
      const now = new Date();
      const checkIn = new Date(now);
      checkIn.setDate(checkIn.getDate() + 1);
      const checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + 30 * months);
      const monthlyParams = new URLSearchParams({
        listingId: String(listing.id),
        title: listing.title,
        pricePerDay: String(safePrice),
        startDate: checkIn.toISOString().slice(0, 10),
        endDate: checkOut.toISOString().slice(0, 10),
        period: "monthly",
        months: String(months),
      });
      trackEvent("initiate_booking", {
        listing_id: listingId ?? listing.id,
        listing_type: "property",
        value: monthlyTotal,
        currency: "MAD",
        check_in: checkIn.toISOString().slice(0, 10),
        check_out: checkOut.toISOString().slice(0, 10),
      });
      setLocation(`/checkout?${monthlyParams.toString()}`);
      return;
    }
    if (!startDate || !endDate) {
      toast.error(language === "fr" ? "Veuillez sélectionner les dates" : language === "en" ? "Please select the dates" : "يرجى تحديد تاريخ البداية والنهاية");
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      toast.error(language === "fr" ? "La date de fin doit être après la date de début" : language === "en" ? "The return date must be after the pickup date" : "تاريخ النهاية يجب أن يكون بعد تاريخ البداية");
      return;
    }
    if (rangeBlocked) {
      toast.error(language === "fr" ? "Cette période est déjà réservée — veuillez en choisir une autre" : language === "en" ? "This period is already booked — please choose another one" : "هذه الفترة محجوزة أو محجوبة — المرجو اختيار فترة أخرى");
      return;
    }
    const checkoutParams = new URLSearchParams({
      listingId: String(listing.id),
      title: listing.title,
      pricePerDay: String(safePrice),
      startDate,
      endDate,
    });
    trackEvent("initiate_booking", {
      listing_id: listingId ?? listing.id,
      listing_type: "property",
      value: totalPrice,
      currency: "MAD",
      check_in: startDate,
      check_out: endDate,
      nights: daysCount,
    });
    setLocation(`/checkout?${checkoutParams.toString()}`);
  };

  // Quick-select drives the native date inputs. Tomorrow = +1/+2 days; the next
  // weekend = the upcoming Friday → Sunday (always in the future). The total
  // recalculates instantly because daysCount/totalPrice derive from state.
  const applyQuickDates = (mode: "tomorrow" | "weekend") => {
    const offset = (n: number) => {
      const date = new Date();
      date.setDate(date.getDate() + n);
      return date.toISOString().slice(0, 10);
    };
    if (mode === "tomorrow") {
      setStartDate(offset(1));
      setEndDate(offset(2));
      return;
    }
    const daysToFriday = (5 - new Date().getDay() + 7) % 7; // 0 when today is Friday
    setStartDate(offset(daysToFriday));
    setEndDate(offset(daysToFriday + 2));
  };

  const bookingPanel = (
    <div className="space-y-4 rounded-3xl border border-border-subtle bg-bg-surface p-6 shadow-card">
      {supportsMonthly && (
        <div
          role="group"
          aria-label={language === "fr" ? "Mode de réservation" : language === "en" ? "Booking type" : "نوع الحجز"}
          className="flex rounded-full border border-border-default p-1"
        >
          <button
            type="button"
            onClick={() => setPeriodMode("daily")}
            aria-pressed={periodMode === "daily"}
            className={`min-h-[36px] flex-1 rounded-full px-3 py-1.5 text-sm font-bold transition-colors ${
              periodMode === "daily"
                ? "bg-accent-clay text-[var(--primary-ink)]"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {rentalPeriodLabel("daily", language)}
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode("monthly")}
            aria-pressed={periodMode === "monthly"}
            className={`min-h-[36px] flex-1 rounded-full px-3 py-1.5 text-sm font-bold transition-colors ${
              periodMode === "monthly"
                ? "bg-accent-clay text-[var(--primary-ink)]"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {rentalPeriodLabel("monthly", language)}
          </button>
        </div>
      )}

      {periodMode === "daily" ? (
      <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-bold text-ink-primary">
        <Calendar className="size-4 text-accent-clay" aria-hidden="true" />
        {language === "fr" ? "Sélectionner les dates" : language === "en" ? "Select dates" : "اختر تواريخ الحجز"}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { trackEvent("click_quick_date", { listing_id: listingId ?? params.id, listing_type: "property", mode: "tomorrow" }); applyQuickDates("tomorrow"); }} className="rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-accent-clay hover:text-ink-primary">{language === "fr" ? "Demain" : language === "en" ? "Tomorrow" : "غداً"}</button>
        <button type="button" onClick={() => { trackEvent("click_quick_date", { listing_id: listingId ?? params.id, listing_type: "property", mode: "weekend" }); applyQuickDates("weekend"); }} className="rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-accent-clay hover:text-ink-primary">{language === "fr" ? "Week-end prochain" : language === "en" ? "Next weekend" : "عطلة نهاية الأسبوع"}</button>
        <button type="button" onClick={() => document.getElementById("booking-start")?.focus()} className="rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-accent-clay hover:text-ink-primary">{language === "fr" ? "Période personnalisée" : language === "en" ? "Custom dates" : "نطاق مخصص"}</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="booking-start" className="text-xs font-semibold text-ink-secondary">
            {language === "fr" ? "Début" : language === "en" ? "Start" : "البداية"}
          </label>
          {/* The same field the car page uses. A native date input renders in the
              BROWSER's locale, not the page's, so an en-US browser showed
              12/20/2026 on an Arabic page; the site's dd/mm/yyyy field is one
              control for both pages and one format for every browser. */}
          <DateInputDMY
            id="booking-start"
            ariaLabel={language === "fr" ? "Début" : language === "en" ? "Start" : "البداية"}
            value={startDate}
            onChange={setStartDate}
            className="w-full rounded-xl border border-border-default bg-bg-muted px-3 py-2 text-sm text-ink-primary focus:border-accent-clay focus:outline-none"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="booking-end" className="text-xs font-semibold text-ink-secondary">
            {language === "fr" ? "Fin" : language === "en" ? "End" : "النهاية"}
          </label>
          <DateInputDMY
            id="booking-end"
            ariaLabel={language === "fr" ? "Fin" : language === "en" ? "End" : "النهاية"}
            value={endDate}
            min={startDate}
            onChange={setEndDate}
            className="w-full rounded-xl border border-border-default bg-bg-muted px-3 py-2 text-sm text-ink-primary focus:border-accent-clay focus:outline-none"
          />
        </div>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink-secondary">
          {daysCount} {language === "fr" ? "jours" : language === "en" ? "days" : "أيام"}
        </span>
        <span className="font-bold text-accent-clay">{formatMad(totalPrice, language)}</span>
      </div>
      {!rangeBlocked && startDate && endDate && (
        <p className="rounded-xl bg-bg-muted p-3 text-xs font-semibold text-ink-primary">
          ✅ {language === "fr" ? "Disponible à vos dates." : language === "en" ? "Available on your dates." : "متاح في تواريخك."}
        </p>
      )}
      {rangeBlocked && (
        /* Red text sits on the neutral muted surface, not on a red
           tint: --accent-red on a 10% red wash is only 4.14:1 in the
           light theme, under the 4.5:1 AA floor for small text. */
        <p
          className="rounded-xl border border-destructive/30 bg-bg-muted p-3 text-xs font-bold text-destructive"
          role="alert"
        >
          {language === "fr" ? "Période indisponible — déjà réservée." : language === "en" ? "Period unavailable — already booked." : "هذه الفترة محجوزة أو محجوبة — اختَر فترة أخرى."}
        </p>
      )}
      </div>
      ) : (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-ink-primary">
          <Calendar className="size-4 text-accent-clay" aria-hidden="true" />
          {language === "fr" ? "Durée de location" : language === "en" ? "Rental length" : "مدة الإيجار"}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {monthPresets.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMonths(m)}
              aria-pressed={months === m}
              className={`min-h-[40px] rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${
                months === m
                  ? "border-accent-clay bg-accent-clay text-[var(--primary-ink)]"
                  : "border-border-default text-ink-secondary hover:border-accent-clay hover:text-ink-primary"
              }`}
            >
              {m === 1 ? t("duration1Month") : m === 3 ? t("duration3Months") : m === 6 ? t("duration6Months") : t("duration12Months")}
            </button>
          ))}
        </div>
        <div className="rounded-2xl bg-bg-muted p-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-secondary">{t("madPerMonth")}</span>
            <span className="shrink-0 font-semibold text-ink-primary">{formatMad(monthlyPrice, language)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <span className="text-ink-secondary">× {months} {language === "fr" ? "mois" : language === "en" ? (months === 1 ? "month" : "months") : months === 1 ? "شهر" : "شهور"}</span>
            <span className="shrink-0 font-bold text-accent-clay">{formatMad(monthlyTotal, language)}</span>
          </div>
        </div>
        <p className="text-center text-xs text-ink-secondary">
          {language === "fr"
            ? `≈ ${formatMad(monthlyTotal, language)} pour ${months} mois — ${t("estimatedTotal").toLowerCase()}`
            : language === "en"
              ? `≈ ${formatMad(monthlyTotal, language)} for ${months} ${months === 1 ? "month" : "months"} — ${t("estimatedTotal")}`
              : `≈ ${formatPriceAmount(monthlyTotal, language)} درهم لـ ${months} شهر — ${t("estimatedTotal")}`}
        </p>
      </div>
      )}
      <Button
        onClick={handleProceedToCheckout}
        disabled={periodMode === "daily" && rangeBlocked}
        className="min-h-[44px] w-full rounded-xl font-bold"
      >
        <ShieldCheck className="size-4" aria-hidden="true" />
        {t("bookNow")}
      </Button>
      {whatsappUrl ? (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          onClick={trackWhatsAppContact}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border-default text-sm font-bold text-ink-primary transition-colors hover:border-accent-clay hover:text-accent-clay"
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          {t("waContactAgency")}
        </a>
      ) : contactNote ? (
        <p className="w-full rounded-xl border border-dashed border-border-default px-4 py-3 text-center text-[11px] font-bold text-ink-secondary">
          {contactNote}
        </p>
      ) : null}
      <p className="text-center text-[11px] leading-relaxed text-ink-secondary">
        <Link to="/refunds-cancellations" className="font-semibold text-accent-clay hover:underline">
          {t("refundsCancellations")}
        </Link>
      </p>
      <p className="flex items-center justify-center gap-1.5 text-[11px] text-ink-secondary">
        <Lock className="size-3 text-accent-green" aria-hidden="true" />
        {BOOKING_SIDEBAR_NOTES[language].contactDirect}
      </p>
      <p className="text-center text-[11px] leading-relaxed text-ink-secondary">
        {BOOKING_SIDEBAR_NOTES[language].identityCheck}
      </p>
      <p className="text-center text-[11px] text-ink-secondary">
        {BOOKING_SIDEBAR_NOTES[language].finalPrice}
      </p>
    </div>
  );

  const typeLabel = listing.officeType
    ? officeTypeLabel(listing.officeType, language)
    : propertyTypeLabel(listing.propertyType || listing.category, language);
  const periodLabel = listing.rentalPeriod
    ? rentalPeriodLabel(listing.rentalPeriod, language)
    : null;

  // Only the specs the listing actually carries. `rooms`, `area` and `floor` are
  // the three numeric facts a renter scans for; anything missing is dropped
  // rather than rendered as an em dash, so the row never shows empty cells.
  const specs = [
    listing.rooms ? { icon: Bed, label: language === "fr" ? "Chambres" : language === "en" ? "Bedrooms" : "الغرف", value: String(listing.rooms) } : null,
    listing.area && listing.area > 0
      ? { icon: Ruler, label: language === "fr" ? "Surface" : language === "en" ? "Area" : "المساحة", value: `${listing.area} m²` }
      : null,
    listing.floor !== null && listing.floor !== undefined
      ? { icon: Layers, label: language === "fr" ? "Étage" : language === "en" ? "Floor" : "الطابق", value: String(listing.floor) }
      : null,
  ].filter((spec): spec is { icon: typeof Bed; label: string; value: string } => spec !== null);

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const cityMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(listing.city)}`;

  return (
    <div className="min-h-screen bg-background text-foreground pb-28 md:pb-20" dir={direction}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }} />
      <div className="container mx-auto px-4 space-y-8">
        <div className="flex items-center justify-between gap-3 pt-6">
          <Button variant="ghost" onClick={() => window.history.back()} className="gap-2 px-0 text-ink-secondary">
            <BackIcon className="size-4" aria-hidden="true" /> {language === "fr" ? "Retour aux résultats" : language === "en" ? "Back to results" : "العودة إلى النتائج"}
          </Button>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => toast.success(language === "fr" ? "Lien copié" : language === "en" ? "Link copied" : "تم نسخ الرابط")}
              aria-label={language === "fr" ? "Partager" : language === "en" ? "Share" : "مشاركة"}
            >
              <Share2 className="size-4" aria-hidden="true" />
            </Button>
            {listingId !== null && <FavoriteButton listingId={listingId} size="md" />}
          </div>
        </div>

        {/* 1 — Hero: title and price anchored together at the inline-start corner. */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-accent-clay-soft text-accent-clay dark:text-accent-clay-hover hover:bg-accent-clay-soft">
              {listingStatusLabel(listing.status, language)}
            </Badge>
            {summary.count > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-amber">
                <Star className="size-3.5 fill-accent-amber" aria-hidden="true" />
                {summary.average.toFixed(1)}
                <span className="font-medium text-ink-secondary">({summary.count})</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-3xl font-bold text-ink-primary sm:text-4xl lg:text-5xl">
              <StoredValue value={title} language={language} withChip={false} />
            </h1>
            {/* Outside the heading: the label used to be glued into the title,
                which read «… — كليز In Arabic». */}
            <StoredValueChip value={title} language={language} />
            {listing?.providerVerified === true && <PartnerVerifiedBadge />}
            {listing?.isDemo === true && <DemoListingBadge />}
          </div>

          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4 text-accent-clay" aria-hidden="true" />
              {cityLabel(listing.city, language)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="size-4 text-accent-clay" aria-hidden="true" />
              {typeLabel}
            </span>
            {periodLabel && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4 text-accent-clay" aria-hidden="true" />
                {periodLabel}
              </span>
            )}
          </p>
          {language === "fr" && arabicTitle && title !== arabicTitle && (
            <p className="text-sm font-medium text-ink-secondary">{arabicTitle}</p>
          )}
        </header>

        {/* 2 — Key specs strip, directly under the title. */}
        {specs.length > 0 && (
          <ul className="flex flex-wrap items-center gap-x-8 gap-y-4 border-y border-border-subtle py-4">
            {specs.map(({ icon: Icon, label, value }) => (
              <li key={label} className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent-clay-soft text-accent-clay dark:text-accent-clay-hover">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="flex flex-col">
                  <span className="text-xs text-ink-secondary">{label}</span>
                  <span className="text-lg font-bold text-ink-primary">{value}</span>
                </span>
              </li>
            ))}
          </ul>
        )}

        {/* 3 — Full-width gallery. */}
        <PropertyGallery
          images={galleryImages}
          title={title}
          direction={direction}
          emptyLabel={language === "fr" ? "Aucune image fournie" : language === "en" ? "No photo provided" : "لا توجد صورة مضافة"}
        />

        <div className="grid gap-6 lg:grid-cols-4 lg:gap-8">
          <div className="space-y-6 lg:col-span-3">
            {/* 4 — Description. Owner's own words, clamped until expanded. */}
            <section aria-labelledby="property-description-heading" className="rounded-3xl border border-border-subtle bg-bg-surface p-6">
              <h2 id="property-description-heading" className="mb-3 text-xl font-bold text-ink-primary">
                {language === "fr" ? "Description" : language === "en" ? "Description" : "الوصف"}
              </h2>
              <p
                className={
                  descriptionExpanded
                    ? "text-sm leading-7 text-ink-secondary"
                    : "line-clamp-3 text-sm leading-7 text-ink-secondary"
                }
                dir="auto"
              >
                {description}
              </p>
              {description.length > 220 && (
                <button
                  type="button"
                  onClick={() => setDescriptionExpanded((value) => !value)}
                  className="mt-2 text-sm font-bold text-accent-clay hover:underline"
                >
                  {descriptionExpanded
                    ? (language === "fr" ? "Réduire" : language === "en" ? "Show less" : "عرض أقل")
                    : (language === "fr" ? "Lire la suite" : language === "en" ? "Read more" : "اقرأ المزيد")}
                </button>
              )}
            </section>

            {/* 5 — Location. Pinned only when the owner supplied real coordinates. */}
            <section aria-labelledby="property-location-heading" className="rounded-3xl border border-border-subtle bg-bg-surface p-6">
              <h2 id="property-location-heading" className="mb-4 text-xl font-bold text-ink-primary">
                {language === "fr" ? "Localisation" : language === "en" ? "Location" : "الموقع"}
              </h2>
              {exactCoords ? (
                <div className="space-y-3">
                  <PropertyLocationMap
                    coords={exactCoords}
                    label={language === "fr" ? `Localisation de ${title}` : language === "en" ? `Location of ${title}` : `موقع ${title}`}
                    missingTokenNotice={
                      language === "fr"
                        ? "La carte interactive n'est pas configurée sur cet environnement."
                        : language === "en"
                          ? "The interactive map is not configured in this environment."
                          : "الخريطة التفاعلية غير مهيأة في هذه البيئة."
                    }
                    openInMapsLabel={language === "fr" ? "Ouvrir dans Google Maps" : language === "en" ? "Open in Google Maps" : "افتح في خرائط جوجل"}
                    loadingLabel={language === "fr" ? "Chargement de la carte…" : language === "en" ? "Loading the map…" : "جارٍ تحميل الخريطة…"}
                    className="h-[280px] overflow-hidden rounded-2xl border border-border-subtle sm:h-[360px]"
                  />
                  <a
                    href={buildPropertyDirectionsUrl(exactCoords)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-accent-clay hover:underline"
                  >
                    <Navigation className="size-4" aria-hidden="true" />
                    {language === "fr" ? "Itinéraire" : language === "en" ? "Directions" : "الاتجاهات"}
                  </a>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-bg-muted p-5">
                  <p className="flex items-center gap-2 text-sm text-ink-secondary">
                    <MapPin className="size-4 text-accent-clay" aria-hidden="true" />
                    {language === "fr"
                      ? `Ce bien se situe à ${cityLabel(listing.city, language)}. Les coordonnées exactes n'ont pas été fournies.`
                      : language === "en"
                        ? `This property is in ${cityLabel(listing.city, language)}. Exact coordinates were not provided.`
                        : `يقع هذا العقار في ${cityLabel(listing.city, language)}. لم يتم توفير الإحداثيات الدقيقة.`}
                  </p>
                  <a
                    href={cityMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-accent-clay hover:underline"
                  >
                    <Navigation className="size-4" aria-hidden="true" />
                    {language === "fr" ? `Voir ${cityLabel(listing.city, language)}` : language === "en" ? `View ${cityLabel(listing.city, language)}` : `عرض ${listing.city}`}
                  </a>
                </div>
              )}
            </section>

            {/* Social proof, consolidated below the fold. */}
            {reviewListQuery.isSuccess && (
              <section aria-labelledby="property-reviews-heading" className="rounded-3xl border border-border-subtle bg-bg-surface p-6">
                <h2 id="property-reviews-heading" className="flex items-center gap-2 text-xl font-bold text-ink-primary">
                  <Star className="size-5 fill-accent-amber text-accent-amber" aria-hidden="true" />
                  {language === "fr" ? "Avis clients" : language === "en" ? "Customer reviews" : t("reviewsSectionTitle")}
                </h2>
                {propertyReviews.length > 0 ? (
                  <div className="mt-4 space-y-5">
                    <p className="flex items-center gap-2 text-sm text-accent-amber">
                      <Star className="size-4 fill-accent-amber" aria-hidden="true" />
                      <span className="font-bold">{summary.average.toFixed(1)}</span>
                      <span className="text-ink-secondary">({summary.count} {language === "fr" ? "avis" : language === "en" ? "reviews" : "مراجعات"})</span>
                    </p>
                    {listingQuery.data && canShowBreakdown(listingQuery.data.ratingBreakdown) && (
                      <RatingBreakdownBar scores={breakdownToScores(listingQuery.data.ratingBreakdown)} />
                    )}
                    <div className="space-y-4">
                      {propertyReviews.map((rev) => (
                        <div key={rev.id} className="space-y-2 rounded-2xl bg-bg-muted p-4">
                          <div className="flex items-center justify-between gap-3">
                            <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-primary">
                              {rev.userName || (language === "fr" ? "Utilisateur ALTUSplace" : language === "en" ? "ALTUSplace user" : t("reviewsAnonymousUser"))}
                              {rev.isVerified && (
                                /* The green wash carries the "verified" signal;
                                   the label itself is ink-primary because
                                   --accent-green is a recorded AA debt on light
                                   surfaces (3.26:1 here, floor is 4.5:1). */
                                <span className="inline-flex items-center gap-1 rounded-full bg-accent-green/10 px-2 py-0.5 text-[10px] font-bold text-ink-primary">
                                  <ShieldCheck className="size-3" aria-hidden="true" /> {t("reviewVerifiedBadge")}
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-xs text-ink-secondary">
                              {formatDate(rev.createdAt, language)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-accent-amber">
                            {Array.from({ length: rev.rating }).map((_, i) => (
                              <Star key={i} className="size-3.5 fill-current" aria-hidden="true" />
                            ))}
                          </div>
                          <p className="text-sm leading-relaxed text-ink-secondary">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 rounded-2xl bg-bg-muted p-4 text-center text-sm text-ink-secondary">{t("reviewsNewEmpty")}</p>
                )}
              </section>
            )}

            {listingId !== null && <CommentSection listingId={listingId} />}
          </div>

          {isMobile ? (
            <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border-subtle bg-bg-surface px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
              <div className="flex items-baseline gap-1.5">
                <span className="price-figure text-lg text-ink-primary">
                  {hasValidPrice(safePrice) ? formatPriceAmount(safePrice, language) : t("priceOnRequest")}
                </span>
                {hasValidPrice(safePrice) && (
                  <span className="text-xs font-medium text-ink-secondary">{unitLabel}</span>
                )}
              </div>
              {supportsMonthly && (
                <p className="mt-0.5 text-[11px] font-bold text-accent-clay">
                  {formatPriceAmount(monthlyPrice, language)} {t("madPerMonth")}
                </p>
              )}
              {rangeBlocked && (
                <p role="alert" className="mt-1 text-center text-[11px] font-bold text-destructive">
                  {language === "fr" ? "Période indisponible — déjà réservée." : language === "en" ? "Period unavailable — already booked." : "هذه الفترة محجوزة أو محجوبة — اختَر فترة أخرى."}
                </p>
              )}
              <div className="mt-2 flex gap-2">
                {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={trackWhatsAppContact}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-default px-2 text-xs font-bold text-ink-primary transition-colors hover:border-accent-clay hover:text-accent-clay"
                >
                  <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t("waContactAgency")}</span>
                </a>
                )}
                <Sheet>
                  <SheetTrigger asChild>
                    <Button className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent-clay px-3 text-sm font-bold text-[var(--primary-ink)] shadow-md transition-colors hover:bg-accent-clay-hover">
                      <ShieldCheck className="size-4" aria-hidden="true" />
                      {t("bookNow")}
                    </Button>
                  </SheetTrigger>
                  <SheetContent
                    side="bottom"
                    dir={direction}
                    className="max-h-[90vh] overflow-y-auto rounded-t-2xl px-4 pb-8 pt-4"
                  >
                    <SheetHeader className="mb-4">
                      <SheetTitle className="text-lg font-bold text-ink-primary">
                        {language === "fr" ? "Détails de la réservation" : language === "en" ? "Booking details" : "تفاصيل الحجز"}
                      </SheetTitle>
                    </SheetHeader>
                    {bookingPanel}
                    <MarketplaceDisclaimer />
                  </SheetContent>
                </Sheet>
              </div>
              {/* The phone bar is the only contact surface at 390: with no
                  destination it says why, instead of showing nothing. The drawer
                  above only exists while it is open, so this cannot live there. */}
              {contactNote && (
                <p className="mt-2 rounded-xl border border-dashed border-border-default px-3 py-2 text-center text-[11px] font-bold text-ink-secondary">
                  {contactNote}
                </p>
              )}
            </div>
          ) : (
            /* 6 — Sticky booking panel: price, dates and CTA stay reachable. */
          <aside className="lg:col-span-1">
            <div className="space-y-4 lg:sticky lg:top-28">
              <div className="rounded-3xl border border-border-subtle bg-bg-surface p-6 shadow-card">
                <p className="text-2xl font-bold text-ink-primary">
                  {hasValidPrice(safePrice) ? formatPriceAmount(safePrice, language) : t("priceOnRequest")}{" "}
                  {hasValidPrice(safePrice) && (
                    <span className="text-sm font-normal text-ink-secondary">{unitLabel}</span>
                  )}
                </p>
                {supportsMonthly && (
                  <p className="mt-1 text-sm font-bold text-accent-clay">
                    {language === "fr" ? "ou" : language === "en" ? "or" : "أو"} {formatPriceAmount(monthlyPrice, language)} {t("madPerMonth")}
                  </p>
                )}
              </div>

              {bookingPanel}

              <MarketplaceDisclaimer />
            </div>
          </aside>
          )}
        </div>
      </div>
    </div>
  );
}
