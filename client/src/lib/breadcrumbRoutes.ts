/**
 * The language map behind the site-wide breadcrumb, kept out of the component so
 * a test can walk every route in the router and check its crumbs.
 *
 * The rule this file exists to enforce: every crumb comes from this map (or from
 * the page's own registered name). A path that is not here must never be
 * humanised into a crumb — that is how the English word "Property" and the slug
 * "Booking Steps" ended up inside Arabic trails.
 */
export type CrumbLanguage = "ar" | "fr" | "en";

export const ROUTE_NAMES: Record<string, Record<CrumbLanguage, string>> = {

  "/": {
    ar: "الرئيسية",
    fr: "Accueil",
    en: "Home"
  },
  "/partner-login": {
    ar: "دخول الوكالات",
    fr: "Connexion agences",
    en: "Agency sign-in"
  },
  "/search": {
    ar: "بحث الإعلانات",
    fr: "Recherche et offres",
    en: "Search & listings"
  },
  "/booking": {
    ar: "حجز موعد",
    fr: "Réservation",
    en: "Booking"
  },
  // The flow takes no payment: it records a booking request the agency then
  // confirms, and the customer pays the agency. "Complete the payment" headed
  // both the form and its success state, which is a promise the screen never
  // keeps — there is no payment step on this site.
  "/checkout": {
    ar: "طلب الحجز",
    fr: "Demande de réservation",
    en: "Booking request"
  },
  "/success": {
    ar: "تأكيد الحجز",
    fr: "Confirmation",
    en: "Confirmation"
  },
  "/dashboard": {
    ar: "لوحة المالك",
    fr: "Tableau de bord agence",
    en: "Agency dashboard"
  },
  "/admin": {
    ar: "لوحة المشرف العام",
    fr: "Administration",
    en: "Admin dashboard"
  },
  "/profile": {
    ar: "الملف الشخصي",
    fr: "Profil",
    en: "Profile"
  },
  "/add-car": {
    ar: "إضافة إعلان جديد",
    fr: "Ajouter une annonce",
    en: "Add listing"
  },
  "/my-bookings": {
    ar: "إدارة الحجوزات",
    fr: "Gérer les réservations",
    en: "Manage bookings"
  },
  "/help": {
    ar: "الدعم والمساعدة",
    fr: "Aide et support",
    en: "Help & support"
  },
  "/support-tickets": {
    ar: "تذاكر الدعم",
    fr: "Tickets de support",
    en: "Support tickets"
  },
  "/dispute-resolution": {
    ar: "حل النزاعات",
    fr: "Résolution des litiges",
    en: "Dispute resolution"
  },
  "/notifications": {
    ar: "الإشعارات",
    fr: "Notifications",
    en: "Notifications"
  },
  "/favorites": {
    ar: "المفضلة",
    fr: "Favoris",
    en: "Favorites"
  },
  "/privacy": {
    ar: "سياسة الخصوصية",
    fr: "Politique de confidentialité",
    en: "Privacy policy"
  },
  "/terms": {
    ar: "شروط الاستخدام",
    fr: "Conditions d'utilisation",
    en: "Terms of service"
  },
  "/host": {
    ar: "لوحة المالك",
    fr: "Tableau de bord propriétaire",
    en: "Host dashboard"
  },
  "/host-dashboard": {
    ar: "لوحة المالك",
    fr: "Tableau de bord propriétaire",
    en: "Host dashboard"
  },
  "/partner": {
    ar: "لوحة المالك",
    fr: "Tableau de partenaire",
    en: "Partner dashboard"
  },
  "/partner-dashboard": {
    ar: "لوحة المالك",
    fr: "Tableau de partenaire",
    en: "Partner dashboard"
  },
  "/blog": {
    ar: "المدونة",
    fr: "Blog",
    en: "Blog"
  },
  // The article pages carry their own short label, so the trail stops
  // humanising the URL slug into a sentence.
  "/blog/conditions-location-voiture-maroc": {
    ar: "شروط الكراء",
    fr: "Conditions de location",
    en: "Rental terms"
  },
  "/blog/reserver-voiture-en-ligne-maroc": {
    ar: "خطوات الحجز",
    fr: "Étapes de réservation",
    en: "Booking steps"
  },
  "/blog/preparer-agence-location-altusplace": {
    ar: "تحضير الوكالة",
    fr: "Préparer l'agence",
    en: "Agency prep"
  },
  "/agency": {
    ar: "الوكالات",
    fr: "Agences",
    en: "Agencies"
  },
  // `/car` and `/property` are detail-page families with no page of their own.
  // They were missing from this map, so the middle crumb fell through to the
  // slug humaniser and printed the English word "Car" / "Property" inside an
  // Arabic or French trail.
  // Families whose bare path was missing from the map, so their middle crumb
  // fell through to the slug humaniser and printed an English word in an Arabic
  // or French trail. Every root in KNOWN_ROOTS belongs here.
  "/city": {
    ar: "المدن",
    fr: "Villes",
    en: "Cities"
  },
  "/locations": {
    ar: "المدن",
    fr: "Villes",
    en: "Cities"
  },
  "/route": {
    ar: "الطرق",
    fr: "Trajets",
    en: "Routes"
  },
  "/faq": {
    ar: "أسئلة شائعة",
    fr: "FAQ",
    en: "FAQ"
  },
  "/contact": {
    ar: "اتصل بنا",
    fr: "Contact",
    en: "Contact"
  },
  "/become-partner": {
    ar: "كن شريك",
    fr: "Devenir partenaire",
    en: "Become a partner"
  },
  "/become-agency": {
    ar: "كن شريك",
    fr: "Devenir partenaire",
    en: "Become a partner"
  },
  "/conditions-utilisation": {
    ar: "شروط الاستخدام",
    fr: "Conditions d'utilisation",
    en: "Terms of service"
  },
  "/politique-confidentialite": {
    ar: "سياسة الخصوصية",
    fr: "Politique de confidentialité",
    en: "Privacy policy"
  },
  "/mentions-legales": {
    ar: "المعلومات القانونية",
    fr: "Mentions légales",
    en: "Legal notice"
  },
  "/refunds-cancellations": {
    ar: "الإلغاء والاسترداد",
    fr: "Annulations et remboursements",
    en: "Cancellations and refunds"
  },
  "/properties": {
    ar: "العقارات",
    fr: "Immobilier",
    en: "Property"
  },
  // Owner-issued reset link. The token segment is never a crumb of its own
  // (see the audit test's DYNAMIC_FAMILIES): it is a credential, not a title.
  "/reset-password": {
    ar: "كلمة السر",
    fr: "Mot de passe",
    en: "Password"
  },
  "/login": {
    ar: "تسجيل الدخول",
    fr: "Connexion",
    en: "Sign in"
  },
  "/register": {
    ar: "إنشاء حساب",
    fr: "Créer un compte",
    en: "Create an account"
  },
  "/agency/register": {
    ar: "تسجيل وكالة",
    fr: "Inscription agence",
    en: "Agency sign-up"
  },
  "/agency/login": {
    ar: "دخول الوكالات",
    fr: "Connexion agence",
    en: "Agency sign-in"
  },
  "/become-partner/car-rental": {
    ar: "طلب انضمام — وكالة كراء السيارات",
    fr: "Demande — agence de location de voitures",
    en: "Application — car rental agency"
  },
  "/become-partner/real-estate": {
    ar: "طلب انضمام — وكالة عقارية",
    fr: "Demande — agence immobilière",
    en: "Application — real estate agency"
  },
  "/admin/moderation": {
    ar: "مراجعة الإعلانات",
    fr: "Modération des annonces",
    en: "Listing moderation"
  },
  "/admin/super": {
    ar: "لوحة التحكم الشاملة",
    fr: "Supervision",
    en: "Super admin"
  },
  "/admin/super/dashboard": {
    ar: "لوحة التحكم الشاملة",
    fr: "Supervision",
    en: "Super admin"
  },
  "/admin/leads": {
    ar: "طلبات الكراء الطويل",
    fr: "Demandes longue durée",
    en: "Long-term leads"
  },
  "/agency-dashboard": {
    ar: "لوحة الوكالة",
    fr: "Tableau de bord agence",
    en: "Agency dashboard"
  },
  "/host/settings": {
    ar: "إعدادات الوكالة",
    fr: "Réglages de l'agence",
    en: "Agency settings"
  },
  "/messages": {
    ar: "الرسائل",
    fr: "Messages",
    en: "Messages"
  },
  "/voucher": {
    ar: "القسيمة",
    fr: "Bon",
    en: "Voucher"
  },
  "/properties/for-rent": {
    ar: "عقارات للكراء",
    fr: "Biens à louer",
    en: "Property for rent"
  },
  "/car": {
    ar: "السيارات",
    fr: "Voitures",
    en: "Cars"
  },
  "/property": {
    ar: "العقارات",
    fr: "Immobilier",
    en: "Property"
  },
  "/owner-login": {
    ar: "دخول المالكين",
    fr: "Connexion propriétaire",
    en: "Owner sign-in"
  },
  "/about": {
    ar: "من نحن",
    fr: "À propos",
    en: "About"
  },
  // The long-term rental section has one URL per language, but the crumb is the
  // same path for all three: the locale prefix is skipped before the lookup.
  "/long-term-rental": {
    ar: "الكراء الطويل",
    fr: "Location longue durée",
    en: "Long-term rental"
  },
};

/** Humanises an unknown path segment. Never used for a crumb on its own. */
export function humaniseSegment(segment: string): string {
  return segment
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** The mapped label for a path in a language, if the map knows it. */
export function mappedLabel(path: string, language: CrumbLanguage): string | undefined {
  return ROUTE_NAMES[path]?.[language];
}
