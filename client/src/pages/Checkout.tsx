import { useEffect, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { Button } from '@/components/ui/button';
import DateInputDMY from "@/components/ui/DateInputDMY";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DemoListingBadge } from '@/components/ui/DemoListingBadge';
import { Check, CheckCircle2, Loader2, Lock, MessageCircle, Plane, ShieldAlert, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { trpc } from '@/lib/trpc';
import { LoadingAnimation } from '@/components/LoadingAnimation';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLocaleForLanguage, useLanguage } from '@/contexts/LanguageContext';
import { isKycSatisfiedFor, KYC_STATUS_CONFIG, type KycStatus } from '@/lib/kyc';
import {
  ADDON_CATALOG,
  CAR_ADDON_IDS,
  calculateAddOnsTotal,
  calculateCheckoutTotal,
  calculateRentalDays,
  calculateRentalSubtotal,
  isAddOnId,
  PROPERTY_ADDON_IDS,
  type AddOnId,
} from '@/lib/pricing';
import { LISTINGS, PARTNERS } from '@/data/altusplace';
import { buildContactWhatsAppUrl } from '@/lib/whatsapp';
import { isPropertyCategory } from '@/lib/categories';
import { trackEvent } from '@/lib/analytics';
import { MarketplaceDisclaimer } from '@/components/MarketplaceDisclaimer';
import { useSEO } from '@/lib/seo';
import { BOOKING_TERMS_CONSENT_LABEL, BOOKING_TERMS_PATH, BOOKING_TERMS_VERSION, type BookingTermsLanguage } from '@shared/bookingTermsConsent';

/**
 * Terms + breakdown copy for checkout. Kept beside the numbers it explains so
 * the three locales move together, and so the wording can state plainly that
 * ALTUSplace takes no commission and never holds the renter's money.
 */
/**
 * The consent control. A plain checkbox on purpose: unchecked when the page
 * loads, blocking the submit until it is ticked, naming the terms and the
 * withdrawal right in the customer's own language.
 */
function TermsConsentField({
  accepted,
  onChange,
  language,
}: {
  accepted: boolean;
  onChange: (next: boolean) => void;
  language: BookingTermsLanguage;
}) {
  return (
    <label className="flex items-start gap-2.5 rounded-xl border border-amber-300/50 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900">
      <input
        type="checkbox"
        checked={accepted}
        onChange={(event) => onChange(event.target.checked)}
        required
        aria-required="true"
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer"
        data-testid="checkout-terms-consent"
      />
      <span>
        {BOOKING_TERMS_CONSENT_LABEL[language]}{' '}
        <a href={BOOKING_TERMS_PATH} target="_blank" rel="noreferrer" className="underline font-semibold">
          {BOOKING_TERMS_PATH}
        </a>
      </span>
    </label>
  );
}

const CHECKOUT_TERMS_COPY = {
  ar: {
    depositLabel: 'الضمان (كيتخلص عند الوكالة)',
    depositNote: 'مبلغ مسترد كيرجع ليك من بعد إرجاع السيارة فحالة ما كان حتى ضرر.',
    atAgencyLabel: 'المجموع اللي غادي تخلصو عند الوكالة',
    atAgencyNote: 'ALTUSplace ما كتاخدش فلوسك: الحجز كيتأكد مع الوكالة، والدفع والضمان كيتمو مباشرة معاها. المنصة مجانية للوكالات — 0 درهم، بلا كوميسيون وبلا اشتراك.',
    cancellationLabel: 'إلغاء الحجز',
    cancellationFlexible: 'إلغاء مجاني حتى 48 ساعة قبل الاستلام',
    cancellationModerate: 'إلغاء مجاني حتى 7 أيام قبل الاستلام',
    cancellationStrict: 'الحجز غير قابل للإلغاء من بعد التأكيد',
    confirmationInstant: 'تأكيد فوري — الحجز كيتأكد دغيا من بعد ما تصيفط',
    confirmationRequest: 'طلب حجز — الوكالة كتأكد الحجز قبل التسليم',
    instantConfirmed: (id: string) => `تم تأكيد الحجز فوراً (#${id}).`,
  },
  fr: {
    depositLabel: 'Caution (réglée à l’agence)',
    depositNote: 'Montant remboursable, restitué après le retour du véhicule si aucun dommage n’est constaté.',
    atAgencyLabel: 'Total à régler à l’agence',
    atAgencyNote: 'ALTUSplace n’encaisse pas votre argent : la réservation est confirmée avec l’agence, le paiement et la caution se règlent directement avec elle. La plateforme est gratuite pour les agences — 0 MAD, aucune commission, aucun abonnement.',
    cancellationLabel: 'Annulation',
    cancellationFlexible: 'Annulation gratuite jusqu’à 48 h avant la prise en charge',
    cancellationModerate: 'Annulation gratuite jusqu’à 7 jours avant la prise en charge',
    cancellationStrict: 'Non annulable après confirmation',
    confirmationInstant: 'Confirmation immédiate — la réservation est validée dès l’envoi',
    confirmationRequest: 'Demande de réservation — l’agence confirme avant la remise',
    instantConfirmed: (id: string) => `Réservation confirmée immédiatement (#${id}).`,
  },
  en: {
    depositLabel: 'Deposit (paid at the agency)',
    depositNote: 'Refundable, returned after the car comes back with no damage.',
    atAgencyLabel: 'Total to pay at the agency',
    atAgencyNote: 'ALTUSplace does not take your money: the booking is confirmed with the agency and both payment and deposit are settled directly with it. The platform is free for agencies — 0 MAD, no commission, no subscription.',
    cancellationLabel: 'Cancellation',
    cancellationFlexible: 'Free cancellation up to 48 hours before pickup',
    cancellationModerate: 'Free cancellation up to 7 days before pickup',
    cancellationStrict: 'Not cancellable once confirmed',
    confirmationInstant: 'Instant confirmation — the booking is confirmed as soon as you send it',
    confirmationRequest: 'Request to book — the agency confirms before handover',
    instantConfirmed: (id: string) => `Booking confirmed immediately (#${id}).`,
  },
} as const;

