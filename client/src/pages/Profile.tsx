import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar, Download, FileText, LockKeyhole, LogOut, Mail, Moon, Receipt, Save, ShieldAlert, ShieldCheck, Sun, UserRound } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useTheme } from "@/contexts/ThemeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { profileCopy } from "@/lib/profileCopy";
import { formatPriceAmount } from "@/lib/pricing";
import { formatMad } from "@/lib/format";
import type { Language } from "@/contexts/LanguageContext";
import type { InvoicePdfInput } from "@/lib/invoicePdf";

// One formatter for money on this page, with the page language. The hardcoded
// "fr-MA" locale printed "1.250" on an English page while /my-bookings printed
// "1,250" for the same amount.
const money = (value: number, language: Language, currency = "MAD") =>
  currency === "MAD" ? formatMad(value, language) : `${formatPriceAmount(value, language)} ${currency}`;
const date = (value: string | Date | null | undefined) => value ? new Date(value).toLocaleDateString("fr-MA") : "—";


import { useDocumentTitle, useNoIndex } from "@/lib/seo";

export default function Profile() {
  const { direction, language } = useLanguage();
  const copy = profileCopy(language);
  useDocumentTitle(copy.docTitle);
  useNoIndex();
  const { user, loading: authLoading, isAuthenticated, logout } = useAuth({ redirectOnUnauthenticated: true });
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<"info" | "bookings" | "invoices">("info");
  const [name, setName] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [commercialRegister, setCommercialRegister] = useState("");
  const utils = trpc.useUtils();
  const profileMutation = trpc.auth.updateProfile.useMutation();

  useEffect(() => {
    if (!user) return;
    setName(user.name || "");
    setWhatsappPhone(user.whatsappPhone || "");
    setCommercialRegister(user.commercialRegister || "");
  }, [user]);

  // The badge in the header must state the account's real identity status, not
  // a fixed claim: an account nobody checked reads as unverified.
  const kycStatusQuery = trpc.kyc.status.useQuery(undefined, { enabled: isAuthenticated });
  const identityVerified = kycStatusQuery.data?.status === "verified";
  const bookingsQuery = trpc.bookings.list.useQuery(undefined, { enabled: isAuthenticated });
  const invoicesQuery = trpc.invoices.list.useQuery(undefined, { enabled: isAuthenticated });
  const displayName = name || user?.name || copy.displayNameFallback;
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase() || "BR";

  const invoicesByBooking = useMemo(() => new Map((invoicesQuery.data ?? []).map(invoice => [invoice.bookingId, invoice])), [invoicesQuery.data]);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success(copy.logoutSuccess);
    } catch {
      toast.error(copy.logoutError);
    }
  };

  const saveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    profileMutation.mutate({
      whatsappPhone: whatsappPhone.trim() || null,
      commercialRegister: commercialRegister.trim() || null,
    }, {
      onSuccess: () => {
        // auth.me is cached without refetch-on-mount (C5), so a profile edit
        // must invalidate it explicitly for the change to show.
        void utils.auth.me.invalidate();
        toast.success(copy.saveSuccess);
      },
      onError: (error) => toast.error(error.message || copy.saveError),
    });
  };

  const downloadInvoice = async (invoice: InvoicePdfInput) => {
    const { generateInvoicePdf } = await import("@/lib/invoicePdf");
    const blob = await generateInvoicePdf(invoice);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${invoice.invoiceNumber}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading || (isAuthenticated && bookingsQuery.isLoading && invoicesQuery.isLoading)) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">{copy.loading}</div>;
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 p-6 text-center" dir={direction}>
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 flex items-center justify-center text-amber-600"><LockKeyhole className="w-8 h-8" /></div>
        <div className="space-y-1">
          <h1 className="text-xl font-black text-foreground">{copy.authTitle}</h1>
          <p className="text-sm text-muted-foreground">{copy.authBody}</p>
        </div>
        <Button type="button" onClick={startLogin} className="bg-amber-500 text-slate-950 hover:bg-amber-400 font-bold">{copy.authCta}</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground py-8 px-4" dir={direction}>
      <div className="container max-w-5xl mx-auto space-y-6">
        <section className="bg-slate-900 dark:bg-[#1C1C1E] text-white rounded-3xl p-6 md:p-8 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black text-2xl">{initials}</div>
              <div>
                {identityVerified ? (
                  <div className="inline-flex items-center gap-1.5 text-xs bg-emerald-400/10 text-emerald-300 px-3 py-1 rounded-full mb-2">
                    <ShieldCheck className="w-3.5 h-3.5" /> {copy.verifiedBadge}
                  </div>
                ) : kycStatusQuery.isSuccess ? (
                  <Link href="/kyc" className="inline-flex items-center gap-1.5 text-xs bg-amber-400/10 text-amber-200 px-3 py-1 rounded-full mb-2 hover:bg-amber-400/20">
                    <ShieldAlert className="w-3.5 h-3.5" /> {copy.unverifiedBadge}
                  </Link>
                ) : null}
                <h1 className="text-2xl font-black">{displayName}</h1>
                <p className="text-sm text-slate-300 dark:text-[#D6D6DB] flex items-center gap-2 mt-1"><Mail className="w-4 h-4 text-amber-400" />{user.email || copy.emailMissing}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {([
                ["info", copy.tabInfo, UserRound],
                ["bookings", copy.tabBookings(bookingsQuery.data?.length ?? 0), Calendar],
                ["invoices", copy.tabInvoices(invoicesQuery.data?.length ?? 0), Receipt],
              ] as const).map(([tab, label, Icon]) => (
                <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${activeTab === tab ? "bg-amber-500 text-slate-950" : "bg-slate-800 dark:bg-[#2C2C2E] text-slate-300 dark:text-[#D6D6DB] hover:text-white"}`}>
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              ))}
              <button type="button" onClick={handleLogout} className="px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-slate-800 dark:bg-[#2C2C2E] text-slate-300 dark:text-[#D6D6DB] hover:text-white">
                <LogOut className="w-3.5 h-3.5" /> {copy.logout}
              </button>
            </div>
          </div>
        </section>

        {activeTab === "info" && (
          <section className="bg-card border border-border rounded-3xl p-6 md:p-8 space-y-8">
            <div>
              <h2 className="text-lg font-black flex items-center gap-2"><UserRound className="w-5 h-5 text-amber-500" /> {copy.accountTitle}</h2>
              <p className="text-sm text-muted-foreground mt-2">{copy.accountHint}</p>
            </div>
            <form onSubmit={saveProfile} className="grid md:grid-cols-2 gap-5">
              <label className="space-y-2 text-sm">
                <span className="font-bold">{copy.nameLabel}</span>
                <input value={name || user.name || ""} onChange={event => setName(event.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-3" placeholder={copy.namePlaceholder} />
              </label>
              <label className="space-y-2 text-sm">
                <span className="font-bold">{copy.emailLabel}</span>
                <input value={user.email || ""} readOnly className="w-full rounded-xl border border-border bg-muted px-3 py-3 text-muted-foreground" />
              </label>
              <label className="space-y-2 text-sm">
                <span className="font-bold">{copy.whatsappLabel}</span>
                <input value={whatsappPhone} onChange={event => setWhatsappPhone(event.target.value)} inputMode="tel" dir="ltr" className="w-full rounded-xl border border-border bg-background px-3 py-3" placeholder={copy.whatsappPlaceholder} />
                <span className="text-xs text-muted-foreground">{copy.whatsappHint}</span>
              </label>
              <label className="space-y-2 text-sm">
                <span className="font-bold">{copy.rcLabel}</span>
                <input value={commercialRegister} onChange={event => setCommercialRegister(event.target.value)} dir="ltr" className="w-full rounded-xl border border-border bg-background px-3 py-3" placeholder={copy.rcPlaceholder} />
                <span className="text-xs text-muted-foreground">{copy.rcHint}</span>
              </label>
              <div className="md:col-span-2 flex justify-end">
                <Button type="submit" disabled={profileMutation.isPending} className="bg-amber-500 text-slate-950 hover:bg-amber-400 font-bold"><Save className="w-4 h-4 ms-2" /> {profileMutation.isPending ? copy.saving : copy.save}</Button>
              </div>
            </form>
            <div className="border-t border-border pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-bold flex items-center gap-2">{theme === "dark" ? <Moon className="w-4 h-4 text-amber-500" /> : <Sun className="w-4 h-4 text-amber-500" />} {copy.themeTitle}</h3>
                <p className="text-sm text-muted-foreground mt-1">{copy.themeCurrent(theme === "dark")}</p>
              </div>
              <Button type="button" variant="outline" onClick={toggleTheme}>{copy.themeToggle}</Button>
            </div>
          </section>
        )}

        {activeTab === "bookings" && (
          <section className="space-y-4">
            <h2 className="text-lg font-black flex items-center gap-2"><Calendar className="w-5 h-5 text-amber-500" /> {copy.bookingsTitle}</h2>
            {bookingsQuery.isError ? <EmptyState text={copy.bookingsLoadError} /> : bookingsQuery.data?.length ? bookingsQuery.data.map(booking => {
              const invoice = invoicesByBooking.get(booking.id);
              return <div key={booking.id} className="bg-card border border-border rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2"><span className="text-xs font-bold text-amber-600">BK-{booking.id}</span><span className="text-xs rounded-full px-2 py-1 bg-muted">{copy.status[booking.status] || booking.status}</span></div>
                  {/* The vehicle or property, not the number: a renter with two
                      bookings could not tell them apart when every card read
                      "Booking for listing 22". The reference is the small line
                      above. */}
                  <p className="font-bold">{booking.listingTitle || copy.bookingListing(booking.listingId)}</p>
                  <p className="text-sm text-muted-foreground">{date(booking.startDate)} — {date(booking.endDate)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <strong className="text-amber-600">{money(booking.totalPrice, language)}</strong>
                  {invoice && <Button type="button" size="sm" variant="outline" onClick={() => downloadInvoice(invoice)}><Download className="w-4 h-4 ms-1" /> {copy.invoiceButton}</Button>}
                </div>
              </div>;
            }) : <EmptyState text={copy.noBookings} />}
          </section>
        )}

        {activeTab === "invoices" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-black flex items-center gap-2"><Receipt className="w-5 h-5 text-amber-500" /> {copy.invoicesTitle}</h2><span className="text-xs text-muted-foreground">{copy.invoicesHint}</span></div>
            {invoicesQuery.isError ? <EmptyState text={copy.invoicesLoadError} /> : invoicesQuery.data?.length ? invoicesQuery.data.map(invoice => <div key={invoice.id} className="bg-card border border-border rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2"><span className="font-bold text-amber-600">{invoice.invoiceNumber}</span><span className={`text-xs rounded-full px-2 py-1 ${invoice.status === "Issued" ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"}`}>{copy.status[invoice.status] || invoice.status}</span></div>
                <p className="text-sm">{copy.invoiceBooking(invoice.bookingId)} · {invoice.listingTitle || copy.listingFallback}</p>
                <p className="text-xs text-muted-foreground mt-1">{copy.paymentPrefix} {copy.status[invoice.paymentStatus] || invoice.paymentStatus} · {date(invoice.issuedAt)}</p>
              </div>
              <div className="flex items-center gap-4"><strong className="text-lg">{money(invoice.total, language, invoice.currency)}</strong><Button type="button" className="bg-amber-500 text-slate-950 hover:bg-amber-400 font-bold" onClick={() => downloadInvoice(invoice)}><Download className="w-4 h-4 ms-1" /> {copy.downloadPdf}</Button></div>
            </div>) : <EmptyState text={copy.noInvoices} />}
          </section>
        )}
      </div>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="bg-card border border-dashed border-border rounded-2xl p-10 text-center text-muted-foreground text-sm"><FileText className="w-8 h-8 mx-auto mb-3 text-amber-500" />{text}</div>;
}
