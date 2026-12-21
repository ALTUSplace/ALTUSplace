/**
 * Guard: a French or English page must never render Arabic.
 *
 * The bug this locks down: the interface translated but a lot of what a visitor
 * actually reads did not — city names, dates, the listing cards, catalogue
 * values stored in Arabic. Nothing failed, because nothing was checking.
 *
 * This test renders the main routes and the shared browse components in each
 * locale and scans the rendered text for Arabic characters. Two things are
 * allowed, and nothing else:
 *
 *  1. the Arabic locale itself, where Arabic is the point;
 *  2. user-entered copy that has no translation (an agency's own title or
 *     description), which must be rendered inside a node carrying
 *     `data-original-language="ar"` — the same node that shows the visitor an
 *     "original text in Arabic" tag. The test removes exactly those nodes before
 *     scanning, and separately asserts the marker appears for an untranslated
 *     listing, so the allow-list cannot quietly swallow a leak.
 *
 * If this fails, either a string is not translated or a translation path is
 * broken. Do not widen the allow-list to make it pass.
 */
import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { LanguageProvider, type Language } from "@/contexts/LanguageContext";
import { CurrencyProvider } from "@/contexts/CurrencyContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { RoleProvider } from "@/contexts/RoleContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ListingCard } from "@/components/ui/ListingCard";
import { CitySelect } from "@/components/CitySelect";
import DateInputDMY from "@/components/ui/DateInputDMY";
import FilterBottomSheet from "@/components/FilterBottomSheet";
import InteractiveCalendar from "@/components/InteractiveCalendar";
import ReviewsSection from "@/components/ReviewsSection";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Home from "@/pages/Home";
import Search from "@/pages/Search";
import NotFound from "@/pages/NotFound";
import Favorites from "@/pages/Favorites";

// ── Fixtures ────────────────────────────────────────────────────────────────
// Deliberately mixed and deliberately realistic: stored values are the Arabic
// ones the database holds (city, fuel, gearbox), the demo listings carry the
// curated French/English copy, and one agency listing has none.

const ARABIC_TITLE_WITHOUT_TRANSLATION = "شقة كبيرة للكراء في الدار البيضاء";
const ARABIC_DESCRIPTION_WITHOUT_TRANSLATION = "شقة واسعة قريبة من البحر، مطبخ مجهز وموقف سيارات.";

type FixtureListing = {
  id: number;
  ownerId: number;
  ownerRole: string;
  providerVerified: boolean;
  isDemo: boolean;
  title: string;
  titleFr: string | null;
  titleEn: string | null;
  description: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  category: string;
  pricePerDay: number;
  imageUrl: string;
  images: string[];
  averageRating: number;
  reviewCount: number;
  city: string;
  fuelType: string;
  transmission: string;
  seats: number | null;
  area: number | null;
  year: number | null;
  rooms: number | null;
  officeType: string | null;
  rentalPeriod: string;
  amenities: string;
  ownerName: string;
};

const demoListing: FixtureListing = {
  id: 1,
  ownerId: 1,
  ownerRole: "partner",
  providerVerified: true,
  isDemo: true,
  title: "Dacia Logan 2023 — كراء سيارة بالدار البيضاء",
  titleFr: "Dacia Logan 2023 — location de voiture à Casablanca",
  titleEn: "Dacia Logan 2023 — car rental in Casablanca",
  description: "كراء يومي لداسيا لوغان 2023 بالدار البيضاء.",
  descriptionFr: "Location à la journée d'une Dacia Logan 2023 à Casablanca.",
  descriptionEn: "Daily rental of a 2023 Dacia Logan in Casablanca.",
  category: "car",
  pricePerDay: 200,
  imageUrl: "/assets/cars/dacia-logan-1.jpg",
  images: ["/assets/cars/dacia-logan-1.jpg"],
  averageRating: 4.6,
  reviewCount: 12,
  city: "الدار البيضاء",
  fuelType: "ديزل",
  transmission: "يدوي",
  seats: 5,
  area: null,
  year: 2023,
  rooms: null,
  officeType: null,
  rentalPeriod: "daily",
  amenities: "Wifi, Climatisation",
  ownerName: "ALTUSplace Demo Partner",
};

