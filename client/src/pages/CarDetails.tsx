import { useEffect, useState } from 'react';
import { Link, useRoute, useLocation, useSearch } from 'wouter';
import { Button } from '@/components/ui/button';
import { Star, ShieldCheck, Users, Car as CarIcon, Fuel, MapPin, MessageCircle, CheckCircle2, Calendar, ChevronRight, Share2, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { trpc } from '@/lib/trpc';
import { LISTINGS } from '@/data/altusplace';
import { OptimizedImage } from '@/components/OptimizedImage';
import { getLocaleForLanguage, useLanguage } from '@/contexts/LanguageContext';
import { useSEO, SITE_URL, serializeJsonLd } from '@/lib/seo';
import { trackEvent } from '@/lib/analytics';
import { isRangeBlocked, normalizeBlockedRanges } from '@/lib/bookingAvailability';
import {
  BABY_SEAT_FEE_PER_DAY,
  calculateAddOnsTotal,
  calculateCheckoutTotal,
  calculateRentalDays,
  formatPriceAmount,
  hasValidPrice,
  INSURANCE_FEE_PER_DAY,
  type AddOnId,
} from '@/lib/pricing';
import CommentSection from '@/components/CommentSection';
import RatingBreakdownBar, { breakdownToScores, canShowBreakdown } from '@/components/RatingBreakdownBar';
import { BookingWidget } from '@/components/ui/BookingWidget';
import { MarketplaceDisclaimer } from '@/components/MarketplaceDisclaimer';
import { PartnerVerifiedBadge } from '@/components/ui/PartnerVerifiedBadge';
import { FavoriteButton } from '@/components/FavoriteButton';
import { buildContactWhatsAppUrl } from '@/lib/whatsapp';

const isIsoDay = (value: string | null): value is string => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '');

const CAR_DETAILS_COPY = {
  ar: {
    loadingDetails: 'جاري تحميل تفاصيل الإعلان...',
    invalidListingId: 'معرّف الإعلان غير صالح أو مفقود من الرابط.',
    listingUnavailable: 'الإعلان المطلوب غير متاح حالياً.',
    chooseListingFromSearch: 'يرجى اختيار إعلان من صفحة البحث.',
    notSpecified: 'غير محدد',
    rentalAgency: 'المؤجر على ALTUSplace',
    seoDefaultTitle: 'كراء السيارات والعقارات في المغرب',
    seoCarTitle: (name: string, city: string) => `${name} — كراء سيارات في ${city} | ALTUSplace`,
    seoDescriptionWithPrice: (name: string, city: string, price: string, unit: string) =>
      `استأجر ${name} في ${city} بسعر ${price} ${unit} عبر ALTUSplace مع دفع آمن وتأمين شامل.`,
    seoDescription: (name: string, city: string) =>
      `استأجر ${name} في ${city} عبر ALTUSplace مع دفع آمن وتأمين شامل.`,
    seoDefaultDescription: 'اكتشف عروض كراء السيارات والعقارات من شركاء محليين موثوقين في المغرب.',
    shareText: (name: string, city: string) => `استأجر ${name} في ${city} عبر منصة ALTUSplace الرائدة!`,
    linkCopied: 'تم نسخ رابط العرض بنجاح',
    datesRequired: 'يرجى تحديد تاريخ الاستلام والإرجاع',
    carSchemaDescription: (name: string, city: string, price?: string, unit?: string) =>
      price && unit
        ? `سيارة ${name} للإيجار في ${city} بسعر ${price} ${unit}.`
        : `سيارة ${name} للإيجار في ${city}.`,
    carsBreadcrumb: 'سيارات للكراء في المغرب',
    shareLabel: 'مشاركة:',
    whatsapp: 'واتساب',
    facebook: 'فيسبوك',
    copyLink: 'نسخ الرابط',
    copied: 'تم النسخ',
    imageLabel: 'صورة',
    imageAria: (index: number) => `صورة ${index}`,
    carSummary: 'سيارة مجهزة بالكامل لتلبية كافة احتياجاتك في السفر والتنقل داخل المدن والمطارات المغربية بأعلى معايير الأمان والرفاهية.',
    transmissionLabel: 'ناقل الحركة',
    seatsLabel: 'المقاعد',
    fuelLabel: 'نوع الوقود',
    yearLabel: 'سنة الصنع',
    seatsValue: (seats: number) => `${seats} مقاعد`,
    featuresTitle: 'مميزات السيارة والرفاهية',
    addOnsTitle: 'إضافات الحجز',
    fullCoverage: 'تأمين شامل كل يوم',
    fullCoverageNote: (fee: number, unit: string) => `تغطية كاملة ${fee} ${unit}`,
    babySeat: 'كرسي أطفال',
    addOnsNote: 'تُضاف الاختيارات تلقائياً إلى ملخص الدفع الآمن',
    agencyNote: 'تفتح محادثة واتساب للاستفسار، بينما يتم تأكيد الحجز وإرفاق الوثائق عبر صفحة الدفع الآمنة.',
    termsTitle: 'شروط الكراء',
    termsDeposit: 'الضمان',
    termsDepositNote: 'مبلغ مسترد، كيتخلص عند الوكالة وكيرجع ليك من بعد إرجاع السيارة.',
    termsFranchise: 'الفرانشيز',
    termsFranchiseNote: 'أقصى مبلغ كيبقى على عاتقك فحالة حادث.',
    termsMileage: 'الكيلومتراج',
    termsMileageUnlimited: 'بلا حدود',
    termsMileageLimited: (km: number) => `${km} كلم فالنهار`,
    termsFuel: 'سياسة الوقود',
    termsFuelFullToFull: 'مليان / مليان — كترجعها بنفس المستوى',
    termsFuelSameLevel: 'نفس المستوى ديال الوقود',
    termsAge: 'السن الأدنى للسائق',
    termsAgeValue: (age: number) => `${age} عام`,
    termsLicence: 'أقدمية رخصة السياقة',
    termsLicenceValue: (years: number) => (years === 1 ? 'عام واحد على الأقل' : `${years} سنين على الأقل`),
    termsCancellation: 'إلغاء الحجز',
    termsCancellationFlexible: 'إلغاء مجاني حتى 48 ساعة قبل الاستلام',
    termsCancellationModerate: 'إلغاء مجاني حتى 7 أيام قبل الاستلام',
    termsCancellationStrict: 'الحجز غير قابل للإلغاء من بعد التأكيد',
    termsConfirmationInstant: 'تأكيد فوري — الحجز كيتأكد دغيا',
    termsConfirmationRequest: 'طلب حجز — الوكالة كتأكد قبل التسليم',
    termsNote: 'هاد الشروط كتلتزم بيها الوكالة اللي كتكري ليك. الدفع والضمان كيتمو مباشرة مع الوكالة: ALTUSplace مجانية للوكالات — 0 درهم، بلا كوميسيون وبلا اشتراك، وما كتحتافظش بالفلوس.',
    termsAgencyLink: 'شوف صفحة الوكالة',
  },
  fr: {
    loadingDetails: 'Chargement des détails de l’annonce...',
    invalidListingId: 'Identifiant de l’annonce invalide ou absent du lien.',
    listingUnavailable: 'Cette annonce n’est pas disponible pour le moment.',
    chooseListingFromSearch: 'Veuillez choisir une annonce depuis la page de recherche.',
    notSpecified: 'Non précisé',
    rentalAgency: 'Loueur sur ALTUSplace',
    seoDefaultTitle: 'Location de voitures et d’immeubles au Maroc',
    seoCarTitle: (name: string, city: string) => `${name} — location de voitures à ${city} | ALTUSplace`,
    seoDescriptionWithPrice: (name: string, city: string, price: string, unit: string) =>
      `Louez ${name} à ${city} pour ${price} ${unit} sur ALTUSplace, avec paiement sécurisé et assurance complète.`,
    seoDescription: (name: string, city: string) =>
      `Louez ${name} à ${city} sur ALTUSplace, avec paiement sécurisé et assurance complète.`,
    seoDefaultDescription: 'Découvrez les offres de location de voitures et d’immeubles de partenaires locaux fiables au Maroc.',
    shareText: (name: string, city: string) => `Louez ${name} à ${city} sur ALTUSplace, la plateforme de référence !`,
    linkCopied: 'Lien de l’annonce copié avec succès',
    datesRequired: 'Veuillez indiquer les dates de prise en charge et de retour',
    carSchemaDescription: (name: string, city: string, price?: string, unit?: string) =>
      price && unit
        ? `${name} à louer à ${city} pour ${price} ${unit}.`
        : `${name} à louer à ${city}.`,
    carsBreadcrumb: 'Voitures à louer au Maroc',
    shareLabel: 'Partager :',
    whatsapp: 'WhatsApp',
    facebook: 'Facebook',
    copyLink: 'Copier le lien',
    copied: 'Copié',
    imageLabel: 'Photo',
    imageAria: (index: number) => `Photo ${index}`,
    carSummary: 'Une voiture entièrement équipée pour tous vos besoins de déplacement en ville et vers les aéroports marocains, avec sécurité et confort.',
    transmissionLabel: 'Boîte de vitesses',
    seatsLabel: 'Places',
    fuelLabel: 'Carburant',
    yearLabel: 'Année',
    seatsValue: (seats: number) => `${seats} places`,
    featuresTitle: 'Équipements et confort',
    addOnsTitle: 'Options de location',
    fullCoverage: 'Assurance tous risques par jour',
    fullCoverageNote: (fee: number, unit: string) => `Couverture complète ${fee} ${unit}`,
    babySeat: 'Siège bébé',
    addOnsNote: 'Les options sélectionnées sont ajoutées automatiquement au récapitulatif du paiement sécurisé.',
    agencyNote: 'WhatsApp ouvre une conversation pour vous renseigner ; la réservation est confirmée via la page de paiement sécurisé.',
    termsTitle: 'Conditions de location',
    termsDeposit: 'Caution',
    termsDepositNote: 'Montant remboursable, réglé à l’agence et restitué après le retour du véhicule.',
    termsFranchise: 'Franchise',
    termsFranchiseNote: 'Montant maximal qui reste à votre charge en cas de sinistre.',
    termsMileage: 'Kilométrage',
    termsMileageUnlimited: 'Illimité',
    termsMileageLimited: (km: number) => `${km} km par jour`,
    termsFuel: 'Carburant',
    termsFuelFullToFull: 'Plein / plein — retour au même niveau',
    termsFuelSameLevel: 'Retour au même niveau',
    termsAge: 'Âge minimum du conducteur',
    termsAgeValue: (age: number) => `${age} ans`,
    termsLicence: 'Ancienneté du permis',
    termsLicenceValue: (years: number) => (years === 1 ? '1 an minimum' : `${years} ans minimum`),
    termsCancellation: 'Annulation',
    termsCancellationFlexible: 'Annulation gratuite jusqu’à 48 h avant la prise en charge',
    termsCancellationModerate: 'Annulation gratuite jusqu’à 7 jours avant la prise en charge',
    termsCancellationStrict: 'Non annulable après confirmation',
    termsConfirmationInstant: 'Confirmation immédiate — la réservation est validée tout de suite',
    termsConfirmationRequest: 'Demande de réservation — l’agence confirme avant la remise',
    termsNote: 'Ces conditions sont celles de l’agence qui loue le véhicule. Le paiement et la caution se règlent directement avec elle : ALTUSplace est gratuit pour les agences — 0 dirham, aucune commission, aucun abonnement, et la plateforme ne détient pas l’argent.',
    termsAgencyLink: 'Voir la page de l’agence',
  },
  en: {
    loadingDetails: 'Loading listing details...',
    invalidListingId: 'The listing ID is missing or invalid in the link.',
    listingUnavailable: 'This listing is not available right now.',
    chooseListingFromSearch: 'Choose a listing from the search page.',
    notSpecified: 'Not specified',
    rentalAgency: 'Rental agency on ALTUSplace',
    seoDefaultTitle: 'Car and property rentals in Morocco',
    seoCarTitle: (name: string, city: string) => `${name} — car rental in ${city} | ALTUSplace`,
    seoDescriptionWithPrice: (name: string, city: string, price: string, unit: string) =>
      `Rent ${name} in ${city} for ${price} ${unit} on ALTUSplace, with secure payment and full coverage.`,
    seoDescription: (name: string, city: string) =>
      `Rent ${name} in ${city} on ALTUSplace, with secure payment and full coverage.`,
    seoDefaultDescription: 'Explore car and property rentals from trusted local partners across Morocco.',
    shareText: (name: string, city: string) => `Rent ${name} in ${city} through ALTUSplace, the leading platform!`,
    linkCopied: 'Listing link copied successfully',
    datesRequired: 'Please select pickup and return dates',
    carSchemaDescription: (name: string, city: string, price?: string, unit?: string) =>
      price && unit
        ? `${name} for rent in ${city} for ${price} ${unit}.`
        : `${name} for rent in ${city}.`,
    carsBreadcrumb: 'Cars for rent in Morocco',
    shareLabel: 'Share:',
    whatsapp: 'WhatsApp',
    facebook: 'Facebook',
    copyLink: 'Copy link',
    copied: 'Copied',
    imageLabel: 'Photo',
    imageAria: (index: number) => `Photo ${index}`,
    carSummary: 'A fully equipped car for every trip around Moroccan cities and airports, with the highest safety and comfort standards.',
    transmissionLabel: 'Transmission',
    seatsLabel: 'Seats',
    fuelLabel: 'Fuel type',
    yearLabel: 'Model year',
    seatsValue: (seats: number) => `${seats} seats`,
    featuresTitle: 'Features and comfort',
    addOnsTitle: 'Rental add-ons',
    fullCoverage: 'Full coverage per day',
    fullCoverageNote: (fee: number, unit: string) => `Full coverage ${fee} ${unit}`,
    babySeat: 'Baby seat',
    addOnsNote: 'Selected add-ons are added automatically to the secure checkout summary.',
    agencyNote: 'WhatsApp opens a chat for questions; booking confirmation and document upload happen on the secure checkout page.',
    termsTitle: 'Rental terms',
    termsDeposit: 'Deposit',
    termsDepositNote: 'Refundable amount, paid at the agency and returned after the car comes back.',
    termsFranchise: 'Excess',
    termsFranchiseNote: 'The most you pay towards damage in case of an incident.',
    termsMileage: 'Mileage',
    termsMileageUnlimited: 'Unlimited',
    termsMileageLimited: (km: number) => `${km} km per day`,
    termsFuel: 'Fuel policy',
    termsFuelFullToFull: 'Full to full — return it at the same level',
    termsFuelSameLevel: 'Return at the same level',
    termsAge: 'Minimum driver age',
    termsAgeValue: (age: number) => `${age} years`,
    termsLicence: 'Licence held for',
    termsLicenceValue: (years: number) => (years === 1 ? 'At least 1 year' : `At least ${years} years`),
    termsCancellation: 'Cancellation',
    termsCancellationFlexible: 'Free cancellation up to 48 hours before pickup',
    termsCancellationModerate: 'Free cancellation up to 7 days before pickup',
    termsCancellationStrict: 'Not cancellable once confirmed',
    termsConfirmationInstant: 'Instant confirmation — the booking is confirmed straight away',
    termsConfirmationRequest: 'Request to book — the agency confirms before handover',
    termsNote: 'These terms are the renting agency’s. Payment and the deposit are settled directly with the agency: ALTUSplace is free for agencies — 0 dirham, no commission, no subscription, and the platform never holds the money.',
    termsAgencyLink: 'See the agency page',
  },
} as const;

