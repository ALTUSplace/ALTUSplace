/**
 * Copy for /my-bookings in the three languages the site serves.
 *
 * The page was Arabic end to end on the French and English site: the heading,
 * the buttons, the signed-out block and the footer note. Everything visible
 * comes from here (server/my-bookings-trilingual.audit.test.ts holds that line).
 *
 * The page paints its own dark surfaces (`bg-[#1C1C1E]`) on both themes, so its
 * colours are explicit values rather than theme tokens: the theme remaps
 * `amber-*` to the trust-blue ramp, which made the eyebrow and the primary
 * button navy on near-black.
 */
export type MyBookingsLanguage = "ar" | "fr" | "en";

type Block = {
  seoTitle: string;
  eyebrow: string;
  title: string;
  newBooking: string;
  checkingSession: string;
  signInTitle: string;
  signInBody: string;
  backToSearch: string;
  loadingBookings: string;
  loadErrorTitle: string;
  loadErrorBody: string;
  retry: string;
  empty: string;
  confirmed: string;
  statusLabels: Record<"Pending" | "Completed" | "Cancelled" | "Rejected", string>;
  listingFallback: (id: number) => string;
  city: string;
  cityFallback: string;
  total: string;
  preparing: string;
  contract: string;
  contractNotReady: string;
  invoicePdf: string;
  messageOther: string;
  support: string;
  cancelBooking: string;
  cancelConfirm: string;
  cancelDone: string;
  cancelRefused: string;
  cancelDialogTitle: string;
  cancelDialogConfirm: string;
  cancelDialogBack: string;
  cancelEmailFailed: string;
  cancelClosed: string;
  cancelDialogDates: string;
  cancelDialogListing: string;
  cancelDialogTotal: string;
  cancelledByAgency: string;
  cancelledNoShow: string;
  invoicesLoading: string;
  invoicesError: string;
  footerNote: string;
  toastInvoiceDownloaded: string;
  toastContractFailed: string;
};

const ar: Block = {
  seoTitle: "حجوزاتي | ALTUSplace",
  eyebrow: "سجل المستأجر",
  title: "حجوزاتي السابقة والحالية",
  newBooking: "حجز جديد",
  checkingSession: "جاري التحقق من الجلسة...",
  signInTitle: "تسجيل الدخول مطلوب لعرض حجوزاتك",
  signInBody: "قم بتسجيل الدخول أولاً للاطلاع على سجل حجوزاتك السابقة والحالية.",
  backToSearch: "العودة إلى صفحة البحث",
  loadingBookings: "جاري تحميل الحجوزات...",
  loadErrorTitle: "تعذر تحميل الحجوزات",
  loadErrorBody: "حدث خلل أثناء جلب حجوزاتك. حاول مرة أخرى في بضع ثوانٍ.",
  retry: "إعادة المحاولة",
  empty: "لا توجد حجوزات مرتبطة بحسابك حالياً.",
  confirmed: "مؤكد",
  statusLabels: { Pending: "قيد المراجعة", Completed: "مكتمل", Cancelled: "ملغي", Rejected: "مرفوض" },
  listingFallback: (id) => `الإعلان رقم ${id}`,
  city: "المدينة",
  cityFallback: "المغرب",
  total: "المجموع",
  preparing: "جاري التحضير...",
  contract: "عقد الكراء",
  contractNotReady: "عقد الكراء مازال ما تهيأش لهاد الحجز.",
  invoicePdf: "الفاتورة PDF",
  messageOther: "مراسلة الطرف الآخر",
  support: "الدعم",
  cancelBooking: "إلغاء الحجز",
  cancelConfirm: "واش بصح بغيت تلغي هاد الحجز؟ ما يمكنش ترجع فيه من هنا.",
  cancelDone: "تلغى الحجز، وتم إخبار الوكالة.",
  cancelRefused: "ما قدرناش نلغيو الحجز. عاود المحاولة ولا تواصل مع الدعم.",
  cancelDialogTitle: "إلغاء الحجز",
  cancelDialogConfirm: "نعم، ألغي الحجز",
  cancelDialogBack: "رجّعني",
  cancelEmailFailed: "تلغى الحجز، ولكن الإيميل ما تصيفطش. الوكالة كتشوف الإشعار فحسابها.",
  cancelClosed: "الكراء بدا، ما بقاش ممكن تلغي من هنا. تواصل مع الدعم.",
  cancelDialogDates: "التواريخ",
  cancelDialogListing: "الإعلان",
  cancelDialogTotal: "المبلغ الإجمالي",
  cancelledByAgency: "تلغى من طرف الوكالة",
  cancelledNoShow: "الوكالة لغات الحجز حيت الزبون ما جاش يستلم السيارة.",
  invoicesLoading: "جاري تحميل الفواتير...",
  invoicesError: "تعذر تحميل الفواتير؛ يمكنك إعادة المحاولة من صفحة الملف الشخصي.",
  footerNote: "الفواتير مستخرجة من قاعدة البيانات، وعقود الكراء نماذج تقنية يجب مراجعتها من طرف مهني قانوني مغربي قبل التوقيع.",
  toastInvoiceDownloaded: "تم تنزيل الفاتورة الإلكترونية بصيغة PDF.",
  toastContractFailed: "تعذر الوصول إلى عقد هذا الحجز.",
};