const agencyListingWithoutTranslation: FixtureListing = {
  ...demoListing,
  id: 2,
  isDemo: false,
  providerVerified: false,
  title: ARABIC_TITLE_WITHOUT_TRANSLATION,
  titleFr: null,
  titleEn: null,
  description: ARABIC_DESCRIPTION_WITHOUT_TRANSLATION,
  descriptionFr: null,
  descriptionEn: null,
  category: "real_estate",
  city: "مراكش",
  fuelType: "بنزين",
  transmission: "أوتوماتيك",
  rentalPeriod: "monthly",
};

const LISTINGS: FixtureListing[] = [demoListing, agencyListingWithoutTranslation];

const fixtures: Record<string, unknown> = {
  "listings.list": LISTINGS,
  "listings.search": { items: LISTINGS, total: LISTINGS.length, page: 1, pageSize: 50, hasMore: false },
  "listings.getById": demoListing,
  "listings.getBookedDates": [],
  "reviews.list": [],
  "favorites.list": [],
  "auth.me": null,
};

vi.mock("@/lib/trpc", () => {
  const queryResult = (path: string) => ({
    data: fixtures[path] ?? [],
    isLoading: false,
    isPending: false,
    isFetching: false,
    error: null,
    refetch: () => undefined,
  });
  const utils = {
    invalidate: () => undefined,
    fetch: async () => [],
    setData: () => undefined,
    getData: () => undefined,
  };
  const make = (path: string): unknown =>
    new Proxy(function () {} as unknown as object, {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        if (prop === "then") return undefined;
        if (prop === "useQuery" || prop === "useInfiniteQuery") return () => queryResult(path);
        if (prop === "useMutation") {
          return () => ({ mutate: () => undefined, mutateAsync: async () => undefined, isPending: false });
        }
        if (prop === "useUtils") return () => utils;
        return make(path ? `${path}.${prop}` : prop);
      },
    });
  return { trpc: make(""), api: make("") };
});

vi.mock("wouter", () => ({
  Link: ({ children, href }: { children?: ReactNode; href?: string }) => h("a", { href }, children),
  useLocation: () => ["/", () => undefined],
  useParams: () => ({}),
  useSearch: () => "",
}));

vi.mock("sonner", () => ({
  toast: { success: () => undefined, error: () => undefined, info: () => undefined, warning: () => undefined },
}));

// ── Render helpers ──────────────────────────────────────────────────────────

const ARABIC = /[\u0600-\u06FF]/;

/**
 * The pages are written for a browser; a server render has no `window`. These
 * stubs are the smallest surface a render reads (the current URL and the saved
 * preferences), so the test exercises the real components rather than a
 * rewritten copy of them.
 */
function withBrowserGlobals<T>(run: () => T): T {
  const globals = globalThis as unknown as { window?: unknown; localStorage?: unknown };
  const previousWindow = globals.window;
  const store = new Map<string, string>();
  globals.window = {
    location: { search: "", pathname: "/", href: "http://localhost/", origin: "http://localhost" },
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
    matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }),
    setTimeout: () => 0,
    clearTimeout: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  try {
    return run();
  } finally {
    globals.window = previousWindow;
  }
}

function renderIn(language: Language, node: ReactNode): string {
  // A fresh client per render: these pages read favorites through react-query.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return withBrowserGlobals(() => renderToStaticMarkup(
    h(
      QueryClientProvider,
      { client: queryClient },
      h(ThemeProvider, {
        defaultTheme: "light",
        children: h(
          RoleProvider,
          null,
          h(CurrencyProvider, null, h(LanguageProvider, { initialLanguage: language, children: h(TooltipProvider, null, node) })),
        ),
      }),
    ),
  ));
}

/** Removes the nodes that are allowed to hold original-language copy. */
function stripAllowedOriginalCopy(html: string): { stripped: string; allowedNodes: number } {
  let out = html;
  let allowedNodes = 0;
  const pattern = /<([a-z0-9]+)\b[^>]*data-original-language="ar"[^>]*>[\s\S]*?<\/\1>/gi;
  let previous: string;
  do {
    previous = out;
    out = out.replace(pattern, () => {
      allowedNodes += 1;
      return " ";
    });
  } while (out !== previous);
  return { stripped: out, allowedNodes };
}

function textOf(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'");
}

function arabicFragments(text: string): string[] {
  const matches = text.match(/[\u0600-\u06FF][\u0600-\u06FF\s.,،؛:/()\-]*/g) ?? [];
  return matches.map((fragment) => fragment.trim()).filter((fragment) => fragment.length > 0);
}

