/**
 * The /profile page's words, in the three site languages.
 *
 * This page was the last one that stayed entirely Arabic on the French and
 * English site - the verification chip, the tabs, every label, the hints, the
 * save button, the theme block and the document title. A signed-in customer
 * lands here, so it was the most visible gap in the three-language promise.
 *
 * Nothing new is claimed here: every string is the Arabic one already on the
 * page, translated. The page keeps its own rule about what it shows - no phone
 * number or city that is not saved in the account.
 */
import type { Language } from "@/contexts/LanguageContext";

export type ProfileCopy = {
  docTitle: string;
  loading: string;
  authTitle: string;
  authBody: string;
  authCta: string;
  verifiedBadge: string;
  unverifiedBadge: string;
  emailMissing: string;
  displayNameFallback: string;
  tabInfo: string;
  tabBookings: (count: number) => string;
  tabInvoices: (count: number) => string;
  logout: string;
  logoutSuccess: string;
  logoutError: string;
  accountTitle: string;
  accountHint: string;
  nameLabel: string;
  namePlaceholder: string;
  emailLabel: string;
  whatsappLabel: string;
  whatsappHint: string;
  whatsappPlaceholder: string;
  rcLabel: string;
  rcHint: string;
  rcPlaceholder: string;
  saving: string;
  save: string;
  saveSuccess: string;
  saveError: string;
  themeTitle: string;
  themeCurrent: (dark: boolean) => string;
  themeToggle: string;
  bookingsTitle: string;
  bookingsLoadError: string;
  bookingListing: (id: number) => string;
  invoiceButton: string;
  noBookings: string;
  invoicesTitle: string;
  invoicesHint: string;
  invoicesLoadError: string;
  invoiceBooking: (id: number) => string;
  listingFallback: string;
  paymentPrefix: string;
  downloadPdf: string;
  noInvoices: string;
  status: Record<string, string>;
};

const ar: ProfileCopy = {
  docTitle: "الملف الشخصي | ALTUSplace",
  loading: "جاري تحميل بيانات الحساب...",
  authTitle: "تسجيل الدخول مطلوب",
  authBody: "سجّل دخولك لعرض ملفك الشخصي وحجوزاتك وفواتيرك.",
  authCta: "تسجيل الدخول",
  verifiedBadge: "حساب مصادق عليه",
  unverifiedBadge: "حساب غير موثق — تحقق من الهوية",
  emailMissing: "البريد غير متوفر",
  displayNameFallback: "مستخدم ALTUSplace",
  tabInfo: "البيانات الشخصية",
  tabBookings: (count) => `حجوزاتي (${count})`,
  tabInvoices: (count) => `فواتيري (${count})`,
  logout: "تسجيل الخروج",
  logoutSuccess: "تم تسجيل الخروج من حسابك.",
  logoutError: "تعذر تسجيل الخروج. حاول مرة أخرى.",
  accountTitle: "بيانات الحساب",
  accountHint: "هذه البيانات مصدرها جلسة المصادقة الحالية، ولا يتم عرض رقم هاتف أو مدينة غير محفوظين في الحساب.",
  nameLabel: "الاسم المعروض",
  namePlaceholder: "اسمك",
  emailLabel: "البريد الإلكتروني",
  whatsappLabel: "رقم واتساب للمؤجر",
  whatsappHint: "يظهر للمستأجر فقط بعد تأكيد الحجز.",
  whatsappPlaceholder: "2126XXXXXXXX",
  rcLabel: "السجل التجاري (RC)",
  rcHint: "يُدرج في عقد الكراء عند إنشاء العقد.",
  rcPlaceholder: "RC ...",
  saving: "جارٍ الحفظ...",
  save: "حفظ بيانات الحساب",
  saveSuccess: "تم حفظ بيانات التواصل والسجل التجاري في حسابك.",
  saveError: "تعذر حفظ بيانات الحساب.",
  themeTitle: "مظهر المنصة",
  themeCurrent: (dark) => `الوضع الحالي: ${dark ? "ليلي" : "نهاري"}`,
  themeToggle: "تبديل المظهر",
  bookingsTitle: "الحجوزات المرتبطة بحسابك",
  bookingsLoadError: "تعذر تحميل الحجوزات حالياً. حاول تحديث الصفحة.",
  bookingListing: (id) => `حجز إعلان رقم ${id}`,
  invoiceButton: "الفاتورة",
  noBookings: "لا توجد حجوزات مرتبطة بهذا الحساب بعد.",
  invoicesTitle: "الفواتير الإلكترونية",
  invoicesHint: "بيانات محفوظة في قاعدة البيانات",
  invoicesLoadError: "تعذر تحميل الفواتير حالياً.",
  invoiceBooking: (id) => `حجز #${id}`,
  listingFallback: "إعلان تأجير",
  paymentPrefix: "الدفع:",
  downloadPdf: "تنزيل PDF",
  noInvoices: "لا توجد فواتير لهذا الحساب بعد. ستظهر هنا بعد تسجيل الدفع.",
  status: {
    Pending: "قيد المراجعة",
    Confirmed: "مؤكد",
    Cancelled: "ملغى",
    Issued: "صادرة",
    Completed: "مكتمل",
    Succeeded: "تم الدفع",
    Paid: "تم الدفع",
    Failed: "فشل الدفع",
    Void: "ملغي",
    Rejected: "مرفوض",
  },
};