interface WhatsAppMessageCopy {
  greeting: string;
  pickup: string;
  returnDate: string;
  duration: string;
  addOn: string;
  residency: string;
  drivingLicense: string;
  identityDocument: string;
  attached: string;
  notAttached: string;
  total: string;
  reference: string;
  thanks: string;
  daySingular: string;
  dayPlural: string;
  monthSingular: string;
  monthPlural: string;
}

interface WhatsAppBookingDetails {
  entityTitle: string;
  entityLabel: string;
  startDate: string;
  endDate: string;
  isMonthly: boolean;
  days: number;
  months: number;
  totalMAD: number;
  addOns: AddOnId[];
  addOnLabels: Record<AddOnId, string>;
  residencyLabel: string;
  identityLabel: string;
  requireLicense: boolean;
  licenseName: string;
  identityName: string;
  bookingReference?: string;
  copy: WhatsAppMessageCopy;
  formatAmount: (amount: number) => string;
}

// Builds the pre-filled WhatsApp booking message with a polite greeting and a
// clean one-line-per-item layout so agencies can confirm the booking at a
// glance. Every label comes from the active locale, so FR/EN renters send a
// message the agency can read in their language too.
function buildWhatsAppBookingMessage(details: WhatsAppBookingDetails): string {
  const { copy, formatAmount } = details;
  const durationValue = details.isMonthly
    ? `${details.months} ${details.months === 1 ? copy.monthSingular : copy.monthPlural}`
    : `${details.days} ${details.days === 1 ? copy.daySingular : copy.dayPlural}`;
  const lines = [
    copy.greeting,
    '',
    `- ${details.entityLabel}: ${details.entityTitle}`,
    `- ${copy.pickup}: ${details.startDate}`,
    `- ${copy.returnDate}: ${details.endDate}`,
    `- ${copy.duration}: ${durationValue}`,
  ];
  details.addOns.forEach((id) => {
    const def = ADDON_CATALOG[id];
    const amount = def.perDay ? def.fee * (details.isMonthly ? details.months * 30 : details.days) : def.fee;
    lines.push(`- ${copy.addOn}: ${details.addOnLabels[id]} (${formatAmount(amount)})`);
  });
  lines.push(`- ${copy.residency}: ${details.residencyLabel}`);
  // The request reference is what the agency matches the message against. The
  // ID and licence are handed over in person, so neither the documents nor
  // their file names ever travel through WhatsApp.
  if (details.bookingReference) {
    lines.push(`- ${copy.reference}: ${details.bookingReference}`);
  }
  lines.push(`- ${copy.total}: ${formatAmount(details.totalMAD)}`);
  lines.push('');
  lines.push(copy.thanks);
  return lines.join('\n');
}

