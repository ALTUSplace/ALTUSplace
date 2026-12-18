import { Link, useLocation } from "wouter";
import { ChevronLeft, Home } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { classifySpaPath } from "@shared/routes/spaPaths";
import { useBreadcrumbLabelValue } from "@/lib/breadcrumbLabel";

const routeNames: Record<string, Record<string, string>> = {
  "/": {
    ar: "الرئيسية",
    fr: "Accueil",
    en: "Home"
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
  "/checkout": {
    ar: "إتمام الدفع",
    fr: "Paiement",
    en: "Checkout"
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
  "/properties": {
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
};

/**
 * Intermediate crumbs whose path segment is not a real route. `/car`, `/property`
 * and `/agency` only exist as `/:id` detail pages, so linking to the bare
 * segment sent every visitor on a car, property or agency page to a 404.
 */
const CRUMB_LINK_OVERRIDES: Record<string, string> = {
  "/car": "/search?type=car",
  "/property": "/search?type=property",
  "/agency": "/search",
};

function dynamicLabel(path: string, segment: string, language: string) {
  if (path.startsWith("/property/")) {
    return language === "ar" ? "تفاصيل العقار" : language === "fr" ? "Détails du bien" : "Property details";
  }
  if (path.startsWith("/car/")) {
    return language === "ar" ? "تفاصيل السيارة" : language === "fr" ? "Détails du véhicule" : "Car details";
  }
  // `/agency/:id` is a partner's public page, not a numbered listing: the old
  // numeric fallback labelled it "Listing number 1", which read as the wrong
  // kind of page in the trail.
  if (path.startsWith("/agency/")) {
    return language === "ar" ? "صفحة الوكالة" : language === "fr" ? "Page de l'agence" : "Agency page";
  }
  if (/^\d+$/.test(segment)) {
    return language === "ar" ? `الإعلان رقم ${segment}` : language === "fr" ? `Annonce numéro ${segment}` : `Listing number ${segment}`;
  }
  if (segment.startsWith("car_")) {
    return language === "ar" ? "تفاصيل الإعلان" : language === "fr" ? "Détails de l'annonce" : "Listing details";
  }
  return segment
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/**
 * Page families that own a breadcrumb. Anything else is an unknown URL — the
 * 404 page — and a trail made of the raw slug ("Xyz Slug") only made the dead
 * end look worse, so those render no breadcrumb at all.
 */
const KNOWN_ROOTS = new Set<string>([
  ...Object.keys(routeNames).map((path) => path.split("/").filter(Boolean)[0] ?? ""),
  "car",
  "property",
  "properties",
  "agency",
  "city",
  "locations",
  "route",
  "fr",
  "en",
  "blog",
  "about",
  "dispute-resolution",
  "privacy",
  "conditions-utilisation",
  "politique-confidentialite",
  "mentions-legales",
  "refunds-cancellations",
  "become-partner",
  "become-agency",
  "login",
  "register",
  "owner-login",
  "profile",
  "my-bookings",
  "favorites",
  "checkout",
  "success",
  "support-tickets",
  "notifications",
  "kyc",
  "add-car",
  "dashboard",
  "host",
  "host-dashboard",
  "agency-dashboard",
  "partner",
  "partner-dashboard",
  "admin",
  "voucher",
  "messages",
  "booking",
]);

export default function BreadcrumbNav() {
  const [location] = useLocation();
  const { t, language } = useLanguage();
  // The page's own name, when it registered one (listing title, city, article).
  const pageLabel = useBreadcrumbLabelValue();
  if (location === "/") return null;

  const pathSegments = location.split("/").filter(Boolean);
  if (!KNOWN_ROOTS.has(pathSegments[0] ?? "")) return null;
  const items: Array<{ label: string; path: string | null }> = [{ label: t("home"), path: "/" }];
  let currentPath = "";

  pathSegments.forEach((segment) => {
    currentPath += `/${segment}`;
    // A crumb is a link, so it has to lead somewhere. Two shapes produced dead
    // links: the locale prefix on its own (/fr, which only exists combined with
    // a route) and any intermediate segment with no page of its own (/route).
    // The label still shows for the last segment, which is not a link.
    const isLocalePrefix = items.length === 1 && /^(fr|en)$/.test(segment);
    const hasPage = !isLocalePrefix && classifySpaPath(currentPath) === "known";
    items.push({
      label: routeNames[currentPath]?.[language] || dynamicLabel(currentPath, segment, language),
      path: hasPage ? currentPath : null,
    });
  });

  // The last crumb is the page itself: its own name when it has one, otherwise
  // the family label from the map.
  if (pageLabel && items.length > 1) {
    items[items.length - 1] = { label: pageLabel, path: null };
  }

  return (
    <nav aria-label={t("search")} className="bg-muted/30 border-b border-border/50 py-2.5 px-4 md:px-8 mb-6" dir={language === "ar" ? "rtl" : "ltr"}>
      <ol className="flex items-center space-x-2 space-x-reverse text-sm text-muted-foreground">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={item.path} className="flex items-center space-x-2 space-x-reverse">
              {index > 0 && <ChevronLeft className="w-4 h-4 text-muted-foreground/60 mx-1" />}
              {isLast || !item.path ? (
                <span className="font-semibold text-primary flex items-center gap-1">
                  {index === 0 && <Home className="w-3.5 h-3.5" />}
                  {item.label}
                </span>
              ) : (
                <Link href={CRUMB_LINK_OVERRIDES[item.path] ?? item.path} className="hover:text-primary transition-colors flex items-center gap-1">
                  {index === 0 && <Home className="w-3.5 h-3.5" />}
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