function cardFor(item: FixtureListing) {
  return h(ListingCard, {
    key: item.id,
    id: String(item.id),
    title: item.title,
    titleFr: item.titleFr ?? undefined,
    titleEn: item.titleEn ?? undefined,
    city: item.city,
    pricePerDay: item.pricePerDay,
    images: item.images,
    type: item.category === "car" ? "car" : "property",
    isDemo: item.isDemo,
    rating: item.averageRating,
    reviewCount: item.reviewCount,
    specs: {
      transmission: item.transmission,
      fuel: item.fuelType,
      seats: item.seats ?? undefined,
      year: item.year ?? undefined,
    },
  });
}

/** The routes and components this guard covers. */
const ROUTES: { name: string; node: ReactNode }[] = [
  { name: "home (/)", node: h(Home) },
  { name: "search (/search)", node: h(Search) },
  { name: "favorites (/favorites)", node: h(Favorites) },
  { name: "not-found", node: h(NotFound) },
  { name: "navbar + footer chrome", node: h("div", null, h(Navbar), h(Footer)) },
];

const COMPONENTS: { name: string; node: ReactNode }[] = [
  { name: "listing cards (demo + untranslated agency row)", node: h("div", null, ...LISTINGS.map(cardFor)) },
  { name: "city select", node: h(CitySelect, { value: "الدار البيضاء", onChange: () => undefined, includeAll: true }) },
  { name: "date input", node: h(DateInputDMY, { value: "", onChange: () => undefined }) },
  { name: "filter sheet", node: h(FilterBottomSheet, {}) },
  { name: "availability calendar", node: h(InteractiveCalendar, { listingId: 1, bookedDates: [] }) },
  { name: "reviews", node: h(ReviewsSection, { listingId: 1 }) },
];

describe("locale guard: no Arabic on French or English pages", () => {
  it.each(["fr", "en"] as const)("renders the main routes with no Arabic copy (%s)", (language) => {
    const failures: string[] = [];
    for (const route of ROUTES) {
      const html = renderIn(language, route.node);
      const { stripped } = stripAllowedOriginalCopy(html);
      const leaks = arabicFragments(textOf(stripped));
      if (leaks.length > 0) failures.push(`${route.name}: ${leaks.slice(0, 4).join(" | ")}`);
    }
    expect(failures).toEqual([]);
  });

  it.each(["fr", "en"] as const)("renders the shared browse components with no Arabic copy (%s)", (language) => {
    const failures: string[] = [];
    for (const component of COMPONENTS) {
      const html = renderIn(language, component.node);
      const { stripped } = stripAllowedOriginalCopy(html);
      const leaks = arabicFragments(textOf(stripped));
      if (leaks.length > 0) failures.push(`${component.name}: ${leaks.slice(0, 4).join(" | ")}`);
    }
    expect(failures).toEqual([]);
  });

  it.each(["fr", "en"] as const)("marks untranslated agency copy instead of leaving it silent (%s)", (language) => {
    const html = renderIn(language, cardFor(agencyListingWithoutTranslation));
    expect(html).toContain('data-original-language="ar"');
    const { stripped, allowedNodes } = stripAllowedOriginalCopy(html);
    expect(allowedNodes).toBeGreaterThan(0);
    expect(arabicFragments(textOf(stripped))).toEqual([]);
  });

  it("uses the curated translation for the demo catalogue on both foreign locales", () => {
    for (const language of ["fr", "en"] as const) {
      const html = renderIn(language, cardFor(demoListing));
      const { allowedNodes } = stripAllowedOriginalCopy(html);
      expect(allowedNodes, "demo listing must not need the original-copy marker").toBe(0);
      expect(textOf(html)).toContain(language === "fr" ? "Casablanca" : "Casablanca");
      expect(textOf(html)).toContain(language === "fr" ? "location de voiture" : "car rental");
    }
  });

  it("keeps Arabic exactly as it is on the Arabic locale", () => {
    const html = renderIn("ar", cardFor(demoListing));
    // Sanity: the Arabic page really does render Arabic, so the scans above are
    // not passing because nothing rendered at all.
    expect(ARABIC.test(textOf(html))).toBe(true);
    expect(stripAllowedOriginalCopy(html).allowedNodes).toBe(0);
  });
});