// Locale-aware money label: grouping and decimal separators follow the active
// language while the currency unit itself comes from the translation table.
function formatMoney(amount: number, locale: string, unit: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${new Intl.NumberFormat(locale).format(Math.round(safe))} ${unit}`;
}

// Guest (unauthenticated) visitors get an inquiry-only handoff: a short,
// localized message with no server-side booking record. Interpolation is done
// manually because t() has no placeholder engine.
function buildGuestInquiryMessage(template: string, title: string, startDate: string, endDate: string): string {
  return template
    .replace('{title}', title)
    .replace('{start}', startDate)
    .replace('{end}', endDate);
}

type ResidencyStatus = 'resident' | 'foreigner';

function DocumentUploadField({
  label,
  hint,
  file,
  onFileChange,
  t,
}: {
  label: string;
  hint: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-slate-600">{label}</p>
      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-3 animate-in fade-in duration-200" role="status">
          <div className="flex min-w-0 items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-emerald-700">{t('checkoutDocAttached')}</p>
              <p className="truncate text-sm font-semibold text-emerald-800" dir="ltr">{file.name}</p>
              <p className="text-[11px] text-emerald-700">{Math.max(1, Math.round(file.size / 1024))} KB — {t('checkoutDocReady')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onFileChange(null);
            }}
            className="shrink-0 rounded-lg border border-emerald-300 bg-white/60 px-3 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-transparent"
          >
            {t('checkoutDocRemove')}
          </button>
        </div>
      ) : (
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 p-4 text-sm font-medium text-slate-600 transition-all hover:border-amber-400 hover:bg-amber-50 active:scale-[0.99]">
          <Upload className="h-5 w-5 shrink-0 text-amber-600" />
          <span className="flex-1">{t('checkoutDocChoose')}</span>
          <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500">JPG / PNG / PDF</span>
          <input
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(event) => {
              const picked = event.target.files?.[0] ?? null;
              onFileChange(picked);
              event.currentTarget.value = '';
            }}
          />
        </label>
      )}
      <p className="text-[11px] text-ink-secondary">{hint}</p>
    </div>
  );
}

const DOC_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
type DocumentMimeType = (typeof DOC_MIME_TYPES)[number];

function isDocumentMimeType(value: string): value is DocumentMimeType {
  return (DOC_MIME_TYPES as readonly string[]).includes(value);
}

// The server stores the documents server-side (Forge/S3) exactly like KYC
// files, so the agency can review them before confirming the handover.
function readFileAsBase64(file: File, errorMessage: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? '').split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error ?? new Error(errorMessage));
    reader.readAsDataURL(file);
  });
}

export default function CheckoutPage() {
  const { t, language, direction } = useLanguage();
  const locale = getLocaleForLanguage(language);
  useSEO({
    title: t('checkoutSeoTitle'),
    description: t('checkoutSeoDescription'),
    path: "/checkout",
    robots: "noindex, follow",
  });
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);

  const rawListingId = searchParams.get('listingId') || '';
  const parsedListingId = Number(rawListingId);
  const startDateParam = searchParams.get('startDate') || '';
  const endDateParam = searchParams.get('endDate') || '';
  const periodParam = searchParams.get('period');
  const addOnsFromUrl = (searchParams.get('addOns') || '')
    .split(',')
    .map((id) => id.trim())
    .filter(isAddOnId);

  const [selectedAddOns, setSelectedAddOns] = useState<AddOnId[]>(addOnsFromUrl);
  const [residency, setResidency] = useState<ResidencyStatus>('resident');
  const [driverLicenseFile, setDriverLicenseFile] = useState<File | null>(null);
  const [identityFile, setIdentityFile] = useState<File | null>(null);
  const [flightNumber, setFlightNumber] = useState('');
  // Kept as two fields so the date reads dd/mm/yyyy: a native
  // <input type="datetime-local"> renders in the browser locale (mm/dd/yyyy
  // on an en-US browser) and cannot be reformatted.
  const [arrivalDate, setArrivalDate] = useState('');
  const [arrivalClock, setArrivalClock] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Set once the server has recorded the request. The WhatsApp handoff becomes
  // an explicit second step carrying the booking reference, instead of a tab
  // that opens by itself before the customer knows what was recorded.
  const [createdBooking, setCreatedBooking] = useState<{ id: number; whatsappUrl: string } | null>(null);
  const createBooking = trpc.bookings.create.useMutation();

  const { data: listing, isLoading, error } = trpc.listings.getById.useQuery(
    { id: parsedListingId },
    { enabled: !isNaN(parsedListingId) && parsedListingId > 0 }
  );

  // Static seed fallback so checkout works for demo listings (l1..l8) too.
  const staticListing = !listing ? LISTINGS.find((item) => item.id === rawListingId) : undefined;
  const resolvedListing = listing ?? staticListing;
  // The static seed catalogue is demo inventory too, so it wears the same
  // label a seeded row gets from the server.
  const isDemoListing = listing?.isDemo === true || Boolean(staticListing && !listing);
  const resTitle = resolvedListing?.title ?? rawListingId;
  const resPricePerDay = resolvedListing
    ? ('pricePerDay' in resolvedListing ? resolvedListing.pricePerDay : resolvedListing.pricePerUnit)
    : Number(searchParams.get('pricePerDay') ?? 0);

  // Monthly rentals are priced per month, never `daily × 30 × months`. The
  // property page passes the published monthly rate explicitly; the listing
  // payload is the fallback for direct links.
  const resMonthlyPrice = (() => {
    const fromListing = Number((resolvedListing as { pricePerMonth?: number | null } | undefined)?.pricePerMonth ?? 0);
    if (Number.isFinite(fromListing) && fromListing > 0) return fromListing;
    const fromUrl = Number(searchParams.get('pricePerMonth') ?? 0);
    return Number.isFinite(fromUrl) && fromUrl > 0 ? fromUrl : 0;
  })();

  // Monthly mode requires a real published monthly rate. If the listing (or
  // direct link) has no `pricePerMonth`, fall back to daily pricing rather than
  // labeling the daily rate as monthly.
  const isMonthlyBooking = periodParam === 'monthly' && resMonthlyPrice > 0;

  // WhatsApp recipient: the PUBLIC agency lines only — the public WhatsApp
  // number first, then the public agency phone, then the static demo partner
  // phone (and finally the platform concierge line) so a booking request is
  // never dropped. The owner's private booking-alert number (`whatsappPhone`)
  // is never part of a public listing payload (M-7), so it must not be read
  // here even as a fallback.
  const staticPartner = staticListing ? PARTNERS.find((partner) => partner.id === staticListing.providerId) : undefined;
  // A real listing never borrows the demo partner's number: if the agency has
  // no published line, the checkout says so instead of sending the request to
  // a number that does not belong to it.
  const agencyPhone = listing?.whatsappNumber ?? listing?.agencyPhone ?? (staticListing ? staticPartner?.phone : '') ?? '';
  const agencyName = listing?.agencyName ?? listing?.ownerName ?? staticPartner?.name ?? t('checkoutAgencyFallback');

  // Mohammed V (Nouaceur) is the Casablanca airport: offer flight pickup
  // details only for Casablanca car pickups so the agency can meet the arrivals.
  const pickupCity = (resolvedListing as { city?: string } | null)?.city?.trim() ?? '';
  const listingCategory = resolvedListing?.category ?? listing?.category ?? '';
  const isPropertyBooking = isPropertyCategory(listingCategory);
  const isAirportPickupMohammedV = !isPropertyBooking && pickupCity === 'الدار البيضاء';

  // Add-on catalogue is listing-type aware: property stays offer cleaning,
  // private parking and late check-in; car rentals keep insurance, a baby
  // seat, airport delivery and an extra driver — never both.
  const bookingAddOnIds: readonly AddOnId[] = isPropertyBooking ? PROPERTY_ADDON_IDS : CAR_ADDON_IDS;
  // Stale or mismatched URL add-ons (car ids carried into a property
  // checkout and vice-versa) are dropped before reaching preview, totals,
  // the WhatsApp message or the persisted booking.
  const activeAddOns = selectedAddOns.filter((id) => bookingAddOnIds.includes(id));

  const bookingStart = startDateParam || new Date().toISOString().slice(0, 10);
  const bookingEnd = endDateParam || new Date().toISOString().slice(0, 10);
  const days = calculateRentalDays(bookingStart, bookingEnd);
  const monthsFromUrl = Number(searchParams.get('months'));
  const months = isMonthlyBooking
    ? (Number.isFinite(monthsFromUrl) && monthsFromUrl > 0 ? Math.max(1, Math.round(monthsFromUrl)) : Math.max(1, Math.round(days / 30)))
    : 0;
  const chargeableDays = isMonthlyBooking ? months * 30 : days;
  const pricePerDay = resPricePerDay > 0 ? resPricePerDay : (listing?.pricePerDay || 0);
  const monthlyPrice = resMonthlyPrice;
  const dailyTotals = calculateCheckoutTotal(pricePerDay, days, activeAddOns);
  const monthlySubtotal = isMonthlyBooking
    ? calculateRentalSubtotal(monthlyPrice, months) || (monthlyPrice > 0 ? monthlyPrice * months : 0)
    : 0;
  const monthlyAddOnsTotal = isMonthlyBooking ? calculateAddOnsTotal(activeAddOns, chargeableDays) : 0;
  const totals = isMonthlyBooking
    ? { subtotal: monthlySubtotal, addOnsTotal: monthlyAddOnsTotal, total: monthlySubtotal + monthlyAddOnsTotal }
    : dailyTotals;
  const formatMAD = (amount: number) => formatMoney(amount, locale, t('madUnit'));
  const showTotalDisplay = formatMAD(totals.total);
  const termsCopy = CHECKOUT_TERMS_COPY[language] ?? CHECKOUT_TERMS_COPY.en;
  const listingTerms = listing as
    | { depositAmount?: number | null; cancellationPolicy?: string | null; confirmationMode?: string | null }
    | undefined;
  // The deposit is the agency's money, not the platform's: it is quoted here so
  // the total is unambiguous, and labelled as payable at the agency.
  const depositAmount = isPropertyBooking ? 0 : Math.max(0, Number(listingTerms?.depositAmount ?? 0));
  const cancellationKey = listingTerms?.cancellationPolicy === 'moderate' || listingTerms?.cancellationPolicy === 'strict'
    ? listingTerms.cancellationPolicy
    : 'flexible';
  const cancellationLabel = cancellationKey === 'strict'
    ? termsCopy.cancellationStrict
    : cancellationKey === 'moderate'
      ? termsCopy.cancellationModerate
      : termsCopy.cancellationFlexible;
  const instantConfirmation = listingTerms?.confirmationMode === 'instant';

  // Add-on names follow the active locale; the shared catalogue carries all
  // three labels so no surface falls back to Arabic for FR/EN renters.
  const addOnLabel = (id: AddOnId) => {
    const def = ADDON_CATALOG[id];
    return language === 'fr' ? def.labelFr : language === 'en' ? def.labelEn : def.labelAr;
  };
  const addOnLabels = (Object.keys(ADDON_CATALOG) as AddOnId[]).reduce((acc, id) => {
    acc[id] = addOnLabel(id);
    return acc;
  }, {} as Record<AddOnId, string>);

  const residencyOptions: { value: ResidencyStatus; label: string; sublabel: string }[] = [
    { value: 'resident', label: t('checkoutResidentOption'), sublabel: t('checkoutResidentDoc') },
    { value: 'foreigner', label: t('checkoutForeignerOption'), sublabel: t('checkoutForeignerDoc') },
  ];
  const residencyOption = residencyOptions.find((option) => option.value === residency) ?? residencyOptions[0];
  const identityLabel = residencyOption.sublabel;
  const identityShortLabel = residency === 'resident' ? t('checkoutCniShort') : t('checkoutPassportShort');
  const residencyLabel = residencyOption.label;
  const missingDocumentLabels: string[] = [];
  if (!isPropertyBooking && !driverLicenseFile) missingDocumentLabels.push(t('checkoutDrivingLicenseDoc'));
  if (!identityFile) missingDocumentLabels.push(identityLabel);
  const isFormValid = missingDocumentLabels.length === 0;
  const missingDocumentReason = (label: string) => {
    if (!isPropertyBooking && label === t('checkoutDrivingLicenseDoc')) return t('checkoutMissingDocsRequiredCar');
    return residency === 'resident'
      ? t('checkoutMissingDocsRequiredResident')
      : t('checkoutMissingDocsRequiredForeigner');
  };

  const bookingMessageDetails: WhatsAppBookingDetails = {
    entityTitle: resTitle,
    entityLabel: isPropertyBooking ? t('checkoutEntityProperty') : t('checkoutEntityCar'),
    startDate: bookingStart,
    endDate: bookingEnd,
    isMonthly: isMonthlyBooking,
    days,
    months,
    totalMAD: totals.total,
    addOns: activeAddOns,
    addOnLabels,
    residencyLabel,
    identityLabel: identityShortLabel,
    requireLicense: !isPropertyBooking,
    licenseName: driverLicenseFile?.name ?? '',
    identityName: identityFile?.name ?? '',
    copy: {
      greeting: t('checkoutWaGreeting'),
      pickup: t('checkoutWaPickup'),
      returnDate: t('checkoutWaReturn'),
      duration: t('checkoutWaDuration'),
      addOn: t('checkoutWaAddOn'),
      residency: t('checkoutWaResidency'),
      drivingLicense: t('checkoutWaDrivingLicense'),
      identityDocument: t('checkoutWaIdentityDocument'),
      attached: t('checkoutWaAttached'),
      notAttached: t('checkoutWaNotAttached'),
      total: t('checkoutWaTotal'),
      reference: t('checkoutWaReference'),
      thanks: t('checkoutWaThanks'),
      daySingular: t('checkoutWaDaySingular'),
      dayPlural: t('checkoutWaDayPlural'),
      monthSingular: t('checkoutWaMonthSingular'),
      monthPlural: t('checkoutWaMonthPlural'),
    },
    formatAmount: formatMAD,
  };
  const whatsappMessage = buildWhatsAppBookingMessage(bookingMessageDetails);
  const whatsappUrl = buildContactWhatsAppUrl(agencyPhone, whatsappMessage);

  // Guests send a lightweight inquiry (no documents, no booking record) in the
  // active locale, so the WhatsApp handoff still converts anonymous visitors.
  const guestInquiryMessage = buildGuestInquiryMessage(t('checkoutGuestInquiryMessage'), resTitle, bookingStart, bookingEnd);
  const guestWhatsappUrl = buildContactWhatsAppUrl(agencyPhone, guestInquiryMessage);

  // KYC gate — mirrors the server-side enforcement in bookings.create:
  // unverified/pending/rejected profiles cannot open the booking flow.
  const { isAuthenticated, loading: authLoading } = useAuth();
  const isGuest = !isAuthenticated;
  const kycStatusQuery = trpc.kyc.status.useQuery(undefined, { enabled: isAuthenticated });
  const kycVerified = !isAuthenticated
    || (kycStatusQuery.data
      ? isKycSatisfiedFor(kycStatusQuery.data.status as KycStatus, kycStatusQuery.data.approvedDocumentTypes, listing?.category ?? null)
      : false);
  const kycBlocked = isAuthenticated && kycStatusQuery.isSuccess && !kycVerified;
  const kycStatusLabel = kycStatusQuery.data
    ? KYC_STATUS_CONFIG[kycStatusQuery.data.status as KycStatus]?.label[language]
    : '';

  // Guests never need documents for the inquiry-only handoff; signed-in users
  // still must satisfy the full document requirement.
  // The customer's express acceptance of the terms. Unchecked by default, and
  // required: the server refuses a booking that arrives without it, because the
  // seven-day withdrawal right can only be waived by an agreement the customer
  // actually gives at the moment of booking.
  const [termsAccepted, setTermsAccepted] = useState(false);
  const canSubmit = (isGuest || isFormValid) && termsAccepted;

  // Auth gate — persisted bookings belong to a signed-in user. Guests with a
  // WhatsApp handoff available complete the flow as an inquiry (lead) instead
  // of bouncing to /login; only guests with no handoff destination are sent to
  // the native renter login with the exact checkout URL (path + query).
  useEffect(() => {
    if (authLoading || isLoading || !resolvedListing) return;
    if (!isAuthenticated && !guestWhatsappUrl) {
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      setLocation(`/login?next=${encodeURIComponent(currentUrl)}`);
    }
  }, [authLoading, isLoading, isAuthenticated, resolvedListing, guestWhatsappUrl, setLocation]);

  const toggleAddOn = (id: AddOnId) => {
    setSelectedAddOns((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      return [...prev, id];
    });
  };

  const handleWhatsAppConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const bookingDays = calcDays(startDateParam, endDateParam);
    if (!startDateParam || !endDateParam || bookingDays <= 0) {
      toast.error(t('checkoutDatesInvalid'));
      return;
    }
    // Guests submit an inquiry-only handoff, so documents are not required.
    if (!isGuest && !isFormValid) {
      toast.error(t('checkoutDocumentsRequired').replace(
        '{documents}',
        isPropertyBooking
          ? identityLabel
          : t('checkoutBothDocsRequired').replace('{identity}', identityLabel),
      ));
      return;
    }
    // No identity gate on the request itself: the customer sends the request
    // with the licence and the ID attached and completes verification in person
    // at the agency. KYC is still enforced by the server on the payment path.
    const handoffUrl = isGuest ? guestWhatsappUrl : whatsappUrl;
    // No published agency number: a guest has nothing to send the request to,
    // so they are routed to the account flow by the auth gate above. A
    // signed-in user still gets a persisted booking the agency can act on.
    if (!handoffUrl && isGuest) {
      toast.error(t('checkoutWhatsappUnavailable'));
      return;
    }

    const openWhatsApp = (notify = true) => {
      trackEvent("whatsapp_handoff", {
        listing_id: Number.isFinite(parsedListingId) ? parsedListingId : undefined,
        listing_type: isPropertyBooking ? "property" : "car",
        context: isGuest ? "checkout_guest" : "checkout",
      });
      // With no agency number there is nobody to open a chat with; the
      // persisted booking is the request, so stay on the site.
      if (handoffUrl) window.open(handoffUrl, '_blank');
      if (notify && handoffUrl) toast.success(t('bookingRequestSentWhatsapp'));
    };

    // Static demo listings and guests have no server-side booking record yet —
    // fall back to the WhatsApp handoff exactly as before.
    const canPersistBooking = isAuthenticated && !!listing && !isNaN(parsedListingId) && parsedListingId > 0;
    if (!canPersistBooking) {
      if (!handoffUrl) {
        toast.error(t('checkoutWhatsappUnavailable'));
        return;
      }
      openWhatsApp();
      return;
    }

    // Real platform listing: persist the booking and upload the mandatory
    // documents so the agency can review them before handover.
    const licenseFile = driverLicenseFile;
    const idFile = identityFile;
    if (!idFile || (!isPropertyBooking && !licenseFile)) return;
    if (!isDocumentMimeType(idFile.type) || (!isPropertyBooking && !isDocumentMimeType(licenseFile!.type))) {
      toast.error(t('checkoutUnsupportedFile'));
      return;
    }

    setIsSubmitting(true);
    try {
      const [licenseBase64, identityBase64] = await Promise.all([
        isPropertyBooking ? Promise.resolve('') : readFileAsBase64(licenseFile!, t('checkoutFileReadFailed')),
        readFileAsBase64(idFile, t('checkoutFileReadFailed')),
      ]);
      const result = await createBooking.mutateAsync({
        listingId: parsedListingId,
        startDate: bookingStart,
        endDate: bookingEnd,
        addOns: activeAddOns.length > 0 ? activeAddOns : undefined,
        residency,
        drivingLicense: isPropertyBooking
          ? undefined
          : {
              fileName: licenseFile!.name,
              mimeType: licenseFile!.type as DocumentMimeType,
              contentBase64: licenseBase64,
            },
        identityDocument: {
          fileName: idFile.name,
          mimeType: idFile.type,
          contentBase64: identityBase64,
        },
        flightNumber: isAirportPickupMohammedV ? (flightNumber.trim() || undefined) : undefined,
        arrivalTime: isAirportPickupMohammedV && arrivalDate ? `${arrivalDate}T${arrivalClock || '12:00'}` : undefined,
        // Long stays send the monthly period so the server prices the booking
        // from the published monthly rate instead of `daily × 30 × months`.
        period: isMonthlyBooking ? 'monthly' : undefined,
        months: isMonthlyBooking ? months : undefined,
        // The acceptance the customer just gave, with the version of the terms
        // they were shown and the language they read it in.
        termsConsent: { version: BOOKING_TERMS_VERSION, language: language as BookingTermsLanguage },
      });
      // Hand the booking off to WhatsApp as well, so the agency can coordinate
      // pickup and payment directly, then keep the persisted booking success
      // page as the source of truth.
      // The request is recorded. The WhatsApp handoff is now the customer's own
      // second step, and its message carries the booking reference so the agency
      // can match the message to the request in its dashboard.
      const referenceMessage = buildWhatsAppBookingMessage({
        ...bookingMessageDetails,
        bookingReference: `#${result.bookingId}`,
      });
      setCreatedBooking({
        id: result.bookingId,
        whatsappUrl: agencyPhone ? buildContactWhatsAppUrl(agencyPhone, referenceMessage) : '',
      });
      toast.success(
        result.status === 'Confirmed'
          ? termsCopy.instantConfirmed(String(result.bookingId))
          : t('bookingConfirmationPending').replace('{bookingId}', String(result.bookingId)),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : t('checkoutBookingFailed');
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <LoadingAnimation />;
  }

  if (error || (!listing && !staticListing) || (!isNaN(parsedListingId) && parsedListingId <= 0)) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-lg text-slate-600 mb-4">{t('checkoutLoadError')}</p>
        <Button onClick={() => setLocation('/')}>{t('checkoutBack')}</Button>
      </div>
    );
  }

  if (createdBooking) {
    return (
      <div dir={direction} className="max-w-3xl mx-auto p-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{t('checkoutRequestRecordedTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed">
              {t('checkoutRequestRecordedBody')
                .replace('{id}', String(createdBooking.id))
                .replace('{agency}', agencyName)}
            </p>
            {createdBooking.whatsappUrl ? (
              <Button
                type="button"
                size="lg"
                className="w-full bg-emerald-700 dark:bg-[#047857] text-white hover:bg-emerald-800 dark:hover:bg-[#065F46]"
                onClick={() => window.open(createdBooking.whatsappUrl, '_blank')}
              >
                <MessageCircle className="me-2 h-5 w-5" />
                {t('checkoutRequestSendWhatsapp')}
              </Button>
            ) : (
              <p className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-800 leading-relaxed">
                {t('checkoutAgencyPhoneMissing')}
              </p>
            )}
            <Button type="button" variant="outline" className="w-full" onClick={() => setLocation('/my-bookings')}>
              {t('checkoutRequestViewBookings')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
      <div dir={direction} className="max-w-5xl mx-auto space-y-5 sm:space-y-7 p-4">
        <form onSubmit={handleWhatsAppConfirm} className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">{t('checkoutBookingDetailsTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {resTitle}
                  {isDemoListing && <DemoListingBadge />}
                </p>
                <p className="text-sm text-slate-500">
                  {isMonthlyBooking
                    ? t('checkoutDurationMonths').replace('{months}', String(months)).replace('{price}', formatMAD(monthlyPrice))
                    : t('checkoutDurationDays').replace('{days}', String(days)).replace('{price}', formatMAD(pricePerDay))}
                </p>
              </CardContent>
            </Card>

            {isAirportPickupMohammedV && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl flex items-center gap-2">
                    <Plane className="w-5 h-5 text-sky-600" />
                    {t('checkoutAirportTitle')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {t('checkoutAirportDescription').replace('{agency}', agencyName)}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="flight-number" className="text-sm font-bold text-slate-600">{t('checkoutFlightNumberLabel')}</label>
                      <input
                        id="flight-number"
                        dir="ltr"
                        type="text"
                        maxLength={24}
                        placeholder={t('checkoutFlightNumberPlaceholder')}
                        value={flightNumber}
                        onChange={(e) => setFlightNumber(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-start placeholder:text-start"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="arrival-time" className="text-sm font-bold text-slate-600">{t('checkoutArrivalTimeLabel')}</label>
                      <div className="flex gap-2">
                        <DateInputDMY
                          id="arrival-time"
                          ariaLabel={t('checkoutArrivalTimeLabel')}
                          value={arrivalDate}
                          onChange={setArrivalDate}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                        />
                        <input
                          type="time"
                          aria-label={t('checkoutArrivalTimeLabel')}
                          value={arrivalClock}
                          onChange={(e) => setArrivalClock(e.target.value)}
                          className="w-32 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  {t('checkoutAddOnsTitle')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {bookingAddOnIds.map((id) => {
                  const def = ADDON_CATALOG[id];
                  const selected = selectedAddOns.includes(id);
                  const addOnPrice = def.perDay ? def.fee * chargeableDays : def.fee;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleAddOn(id)}
                      className={`w-full flex items-center gap-3 p-4 rounded-xl border-2 text-start transition-all ${
                        selected
                          ? 'border-amber-500 bg-amber-50 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                        selected ? 'border-amber-500 bg-amber-500' : 'border-slate-300'
                      }`}>
                        {selected && <Check className="w-4 h-4 text-white" />}
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold">{addOnLabel(id)}</p>
                        <p className="text-xs text-slate-500">
                          {def.perDay
                            ? t('checkoutAddOnPerDay')
                                .replace('{price}', formatMAD(def.fee))
                                .replace('{total}', formatMAD(def.fee * chargeableDays))
                            : t('checkoutAddOnOnce').replace('{price}', formatMAD(def.fee))}
                        </p>
                      </div>
                      <span className="font-bold text-slate-700">{formatMAD(addOnPrice)}</span>
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            {!isGuest && (
            <Card>
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-500" />
                  {t('checkoutDocumentsTitle')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-600">{t('checkoutResidencyLabel')}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {residencyOptions.map((option) => {
                      const selected = residency === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setResidency(option.value)}
                          className={`min-h-14 p-3 rounded-2xl border-2 text-sm transition-all active:scale-[0.98] ${
                            selected
                              ? 'border-amber-500 bg-amber-50 shadow-sm'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <span className="block font-bold">{option.label}</span>
                          <span className="block text-[11px] text-slate-500">{option.sublabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!isPropertyBooking && (
                  <DocumentUploadField
                    label={t('checkoutDrivingLicenseDoc')}
                    hint={t('checkoutDrivingLicenseHint')}
                    file={driverLicenseFile}
                    onFileChange={setDriverLicenseFile}
                    t={t}
                  />
                )}

                <DocumentUploadField
                  label={identityLabel}
                  hint={residency === 'resident' ? t('checkoutResidentDocHint') : t('checkoutForeignerDocHint')}
                  file={identityFile}
                  onFileChange={setIdentityFile}
                  t={t}
                />

                <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3 text-[11px] text-sky-800 leading-relaxed" role="note">
                  <Lock className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
                  <p>
                    {t(isPropertyBooking ? 'checkoutPrivacyProperty' : 'checkoutPrivacyCar').replace('{agency}', agencyName)}
                  </p>
                </div>

                {!isFormValid && (
                  <div className="rounded-xl border border-amber-300/40 bg-amber-50 p-3 text-xs text-amber-700 leading-relaxed" role="alert">
                    <p className="flex items-center gap-1.5 font-bold">
                      <ShieldAlert className="h-4 w-4" />
                      {t('checkoutMissingDocsPrefix').replace('{documents}', missingDocumentLabels.join(t('checkoutListSeparator')))}
                    </p>
                    <ul className="mt-1 list-disc pe-4 space-y-0.5">
                      {missingDocumentLabels.map((label) => (
                        <li key={label}>
                          {label} — {missingDocumentReason(label)}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1">{t('checkoutMissingDocsGate')}</p>
                  </div>
                )}
              </CardContent>
            </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-emerald-700" />
                  {t('checkoutConfirmViaWhatsapp')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  {t('checkoutWhatsappIntro').replace('{agency}', agencyName)}
                </p>
                <div
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line"
                  dir={direction}
                >
                  {isGuest ? guestInquiryMessage : whatsappMessage}
                </div>
                {isGuest && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3 text-[11px] text-sky-800 leading-relaxed" role="note">
                    <MessageCircle className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
                    <p>{t('checkoutGuestNote')}</p>
                  </div>
                )}
                <TermsConsentField accepted={termsAccepted} onChange={setTermsAccepted} language={language as BookingTermsLanguage} />
                <Button
                  type="submit"
                  size="lg"
                  disabled={!canSubmit || isSubmitting}
                  className="w-full bg-emerald-700 dark:bg-[#047857] text-white hover:bg-emerald-800 dark:hover:bg-[#065F46] disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:opacity-100 disabled:hover:bg-slate-300"
                >
                  {isSubmitting ? <Loader2 className="me-2 h-5 w-5 animate-spin" /> : <MessageCircle className="me-2 h-5 w-5" />}
                  {isSubmitting ? t('checkoutSubmitting') : t('checkoutConfirmViaWhatsapp')}
                </Button>
                {!isGuest && (!isFormValid ? (
                  <div className="rounded-lg border border-amber-300/40 bg-amber-50 p-2.5 text-[11px] text-amber-700 leading-relaxed" role="alert">
                    <p className="font-bold flex items-center gap-1">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {t('checkoutAttachPrefix').replace('{documents}', missingDocumentLabels.join(t('checkoutListSeparator')))}
                    </p>
                    <p className="mt-1">
                      {t('checkoutAttachGateBody')
                        .replace('{entity}', isPropertyBooking ? t('checkoutEntityProperty') : t('checkoutEntityCar'))
                        .replace('{documents}', missingDocumentLabels.join(t('checkoutListJoin')))}
                    </p>
                  </div>
                ) : (
                  <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-700 leading-relaxed">
                    {t('checkoutDocsReady').replace('{agency}', agencyName)}
                  </p>
                ))}
                {!agencyPhone && (
                  <p className="text-[11px] text-ink-secondary">
                    {t('checkoutAgencyPhoneMissing')}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <Card className="md:sticky md:top-6">
              <CardHeader>
                <CardTitle className="text-lg">{t('checkoutOrderSummary')}</CardTitle>
                <p className="text-[11px] font-normal text-ink-secondary -mt-1">{t('checkoutSummaryTransparent')}</p>
              </CardHeader>
              <div className="px-6 pb-4"><MarketplaceDisclaimer /></div>
              <CardContent className="space-y-4 text-sm">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>
                      {isMonthlyBooking
                        ? t('checkoutSubtotalMonths').replace('{months}', String(months))
                        : t('checkoutSubtotalDays').replace('{days}', String(days))}
                    </span>
                    <span>{formatMAD(totals.subtotal)}</span>
                  </div>
                  {activeAddOns.map((id) => {
                    const def = ADDON_CATALOG[id];
                    const amount = def.perDay ? def.fee * chargeableDays : def.fee;
                    return (
                      <div key={id} className="flex justify-between text-slate-500">
                        <span>{addOnLabel(id)}</span>
                        <span>+{formatMAD(amount)}</span>
                      </div>
                    );
                  })}
                  <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-base">
                    <span>{t('checkoutTotal')}</span>
                    <span>{showTotalDisplay}</span>
                  </div>
                  {depositAmount > 0 && (
                    <>
                      <div className="flex justify-between text-slate-600">
                        <span>{termsCopy.depositLabel}</span>
                        <span>{formatMAD(depositAmount)}</span>
                      </div>
                      <div className="flex justify-between border-t border-dashed border-slate-300 pt-2 font-bold text-sm">
                        <span>{termsCopy.atAgencyLabel}</span>
                        <span>{formatMAD(totals.total + depositAmount)}</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-ink-secondary">{termsCopy.depositNote}</p>
                    </>
                  )}
                </div>
                {/* What the customer is committing to, in the same card as the
                    total: how the booking confirms, what cancelling costs and
                    who actually receives the money. */}
                <div className="space-y-1.5 rounded-lg border border-border-subtle bg-bg-muted p-3 text-[11px] leading-relaxed text-ink-secondary">
                  <p className="font-bold text-ink-primary">
                    {instantConfirmation ? termsCopy.confirmationInstant : termsCopy.confirmationRequest}
                  </p>
                  <p>
                    <span className="font-bold">{termsCopy.cancellationLabel}:</span> {cancellationLabel}
                  </p>
                  <p>{termsCopy.atAgencyNote}</p>
                </div>
                {activeAddOns.length > 0 && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-[11px] text-emerald-700">
                    <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" />{t(isPropertyBooking ? 'checkoutIncludedProperty' : 'checkoutIncludedCar')}</span>
                  </div>
                )}
                {kycBlocked ? (
                  <p className="rounded-lg border border-border-subtle bg-bg-muted p-2.5 text-[11px] leading-relaxed text-ink-secondary">
                    {t('checkoutKycNoteAtHandover')}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {!isGuest && (!isFormValid ? (
                      <div className="rounded-lg border border-amber-300/40 bg-amber-50 p-2.5 text-[11px] text-amber-700 leading-relaxed" role="alert">
                        <p className="font-bold flex items-center gap-1">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          {t('checkoutAttachAfterPrefix').replace('{documents}', missingDocumentLabels.join(t('checkoutListSeparator')))}
                        </p>
                        <p className="mt-0.5">
                          {t('checkoutAttachGateBodyShort')
                            .replace('{entity}', isPropertyBooking ? t('checkoutEntityProperty') : t('checkoutEntityCar'))
                            .replace('{documents}', missingDocumentLabels.join(t('checkoutListJoin')))}
                        </p>
                      </div>
                    ) : (
                      <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-700 leading-relaxed">
                        {t('checkoutDocsReadyShort')}
                      </p>
                    ))}
                    <TermsConsentField accepted={termsAccepted} onChange={setTermsAccepted} language={language as BookingTermsLanguage} />
                    <Button type="submit" size="lg" disabled={!canSubmit || isSubmitting} className="w-full bg-emerald-700 dark:bg-[#047857] text-white hover:bg-emerald-800 dark:hover:bg-[#065F46] disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:opacity-100 disabled:hover:bg-slate-300">
                      {isSubmitting ? <Loader2 className="me-2 h-5 w-5 animate-spin" /> : <MessageCircle className="me-2 h-5 w-5" />}
                      {isSubmitting ? t('checkoutSubmitting') : isGuest ? t('checkoutConfirmViaWhatsappWithTotal').replace('{total}', showTotalDisplay) : t('checkoutConfirmRequest')}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </form>
      </div>
    </>
  );
}

function calcDays(startDate: string, endDate: string): number {
  return calculateRentalDays(startDate, endDate);
}
