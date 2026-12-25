import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Redirect, Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { RoleProvider } from "./contexts/RoleContext";
import { LanguageProvider, useLanguage } from "./contexts/LanguageContext";
import { CurrencyProvider } from "./contexts/CurrencyContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { SkipLink } from "./components/SkipLink";
import { RouteAnnouncer } from "./components/RouteAnnouncer";
import { MAIN_CONTENT_ID } from "./hooks/useRouteAnnouncer";
import BottomNavigationBar from "./components/BottomNavigationBar";
import ConsentAnalytics from "./components/ConsentAnalytics";
import BreadcrumbNav from "./components/BreadcrumbNav";
import { BreadcrumbLabelProvider } from "./lib/breadcrumbLabel";
import { PageTransition } from "./components/PageTransition";
import { lazy, Suspense, useState } from "react";
import { useAuth } from "./_core/hooks/useAuth";
import { DEFAULT_TITLE, useDocumentTitle, useNoIndex } from "@/lib/seo";
import { startLogin } from "./const";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { TrpcUnbatchedProvider } from "./lib/TrpcUnbatchedProvider";

// Lazy-loaded pages and global widgets keep the initial mobile bundle small.
const HostDashboard = lazy(() => import("./pages/HostDashboard"));
const AgencySettingsPage = lazy(() => import("./pages/AgencySettings"));
const AIChatWidget = lazy(() => import('./components/AIChatWidget'));

