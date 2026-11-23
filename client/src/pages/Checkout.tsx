import { useEffect, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Check, CheckCircle2, Loader2, Lock, MessageCircle, Plane, ShieldAlert, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { trpc } from '@/lib/trpc';
import { LoadingAnimation } from '@/components/LoadingAnimation';
import { useAuth } from '@/_core/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { isKycSatisfiedFor, KYC_STATUS_CONFIG, type KycStatus } from '@/lib/kyc';
import {
  ADDON_CATALOG,
  CAR_ADDON_IDS,
  calculateCheckoutTotal,
  calculateRentalDays,
  isAddOnId,
  PROPERTY_ADDON_IDS,
  type AddOnId,
} from '@/lib/pricing';
import { LISTINGS, PARTNERS } from '@/data/altusplace';
import { buildContactWhatsAppUrl } from '@/lib/whatsapp';
import { isPropertyCategory } from '@/lib/categories';
import { trackEvent } from '@/lib/analytics';
import { MarketplaceDisclaimer } from '@/components/MarketplaceDisclaimer';

function formatMAD(amount: number): string {
  return `${new Intl.NumberFormat('fr-MA').format(amount)} درهم`;
}

interface WhatsAppBookingDetails {
  entityTitle: string;
  entityLabel: string;
  startDate: string;
  endDate: string;
  days: number;
  totalMAD: number;
  addOns: AddOnId[];
  residencyLabel: string;
  identityLabel: string;
  requireLicense: boolean;
  licenseName: string;
  identityName: string;
}

// Builds the pre-filled WhatsApp booking message with a polite greeting and a
// clean one-line-per-item layout so agencies can confirm the booking at a glance.
function buildWhatsAppBookingMessage(details: WhatsAppBookingDetails): string {
  const lines = [
    'السلام عليكم، أرغب في تأكيد حجز عبر منصة ALTUSplace، وإليكم تفاصيل الحجز:',
    '',
    `- ${details.entityLabel}: ${details.entityTitle}`,
    `- تاريخ الاستلام: ${details.startDate}`,
    `- تاريخ الإرجاع: ${details.endDate}`,
    `- المدة: ${details.days} ${details.days === 1 ? 'يوم' : 'أيام'}`,
  ];
  details.addOns.forEach((id) => {
    const def = ADDON_CATALOG[id];
    const amount = def.perDay ? def.fee * details.days : def.fee;
    lines.push(`- إضافة: ${def.labelAr} (${formatMAD(amount)})`);
  });
  lines.push(`- حالة الإقامة: ${details.residencyLabel}`);
  if (details.requireLicense) {
    lines.push(`- رخصة السياقة (البيرمي): ${details.licenseName ? `${details.licenseName} — مرفقة` : 'غير مرفقة'} للفحص المسبق من الوكالة`);
  }
  lines.push(`- وثيقة الهوية (${details.identityLabel}): ${details.identityName ? `${details.identityName} — مرفقة` : 'غير مرفقة'} للفحص المسبق من الوكالة`);
  lines.push(`- الإجمالي: ${formatMAD(details.totalMAD)}`);
  lines.push('');
  lines.push('شكراً لكم، بانتظار تأكيدكم. مع تحياتي.');
  return lines.join('\n');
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

const RESIDENCY_OPTIONS: { value: ResidencyStatus; label: string; sublabel: string }[] = [
  { value: 'resident', label: 'مقيم بالمغرب', sublabel: 'بطاقة التعريف الوطنية (CIN)' },
  { value: 'foreigner', label: 'أجنبي', sublabel: 'جواز السفر (Passport)' },
];

function DocumentUploadField({
  label,
  hint,
  file,
  onFileChange,
}: {
  label: string;
  hint: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-slate-600">{label}</p>
      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-3 animate-in fade-in duration-200" role="status">
          <div className="flex min-w-0 items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-emerald-700">تم إرفاقه بنجاح</p>
              <p className="truncate text-sm font-semibold text-emerald-800" dir="ltr">{file.name}</p>
              <p className="text-[11px] text-emerald-700">{Math.max(1, Math.round(file.size / 1024))} KB — جاهز للفحص المسبق من الوكالة</p>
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
            إزالة
          </button>
        </div>
      ) : (
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 p-4 text-sm font-medium text-slate-600 transition-all hover:border-amber-400 hover:bg-amber-50 active:scale-[0.99]">
          <Upload className="h-5 w-5 shrink-0 text-amber-600" />
          <span className="flex-1">اضغط هنا لاختيار الملف</span>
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
function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? '').split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error ?? new Error('تعذر قراءة الملف.'));
    reader.readAsDataURL(file);
  });
}

