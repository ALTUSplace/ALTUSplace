import { CalendarDays, Heart, Home, Search, UserRound } from "lucide-react";
import { useLocation } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";

/**
 * The five tabs use dedicated short labels (`nav*`), not the page headings.
 * "Mes réservations" / "Gérer les réservations" cannot fit a 64px column at
 * 360px without breaking mid-word, so the tab reads "Réservations" while the
 * page keeps its longer title.
 */
const navItems = [
  { labelKey: "navHome", path: "/", icon: Home },
  { labelKey: "navSearch", path: "/search", icon: Search },
  { labelKey: "navFavorites", path: "/favorites", icon: Heart },
  { labelKey: "navBookings", path: "/my-bookings", icon: CalendarDays },
  { labelKey: "navProfile", path: "/profile", icon: UserRound },
];

export default function BottomNavigationBar() {
  const [location, setLocation] = useLocation();
  const { t, language } = useLanguage();
  const currentPath = location.split("?")[0];

  return (
    <nav
      className="mobile-bottom-nav md:hidden"
      aria-label={t("navHome")}
      dir={language === "ar" ? "rtl" : "ltr"}
    >
      <div className="mobile-bottom-nav__inner">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.path === "/" ? currentPath === "/" : currentPath === item.path || currentPath.startsWith(`${item.path}/`);
          const label = t(item.labelKey);

          return (
            <button
              key={item.path}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => setLocation(item.path)}
              className={`mobile-bottom-nav__item ${isActive ? "is-active" : ""}`}
            >
              <span className="mobile-bottom-nav__icon" aria-hidden="true">
                <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.5 : 1.9} />
              </span>
              <span className="mobile-bottom-nav__label" title={label}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