const HomePage = lazy(() => import("./pages/Home"));
const SearchPage = lazy(() => import("./pages/Search"));
const PropertyDetailPage = lazy(() => import("./pages/PropertyDetailWithVideo"));
const DisputeResolutionPage = lazy(() => import('./pages/DisputeResolution'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPolicy'));
const ConditionsUtilisationPage = lazy(() => import('./pages/ConditionsUtilisation'));
const RefundsCancellationsPage = lazy(() => import('./pages/RefundsCancellations'));
const PolitiqueConfidentialitePage = lazy(() => import('./pages/PolitiqueConfidentialite'));
const MentionsLegalesPage = lazy(() => import('./pages/MentionsLegales'));
const FaqPage = lazy(() => import('./pages/Faq'));
const BlogArticleForeignLicencePage = lazy(() =>
  import("./pages/BlogArticleForeignLicence")
);
const BlogArticleLongTermLeasePage = lazy(() =>
  import("./pages/BlogArticleLongTermLease")
);
const BlogArticleNoDepositPage = lazy(() =>
  import("./pages/BlogArticleNoDeposit")
);
const BlogArticlePaymentMethodPage = lazy(() =>
  import("./pages/BlogArticlePaymentMethod")
);
const ContactPage = lazy(() => import('./pages/Contact'));
const AddCarPage = lazy(() => import("./pages/AddCar"));
const MyBookingsPage = lazy(() => import("./pages/MyBookings"));
const HelpPage = lazy(() => import("./pages/Help"));
const FavoritesPage = lazy(() => import("./pages/Favorites"));
const AboutPage = lazy(() => import("./pages/About"));
const SupportTicketsPage = lazy(() => import("./pages/SupportTickets"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const BlogPage = lazy(() => import("./pages/BlogPage"));
const BlogArticleRentalTermsPage = lazy(() =>
  import("./pages/BlogArticleRentalTerms")
);
const BlogArticleBookingStepsPage = lazy(() =>
  import("./pages/BlogArticleBookingSteps")
);
const BlogArticleAgencyPrepPage = lazy(() =>
  import("./pages/BlogArticleAgencyPrep")
);
const CarDetailsPage = lazy(() => import("./pages/CarDetails"));
const AgencyProfilePage = lazy(() => import("./pages/AgencyProfile"));
const SuccessPage = lazy(() => import("./pages/Success"));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboard"));
const AdminModerationPage = lazy(() => import("./pages/AdminModeration"));
const SuperDashboardPage = lazy(() => import("./pages/SuperDashboard"));
const SuperAdminDashboardPage = lazy(() => import("./pages/SuperAdminDashboard"));
const AdminLeadsPage = lazy(() => import("./pages/AdminLeads"));
const ProfilePage = lazy(() => import("./pages/Profile"));
const CheckoutPage = lazy(() => import("./pages/Checkout"));
const VoucherPage = lazy(() => import("./pages/Voucher"));
const BookingMessagesPage = lazy(() => import("./pages/BookingMessages"));
const AgencyDashboardPage = lazy(() => import("./pages/AgencyDashboard"));
const RegisterPage = lazy(() => import("./pages/Register"));
const LoginPage = lazy(() => import("./pages/Login"));
const PartnerLoginPage = lazy(() => import("./pages/PartnerLogin"));
const DirectLoginPage = lazy(() => import("./pages/DirectLogin"));
const AgencyOnboardingPage = lazy(() => import("./pages/AgencyOnboarding"));
const PartnerWithUsPage = lazy(() => import("./pages/PartnerWithUs"));
const PartnerApplyPage = lazy(() => import("./pages/PartnerApply"));
const LocationLandingPage = lazy(() => import("./pages/LocationLanding"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPassword"));
const RouteLandingPage = lazy(() => import("./pages/RouteLanding"));
const LongTermRentalPage = lazy(() => import("./pages/LongTermRental"));
const PropertiesForRentPage = lazy(() => import("./pages/PropertiesForRent"));

function PageLoader() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen grid place-items-center bg-background text-foreground">
      <div className="animate-spin text-amber-500 font-bold text-lg" role="status" aria-live="polite">
        {t("loadingPage")}
      </div>
    </div>
  );
}

function AccessGuard({ area, children }: { area: 'authenticated' | 'admin' | 'superadmin' | 'host'; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  useNoIndex();
  if (loading) return <div className="min-h-[50vh] flex items-center justify-center">{t("accessChecking")}</div>;
  // An anonymous visitor gets sent to the door that fits the area: the partner
  // login for an agency route, the renter login otherwise. Sending a partner to
  // /login showed them "Renter login" right after they had signed in, which
  // reads as a failed sign-in and makes them try again.
  if (!user) return <Redirect to={area === 'host' ? '/partner-login' : '/login'} replace />;
  if (user.accountStatus && user.accountStatus !== 'active') return <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 p-6 text-center"><h1 className="text-2xl font-bold">{t("accountInactive")}</h1><p className="text-muted-foreground">{t("accountInactiveDesc")}</p></div>;
  const allowed = area === 'admin'
    ? user.role === 'admin' || user.role === 'SUPER_ADMIN'
    : area === 'authenticated'
      // Any signed-in account, regardless of role. Used for private routes that
      // own their own role rules (e.g. /voucher/:code, which the server scopes
      // to the booking's renter, owner, or an admin).
      ? true
      : area === 'superadmin'
        ? user.role === 'SUPER_ADMIN'
        : user.role === 'owner' || user.role === 'admin' || user.role === 'partner' || user.role === 'SUPER_ADMIN';
  if (!allowed) return <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 p-6 text-center"><h1 className="text-2xl font-bold">{t("forbiddenTitle")}</h1><p className="text-muted-foreground">{t("forbiddenDesc")}</p></div>;
  return <>{children}</>;
}

/**
 * Route-level title fallback. Rendered before the page inside <Router>, so any
 * page that calls `useSEO`/`useDocumentTitle` overwrites it during its own
 * render. Without this, navigating into a page that declares no title leaves
 * the previous page's title in the tab (e.g. Home -> /favorites) and Google
 * sees duplicate titles across the site.
 */
function RouteTitleFallback() {
  // Subscribing to the location makes this component re-render on every
  // navigation, so the default is re-applied ahead of each page body.
  useLocation();
  useDocumentTitle(DEFAULT_TITLE);
  return null;
}

function BottomNavGate() {
  const [location] = useLocation();
  const path = location.split("?")[0];
  // Detail pages render BookingWidget's own fixed mobile CTA — suppress the
  // global bottom nav there so the two bars can never overlap.
  if (/^\/(car|property)\//.test(path)) return null;
  return <BottomNavigationBar />;
}

function Router({ location }: { location: string }) {
  return (
    <>
      <RouteTitleFallback />
      <Switch location={location}>
      <Route path={"/"}>
        <Suspense fallback={<PageLoader />}>
          <HomePage />
        </Suspense>
      </Route>
      <Route path={"/search"}>
        {() => (
          <Suspense fallback={<PageLoader />}>
            <SearchPage />
          </Suspense>
        )}
      </Route>
      <Route path="/property/:id" component={PropertyDetailPage} />
      <Route path="/properties/for-rent">{() => <Suspense fallback={<PageLoader />}><PropertiesForRentPage /></Suspense>}</Route>
      <Route path="/properties/for-rent/:city">{({ city }) => <Suspense fallback={<PageLoader />}><PropertiesForRentPage citySlug={city} /></Suspense>}</Route>
      <Route path="/city/marrakech-car-rental">{() => <Suspense fallback={<PageLoader />}><LocationLandingPage location="marrakech" /></Suspense>}</Route>
      <Route path="/city/mohammed-v-airport-car-rental">{() => <Suspense fallback={<PageLoader />}><LocationLandingPage location="casablancaAirport" /></Suspense>}</Route>
      <Route path="/locations/marrakech-car-rental">{() => <Redirect to={`/city/marrakech-car-rental`} replace />}</Route>
      <Route path="/locations/mohammed-v-airport-car-rental">{() => <Redirect to={`/city/mohammed-v-airport-car-rental`} replace />}</Route>
      <Route path="/locations">{() => <Suspense fallback={<PageLoader />}><LocationLandingPage /></Suspense>}</Route>
      <Route path="/locations/:slug">{({ slug }) => <Redirect to={`/city/${slug}`} replace />}</Route>
      <Route path="/city/:slug">{({ slug }) => <Suspense fallback={<PageLoader />}><LocationLandingPage slug={slug} canonicalPath={`/city/${slug}`} /></Suspense>}</Route>
      {/* The URL is the language. /route/:slug is the Arabic page, and a visitor
          whose browser is set to French or English gets a link to the sibling URL
          from the page itself (see `routeAffordance` in RouteLanding.tsx).
          This route briefly took its locale from the UI language instead, which
          made one URL declare two languages and broke hreflang; it is back to
          the address deciding, with the affordance answering the reason it was
          changed in the first place. */}
      <Route path="/route/:slug">{({ slug }) => <Suspense fallback={<PageLoader />}><RouteLandingPage slug={slug} locale="ar" /></Suspense>}</Route>
      <Route path="/fr/route/:slug">{({ slug }) => <Suspense fallback={<PageLoader />}><RouteLandingPage slug={slug} locale="fr" /></Suspense>}</Route>
      <Route path="/en/route/:slug">{({ slug }) => <Suspense fallback={<PageLoader />}><RouteLandingPage slug={slug} locale="en" /></Suspense>}</Route>
      {/* Long-term rental: a lead form, not the booking flow. Kamal asked for a
          section of its own where the request comes to the site's inbox and he
          intermediates with the agencies. One URL per language, like the route
          pages: /long-term-rental is Arabic, /fr/... French, /en/... English. */}
      <Route path="/long-term-rental">{() => <Suspense fallback={<PageLoader />}><LongTermRentalPage locale="ar" /></Suspense>}</Route>
      <Route path="/fr/long-term-rental">{() => <Suspense fallback={<PageLoader />}><LongTermRentalPage locale="fr" /></Suspense>}</Route>
      <Route path="/en/long-term-rental">{() => <Suspense fallback={<PageLoader />}><LongTermRentalPage locale="en" /></Suspense>}</Route>
      <Route path="/car/:id">
        {params => (
          <Suspense fallback={<PageLoader />}>
            <CarDetailsPage />
          </Suspense>
        )}
      </Route>
      {/* Declared before `/agency/:id`: wouter matches in order, so the
          wildcard used to swallow this path and render the public agency page
          with "agency not found" instead of the partner register/login form. */}
      <Route path="/agency/register">{() => <Suspense fallback={<PageLoader />}><AgencyOnboardingPage /></Suspense>}</Route>
      {/* The address an agency owner types. It opens the same page on its
          login tab instead of falling through to /agency/:id, which rendered
          the public agency page with "agency not found". */}
      <Route path="/agency/login">{() => <Suspense fallback={<PageLoader />}><AgencyOnboardingPage initialMode="login" /></Suspense>}</Route>
      {/* One public page per partner agency: its offers and the rating earned
          from real completed bookings. */}
      <Route path="/agency/:id">
        {() => (
          <Suspense fallback={<PageLoader />}>
            <AgencyProfilePage />
          </Suspense>
        )}
      </Route>
      {/* Legacy /booking flow now hands off directly to the secure checkout. */}
      <Route path={"/booking"}>
        {() => <Redirect to={`/checkout${window.location.search}`} replace />}
      </Route>
      <Route path={"/success"}>
        {() => (
          <Suspense fallback={<PageLoader />}>
            <SuccessPage />
          </Suspense>
        )}
      </Route>
      <Route path="/dashboard">{() => <AccessGuard area="host"><HostDashboard /></AccessGuard>}</Route>
      <Route path="/admin">{() => <AccessGuard area="admin"><Suspense fallback={<PageLoader />}><TrpcUnbatchedProvider><AdminDashboardPage /></TrpcUnbatchedProvider></Suspense></AccessGuard>}</Route>
      {/* Admin tier, and requires the unbatched trpc client: the queue page mounts
          one query and eight mutations, and the batched link stalls on Supabase's
          transaction-mode pooler once a request carries 3+ procedures. */}
      <Route path="/admin/moderation">{() => <AccessGuard area="admin"><Suspense fallback={<PageLoader />}><TrpcUnbatchedProvider><AdminModerationPage /></TrpcUnbatchedProvider></Suspense></AccessGuard>}</Route>
      <Route path="/admin/super">{() => <AccessGuard area="superadmin"><Suspense fallback={<PageLoader />}><SuperDashboardPage /></Suspense></AccessGuard>}</Route>
      {/* Unbatched for the same reason /admin and /admin/moderation are: one
          procedure that hangs must not take the others down with it. On this page
          `admin.super.overviewKpis` can stall for minutes; batched, that single
          stall left every section — the review queue and the health card included
          — with no data and no visible request. Unbatched, each section answers
          or fails on its own. */}
      <Route path="/admin/super/dashboard">{() => <AccessGuard area="superadmin"><Suspense fallback={<PageLoader />}><TrpcUnbatchedProvider><SuperAdminDashboardPage /></TrpcUnbatchedProvider></Suspense></AccessGuard>}</Route>
      <Route path="/admin/leads">{() => <AccessGuard area="superadmin"><Suspense fallback={<PageLoader />}><AdminLeadsPage /></Suspense></AccessGuard>}</Route>
      <Route path="/dispute-resolution" component={DisputeResolutionPage} />
      {/* One legal page since 2026-12-15: /terms and /refunds-cancellations carried
          rules that contradicted it, so both now land on the single text. */}
      <Route path="/terms">{() => <Redirect to="/conditions-utilisation" replace />}</Route>
      <Route path="/conditions-utilisation" component={ConditionsUtilisationPage} />
      <Route path="/politique-confidentialite" component={PolitiqueConfidentialitePage} />
      <Route path="/mentions-legales" component={MentionsLegalesPage} />
      {/* Public FAQ and contact pages: the audit found /faq 404 and /contact
          only redirecting to /about. Both are trilingual documents now. */}
      <Route path="/faq" component={FaqPage} />
      <Route path="/contact" component={ContactPage} />
      {/* The footer links to this page by name, so it opens a real page again
          instead of bouncing to the terms text. */}
      <Route path="/refunds-cancellations">{() => <Suspense fallback={<PageLoader />}><RefundsCancellationsPage /></Suspense>}</Route>
      <Route path="/register">{() => <Suspense fallback={<PageLoader />}><RegisterPage /></Suspense>}</Route>
      <Route path="/login">{() => <Suspense fallback={<PageLoader />}><LoginPage /></Suspense>}</Route>
      {/* Owner-issued, single-use reset link. Reachable only with a token in the
          URL; the page says plainly when the link is used, expired or unknown. */}
      <Route path="/reset-password/:token">{({ token }) => <Suspense fallback={<PageLoader />}><ResetPasswordPage token={token} /></Suspense>}</Route>
      {/* The bare path, for a link someone trimmed or typed by hand. The page
          says the link is not valid instead of the host answering 404. */}
      <Route path="/reset-password">{() => <Suspense fallback={<PageLoader />}><ResetPasswordPage token="" /></Suspense>}</Route>
      <Route path="/partner-login">{() => <Suspense fallback={<PageLoader />}><PartnerLoginPage /></Suspense>}</Route>
      <Route path="/owner-login">{() => <Suspense fallback={<PageLoader />}><DirectLoginPage /></Suspense>}</Route>
      <Route path="/become-partner">{() => <Suspense fallback={<PageLoader />}><PartnerWithUsPage /></Suspense>}</Route>
      <Route path="/become-partner/car-rental">{() => <Suspense fallback={<PageLoader />}><PartnerApplyPage /></Suspense>}</Route>
      <Route path="/become-partner/real-estate">{() => <Suspense fallback={<PageLoader />}><PartnerApplyPage /></Suspense>}</Route>
      <Route path="/become-agency">{() => <Suspense fallback={<PageLoader />}><AgencyOnboardingPage /></Suspense>}</Route>
      {/* One URL per language, like the blog articles: an agency that shares or
          finds the French page must not land on a 404. */}
      <Route path="/fr/become-agency">{() => <Suspense fallback={<PageLoader />}><AgencyOnboardingPage locale="fr" /></Suspense>}</Route>
      <Route path="/en/become-agency">{() => <Suspense fallback={<PageLoader />}><AgencyOnboardingPage locale="en" /></Suspense>}</Route>
      <Route path="/privacy" component={PrivacyPage} />
      <Route path="/host">{() => <AccessGuard area="host"><HostDashboard /></AccessGuard>}</Route>
      <Route path="/host-dashboard">{() => <AccessGuard area="host"><HostDashboard /></AccessGuard>}</Route>
      <Route path="/agency-dashboard">{() => <AccessGuard area="host"><Suspense fallback={<PageLoader />}><AgencyDashboardPage /></Suspense></AccessGuard>}</Route>
      <Route path="/host/settings">{() => <AccessGuard area="host"><Suspense fallback={<PageLoader />}><AgencySettingsPage /></Suspense></AccessGuard>}</Route>
      <Route path="/partner">{() => <AccessGuard area="host"><HostDashboard /></AccessGuard>}</Route>
      <Route path="/partner-dashboard">{() => <AccessGuard area="host"><HostDashboard /></AccessGuard>}</Route>
      <Route path="/add-car">{() => <AccessGuard area="host"><AddCarPage /></AccessGuard>}</Route>
      <Route path={"/my-bookings"} component={MyBookingsPage} />
      <Route path={"/profile"} component={ProfilePage} />
      <Route path={"/checkout"} component={CheckoutPage} />
      <Route path="/voucher/:code">{() => <AccessGuard area="authenticated"><Suspense fallback={<PageLoader />}><VoucherPage /></Suspense></AccessGuard>}</Route>
      <Route path="/messages/:bookingId">{() => <AccessGuard area="authenticated"><Suspense fallback={<PageLoader />}><BookingMessagesPage /></Suspense></AccessGuard>}</Route>
      <Route path={"/help"}>{() => <Redirect to="/support-tickets" replace />}</Route>
      <Route path={"/support-tickets"}>{() => <AccessGuard area="authenticated"><SupportTicketsPage /></AccessGuard>}</Route>
      <Route path={"/notifications"} component={NotificationsPage} />
      <Route path={"/favorites"} component={FavoritesPage} />
      <Route path={"/about"}>
        <AboutPage />
      </Route>
      <Route path={"/blog"}>
        <BlogPage locale="ar" />
      </Route>
      {/* One index per language, like the articles. `/fr/blog` and `/en/blog`
          had no route at all, so a French reader arriving from a search result
          landed on the 404 page even though every article existed in French. */}
      <Route path={"/fr/blog"}>
        <BlogPage locale="fr" />
      </Route>
      <Route path={"/en/blog"}>
        <BlogPage locale="en" />
      </Route>
      {/* One URL per language, like the route pages and /long-term-rental. The
          translations existed in shared/blogCopy.ts and had no URL, so a French
          reader could not find an article in a search result. */}
      <Route path={"/blog/conditions-location-voiture-maroc"}>
        <BlogArticleRentalTermsPage locale="ar" />
      </Route>
      <Route path={"/fr/blog/conditions-location-voiture-maroc"}>
        <BlogArticleRentalTermsPage locale="fr" />
      </Route>
      <Route path={"/en/blog/conditions-location-voiture-maroc"}>
        <BlogArticleRentalTermsPage locale="en" />
      </Route>
      <Route path={"/blog/reserver-voiture-en-ligne-maroc"}>
        <BlogArticleBookingStepsPage locale="ar" />
      </Route>
      <Route path={"/fr/blog/reserver-voiture-en-ligne-maroc"}>
        <BlogArticleBookingStepsPage locale="fr" />
      </Route>
      <Route path={"/en/blog/reserver-voiture-en-ligne-maroc"}>
        <BlogArticleBookingStepsPage locale="en" />
      </Route>
      <Route path={"/blog/preparer-agence-location-altusplace"}>
        <BlogArticleAgencyPrepPage locale="ar" />
      </Route>
      <Route path={"/fr/blog/preparer-agence-location-altusplace"}>
        <BlogArticleAgencyPrepPage locale="fr" />
      </Route>
      <Route path={"/en/blog/preparer-agence-location-altusplace"}>
        <BlogArticleAgencyPrepPage locale="en" />
      </Route>
      <Route path={"/blog/permis-etranger-location-voiture-maroc"}>
        <BlogArticleForeignLicencePage locale="ar" />
      </Route>
      <Route path={"/fr/blog/permis-etranger-location-voiture-maroc"}>
        <BlogArticleForeignLicencePage locale="fr" />
      </Route>
      <Route path={"/en/blog/permis-etranger-location-voiture-maroc"}>
        <BlogArticleForeignLicencePage locale="en" />
      </Route>
      <Route path={"/blog/location-longue-duree-maroc"}>
        <BlogArticleLongTermLeasePage locale="ar" />
      </Route>
      <Route path={"/fr/blog/location-longue-duree-maroc"}>
        <BlogArticleLongTermLeasePage locale="fr" />
      </Route>
      <Route path={"/en/blog/location-longue-duree-maroc"}>
        <BlogArticleLongTermLeasePage locale="en" />
      </Route>
      <Route path={"/blog/location-voiture-sans-caution"}>
        <BlogArticleNoDepositPage locale="ar" />
      </Route>
      <Route path={"/fr/blog/location-voiture-sans-caution"}>
        <BlogArticleNoDepositPage locale="fr" />
      </Route>
      <Route path={"/en/blog/location-voiture-sans-caution"}>
        <BlogArticleNoDepositPage locale="en" />
      </Route>
      <Route path={"/blog/location-voiture-sans-carte-credit"}>
        <BlogArticlePaymentMethodPage locale="ar" />
      </Route>
      <Route path={"/fr/blog/location-voiture-sans-carte-credit"}>
        <BlogArticlePaymentMethodPage locale="fr" />
      </Route>
      <Route path={"/en/blog/location-voiture-sans-carte-credit"}>
        <BlogArticlePaymentMethodPage locale="en" />
      </Route>
      <Route component={NotFound} />
      </Switch>
    </>
  );
}

/**
 * The small subscriber that feeds wouter's location into the fade and the
 * router. Keeping it here (rather than in App) means a navigation re-renders
 * only the page area, not the navbar, footer and providers.
 */
function RoutedContent() {
  const [location] = useLocation();
  return (
    <PageTransition location={location}>
      <Suspense fallback={<PageLoader />}>
        <Router location={location} />
      </Suspense>
    </PageTransition>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <RoleProvider>
          <LanguageProvider>
            <CurrencyProvider>
              <TooltipProvider>
                {/* One provider above both the breadcrumb and the routes: the pages
                    register their own name for the last crumb, so the provider has
                    to wrap <Switch> as well as <BreadcrumbNav>. Wrapping only the
                    nav left every page reading the default context, where the
                    registration is a no-op. */}
                <BreadcrumbLabelProvider>
                {/* The fixed bottom navigation (and, on a detail page, the
                    booking bar) floats over the document, so the page has to
                    reserve its height at the bottom or the last row scrolls
                    under it. `pb-16` reserved 64px; the nav is about 4.25rem
                    plus the safe-area inset, so on a phone with an inset the
                    last field's label was clipped by the bar (measured at 390px,
                    `/add-car`). */}
                <div className="min-h-screen flex flex-col bg-animated-gradient bg-background text-foreground font-sans pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
                  {/* First focusable element in the document: a keyboard user
                      tabs here before ever reaching the nav. Must stay above
                      <Navbar> to be useful. */}
                  <SkipLink />
                  {/* Persistent polite live regions announcing the new page
                      after each client-side navigation. Never unmount these. */}
                  <RouteAnnouncer />
                  <ConsentAnalytics />
                  <Navbar />
                  <BreadcrumbNav />
                  {/* MAIN_CONTENT_ID is the skip-link destination and the focus
                      fallback for pages that render no <h1> (e.g. Checkout).
                      tabIndex={-1} makes it focusable without adding a tab stop. */}
                  <main
                    id={MAIN_CONTENT_ID}
                    tabIndex={-1}
                    className="b2-main-content flex-1"
                  >
                    <RoutedContent />
                  </main>
                  <Footer />
                  <BottomNavGate />
                  <Suspense fallback={null}>
                    <AIChatWidget />
                  </Suspense>
                </div>
                </BreadcrumbLabelProvider>
                <Toaster />
              </TooltipProvider>
            </CurrencyProvider>
          </LanguageProvider>
        </RoleProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