import { useSEO } from "@/lib/seo";

export default function CheckoutPage() {
  useSEO({ title: "إتمام الحجز والدفع | ALTUSplace", description: "خطوة الدفع الآمنة عبر CMI لإكمال حجزك على ALTUSplace.", path: "/checkout", robots: "noindex, follow" });
  const { t, language } = useLanguage();
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);

  const rawListingId = searchParams.get('listingId') || '';
  const parsedListingId = Number(rawListingId);
  const startDateParam = searchParams.get('startDate') || '';
  const endDateParam = searchParams.get('endDate') || '';
  const addOnsFromUrl = (searchParams.get('addOns') || '')
    .split(',')
    .map((id) => id.trim())
    .filter(isAddOnId);

  const [selectedAddOns, setSelectedAddOns] = useState<AddOnId[]>(addOnsFromUrl);
  const [residency, setResidency] = useState<ResidencyStatus>('resident');
  const [driverLicenseFile, setDriverLicenseFile] = useState<File | null>(null);
  const [identityFile, setIdentityFile] = useState<File | null>(null);
  const [flightNumber, setFlightNumber] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const createBooking = trpc.bookings.create.useMutation();

  const { data: listing, isLoading, error } = trpc.listings.getById.useQuery(
    { id: parsedListingId },
    { enabled: !isNaN(parsedListingId) && parsedListingId > 0 }
  );

  // Static seed fallback so checkout works for demo listings (l1..l8) too.
  const staticListing = !listing ? LISTINGS.find((item) => item.id === rawListingId) : undefined;
  const resolvedListing = listing ?? staticListing;
  const resTitle = resolvedListing?.title ?? rawListingId;
  const resPricePerDay = resolvedListing
    ? ('pricePerDay' in resolvedListing ? resolvedListing.pricePerDay : resolvedListing.pricePerUnit)
    : Number(searchParams.get('pricePerDay') ?? 0);

  // WhatsApp recipient: the PUBLIC agency lines only — the public WhatsApp
  // number first, then the public agency phone, then the static demo partner
  // phone (and finally the platform concierge line) so a booking request is
  // never dropped. The owner's private booking-alert number (`whatsappPhone`)
  // is never part of a public listing payload (M-7), so it must not be read
  // here even as a fallback.
  const staticPartner = staticListing ? PARTNERS.find((partner) => partner.id === staticListing.providerId) : undefined;
  const agencyPhone = listing?.whatsappNumber ?? listing?.agencyPhone ?? staticPartner?.phone ?? '';
  const agencyName = listing?.agencyName ?? listing?.ownerName ?? staticPartner?.name ?? 'الوكالة المؤجِرة';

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
  const pricePerDay = resPricePerDay > 0 ? resPricePerDay : (listing?.pricePerDay || 0);
  const totals = calculateCheckoutTotal(pricePerDay, days, activeAddOns);
  const showTotalDisplay = formatMAD(totals.total);

  const residencyOption = RESIDENCY_OPTIONS.find((option) => option.value === residency) ?? RESIDENCY_OPTIONS[0];
  const identityLabel = residencyOption.sublabel;
  const identityShortLabel = residency === 'resident' ? 'البطاقة الوطنية CIN' : 'جواز السفر';
  const residencyLabel = residency === 'resident' ? 'مقيم بالمغرب' : 'أجنبي';
  const missingDocumentLabels: string[] = [];
  if (!isPropertyBooking && !driverLicenseFile) missingDocumentLabels.push('رخصة السياقة (البيرمي)');
  if (!identityFile) missingDocumentLabels.push(identityLabel);
  const isFormValid = missingDocumentLabels.length === 0;

  const whatsappMessage = buildWhatsAppBookingMessage({
    entityTitle: resTitle,
    entityLabel: isPropertyBooking ? 'العقار' : 'السيارة',
    startDate: bookingStart,
    endDate: bookingEnd,
    days,
    totalMAD: totals.total,
    addOns: activeAddOns,
    residencyLabel,
    identityLabel: identityShortLabel,
    requireLicense: !isPropertyBooking,
    licenseName: driverLicenseFile?.name ?? '',
    identityName: identityFile?.name ?? '',
  });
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
    ? KYC_STATUS_CONFIG[kycStatusQuery.data.status as KycStatus]?.label.ar
    : '';

  // Guests never need documents for the inquiry-only handoff; signed-in users
  // still must satisfy the full document requirement.
  const canSubmit = isGuest || isFormValid;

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
      alert(t('checkoutDocumentsRequired').replace(
        '{documents}',
        isPropertyBooking ? identityLabel : `رخصة السياقة (البيرمي) و${identityLabel}`,
      ));
      return;
    }
    if (isAuthenticated && !kycVerified) {
      toast.error(t('checkoutKycRequired'));
      setLocation('/kyc');
      return;
    }
    const handoffUrl = isGuest ? guestWhatsappUrl : whatsappUrl;
    if (!handoffUrl) {
      toast.error(t('checkoutWhatsappUnavailable'));
      return;
    }

    const openWhatsApp = () => {
      trackEvent("whatsapp_handoff", {
        listing_id: Number.isFinite(parsedListingId) ? parsedListingId : undefined,
        listing_type: isPropertyBooking ? "property" : "car",
        context: isGuest ? "checkout_guest" : "checkout",
      });
      window.open(handoffUrl, '_blank');
      toast.success(t('bookingRequestSentWhatsapp'));
    };

    // Static demo listings and guests have no server-side booking record yet —
    // fall back to the WhatsApp handoff exactly as before.
    const canPersistBooking = isAuthenticated && !!listing && !isNaN(parsedListingId) && parsedListingId > 0;
    if (!canPersistBooking) {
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
        isPropertyBooking ? Promise.resolve('') : readFileAsBase64(licenseFile!),
        readFileAsBase64(idFile),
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
          arrivalTime: isAirportPickupMohammedV ? (arrivalTime || undefined) : undefined,
        });
      toast.success(t('bookingConfirmationPending').replace('{bookingId}', String(result.bookingId)));
      setLocation(`/success?bookingId=${result.bookingId}`);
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
        <p className="text-lg text-slate-600 mb-4">تعذر تحميل العروض حالياً. يرجى المحاولة مرة أخرى بعد قليل.</p>
        <Button onClick={() => setLocation('/')}>الرجوع</Button>
      </div>
    );
  }

  return (
    <>
      <div className="max-w-5xl mx-auto space-y-5 sm:space-y-7 p-4">
        <form onSubmit={handleWhatsAppConfirm} className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">تفاصيل الحجز</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="font-semibold">{resTitle}</p>
                <p className="text-sm text-slate-500">المدة: {days} أيام × {formatMAD(pricePerDay)} / يوم</p>
              </CardContent>
            </Card>

            {isAirportPickupMohammedV && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl flex items-center gap-2">
                    <Plane className="w-5 h-5 text-sky-600" />
                    استلام من مطار محمد الخامس (النواصر)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    سيسلّمك ممثل {agencyName} عند بوابة الوصول بعد هبوط رحلتك. المرجو إدخال رقم الرحلة ووقت الوصول
                    ليتمكنوا من الانتظار في الموعد المحدد.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="flight-number" className="text-sm font-bold text-slate-600">رقم الرحلة</label>
                      <input
                        id="flight-number"
                        dir="ltr"
                        type="text"
                        maxLength={24}
                        placeholder="مثال: AT752"
                        value={flightNumber}
                        onChange={(e) => setFlightNumber(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-start placeholder:text-start"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="arrival-time" className="text-sm font-bold text-slate-600">وقت الوصول</label>
                      <input
                        id="arrival-time"
                        type="datetime-local"
                        value={arrivalTime}
                        onChange={(e) => setArrivalTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  إضافات اختيارية لتجربة أعلى
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {bookingAddOnIds.map((id) => {
                  const def = ADDON_CATALOG[id];
                  const selected = selectedAddOns.includes(id);
                  const addOnPrice = def.perDay ? def.fee * days : def.fee;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleAddOn(id)}
                      className={`w-full flex items-center gap-3 p-4 rounded-xl border-2 text-end transition-all ${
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
                        <p className="font-semibold">{def.labelAr}</p>
                        <p className="text-xs text-slate-500">
                          {def.perDay ? `${formatMAD(def.fee)} / يوم (${formatMAD(def.fee * days)})` : `${formatMAD(def.fee)} (مرة واحدة)`}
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
                  التحقق الإلزامي من الوثائق
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-600">حالة الإقامة</p>
                  <div className="grid grid-cols-2 gap-2">
                    {RESIDENCY_OPTIONS.map((option) => {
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
                    label="رخصة السياقة (البيرمي)"
                    hint="مطلوبة لحجوزات السيارات — صورة واضحة أو PDF"
                    file={driverLicenseFile}
                    onFileChange={setDriverLicenseFile}
                  />
                )}

                <DocumentUploadField
                  label={identityLabel}
                  hint={residency === 'resident' ? 'مطلوبة للمقيمين — بطاقة التعريف الوطنية' : 'مطلوب للأجانب — جواز السفر'}
                  file={identityFile}
                  onFileChange={setIdentityFile}
                />

                <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3 text-[11px] text-sky-800 leading-relaxed" role="note">
                  <Lock className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
                  <p>
                    {isPropertyBooking
                      ? `وثيقة الهوية محمية ومشفّرة، ولا تُستخدم إلا لأغراض التحقق من الحجز لدى ${agencyName} — ولا نشارك بياناتك مع أي طرف ثالث.`
                      : `وثائقك (البيرمي ووثيقة الهوية) محمية ومشفّرة، ولا تُستخدم إلا لأغراض التحقق من الحجز لدى ${agencyName} — ولا نشارك بياناتك مع أي طرف ثالث.`}
                  </p>
                </div>

                {!isFormValid && (
                  <div className="rounded-xl border border-amber-300/40 bg-amber-50 p-3 text-xs text-amber-700 leading-relaxed" role="alert">
                    <p className="flex items-center gap-1.5 font-bold">
                      <ShieldAlert className="h-4 w-4" />
                      لم تُرفق بعد: {missingDocumentLabels.join('، ')}
                    </p>
                    <ul className="mt-1 list-disc pe-4 space-y-0.5">
                      {missingDocumentLabels.map((label) => (
                        <li key={label}>
                          {label} — {!isPropertyBooking && label === 'رخصة السياقة (البيرمي)' ? 'مطلوبة لحجوزات السيارات' : residency === 'resident' ? 'مطلوبة للمقيمين' : 'مطلوب للأجانب'}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1">لن يُفتح زر تأكيد الحجز عبر الواتساب إلا بعد إرفاق كامل الوثائق المطلوبة.</p>
                  </div>
                )}
              </CardContent>
            </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-emerald-700" />
                  تأكيد الحجز عبر الواتساب
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  لا حاجة إلى بطاقة دفع. سيتم فتح محادثة واتساب مع {agencyName} ورسالة جاهزة تحوي تفاصيل حجزك —
                  راجعها ثم أرسلها لتأكيد الحجز مباشرة.
                </p>
                <div
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line"
                  dir={isGuest && language !== 'ar' ? 'ltr' : 'rtl'}
                >
                  {isGuest ? guestInquiryMessage : whatsappMessage}
                </div>
                {isGuest && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3 text-[11px] text-sky-800 leading-relaxed" role="note">
                    <MessageCircle className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
                    <p>{t('checkoutGuestNote')}</p>
                  </div>
                )}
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
                      يرجى إرفاق: {missingDocumentLabels.join('، ')}
                    </p>
                    <p className="mt-1">
                      لتأكيد الحجز الفوري مع الوكالة وضمان توفر {isPropertyBooking ? 'العقار' : 'السيارة'}، يرجى إرفاق الوثائق المطلوبة في قسم «التحقق الإلزامي من الوثائق» أعلاه — وسيُفعَّل الزر تلقائياً عند اكتمالها.
                    </p>
                  </div>
                ) : (
                  <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-700 leading-relaxed">
                    وثائقك مكتملة — وستؤكد رسالة الحجز إرفاقها للفحص المسبق من {agencyName} لضمان سرعة التأكيد.
                  </p>
                ))}
                {!agencyPhone && (
                  <p className="text-[11px] text-ink-secondary">
                    لم تشارك الوكالة رقم واتساب بعد؛ ستُوجَّه رسالتك إلى خط دعم ALTUSplace الذي ينسّق معها.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <Card className="md:sticky md:top-6">
              <CardHeader>
                <CardTitle className="text-lg">ملخص الطلب</CardTitle>
                <p className="text-[11px] font-normal text-ink-secondary -mt-1">ملخص الفاتورة الشفافة — بدون رسوم خفية</p>
              </CardHeader>
              <div className="px-6 pb-4"><MarketplaceDisclaimer /></div>
              <CardContent className="space-y-4 text-sm">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>قيمة الاشتراك ({days} أيام)</span>
                    <span>{formatMAD(totals.subtotal)}</span>
                  </div>
                  {activeAddOns.map((id) => {
                    const def = ADDON_CATALOG[id];
                    const amount = def.perDay ? def.fee * days : def.fee;
                    return (
                      <div key={id} className="flex justify-between text-slate-500">
                        <span>{def.labelAr}</span>
                        <span>+{formatMAD(amount)}</span>
                      </div>
                    );
                  })}
                  <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-base">
                    <span>المجموع</span>
                    <span>{showTotalDisplay}</span>
                  </div>
                </div>
                {activeAddOns.length > 0 && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-[11px] text-emerald-700">
                    <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" />{isPropertyBooking ? 'الخدمات المختارة مشمولة في ملخص الحجز النهائي' : 'تأمين وحماية مشمولة في الإضافات المختارة'}</span>
                  </div>
                )}
                {kycBlocked ? (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-700" role="alert">
                    <p className="flex items-center gap-1.5 font-bold">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {`التحقق من الهوية مطلوب (${kycStatusLabel})`}
                    </p>
                    <p className="mt-1">لا يمكن إتمام الحجز قبل الموافقة على وثيقة هويتك.</p>
                    <Button type="button" onClick={() => setLocation('/kyc')} className="mt-2 w-full bg-amber-500 font-bold text-slate-950 hover:bg-amber-600">
                      إكمال التحقق من الهوية
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {!isGuest && (!isFormValid ? (
                      <div className="rounded-lg border border-amber-300/40 bg-amber-50 p-2.5 text-[11px] text-amber-700 leading-relaxed" role="alert">
                        <p className="font-bold flex items-center gap-1">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          يمكنك الحجز بعد إرفاق: {missingDocumentLabels.join('، ')}
                        </p>
                        <p className="mt-0.5">
                          لتأكيد الحجز الفوري مع الوكالة وضمان توفر {isPropertyBooking ? 'العقار' : 'السيارة'}، أرفق {missingDocumentLabels.join(' و')} في قسم «التحقق الإلزامي من الوثائق» أعلاه — وسيُفعَّل الزر تلقائياً.
                        </p>
                      </div>
                    ) : (
                      <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-700 leading-relaxed">
                        الوثائق مكتملة — تُضمَّن في رسالة الحجز للفحص المسبق من الوكالة.
                      </p>
                    ))}
                    <Button type="submit" size="lg" disabled={!canSubmit || isSubmitting} className="w-full bg-emerald-700 dark:bg-[#047857] text-white hover:bg-emerald-800 dark:hover:bg-[#065F46] disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:opacity-100 disabled:hover:bg-slate-300">
                      {isSubmitting ? <Loader2 className="me-2 h-5 w-5 animate-spin" /> : <MessageCircle className="me-2 h-5 w-5" />}
                      {isSubmitting ? t('checkoutSubmitting') : t('checkoutConfirmViaWhatsappWithTotal').replace('{total}', showTotalDisplay)}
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