export default function CarDetails() {
  const [, params] = useRoute('/car/:id');
  const [, setLocation] = useLocation();
  const searchParams = new URLSearchParams(useSearch());
  const { t, language, direction } = useLanguage();
  const copy = CAR_DETAILS_COPY[language] ?? CAR_DETAILS_COPY.en;
  const locale = getLocaleForLanguage(language);

  const carId = params?.id || '';
  const parsedListingId = Number(carId);
  const numericListingId = Number.isInteger(parsedListingId) && parsedListingId > 0 ? parsedListingId : null;
  const listingQuery = trpc.listings.getById.useQuery(
    { id: numericListingId! },
    { enabled: numericListingId !== null },
  );
  const listing = listingQuery.data;
  const staticCar = numericListingId === null
    ? LISTINGS.find((item) => item.id === carId && item.type === 'car')
    : undefined;
  const car = listing ? {
    id: String(listing.id),
    name: listing.title,
    brand: listing.title.split(' ')[0] || 'ALTUSplace',
    cityName: listing.city,
    pricePerDay: listing.pricePerDay,
    image: listing.images?.[0] || listing.imageUrl || '',
    images: listing.images?.length ? listing.images : listing.imageUrl ? [listing.imageUrl] : [],
    transmission: listing.transmission || copy.notSpecified,
    fuel: listing.fuelType || copy.notSpecified,
    seats: listing.seats && listing.seats > 0 ? listing.seats : copy.notSpecified,
    year: listing.year ? String(listing.year) : copy.notSpecified,
    features: listing.amenities ? listing.amenities.split(',').map((item) => item.trim()).filter(Boolean) : [],
    agency: {
      name: listing.agencyName || copy.rentalAgency,
      address: listing.city,
      whatsapp: listing.whatsappNumber || '',
    },
  } : staticCar ? {
    id: staticCar.id,
    name: staticCar.title,
    brand: staticCar.title.split(' ')[0] || 'ALTUSplace',
    cityName: staticCar.city,
    pricePerDay: staticCar.pricePerUnit,
    image: staticCar.image,
    images: staticCar.image ? [staticCar.image] : [],
    transmission: staticCar.specs?.transmission || copy.notSpecified,
    fuel: staticCar.specs?.fuel || copy.notSpecified,
    seats: 5,
    year: copy.notSpecified,
    features: staticCar.features || [],
    agency: { name: staticCar.providerName || copy.rentalAgency, address: staticCar.city, whatsapp: '' },
  } : null;

  // Rental terms. The API returns them on every listing (NOT NULL columns with
  // defaults), but a stale cached payload or a static demo listing can omit
  // them, so each value falls back to the same default the database uses.
  const terms = {
    deposit: Number(listing?.depositAmount ?? 5000),
    franchise: Number(listing?.franchiseAmount ?? 5000),
    mileagePolicy: listing?.mileagePolicy === 'unlimited' ? 'unlimited' : 'limited',
    mileageKm: Number(listing?.mileageKmPerDay ?? 200),
    fuelPolicy: listing?.fuelPolicy === 'same_level' ? 'same_level' : 'full_to_full',
    minAge: Number(listing?.minDriverAge ?? 21),
    licenceYears: Number(listing?.minLicenceYears ?? 1),
    cancellation: (listing?.cancellationPolicy === 'moderate' || listing?.cancellationPolicy === 'strict'
      ? listing.cancellationPolicy
      : 'flexible') as 'flexible' | 'moderate' | 'strict',
    confirmation: (listing?.confirmationMode === 'instant' ? 'instant' : 'request') as 'instant' | 'request',
  };
  const cancellationText = terms.cancellation === 'strict'
    ? copy.termsCancellationStrict
    : terms.cancellation === 'moderate'
      ? copy.termsCancellationModerate
      : copy.termsCancellationFlexible;

  // Partner-verified badge: only onboarded `partner` accounts get the gold badge.
  const providerVerified = listing?.ownerRole === "partner" || Boolean(staticCar?.providerVerified);

  // SEO must be computed before the loading/not-found early returns so crawlers
  // always receive a canonical + robots directive, even for stale listing ids.
  const seoTitle = car
    ? copy.seoCarTitle(car.name, car.cityName)
    : `ALTUSplace | ${copy.seoDefaultTitle}`;
  const seoDescription = car
    ? hasValidPrice(car.pricePerDay)
      ? copy.seoDescriptionWithPrice(car.name, car.cityName, formatPriceAmount(Number(car.pricePerDay)), t("madPerDay"))
      : copy.seoDescription(car.name, car.cityName)
    : copy.seoDefaultDescription;
  useSEO({
    title: seoTitle,
    description: seoDescription,
    path: `/car/${carId}`,
    image: car?.image || undefined,
    type: 'product',
    robots: car ? 'index, follow, max-image-preview:large' : 'noindex, follow',
  });

  const [startDate, setStartDate] = useState<string>(() => {
    const param = searchParams.get('startDate');
    if (isIsoDay(param)) return param;
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return date.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState<string>(() => {
    const param = searchParams.get('endDate');
    if (isIsoDay(param)) return param;
    const date = new Date();
    date.setDate(date.getDate() + 6);
    return date.toISOString().slice(0, 10);
  });
  const [includeInsurance, setIncludeInsurance] = useState(true);
  const [includeBabySeat, setIncludeBabySeat] = useState(false);

  const [copiedLink, setCopiedLink] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  // `retry: 1`: the default three retries kept the availability lookup in a
  // loading state for long enough that the page looked stuck. One retry is
  // enough for a transient blip; after that the calendar says so instead of
  // silently showing every date as free.
  const bookedDatesQuery = trpc.listings.getBookedDates.useQuery(
    { listingId: numericListingId! },
    { enabled: numericListingId !== null && Boolean(car), retry: 1 },
  );
  const bookedDatesData = bookedDatesQuery.data;
  const reviewsQuery = trpc.reviews.listByListing.useQuery(
    { listingId: numericListingId! },
    { enabled: numericListingId !== null && Boolean(car) },
  );
  const summaryQuery = trpc.reviews.summary.useQuery(
    { listingId: numericListingId! },
    { enabled: numericListingId !== null && Boolean(car) },
  );
  const trackWhatsAppMutation = trpc.listings.trackEvent.useMutation();
  const reviews = reviewsQuery.data ?? [];
  const summary = summaryQuery.data ?? { average: 0, count: 0 };

  // Offer availability for the current selection, feeding both the JSON-LD
  // Offer and (indirectly) the checkout guard. Unavailable/errored lookups
  // fall back to InStock rather than over-claiming OutOfStock.
  const blockedRanges = normalizeBlockedRanges(bookedDatesData ?? []);
  const availability = isRangeBlocked(startDate, endDate, blockedRanges)
    ? "https://schema.org/OutOfStock"
    : "https://schema.org/InStock";

  // Conversion funnel: a listing view, fired once the car is resolved.
  useEffect(() => {
    if (!car) return;
    trackEvent("view_listing", {
      listing_id: numericListingId ?? car.id,
      listing_type: "car",
      city: car.cityName,
    });
  }, [car?.id]);

  if (listingQuery.isLoading) {
    return <div dir={direction} className="min-h-screen flex items-center justify-center bg-bg-page text-ink-primary">{copy.loadingDetails}</div>;
  }
  
  // Missing or invalid listing ID — show friendly message before query
  if (numericListingId === null && !staticCar) {
    return (
      <div dir={direction} className="min-h-screen flex flex-col gap-4 items-center justify-center bg-bg-page text-ink-primary">
        <p>{copy.invalidListingId}</p>
        <p className="text-sm text-ink-secondary">{copy.chooseListingFromSearch}</p>
        <Button onClick={() => setLocation('/search')}>{t("back")}</Button>
      </div>
    );
  }

  if (!car) {
    return (
      <div dir={direction} className="min-h-screen flex flex-col gap-4 items-center justify-center bg-bg-page text-ink-primary">
        <p>{t("listingsLoadError")}</p>
        <p className="text-sm text-ink-secondary">{copy.listingUnavailable}</p>
        <Button onClick={() => setLocation('/search')}>{t("back")}</Button>
      </div>
    );
  }

  const daysCount = calculateRentalDays(startDate, endDate) || 1;
  const dailyPrice = car.pricePerDay;
  const galleryImages = car.images?.length ? car.images : car.image ? [car.image] : [];
  const safeActive = galleryImages.length > 1 ? Math.min(activeImage, galleryImages.length - 1) : 0;
  const selectedAddOns = ([
    includeInsurance ? 'insurance' : null,
    includeBabySeat ? 'baby_seat' : null,
  ] as Array<AddOnId | null>).filter((value): value is AddOnId => value !== null);
  const insurancePrice = includeInsurance ? calculateAddOnsTotal(['insurance'], daysCount) : 0;
  const babySeatPrice = includeBabySeat ? calculateAddOnsTotal(['baby_seat'], daysCount) : 0;
  const whatsappUrl = buildContactWhatsAppUrl(
    listing?.whatsappNumber ?? '',
    t("waMessage").replace("{title}", car.name).replace("{city}", car.cityName),
  );

  const handleShare = (platform: string) => {
    const url = window.location.href;
    const text = copy.shareText(car.name, car.cityName);
    if (platform === 'whatsapp') {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text + ' ' + url)}`, '_blank', 'noopener,noreferrer');
      trackEvent("whatsapp_handoff", {
        listing_id: numericListingId ?? car.id,
        listing_type: "car",
        context: "share",
      });
    } else if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer');
    } else if (platform === 'copy') {
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success(copy.linkCopied);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleWhatsAppContact = () => {
    if (numericListingId !== null) {
      trackWhatsAppMutation.mutate({ listingId: numericListingId, eventType: "whatsapp_click" });
    }
    trackEvent("whatsapp_handoff", {
      listing_id: numericListingId ?? car.id,
      listing_type: "car",
      context: "contact_agency",
    });
  };

  const handleProceedBooking = (dates?: { checkIn: string; checkOut: string }) => {
    const start = dates?.checkIn ?? startDate;
    const end = dates?.checkOut ?? endDate;
    if (!start || !end) {
      toast.error(copy.datesRequired);
      return;
    }
    const selectedDays = calculateRentalDays(start, end) || 1;
    const checkoutParams = new URLSearchParams({
      listingId: String(car.id),
      title: car.name,
      pricePerDay: String(dailyPrice),
      days: String(selectedDays),
      startDate: start,
      endDate: end,
    });
    if (selectedAddOns.length > 0) checkoutParams.set('addOns', selectedAddOns.join(','));
    trackEvent("initiate_booking", {
      listing_id: numericListingId ?? car.id,
      listing_type: "car",
      value: calculateCheckoutTotal(dailyPrice, selectedDays, selectedAddOns).total,
      currency: "MAD",
      check_in: start,
      check_out: end,
      nights: selectedDays,
    });
    setLocation(`/checkout?${checkoutParams.toString()}`);
  };

  const carSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": `${car.brand} ${car.name}`,
    "image": galleryImages,
    "description": car.features
      ? car.features.join(', ')
      : copy.carSchemaDescription(car.name, car.cityName, hasValidPrice(car.pricePerDay) ? formatPriceAmount(Number(car.pricePerDay)) : undefined, t("madPerDay")),
    "brand": {
      "@type": "Brand",
      "name": car.brand
    },
    "offers": {
      "@type": "Offer",
      "priceCurrency": "MAD",
      "price": car.pricePerDay,
      "availability": availability,
      "validFrom": startDate,
      "priceValidUntil": endDate,
      "areaServed": car.cityName,
      "url": `${SITE_URL}/car/${car.id}`
    },
    ...(reviews.length > 0 && Number(summary.average) > 0
      ? {
          "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": Number(summary.average) || 0,
            "reviewCount": reviews.length,
          },
        }
      : {}),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "ALTUSplace", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": copy.carsBreadcrumb, "item": `${SITE_URL}/search` },
      { "@type": "ListItem", "position": 3, "name": `${car.brand} ${car.name}`, "item": `${SITE_URL}/car/${car.id}` },
    ],
  };

  return (
    <div dir={direction} className="min-h-screen bg-bg-page py-10 px-4 pb-28 text-ink-primary sm:px-6 md:pb-20 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(carSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />
      <div className="container mx-auto px-4 space-y-8">
        
        {/* Breadcrumb */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <span onClick={() => setLocation('/')} className="hover:text-accent-clay cursor-pointer">{t("home")}</span>
            <ChevronRight className="w-3 h-3 rtl:-scale-x-100" aria-hidden="true" />
            <span onClick={() => setLocation('/search')} className="hover:text-accent-clay cursor-pointer">{t("cars")}</span>
            <ChevronRight className="w-3 h-3 rtl:-scale-x-100" aria-hidden="true" />
            <span className="text-ink-primary font-semibold">{car.name}</span>
          </div>

          {/* Share Buttons */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-secondary flex items-center gap-1"><Share2 className="w-3.5 h-3.5 text-accent-amber" aria-hidden="true" /> {copy.shareLabel}</span>
            {numericListingId !== null && (
              <FavoriteButton listingId={numericListingId} size="sm" />
            )}
            <button onClick={() => handleShare('whatsapp')} className="bg-accent-green text-[var(--primary-ink)] hover:opacity-90 px-3 py-1 rounded-xl text-xs font-bold transition-all border border-accent-green/30">
              {copy.whatsapp}
            </button>
            <button onClick={() => handleShare('facebook')} className="bg-accent-clay-soft text-accent-clay dark:text-accent-clay-hover hover:bg-accent-clay hover:text-[var(--primary-ink)] px-3 py-1 rounded-xl text-xs font-bold transition-all border border-accent-clay/30">
              {copy.facebook}
            </button>
            <button onClick={() => handleShare('copy')} className="bg-bg-muted text-ink-secondary hover:bg-bg-surface px-3 py-1 rounded-xl text-xs font-bold transition-all border border-border-default flex items-center gap-1">
              {copiedLink ? <Check className="w-3.5 h-3.5 text-accent-green" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copiedLink ? copy.copied : copy.copyLink}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-bg-surface border border-border-subtle rounded-3xl overflow-hidden shadow-card">
              <div className="relative h-96">
                <OptimizedImage src={galleryImages[safeActive] ?? car.image} alt={car.name} width={1200} height={675} widthHint={1200} sizes="(max-width: 1024px) 100vw, 66vw" className="w-full h-full object-cover" />
                <div className="absolute top-4 right-4 rtl:right-auto rtl:left-4 bg-bg-surface/90 backdrop-blur-md text-accent-amber font-bold px-4 py-1.5 rounded-2xl text-xs border border-border-default">
                  {car.cityName}
                </div>
                {reviews.length > 0 && (
                  <div className="absolute top-4 left-4 rtl:left-auto rtl:right-4 bg-bg-surface/95 backdrop-blur-md text-ink-primary px-3 py-1.5 rounded-2xl text-xs flex items-center gap-1.5 font-bold shadow-card border border-border-subtle">
                    <Star className="w-4 h-4 text-accent-amber fill-accent-amber" aria-hidden="true" />
                    <span>{summary.average.toFixed(1)}</span>
                    <span className="text-ink-secondary">({reviews.length})</span>
                  </div>
                )}
                {galleryImages.length > 1 && (
                  <div className="absolute bottom-3 inset-x-3 flex justify-center gap-2">
                    {galleryImages.map((src, i) => (
                      <button key={`${src}-${i}`} onClick={() => setActiveImage(i)} aria-label={copy.imageAria(i + 1)} className="cursor-pointer">
                        <OptimizedImage src={src} alt={`${car.name} — ${copy.imageLabel} ${i + 1}`} width={96} height={64} widthHint={96} sizes="64px" className={"h-12 w-16 rounded-lg object-cover border-2 " + (i === safeActive ? "border-accent-amber" : "border-border-default opacity-70 hover:opacity-100")} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-8 space-y-6">
                <div className="space-y-2 border-b border-border-subtle pb-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-xs text-accent-clay font-bold uppercase tracking-wider">{car.brand}</div>
                    {providerVerified && <PartnerVerifiedBadge />}
                  </div>
                  <h1 className="text-3xl font-black text-ink-primary">{car.name}</h1>
                  <p className="text-ink-secondary text-sm leading-relaxed">{copy.carSummary}</p>
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <CarIcon className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{copy.transmissionLabel}</div>
                    <div className="text-xs font-bold text-ink-primary">{car.transmission}</div>
                  </div>
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <Users className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{copy.seatsLabel}</div>
                    <div className="text-xs font-bold text-ink-primary">{typeof car.seats === "number" ? copy.seatsValue(car.seats) : car.seats}</div>
                  </div>
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <Fuel className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{copy.fuelLabel}</div>
                    <div className="text-xs font-bold text-ink-primary">{car.fuel}</div>
                  </div>
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <Calendar className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{copy.yearLabel}</div>
                    <div className="text-xs font-bold text-ink-primary">{car.year}</div>
                  </div>
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <MapPin className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{t("city")}</div>
                    <div className="text-xs font-bold text-ink-primary">{car.cityName}</div>
                  </div>
                </div>

                {/* Rental terms. Deposit, excess, mileage, fuel and the driver
                    requirements used to be discoverable only at the counter;
                    they belong on the page where the customer decides. */}
                <div className="space-y-4">
                  <h2 className="text-base font-bold text-ink-primary">{copy.termsTitle}</h2>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsDeposit}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{formatPriceAmount(terms.deposit)} MAD</dd>
                      <dd className="mt-0.5 text-[10px] leading-relaxed text-ink-secondary">{copy.termsDepositNote}</dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsFranchise}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{formatPriceAmount(terms.franchise)} MAD</dd>
                      <dd className="mt-0.5 text-[10px] leading-relaxed text-ink-secondary">{copy.termsFranchiseNote}</dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsMileage}</dt>
                      <dd className="text-xs font-bold text-ink-primary">
                        {terms.mileagePolicy === 'unlimited' ? copy.termsMileageUnlimited : copy.termsMileageLimited(terms.mileageKm)}
                      </dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsFuel}</dt>
                      <dd className="text-xs font-bold text-ink-primary">
                        {terms.fuelPolicy === 'same_level' ? copy.termsFuelSameLevel : copy.termsFuelFullToFull}
                      </dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsAge}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{copy.termsAgeValue(terms.minAge)}</dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsLicence}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{copy.termsLicenceValue(terms.licenceYears)}</dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl sm:col-span-2">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsCancellation}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{cancellationText}</dd>
                    </div>
                  </dl>
                  <p className="text-[10px] leading-relaxed text-ink-secondary">{copy.termsNote}</p>
                </div>

                {/* Features. Car listings without an amenities list used to
                    render this heading over an empty grid, which reads as a
                    broken page; with no features there is nothing to show. */}
                {car.features.length > 0 && (
                  <div className="space-y-4">
                    <h2 className="text-base font-bold text-ink-primary">{copy.featuresTitle}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {car.features.map((feat, idx) => (
                        <div key={idx} className="flex items-center gap-2.5 bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl text-xs text-ink-secondary">
                          <CheckCircle2 className="w-4 h-4 text-accent-clay shrink-0" aria-hidden="true" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Agency Info Box */}
                <div className="bg-bg-surface border border-border-subtle p-6 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-accent-clay-soft border border-accent-clay rounded-2xl flex items-center justify-center text-accent-clay font-black text-xl">
                      {car.agency.name.charAt(0)}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h2 className="font-bold text-ink-primary text-base">{car.agency.name}</h2>

                      </div>
                      <p className="text-xs text-ink-secondary">{car.agency.address}</p>
                      {listing && (
                        <Link href={`/agency/${listing.ownerId}`} className="inline-block text-[11px] font-bold text-accent-clay hover:underline">
                          {copy.termsAgencyLink}
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="w-full sm:w-auto flex flex-col items-center gap-2">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleWhatsAppContact}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border-default px-5 py-3 text-xs font-bold text-ink-primary transition-colors hover:border-accent-clay hover:text-accent-clay sm:w-64"
                    >
                      <MessageCircle className="size-4" aria-hidden="true" /> {t("waContactAgency")}
                    </a>
                    <p className="text-[10px] text-ink-secondary text-center leading-relaxed">{copy.agencyNote}</p>
                  </div>
                </div>

                {/* Reviews Section */}
                {(reviewsQuery.isLoading || reviewsQuery.isSuccess) && (
                  <div className="space-y-6 pt-6 border-t border-border-subtle">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
                        <Star className="w-5 h-5 text-accent-amber fill-accent-amber" aria-hidden="true" />
                        <span>{t("reviewsSectionTitle")}{reviews.length > 0 && (<span className="text-accent-amber"> ({summary.average.toFixed(1)} ★ · {reviews.length})</span>)}</span>
                      </h2>
                    </div>

                    <p className="text-xs text-ink-secondary">{t("reviewsOnlyConfirmedNote")}</p>

                    <div className="space-y-4">
                      {reviewsQuery.isLoading ? (
                        <div className="bg-bg-muted border border-border-subtle p-6 rounded-3xl text-sm text-ink-secondary">{t("reviewsLoading")}</div>
                      ) : reviewsQuery.isError ? (
                        <div className="bg-accent-red-soft border border-accent-red p-6 rounded-3xl text-sm text-ink-primary">{t("reviewsLoadError")}</div>
                      ) : reviews.length === 0 ? (
                        <div className="bg-bg-muted border border-border-subtle p-6 rounded-3xl text-sm text-ink-secondary text-center">{t("reviewsNewEmpty")}</div>
                      ) : reviews.map((rev) => (
                      <div key={rev.id} className="bg-bg-muted border border-border-subtle p-6 rounded-3xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex flex-wrap items-center gap-2 font-bold text-ink-primary text-sm">
                            {rev.userName || t("reviewsAnonymousUser")}
                            {rev.isVerified && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-accent-green-soft px-2 py-0.5 text-[10px] font-bold text-accent-green">
                                <ShieldCheck className="h-3 w-3" aria-hidden="true" /> {t("reviewVerifiedBadge")}
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-ink-secondary">{new Date(rev.createdAt).toLocaleDateString(locale)}</span>
                        </div>
                        <div className="flex items-center gap-1 text-accent-amber">
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <Star key={i} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                        <p className="text-xs text-ink-secondary leading-relaxed">{rev.comment}</p>
                      </div>
                    ))}
                  </div>

                  </div>
                )}

                {/* Rating breakdown: hidden below 3 reviews, so the averages are meaningful. */}
                {listing && canShowBreakdown(listing.ratingBreakdown) && (
                  <div className="pt-6 border-t border-border-subtle">
                    <RatingBreakdownBar scores={breakdownToScores(listing.ratingBreakdown)} />
                  </div>
                )}

                {numericListingId !== null && <CommentSection listingId={numericListingId} />}

              </div>
            </div>
          </div>

          {/* Booking Card Sidebar */}
          <div className="lg:col-span-1 space-y-4">
            {bookedDatesQuery.isError && (
              <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-900">
                تعذر تحميل تواريخ الحجز لهذا العرض دابا. التأكيد النهائي كيتم مع الوكالة قبل التسليم.
              </p>
            )}
            {/* How this listing confirms. Shown before the customer picks dates
                so the promise on the page matches what happens after it. */}
            <div
              role="status"
              className={`rounded-2xl border p-3 text-[11px] font-bold leading-relaxed ${
                terms.confirmation === 'instant'
                  ? 'border-accent-green bg-accent-green-soft text-accent-green'
                  : 'border-border-default bg-bg-muted text-ink-secondary'
              }`}
            >
              {terms.confirmation === 'instant' ? copy.termsConfirmationInstant : copy.termsConfirmationRequest}
            </div>
            <BookingWidget
              pricePerDay={car.pricePerDay}
              currency="MAD"
              rating={summary.count > 0 ? summary.average : undefined}
              reviewCount={summary.count > 0 ? summary.count : undefined}
              initialCheckIn={startDate}
              initialCheckOut={endDate}
              selectedAddOns={selectedAddOns}
              blockedRanges={blockedRanges}
              onDatesChange={({ checkIn, checkOut }) => {
                setStartDate(checkIn);
                setEndDate(checkOut);
              }}
              onReserve={({ checkIn, checkOut }) => {
                handleProceedBooking({ checkIn, checkOut });
              }}
              onQuickDate={(mode) =>
                trackEvent("click_quick_date", {
                  listing_id: numericListingId ?? car.id,
                  listing_type: "car",
                  mode,
                })
              }
            />

            {/* Marketplace vs direct: legal disclosure (section 0 — nature of the service). */}
            <MarketplaceDisclaimer />

            {/* Add-on options — flow through to the secure checkout */}
            <div className="bg-bg-surface border border-border-subtle rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-ink-primary">{copy.addOnsTitle}</h2>
              <button
                type="button"
                onClick={() => setIncludeInsurance((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all text-end ${
                  includeInsurance ? 'border-accent-clay bg-accent-clay-soft' : 'border-border-default hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${includeInsurance ? 'border-accent-clay bg-accent-clay' : 'border-border-default'}`}>
                    {includeInsurance && <Check className="w-3.5 h-3.5 text-[var(--primary-ink)]" aria-hidden="true" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ink-primary">{copy.fullCoverage}</p>
                    <p className="text-[10px] text-ink-secondary flex items-center gap-1"><ShieldCheck className="w-3 h-3 text-accent-clay" aria-hidden="true" /> {copy.fullCoverageNote(INSURANCE_FEE_PER_DAY, t("madPerDay"))}</p>
                  </div>
                </div>
                <span className="text-xs font-black text-accent-clay">{insurancePrice > 0 ? `${formatPriceAmount(insurancePrice)} MAD` : ""}</span>
              </button>
              <button
                type="button"
                onClick={() => setIncludeBabySeat((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all text-end ${
                  includeBabySeat ? 'border-accent-clay bg-accent-clay-soft' : 'border-border-default hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${includeBabySeat ? 'border-accent-clay bg-accent-clay' : 'border-border-default'}`}>
                    {includeBabySeat && <Check className="w-3.5 h-3.5 text-[var(--primary-ink)]" aria-hidden="true" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ink-primary">{copy.babySeat}</p>
                    <p className="text-[10px] text-ink-secondary">{BABY_SEAT_FEE_PER_DAY} {t("madPerDay")}</p>
                  </div>
                </div>
                <span className="text-xs font-black text-accent-clay">{babySeatPrice > 0 ? `${formatPriceAmount(babySeatPrice)} MAD` : ""}</span>
              </button>
              <p className="text-[10px] text-ink-secondary text-center pt-1 border-t border-border-subtle">
                {copy.addOnsNote}
              </p>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
import { useEffect, useState } from 'react';
import { Link, useRoute, useLocation, useSearch } from 'wouter';
import { Button } from '@/components/ui/button';
import { Star, ShieldCheck, Users, Car as CarIcon, Fuel, MapPin, MessageCircle, CheckCircle2, Calendar, ChevronRight, Share2, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { trpc } from '@/lib/trpc';
import { LISTINGS } from '@/data/altusplace';
import { OptimizedImage } from '@/components/OptimizedImage';
import { getLocaleForLanguage, useLanguage } from '@/contexts/LanguageContext';
import { useSEO, SITE_URL, serializeJsonLd } from '@/lib/seo';
import { trackEvent } from '@/lib/analytics';
import { isRangeBlocked, normalizeBlockedRanges } from '@/lib/bookingAvailability';
import {
  BABY_SEAT_FEE_PER_DAY,
  calculateAddOnsTotal,
  calculateCheckoutTotal,
  calculateRentalDays,
  formatPriceAmount,
  hasValidPrice,
  INSURANCE_FEE_PER_DAY,
  type AddOnId,
} from '@/lib/pricing';
import CommentSection from '@/components/CommentSection';
import RatingBreakdownBar, { breakdownToScores, canShowBreakdown } from '@/components/RatingBreakdownBar';
import { BookingWidget } from '@/components/ui/BookingWidget';
import { MarketplaceDisclaimer } from '@/components/MarketplaceDisclaimer';
import { PartnerVerifiedBadge } from '@/components/ui/PartnerVerifiedBadge';
import { FavoriteButton } from '@/components/FavoriteButton';
import { buildContactWhatsAppUrl } from '@/lib/whatsapp';

const isIsoDay = (value: string | null): value is string => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '');

const CAR_DETAILS_COPY = {
  ar: {
    loadingDetails: 'جاري تحميل تفاصيل الإعلان...',
    invalidListingId: 'معرّف الإعلان غير صالح أو مفقود من الرابط.',
    listingUnavailable: 'الإعلان المطلوب غير متاح حالياً.',
    chooseListingFromSearch: 'يرجى اختيار إعلان من صفحة البحث.',
    notSpecified: 'غير محدد',
    rentalAgency: 'المؤجر على ALTUSplace',
    seoDefaultTitle: 'كراء السيارات والعقارات في المغرب',
    seoCarTitle: (name: string, city: string) => `${name} — كراء سيارات في ${city} | ALTUSplace`,
    seoDescriptionWithPrice: (name: string, city: string, price: string, unit: string) =>
      `استأجر ${name} في ${city} بسعر ${price} ${unit} عبر ALTUSplace مع دفع آمن وتأمين شامل.`,
    seoDescription: (name: string, city: string) =>
      `استأجر ${name} في ${city} عبر ALTUSplace مع دفع آمن وتأمين شامل.`,
    seoDefaultDescription: 'اكتشف عروض كراء السيارات والعقارات من شركاء محليين موثوقين في المغرب.',
    shareText: (name: string, city: string) => `استأجر ${name} في ${city} عبر منصة ALTUSplace الرائدة!`,
    linkCopied: 'تم نسخ رابط العرض بنجاح',
    datesRequired: 'يرجى تحديد تاريخ الاستلام والإرجاع',
    carSchemaDescription: (name: string, city: string, price?: string, unit?: string) =>
      price && unit
        ? `سيارة ${name} للإيجار في ${city} بسعر ${price} ${unit}.`
        : `سيارة ${name} للإيجار في ${city}.`,
    carsBreadcrumb: 'سيارات للكراء في المغرب',
    shareLabel: 'مشاركة:',
    whatsapp: 'واتساب',
    facebook: 'فيسبوك',
    copyLink: 'نسخ الرابط',
    copied: 'تم النسخ',
    imageLabel: 'صورة',
    imageAria: (index: number) => `صورة ${index}`,
    carSummary: 'سيارة مجهزة بالكامل لتلبية كافة احتياجاتك في السفر والتنقل داخل المدن والمطارات المغربية بأعلى معايير الأمان والرفاهية.',
    transmissionLabel: 'ناقل الحركة',
    seatsLabel: 'المقاعد',
    fuelLabel: 'نوع الوقود',
    yearLabel: 'سنة الصنع',
    seatsValue: (seats: number) => `${seats} مقاعد`,
    featuresTitle: 'مميزات السيارة والرفاهية',
    addOnsTitle: 'إضافات الحجز',
    fullCoverage: 'تأمين شامل كل يوم',
    fullCoverageNote: (fee: number, unit: string) => `تغطية كاملة ${fee} ${unit}`,
    babySeat: 'كرسي أطفال',
    addOnsNote: 'تُضاف الاختيارات تلقائياً إلى ملخص الدفع الآمن',
    agencyNote: 'تفتح محادثة واتساب للاستفسار، بينما يتم تأكيد الحجز وإرفاق الوثائق عبر صفحة الدفع الآمنة.',
    termsTitle: 'شروط الكراء',
    termsDeposit: 'الضمان',
    termsDepositNote: 'مبلغ مسترد، كيتخلص عند الوكالة وكيرجع ليك من بعد إرجاع السيارة.',
    termsFranchise: 'الفرانشيز',
    termsFranchiseNote: 'أقصى مبلغ كيبقى على عاتقك فحالة حادث.',
    termsMileage: 'الكيلومتراج',
    termsMileageUnlimited: 'بلا حدود',
    termsMileageLimited: (km: number) => `${km} كلم فالنهار`,
    termsFuel: 'سياسة الوقود',
    termsFuelFullToFull: 'مليان / مليان — كترجعها بنفس المستوى',
    termsFuelSameLevel: 'نفس المستوى ديال الوقود',
    termsAge: 'السن الأدنى للسائق',
    termsAgeValue: (age: number) => `${age} عام`,
    termsLicence: 'أقدمية رخصة السياقة',
    termsLicenceValue: (years: number) => (years === 1 ? 'عام واحد على الأقل' : `${years} سنين على الأقل`),
    termsCancellation: 'إلغاء الحجز',
    termsCancellationFlexible: 'إلغاء مجاني حتى 48 ساعة قبل الاستلام',
    termsCancellationModerate: 'إلغاء مجاني حتى 7 أيام قبل الاستلام',
    termsCancellationStrict: 'الحجز غير قابل للإلغاء من بعد التأكيد',
    termsConfirmationInstant: 'تأكيد فوري — الحجز كيتأكد دغيا',
    termsConfirmationRequest: 'طلب حجز — الوكالة كتأكد قبل التسليم',
    termsNote: 'هاد الشروط كتلتزم بيها الوكالة اللي كتكري ليك. الدفع والضمان كيتمو مباشرة مع الوكالة: ALTUSplace مجانية للوكالات — 0 درهم، بلا كوميسيون وبلا اشتراك، وما كتحتافظش بالفلوس.',
    termsAgencyLink: 'شوف صفحة الوكالة',
  },
  fr: {
    loadingDetails: 'Chargement des détails de l’annonce...',
    invalidListingId: 'Identifiant de l’annonce invalide ou absent du lien.',
    listingUnavailable: 'Cette annonce n’est pas disponible pour le moment.',
    chooseListingFromSearch: 'Veuillez choisir une annonce depuis la page de recherche.',
    notSpecified: 'Non précisé',
    rentalAgency: 'Loueur sur ALTUSplace',
    seoDefaultTitle: 'Location de voitures et d’immeubles au Maroc',
    seoCarTitle: (name: string, city: string) => `${name} — location de voitures à ${city} | ALTUSplace`,
    seoDescriptionWithPrice: (name: string, city: string, price: string, unit: string) =>
      `Louez ${name} à ${city} pour ${price} ${unit} sur ALTUSplace, avec paiement sécurisé et assurance complète.`,
    seoDescription: (name: string, city: string) =>
      `Louez ${name} à ${city} sur ALTUSplace, avec paiement sécurisé et assurance complète.`,
    seoDefaultDescription: 'Découvrez les offres de location de voitures et d’immeubles de partenaires locaux fiables au Maroc.',
    shareText: (name: string, city: string) => `Louez ${name} à ${city} sur ALTUSplace, la plateforme de référence !`,
    linkCopied: 'Lien de l’annonce copié avec succès',
    datesRequired: 'Veuillez indiquer les dates de prise en charge et de retour',
    carSchemaDescription: (name: string, city: string, price?: string, unit?: string) =>
      price && unit
        ? `${name} à louer à ${city} pour ${price} ${unit}.`
        : `${name} à louer à ${city}.`,
    carsBreadcrumb: 'Voitures à louer au Maroc',
    shareLabel: 'Partager :',
    whatsapp: 'WhatsApp',
    facebook: 'Facebook',
    copyLink: 'Copier le lien',
    copied: 'Copié',
    imageLabel: 'Photo',
    imageAria: (index: number) => `Photo ${index}`,
    carSummary: 'Une voiture entièrement équipée pour tous vos besoins de déplacement en ville et vers les aéroports marocains, avec sécurité et confort.',
    transmissionLabel: 'Boîte de vitesses',
    seatsLabel: 'Places',
    fuelLabel: 'Carburant',
    yearLabel: 'Année',
    seatsValue: (seats: number) => `${seats} places`,
    featuresTitle: 'Équipements et confort',
    addOnsTitle: 'Options de location',
    fullCoverage: 'Assurance tous risques par jour',
    fullCoverageNote: (fee: number, unit: string) => `Couverture complète ${fee} ${unit}`,
    babySeat: 'Siège bébé',
    addOnsNote: 'Les options sélectionnées sont ajoutées automatiquement au récapitulatif du paiement sécurisé.',
    agencyNote: 'WhatsApp ouvre une conversation pour vous renseigner ; la réservation est confirmée via la page de paiement sécurisé.',
    termsTitle: 'Conditions de location',
    termsDeposit: 'Caution',
    termsDepositNote: 'Montant remboursable, réglé à l’agence et restitué après le retour du véhicule.',
    termsFranchise: 'Franchise',
    termsFranchiseNote: 'Montant maximal qui reste à votre charge en cas de sinistre.',
    termsMileage: 'Kilométrage',
    termsMileageUnlimited: 'Illimité',
    termsMileageLimited: (km: number) => `${km} km par jour`,
    termsFuel: 'Carburant',
    termsFuelFullToFull: 'Plein / plein — retour au même niveau',
    termsFuelSameLevel: 'Retour au même niveau',
    termsAge: 'Âge minimum du conducteur',
    termsAgeValue: (age: number) => `${age} ans`,
    termsLicence: 'Ancienneté du permis',
    termsLicenceValue: (years: number) => (years === 1 ? '1 an minimum' : `${years} ans minimum`),
    termsCancellation: 'Annulation',
    termsCancellationFlexible: 'Annulation gratuite jusqu’à 48 h avant la prise en charge',
    termsCancellationModerate: 'Annulation gratuite jusqu’à 7 jours avant la prise en charge',
    termsCancellationStrict: 'Non annulable après confirmation',
    termsConfirmationInstant: 'Confirmation immédiate — la réservation est validée tout de suite',
    termsConfirmationRequest: 'Demande de réservation — l’agence confirme avant la remise',
    termsNote: 'Ces conditions sont celles de l’agence qui loue le véhicule. Le paiement et la caution se règlent directement avec elle : ALTUSplace est gratuit pour les agences — 0 dirham, aucune commission, aucun abonnement, et la plateforme ne détient pas l’argent.',
    termsAgencyLink: 'Voir la page de l’agence',
  },
  en: {
    loadingDetails: 'Loading listing details...',
    invalidListingId: 'The listing ID is missing or invalid in the link.',
    listingUnavailable: 'This listing is not available right now.',
    chooseListingFromSearch: 'Choose a listing from the search page.',
    notSpecified: 'Not specified',
    rentalAgency: 'Rental agency on ALTUSplace',
    seoDefaultTitle: 'Car and property rentals in Morocco',
    seoCarTitle: (name: string, city: string) => `${name} — car rental in ${city} | ALTUSplace`,
    seoDescriptionWithPrice: (name: string, city: string, price: string, unit: string) =>
      `Rent ${name} in ${city} for ${price} ${unit} on ALTUSplace, with secure payment and full coverage.`,
    seoDescription: (name: string, city: string) =>
      `Rent ${name} in ${city} on ALTUSplace, with secure payment and full coverage.`,
    seoDefaultDescription: 'Explore car and property rentals from trusted local partners across Morocco.',
    shareText: (name: string, city: string) => `Rent ${name} in ${city} through ALTUSplace, the leading platform!`,
    linkCopied: 'Listing link copied successfully',
    datesRequired: 'Please select pickup and return dates',
    carSchemaDescription: (name: string, city: string, price?: string, unit?: string) =>
      price && unit
        ? `${name} for rent in ${city} for ${price} ${unit}.`
        : `${name} for rent in ${city}.`,
    carsBreadcrumb: 'Cars for rent in Morocco',
    shareLabel: 'Share:',
    whatsapp: 'WhatsApp',
    facebook: 'Facebook',
    copyLink: 'Copy link',
    copied: 'Copied',
    imageLabel: 'Photo',
    imageAria: (index: number) => `Photo ${index}`,
    carSummary: 'A fully equipped car for every trip around Moroccan cities and airports, with the highest safety and comfort standards.',
    transmissionLabel: 'Transmission',
    seatsLabel: 'Seats',
    fuelLabel: 'Fuel type',
    yearLabel: 'Model year',
    seatsValue: (seats: number) => `${seats} seats`,
    featuresTitle: 'Features and comfort',
    addOnsTitle: 'Rental add-ons',
    fullCoverage: 'Full coverage per day',
    fullCoverageNote: (fee: number, unit: string) => `Full coverage ${fee} ${unit}`,
    babySeat: 'Baby seat',
    addOnsNote: 'Selected add-ons are added automatically to the secure checkout summary.',
    agencyNote: 'WhatsApp opens a chat for questions; booking confirmation and document upload happen on the secure checkout page.',
    termsTitle: 'Rental terms',
    termsDeposit: 'Deposit',
    termsDepositNote: 'Refundable amount, paid at the agency and returned after the car comes back.',
    termsFranchise: 'Excess',
    termsFranchiseNote: 'The most you pay towards damage in case of an incident.',
    termsMileage: 'Mileage',
    termsMileageUnlimited: 'Unlimited',
    termsMileageLimited: (km: number) => `${km} km per day`,
    termsFuel: 'Fuel policy',
    termsFuelFullToFull: 'Full to full — return it at the same level',
    termsFuelSameLevel: 'Return at the same level',
    termsAge: 'Minimum driver age',
    termsAgeValue: (age: number) => `${age} years`,
    termsLicence: 'Licence held for',
    termsLicenceValue: (years: number) => (years === 1 ? 'At least 1 year' : `At least ${years} years`),
    termsCancellation: 'Cancellation',
    termsCancellationFlexible: 'Free cancellation up to 48 hours before pickup',
    termsCancellationModerate: 'Free cancellation up to 7 days before pickup',
    termsCancellationStrict: 'Not cancellable once confirmed',
    termsConfirmationInstant: 'Instant confirmation — the booking is confirmed straight away',
    termsConfirmationRequest: 'Request to book — the agency confirms before handover',
    termsNote: 'These terms are the renting agency’s. Payment and the deposit are settled directly with the agency: ALTUSplace is free for agencies — 0 dirham, no commission, no subscription, and the platform never holds the money.',
    termsAgencyLink: 'See the agency page',
  },
} as const;

export default function CarDetails() {
  const [, params] = useRoute('/car/:id');
  const [, setLocation] = useLocation();
  const searchParams = new URLSearchParams(useSearch());
  const { t, language, direction } = useLanguage();
  const copy = CAR_DETAILS_COPY[language] ?? CAR_DETAILS_COPY.en;
  const locale = getLocaleForLanguage(language);

  const carId = params?.id || '';
  const parsedListingId = Number(carId);
  const numericListingId = Number.isInteger(parsedListingId) && parsedListingId > 0 ? parsedListingId : null;
  const listingQuery = trpc.listings.getById.useQuery(
    { id: numericListingId! },
    { enabled: numericListingId !== null },
  );
  const listing = listingQuery.data;
  const staticCar = numericListingId === null
    ? LISTINGS.find((item) => item.id === carId && item.type === 'car')
    : undefined;
  const car = listing ? {
    id: String(listing.id),
    name: listing.title,
    brand: listing.title.split(' ')[0] || 'ALTUSplace',
    cityName: listing.city,
    pricePerDay: listing.pricePerDay,
    image: listing.images?.[0] || listing.imageUrl || '',
    images: listing.images?.length ? listing.images : listing.imageUrl ? [listing.imageUrl] : [],
    transmission: listing.transmission || copy.notSpecified,
    fuel: listing.fuelType || copy.notSpecified,
    seats: listing.seats && listing.seats > 0 ? listing.seats : copy.notSpecified,
    year: listing.year ? String(listing.year) : copy.notSpecified,
    features: listing.amenities ? listing.amenities.split(',').map((item) => item.trim()).filter(Boolean) : [],
    agency: {
      name: listing.agencyName || copy.rentalAgency,
      address: listing.city,
      whatsapp: listing.whatsappNumber || '',
    },
  } : staticCar ? {
    id: staticCar.id,
    name: staticCar.title,
    brand: staticCar.title.split(' ')[0] || 'ALTUSplace',
    cityName: staticCar.city,
    pricePerDay: staticCar.pricePerUnit,
    image: staticCar.image,
    images: staticCar.image ? [staticCar.image] : [],
    transmission: staticCar.specs?.transmission || copy.notSpecified,
    fuel: staticCar.specs?.fuel || copy.notSpecified,
    seats: 5,
    year: copy.notSpecified,
    features: staticCar.features || [],
    agency: { name: staticCar.providerName || copy.rentalAgency, address: staticCar.city, whatsapp: '' },
  } : null;

  // Rental terms. The API returns them on every listing (NOT NULL columns with
  // defaults), but a stale cached payload or a static demo listing can omit
  // them, so each value falls back to the same default the database uses.
  const terms = {
    deposit: Number(listing?.depositAmount ?? 5000),
    franchise: Number(listing?.franchiseAmount ?? 5000),
    mileagePolicy: listing?.mileagePolicy === 'unlimited' ? 'unlimited' : 'limited',
    mileageKm: Number(listing?.mileageKmPerDay ?? 200),
    fuelPolicy: listing?.fuelPolicy === 'same_level' ? 'same_level' : 'full_to_full',
    minAge: Number(listing?.minDriverAge ?? 21),
    licenceYears: Number(listing?.minLicenceYears ?? 1),
    cancellation: (listing?.cancellationPolicy === 'moderate' || listing?.cancellationPolicy === 'strict'
      ? listing.cancellationPolicy
      : 'flexible') as 'flexible' | 'moderate' | 'strict',
    confirmation: (listing?.confirmationMode === 'instant' ? 'instant' : 'request') as 'instant' | 'request',
  };
  const cancellationText = terms.cancellation === 'strict'
    ? copy.termsCancellationStrict
    : terms.cancellation === 'moderate'
      ? copy.termsCancellationModerate
      : copy.termsCancellationFlexible;

  // Partner-verified badge: only onboarded `partner` accounts get the gold badge.
  const providerVerified = listing?.ownerRole === "partner" || Boolean(staticCar?.providerVerified);

  // SEO must be computed before the loading/not-found early returns so crawlers
  // always receive a canonical + robots directive, even for stale listing ids.
  const seoTitle = car
    ? copy.seoCarTitle(car.name, car.cityName)
    : `ALTUSplace | ${copy.seoDefaultTitle}`;
  const seoDescription = car
    ? hasValidPrice(car.pricePerDay)
      ? copy.seoDescriptionWithPrice(car.name, car.cityName, formatPriceAmount(Number(car.pricePerDay)), t("madPerDay"))
      : copy.seoDescription(car.name, car.cityName)
    : copy.seoDefaultDescription;
  useSEO({
    title: seoTitle,
    description: seoDescription,
    path: `/car/${carId}`,
    image: car?.image || undefined,
    type: 'product',
    robots: car ? 'index, follow, max-image-preview:large' : 'noindex, follow',
  });

  const [startDate, setStartDate] = useState<string>(() => {
    const param = searchParams.get('startDate');
    if (isIsoDay(param)) return param;
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return date.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState<string>(() => {
    const param = searchParams.get('endDate');
    if (isIsoDay(param)) return param;
    const date = new Date();
    date.setDate(date.getDate() + 6);
    return date.toISOString().slice(0, 10);
  });
  const [includeInsurance, setIncludeInsurance] = useState(true);
  const [includeBabySeat, setIncludeBabySeat] = useState(false);

  const [copiedLink, setCopiedLink] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  // `retry: 1`: the default three retries kept the availability lookup in a
  // loading state for long enough that the page looked stuck. One retry is
  // enough for a transient blip; after that the calendar says so instead of
  // silently showing every date as free.
  const bookedDatesQuery = trpc.listings.getBookedDates.useQuery(
    { listingId: numericListingId! },
    { enabled: numericListingId !== null && Boolean(car), retry: 1 },
  );
  const bookedDatesData = bookedDatesQuery.data;
  const reviewsQuery = trpc.reviews.listByListing.useQuery(
    { listingId: numericListingId! },
    { enabled: numericListingId !== null && Boolean(car) },
  );
  const summaryQuery = trpc.reviews.summary.useQuery(
    { listingId: numericListingId! },
    { enabled: numericListingId !== null && Boolean(car) },
  );
  const trackWhatsAppMutation = trpc.listings.trackEvent.useMutation();
  const reviews = reviewsQuery.data ?? [];
  const summary = summaryQuery.data ?? { average: 0, count: 0 };

  // Offer availability for the current selection, feeding both the JSON-LD
  // Offer and (indirectly) the checkout guard. Unavailable/errored lookups
  // fall back to InStock rather than over-claiming OutOfStock.
  const blockedRanges = normalizeBlockedRanges(bookedDatesData ?? []);
  const availability = isRangeBlocked(startDate, endDate, blockedRanges)
    ? "https://schema.org/OutOfStock"
    : "https://schema.org/InStock";

  // Conversion funnel: a listing view, fired once the car is resolved.
  useEffect(() => {
    if (!car) return;
    trackEvent("view_listing", {
      listing_id: numericListingId ?? car.id,
      listing_type: "car",
      city: car.cityName,
    });
  }, [car?.id]);

  if (listingQuery.isLoading) {
    return <div dir={direction} className="min-h-screen flex items-center justify-center bg-bg-page text-ink-primary">{copy.loadingDetails}</div>;
  }
  
  // Missing or invalid listing ID — show friendly message before query
  if (numericListingId === null && !staticCar) {
    return (
      <div dir={direction} className="min-h-screen flex flex-col gap-4 items-center justify-center bg-bg-page text-ink-primary">
        <p>{copy.invalidListingId}</p>
        <p className="text-sm text-ink-secondary">{copy.chooseListingFromSearch}</p>
        <Button onClick={() => setLocation('/search')}>{t("back")}</Button>
      </div>
    );
  }

  if (!car) {
    return (
      <div dir={direction} className="min-h-screen flex flex-col gap-4 items-center justify-center bg-bg-page text-ink-primary">
        <p>{t("listingsLoadError")}</p>
        <p className="text-sm text-ink-secondary">{copy.listingUnavailable}</p>
        <Button onClick={() => setLocation('/search')}>{t("back")}</Button>
      </div>
    );
  }

  const daysCount = calculateRentalDays(startDate, endDate) || 1;
  const dailyPrice = car.pricePerDay;
  const galleryImages = car.images?.length ? car.images : car.image ? [car.image] : [];
  const safeActive = galleryImages.length > 1 ? Math.min(activeImage, galleryImages.length - 1) : 0;
  const selectedAddOns = ([
    includeInsurance ? 'insurance' : null,
    includeBabySeat ? 'baby_seat' : null,
  ] as Array<AddOnId | null>).filter((value): value is AddOnId => value !== null);
  const insurancePrice = includeInsurance ? calculateAddOnsTotal(['insurance'], daysCount) : 0;
  const babySeatPrice = includeBabySeat ? calculateAddOnsTotal(['baby_seat'], daysCount) : 0;
  const whatsappUrl = buildContactWhatsAppUrl(
    listing?.whatsappNumber ?? '',
    t("waMessage").replace("{title}", car.name).replace("{city}", car.cityName),
  );

  const handleShare = (platform: string) => {
    const url = window.location.href;
    const text = copy.shareText(car.name, car.cityName);
    if (platform === 'whatsapp') {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text + ' ' + url)}`, '_blank', 'noopener,noreferrer');
      trackEvent("whatsapp_handoff", {
        listing_id: numericListingId ?? car.id,
        listing_type: "car",
        context: "share",
      });
    } else if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer');
    } else if (platform === 'copy') {
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success(copy.linkCopied);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleWhatsAppContact = () => {
    if (numericListingId !== null) {
      trackWhatsAppMutation.mutate({ listingId: numericListingId, eventType: "whatsapp_click" });
    }
    trackEvent("whatsapp_handoff", {
      listing_id: numericListingId ?? car.id,
      listing_type: "car",
      context: "contact_agency",
    });
  };

  const handleProceedBooking = (dates?: { checkIn: string; checkOut: string }) => {
    const start = dates?.checkIn ?? startDate;
    const end = dates?.checkOut ?? endDate;
    if (!start || !end) {
      toast.error(copy.datesRequired);
      return;
    }
    const selectedDays = calculateRentalDays(start, end) || 1;
    const checkoutParams = new URLSearchParams({
      listingId: String(car.id),
      title: car.name,
      pricePerDay: String(dailyPrice),
      days: String(selectedDays),
      startDate: start,
      endDate: end,
    });
    if (selectedAddOns.length > 0) checkoutParams.set('addOns', selectedAddOns.join(','));
    trackEvent("initiate_booking", {
      listing_id: numericListingId ?? car.id,
      listing_type: "car",
      value: calculateCheckoutTotal(dailyPrice, selectedDays, selectedAddOns).total,
      currency: "MAD",
      check_in: start,
      check_out: end,
      nights: selectedDays,
    });
    setLocation(`/checkout?${checkoutParams.toString()}`);
  };

  const carSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": `${car.brand} ${car.name}`,
    "image": galleryImages,
    "description": car.features
      ? car.features.join(', ')
      : copy.carSchemaDescription(car.name, car.cityName, hasValidPrice(car.pricePerDay) ? formatPriceAmount(Number(car.pricePerDay)) : undefined, t("madPerDay")),
    "brand": {
      "@type": "Brand",
      "name": car.brand
    },
    "offers": {
      "@type": "Offer",
      "priceCurrency": "MAD",
      "price": car.pricePerDay,
      "availability": availability,
      "validFrom": startDate,
      "priceValidUntil": endDate,
      "areaServed": car.cityName,
      "url": `${SITE_URL}/car/${car.id}`
    },
    ...(reviews.length > 0 && Number(summary.average) > 0
      ? {
          "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": Number(summary.average) || 0,
            "reviewCount": reviews.length,
          },
        }
      : {}),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "ALTUSplace", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": copy.carsBreadcrumb, "item": `${SITE_URL}/search` },
      { "@type": "ListItem", "position": 3, "name": `${car.brand} ${car.name}`, "item": `${SITE_URL}/car/${car.id}` },
    ],
  };

  return (
    <div dir={direction} className="min-h-screen bg-bg-page py-10 px-4 pb-28 text-ink-primary sm:px-6 md:pb-20 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(carSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />
      <div className="container mx-auto px-4 space-y-8">
        
        {/* Breadcrumb */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <span onClick={() => setLocation('/')} className="hover:text-accent-clay cursor-pointer">{t("home")}</span>
            <ChevronRight className="w-3 h-3 rtl:-scale-x-100" aria-hidden="true" />
            <span onClick={() => setLocation('/search')} className="hover:text-accent-clay cursor-pointer">{t("cars")}</span>
            <ChevronRight className="w-3 h-3 rtl:-scale-x-100" aria-hidden="true" />
            <span className="text-ink-primary font-semibold">{car.name}</span>
          </div>

          {/* Share Buttons */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-secondary flex items-center gap-1"><Share2 className="w-3.5 h-3.5 text-accent-amber" aria-hidden="true" /> {copy.shareLabel}</span>
            {numericListingId !== null && (
              <FavoriteButton listingId={numericListingId} size="sm" />
            )}
            <button onClick={() => handleShare('whatsapp')} className="bg-accent-green text-[var(--primary-ink)] hover:opacity-90 px-3 py-1 rounded-xl text-xs font-bold transition-all border border-accent-green/30">
              {copy.whatsapp}
            </button>
            <button onClick={() => handleShare('facebook')} className="bg-accent-clay-soft text-accent-clay dark:text-accent-clay-hover hover:bg-accent-clay hover:text-[var(--primary-ink)] px-3 py-1 rounded-xl text-xs font-bold transition-all border border-accent-clay/30">
              {copy.facebook}
            </button>
            <button onClick={() => handleShare('copy')} className="bg-bg-muted text-ink-secondary hover:bg-bg-surface px-3 py-1 rounded-xl text-xs font-bold transition-all border border-border-default flex items-center gap-1">
              {copiedLink ? <Check className="w-3.5 h-3.5 text-accent-green" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copiedLink ? copy.copied : copy.copyLink}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-bg-surface border border-border-subtle rounded-3xl overflow-hidden shadow-card">
              <div className="relative h-96">
                <OptimizedImage src={galleryImages[safeActive] ?? car.image} alt={car.name} width={1200} height={675} widthHint={1200} sizes="(max-width: 1024px) 100vw, 66vw" className="w-full h-full object-cover" />
                <div className="absolute top-4 right-4 rtl:right-auto rtl:left-4 bg-bg-surface/90 backdrop-blur-md text-accent-amber font-bold px-4 py-1.5 rounded-2xl text-xs border border-border-default">
                  {car.cityName}
                </div>
                {reviews.length > 0 && (
                  <div className="absolute top-4 left-4 rtl:left-auto rtl:right-4 bg-bg-surface/95 backdrop-blur-md text-ink-primary px-3 py-1.5 rounded-2xl text-xs flex items-center gap-1.5 font-bold shadow-card border border-border-subtle">
                    <Star className="w-4 h-4 text-accent-amber fill-accent-amber" aria-hidden="true" />
                    <span>{summary.average.toFixed(1)}</span>
                    <span className="text-ink-secondary">({reviews.length})</span>
                  </div>
                )}
                {galleryImages.length > 1 && (
                  <div className="absolute bottom-3 inset-x-3 flex justify-center gap-2">
                    {galleryImages.map((src, i) => (
                      <button key={`${src}-${i}`} onClick={() => setActiveImage(i)} aria-label={copy.imageAria(i + 1)} className="cursor-pointer">
                        <OptimizedImage src={src} alt={`${car.name} — ${copy.imageLabel} ${i + 1}`} width={96} height={64} widthHint={96} sizes="64px" className={"h-12 w-16 rounded-lg object-cover border-2 " + (i === safeActive ? "border-accent-amber" : "border-border-default opacity-70 hover:opacity-100")} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-8 space-y-6">
                <div className="space-y-2 border-b border-border-subtle pb-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-xs text-accent-clay font-bold uppercase tracking-wider">{car.brand}</div>
                    {providerVerified && <PartnerVerifiedBadge />}
                  </div>
                  <h1 className="text-3xl font-black text-ink-primary">{car.name}</h1>
                  <p className="text-ink-secondary text-sm leading-relaxed">{copy.carSummary}</p>
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <CarIcon className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{copy.transmissionLabel}</div>
                    <div className="text-xs font-bold text-ink-primary">{car.transmission}</div>
                  </div>
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <Users className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{copy.seatsLabel}</div>
                    <div className="text-xs font-bold text-ink-primary">{typeof car.seats === "number" ? copy.seatsValue(car.seats) : car.seats}</div>
                  </div>
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <Fuel className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{copy.fuelLabel}</div>
                    <div className="text-xs font-bold text-ink-primary">{car.fuel}</div>
                  </div>
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <Calendar className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{copy.yearLabel}</div>
                    <div className="text-xs font-bold text-ink-primary">{car.year}</div>
                  </div>
                  <div className="bg-bg-muted border border-border-subtle p-4 rounded-2xl text-center space-y-1">
                    <MapPin className="w-5 h-5 text-accent-clay mx-auto" aria-hidden="true" />
                    <div className="text-[10px] text-ink-tertiary">{t("city")}</div>
                    <div className="text-xs font-bold text-ink-primary">{car.cityName}</div>
                  </div>
                </div>

                {/* Rental terms. Deposit, excess, mileage, fuel and the driver
                    requirements used to be discoverable only at the counter;
                    they belong on the page where the customer decides. */}
                <div className="space-y-4">
                  <h2 className="text-base font-bold text-ink-primary">{copy.termsTitle}</h2>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsDeposit}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{formatPriceAmount(terms.deposit)} MAD</dd>
                      <dd className="mt-0.5 text-[10px] leading-relaxed text-ink-secondary">{copy.termsDepositNote}</dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsFranchise}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{formatPriceAmount(terms.franchise)} MAD</dd>
                      <dd className="mt-0.5 text-[10px] leading-relaxed text-ink-secondary">{copy.termsFranchiseNote}</dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsMileage}</dt>
                      <dd className="text-xs font-bold text-ink-primary">
                        {terms.mileagePolicy === 'unlimited' ? copy.termsMileageUnlimited : copy.termsMileageLimited(terms.mileageKm)}
                      </dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsFuel}</dt>
                      <dd className="text-xs font-bold text-ink-primary">
                        {terms.fuelPolicy === 'same_level' ? copy.termsFuelSameLevel : copy.termsFuelFullToFull}
                      </dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsAge}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{copy.termsAgeValue(terms.minAge)}</dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsLicence}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{copy.termsLicenceValue(terms.licenceYears)}</dd>
                    </div>
                    <div className="bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl sm:col-span-2">
                      <dt className="text-[10px] text-ink-tertiary">{copy.termsCancellation}</dt>
                      <dd className="text-xs font-bold text-ink-primary">{cancellationText}</dd>
                    </div>
                  </dl>
                  <p className="text-[10px] leading-relaxed text-ink-secondary">{copy.termsNote}</p>
                </div>

                {/* Features. Car listings without an amenities list used to
                    render this heading over an empty grid, which reads as a
                    broken page; with no features there is nothing to show. */}
                {car.features.length > 0 && (
                  <div className="space-y-4">
                    <h2 className="text-base font-bold text-ink-primary">{copy.featuresTitle}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {car.features.map((feat, idx) => (
                        <div key={idx} className="flex items-center gap-2.5 bg-bg-muted border border-border-subtle px-4 py-3 rounded-2xl text-xs text-ink-secondary">
                          <CheckCircle2 className="w-4 h-4 text-accent-clay shrink-0" aria-hidden="true" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Agency Info Box */}
                <div className="bg-bg-surface border border-border-subtle p-6 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-accent-clay-soft border border-accent-clay rounded-2xl flex items-center justify-center text-accent-clay font-black text-xl">
                      {car.agency.name.charAt(0)}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h2 className="font-bold text-ink-primary text-base">{car.agency.name}</h2>

                      </div>
                      <p className="text-xs text-ink-secondary">{car.agency.address}</p>
                      {listing && (
                        <Link href={`/agency/${listing.ownerId}`} className="inline-block text-[11px] font-bold text-accent-clay hover:underline">
                          {copy.termsAgencyLink}
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="w-full sm:w-auto flex flex-col items-center gap-2">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleWhatsAppContact}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border-default px-5 py-3 text-xs font-bold text-ink-primary transition-colors hover:border-accent-clay hover:text-accent-clay sm:w-64"
                    >
                      <MessageCircle className="size-4" aria-hidden="true" /> {t("waContactAgency")}
                    </a>
                    <p className="text-[10px] text-ink-secondary text-center leading-relaxed">{copy.agencyNote}</p>
                  </div>
                </div>

                {/* Reviews Section */}
                {(reviewsQuery.isLoading || reviewsQuery.isSuccess) && (
                  <div className="space-y-6 pt-6 border-t border-border-subtle">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
                        <Star className="w-5 h-5 text-accent-amber fill-accent-amber" aria-hidden="true" />
                        <span>{t("reviewsSectionTitle")}{reviews.length > 0 && (<span className="text-accent-amber"> ({summary.average.toFixed(1)} ★ · {reviews.length})</span>)}</span>
                      </h2>
                    </div>

                    <p className="text-xs text-ink-secondary">{t("reviewsOnlyConfirmedNote")}</p>

                    <div className="space-y-4">
                      {reviewsQuery.isLoading ? (
                        <div className="bg-bg-muted border border-border-subtle p-6 rounded-3xl text-sm text-ink-secondary">{t("reviewsLoading")}</div>
                      ) : reviewsQuery.isError ? (
                        <div className="bg-accent-red-soft border border-accent-red p-6 rounded-3xl text-sm text-ink-primary">{t("reviewsLoadError")}</div>
                      ) : reviews.length === 0 ? (
                        <div className="bg-bg-muted border border-border-subtle p-6 rounded-3xl text-sm text-ink-secondary text-center">{t("reviewsNewEmpty")}</div>
                      ) : reviews.map((rev) => (
                      <div key={rev.id} className="bg-bg-muted border border-border-subtle p-6 rounded-3xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex flex-wrap items-center gap-2 font-bold text-ink-primary text-sm">
                            {rev.userName || t("reviewsAnonymousUser")}
                            {rev.isVerified && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-accent-green-soft px-2 py-0.5 text-[10px] font-bold text-accent-green">
                                <ShieldCheck className="h-3 w-3" aria-hidden="true" /> {t("reviewVerifiedBadge")}
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-ink-secondary">{new Date(rev.createdAt).toLocaleDateString(locale)}</span>
                        </div>
                        <div className="flex items-center gap-1 text-accent-amber">
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <Star key={i} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                        <p className="text-xs text-ink-secondary leading-relaxed">{rev.comment}</p>
                      </div>
                    ))}
                  </div>

                  </div>
                )}

                {/* Rating breakdown: hidden below 3 reviews, so the averages are meaningful. */}
                {listing && canShowBreakdown(listing.ratingBreakdown) && (
                  <div className="pt-6 border-t border-border-subtle">
                    <RatingBreakdownBar scores={breakdownToScores(listing.ratingBreakdown)} />
                  </div>
                )}

                {numericListingId !== null && <CommentSection listingId={numericListingId} />}

              </div>
            </div>
          </div>

          {/* Booking Card Sidebar */}
          <div className="lg:col-span-1 space-y-4">
            {bookedDatesQuery.isError && (
              <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-900">
                تعذر تحميل تواريخ الحجز لهذا العرض دابا. التأكيد النهائي كيتم مع الوكالة قبل التسليم.
              </p>
            )}
            {/* How this listing confirms. Shown before the customer picks dates
                so the promise on the page matches what happens after it. */}
            <div
              role="status"
              className={`rounded-2xl border p-3 text-[11px] font-bold leading-relaxed ${
                terms.confirmation === 'instant'
                  ? 'border-accent-green bg-accent-green-soft text-accent-green'
                  : 'border-border-default bg-bg-muted text-ink-secondary'
              }`}
            >
              {terms.confirmation === 'instant' ? copy.termsConfirmationInstant : copy.termsConfirmationRequest}
            </div>
            <BookingWidget
              pricePerDay={car.pricePerDay}
              currency="MAD"
              rating={summary.count > 0 ? summary.average : undefined}
              reviewCount={summary.count > 0 ? summary.count : undefined}
              initialCheckIn={startDate}
              initialCheckOut={endDate}
              selectedAddOns={selectedAddOns}
              onDatesChange={({ checkIn, checkOut }) => {
                setStartDate(checkIn);
                setEndDate(checkOut);
              }}
              onReserve={({ checkIn, checkOut }) => {
                handleProceedBooking({ checkIn, checkOut });
              }}
              onQuickDate={(mode) =>
                trackEvent("click_quick_date", {
                  listing_id: numericListingId ?? car.id,
                  listing_type: "car",
                  mode,
                })
              }
            />

            {/* Marketplace vs direct: legal disclosure (section 0 — nature of the service). */}
            <MarketplaceDisclaimer />

            {/* Add-on options — flow through to the secure checkout */}
            <div className="bg-bg-surface border border-border-subtle rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-ink-primary">{copy.addOnsTitle}</h2>
              <button
                type="button"
                onClick={() => setIncludeInsurance((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all text-end ${
                  includeInsurance ? 'border-accent-clay bg-accent-clay-soft' : 'border-border-default hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${includeInsurance ? 'border-accent-clay bg-accent-clay' : 'border-border-default'}`}>
                    {includeInsurance && <Check className="w-3.5 h-3.5 text-[var(--primary-ink)]" aria-hidden="true" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ink-primary">{copy.fullCoverage}</p>
                    <p className="text-[10px] text-ink-secondary flex items-center gap-1"><ShieldCheck className="w-3 h-3 text-accent-clay" aria-hidden="true" /> {copy.fullCoverageNote(INSURANCE_FEE_PER_DAY, t("madPerDay"))}</p>
                  </div>
                </div>
                <span className="text-xs font-black text-accent-clay">{insurancePrice > 0 ? `${formatPriceAmount(insurancePrice)} MAD` : ""}</span>
              </button>
              <button
                type="button"
                onClick={() => setIncludeBabySeat((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all text-end ${
                  includeBabySeat ? 'border-accent-clay bg-accent-clay-soft' : 'border-border-default hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${includeBabySeat ? 'border-accent-clay bg-accent-clay' : 'border-border-default'}`}>
                    {includeBabySeat && <Check className="w-3.5 h-3.5 text-[var(--primary-ink)]" aria-hidden="true" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ink-primary">{copy.babySeat}</p>
                    <p className="text-[10px] text-ink-secondary">{BABY_SEAT_FEE_PER_DAY} {t("madPerDay")}</p>
                  </div>
                </div>
                <span className="text-xs font-black text-accent-clay">{babySeatPrice > 0 ? `${formatPriceAmount(babySeatPrice)} MAD` : ""}</span>
              </button>
              <p className="text-[10px] text-ink-secondary text-center pt-1 border-t border-border-subtle">
                {copy.addOnsNote}
              </p>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