const fr: ProfileCopy = {
  docTitle: "Mon profil | ALTUSplace",
  loading: "Chargement des données du compte...",
  authTitle: "Connexion requise",
  authBody: "Connectez-vous pour voir votre profil, vos réservations et vos factures.",
  authCta: "Se connecter",
  verifiedBadge: "Compte vérifié",
  unverifiedBadge: "Compte non vérifié — vérifiez votre identité",
  emailMissing: "E-mail non renseigné",
  displayNameFallback: "Utilisateur ALTUSplace",
  tabInfo: "Données personnelles",
  tabBookings: (count) => `Mes réservations (${count})`,
  tabInvoices: (count) => `Mes factures (${count})`,
  logout: "Se déconnecter",
  logoutSuccess: "Vous êtes déconnecté.",
  logoutError: "Déconnexion impossible. Réessayez.",
  accountTitle: "Données du compte",
  accountHint: "Ces données viennent de la session en cours ; aucun numéro de téléphone ni ville non enregistrés dans le compte ne sont affichés.",
  nameLabel: "Nom affiché",
  namePlaceholder: "Votre nom",
  emailLabel: "E-mail",
  whatsappLabel: "Numéro WhatsApp du loueur",
  whatsappHint: "Visible par le locataire seulement après confirmation de la réservation.",
  whatsappPlaceholder: "2126XXXXXXXX",
  rcLabel: "Registre de commerce (RC)",
  rcHint: "Inscrit dans le contrat de location lors de sa création.",
  rcPlaceholder: "RC ...",
  saving: "Enregistrement...",
  save: "Enregistrer les données",
  saveSuccess: "Vos coordonnées et votre registre de commerce sont enregistrés.",
  saveError: "Impossible d'enregistrer les données du compte.",
  themeTitle: "Apparence de la plateforme",
  themeCurrent: (dark) => `Mode actuel : ${dark ? "sombre" : "clair"}`,
  themeToggle: "Changer l'apparence",
  bookingsTitle: "Réservations liées à votre compte",
  bookingsLoadError: "Impossible de charger les réservations. Actualisez la page.",
  bookingListing: (id) => `Réservation de l'annonce n° ${id}`,
  invoiceButton: "Facture",
  noBookings: "Aucune réservation liée à ce compte pour le moment.",
  invoicesTitle: "Factures électroniques",
  invoicesHint: "Données enregistrées dans la base",
  invoicesLoadError: "Impossible de charger les factures.",
  invoiceBooking: (id) => `Réservation #${id}`,
  listingFallback: "Annonce de location",
  paymentPrefix: "Paiement :",
  downloadPdf: "Télécharger le PDF",
  noInvoices: "Aucune facture pour ce compte. Elles apparaîtront après l'enregistrement du paiement.",
  status: {
    Pending: "En attente",
    Confirmed: "Confirmée",
    Cancelled: "Annulée",
    Issued: "Émise",
    Completed: "Terminée",
    Succeeded: "Payée",
    Paid: "Payée",
    Failed: "Paiement échoué",
    Void: "Annulée",
    Rejected: "Refusée",
  },
};

const en: ProfileCopy = {
  docTitle: "My profile | ALTUSplace",
  loading: "Loading your account data...",
  authTitle: "Sign in required",
  authBody: "Sign in to see your profile, bookings and invoices.",
  authCta: "Sign in",
  verifiedBadge: "Verified account",
  unverifiedBadge: "Unverified account — verify your identity",
  emailMissing: "No email on file",
  displayNameFallback: "ALTUSplace user",
  tabInfo: "Personal details",
  tabBookings: (count) => `My bookings (${count})`,
  tabInvoices: (count) => `My invoices (${count})`,
  logout: "Sign out",
  logoutSuccess: "You are signed out.",
  logoutError: "Could not sign out. Try again.",
  accountTitle: "Account details",
  accountHint: "This comes from the current session; no phone number or city that is not saved in the account is shown.",
  nameLabel: "Display name",
  namePlaceholder: "Your name",
  emailLabel: "Email",
  whatsappLabel: "WhatsApp number for the owner",
  whatsappHint: "Shown to the renter only after the booking is confirmed.",
  whatsappPlaceholder: "2126XXXXXXXX",
  rcLabel: "Commercial register (RC)",
  rcHint: "Included in the rental contract when it is created.",
  rcPlaceholder: "RC ...",
  saving: "Saving...",
  save: "Save account details",
  saveSuccess: "Your contact details and commercial register are saved.",
  saveError: "Could not save the account details.",
  themeTitle: "Platform appearance",
  themeCurrent: (dark) => `Current mode: ${dark ? "dark" : "light"}`,
  themeToggle: "Switch appearance",
  bookingsTitle: "Bookings linked to your account",
  bookingsLoadError: "Could not load bookings. Try refreshing the page.",
  bookingListing: (id) => `Booking for listing ${id}`,
  invoiceButton: "Invoice",
  noBookings: "No bookings are linked to this account yet.",
  invoicesTitle: "Electronic invoices",
  invoicesHint: "Data stored in the database",
  invoicesLoadError: "Could not load invoices.",
  invoiceBooking: (id) => `Booking #${id}`,
  listingFallback: "Rental listing",
  paymentPrefix: "Payment:",
  downloadPdf: "Download PDF",
  noInvoices: "No invoices for this account yet. They appear here once payment is recorded.",
  status: {
    Pending: "Pending",
    Confirmed: "Confirmed",
    Cancelled: "Cancelled",
    Issued: "Issued",
    Completed: "Completed",
    Succeeded: "Paid",
    Paid: "Paid",
    Failed: "Payment failed",
    Void: "Void",
    Rejected: "Rejected",
  },
};

export const PROFILE_COPY: Record<Language, ProfileCopy> = { ar, fr, en };

export function profileCopy(language: Language): ProfileCopy {
  return PROFILE_COPY[language] ?? PROFILE_COPY.ar;
}