const fr: Block = {
  seoTitle: "Mes réservations | ALTUSplace",
  eyebrow: "Espace locataire",
  title: "Mes réservations passées et en cours",
  newBooking: "Nouvelle réservation",
  checkingSession: "Vérification de la session...",
  signInTitle: "Connectez-vous pour voir vos réservations",
  signInBody: "Connectez-vous d'abord pour consulter vos réservations passées et en cours.",
  backToSearch: "Retour à la recherche",
  loadingBookings: "Chargement des réservations...",
  loadErrorTitle: "Impossible de charger les réservations",
  loadErrorBody: "Une erreur est survenue pendant le chargement de vos réservations. Réessayez dans quelques secondes.",
  retry: "Réessayer",
  empty: "Aucune réservation liée à votre compte pour le moment.",
  confirmed: "Confirmée",
  statusLabels: { Pending: "En attente", Completed: "Terminée", Cancelled: "Annulée", Rejected: "Refusée" },
  listingFallback: (id) => `Annonce n° ${id}`,
  city: "Ville",
  cityFallback: "Maroc",
  total: "Total",
  preparing: "Préparation...",
  contract: "Contrat de location",
  contractNotReady: "Le contrat de location n'est pas encore prêt pour cette réservation.",
  invoicePdf: "Facture PDF",
  messageOther: "Contacter l'autre partie",
  support: "Assistance",
  cancelBooking: "Annuler la réservation",
  cancelConfirm: "Voulez-vous vraiment annuler cette réservation ? Cette action ne peut pas être défaite ici.",
  cancelDone: "Réservation annulée, l'agence a été prévenue.",
  cancelRefused: "L'annulation n'a pas abouti. Réessayez ou contactez l'assistance.",
  cancelDialogTitle: "Annuler la réservation",
  cancelDialogConfirm: "Oui, annuler",
  cancelDialogBack: "Retour",
  cancelEmailFailed: "Réservation annulée, mais l'e-mail n'a pas pu être envoyé. L'agence voit la notification dans son compte.",
  cancelClosed: "La location a commencé : l'annulation passe par l'assistance.",
  cancelDialogDates: "Dates",
  cancelDialogListing: "Annonce",
  cancelDialogTotal: "Montant total",
  cancelledByAgency: "Annulée par l'agence",
  cancelledNoShow: "L'agence a annulé la réservation : le véhicule n'a pas été retiré.",
  invoicesLoading: "Chargement des factures...",
  invoicesError: "Impossible de charger les factures ; réessayez depuis la page de votre profil.",
  footerNote: "Les factures proviennent de la base de données, et les contrats de location sont des modèles techniques à faire vérifier par un professionnel du droit marocain avant signature.",
  toastInvoiceDownloaded: "Facture téléchargée au format PDF.",
  toastContractFailed: "Impossible d'accéder au contrat de cette réservation.",
};

const en: Block = {
  seoTitle: "My bookings | ALTUSplace",
  eyebrow: "Renter space",
  title: "My past and current bookings",
  newBooking: "New booking",
  checkingSession: "Checking your session...",
  signInTitle: "Sign in to see your bookings",
  signInBody: "Sign in first to see your past and current bookings.",
  backToSearch: "Back to search",
  loadingBookings: "Loading bookings...",
  loadErrorTitle: "Could not load your bookings",
  loadErrorBody: "Something went wrong while loading your bookings. Try again in a few seconds.",
  retry: "Try again",
  empty: "No bookings tied to your account yet.",
  confirmed: "Confirmed",
  statusLabels: { Pending: "Pending review", Completed: "Completed", Cancelled: "Cancelled", Rejected: "Rejected" },
  listingFallback: (id) => `Listing #${id}`,
  city: "City",
  cityFallback: "Morocco",
  total: "Total",
  preparing: "Preparing...",
  contract: "Rental contract",
  contractNotReady: "The rental contract is not ready for this booking yet.",
  invoicePdf: "Invoice PDF",
  messageOther: "Message the other party",
  support: "Support",
  cancelBooking: "Cancel booking",
  cancelConfirm: "Cancel this booking? This cannot be undone here.",
  cancelDone: "Booking cancelled, the agency has been told.",
  cancelRefused: "The cancellation did not go through. Try again or contact support.",
  cancelDialogTitle: "Cancel booking",
  cancelDialogConfirm: "Yes, cancel",
  cancelDialogBack: "Go back",
  cancelEmailFailed: "Booking cancelled, but the email could not be sent. The agency sees the notification in its account.",
  cancelClosed: "The rental has started: cancellation goes through support.",
  cancelDialogDates: "Dates",
  cancelDialogListing: "Listing",
  cancelDialogTotal: "Total",
  cancelledByAgency: "Cancelled by the agency",
  cancelledNoShow: "The agency cancelled the booking: the vehicle was not collected.",
  invoicesLoading: "Loading invoices...",
  invoicesError: "Could not load the invoices; try again from your profile page.",
  footerNote: "Invoices come from the database, and rental contracts are technical templates that a Moroccan legal professional should review before signing.",
  toastInvoiceDownloaded: "Invoice downloaded as a PDF.",
  toastContractFailed: "Could not reach the contract for this booking.",
};

export const MY_BOOKINGS_COPY: Record<MyBookingsLanguage, Block> = { ar, fr, en };

export function myBookingsCopy(language: string | null | undefined): Block {
  return language === "fr" || language === "en" ? MY_BOOKINGS_COPY[language] : MY_BOOKINGS_COPY.ar;
}
