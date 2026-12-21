import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { BookmarkCheck, Calendar, CheckCircle, Clock, Phone, Download, Receipt, MessageCircle, Loader2, AlertTriangle, Star, X } from 'lucide-react';
import type { InvoicePdfInput } from '@/lib/invoicePdf';
import { OptimizedImage } from '@/components/OptimizedImage';
import { useLanguage, getLocaleForLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/_core/hooks/useAuth";
import ReviewDialog from '@/components/ReviewDialog';
import { WhatsAppContactButton } from "@/components/ui/WhatsAppContactButton";
import { buildAgencyWhatsAppMessage, buildWaMeUrl } from "@/lib/whatsapp";
import { myBookingsCopy } from '@/lib/myBookingsCopy';

import { useDocumentTitle, useNoIndex } from "@/lib/seo";
import { cityLabel } from "@/data/moroccoCities";
import { isCarCategory } from "@shared/listingCategory";
import { formatMad } from "@/lib/format";

export default function MyBookings() {
  const { language, direction, t } = useLanguage();
  const copy = myBookingsCopy(language);
  const locale = getLocaleForLanguage(language);
  const formatDate = (value: string | Date) => new Date(value).toLocaleDateString(locale);
  // The shared formatter, with the page language: /profile printed "1.250 MAD"
  // and this page "1,250 MAD" for the same two bookings in English, because one
  // page followed the browser's locale and the other a hardcoded French one.
  const formatMoney = (value: number) => formatMad(value, language);
  useDocumentTitle(copy.seoTitle);
  useNoIndex();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const bookingsEnabled = isAuthenticated && !authLoading;
  const { data: dbBookings = [], isLoading: bookingsLoading, isError: bookingsError, refetch: refetchBookings } = trpc.bookings.list.useQuery(undefined, {
    enabled: bookingsEnabled,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const { data: listings = [] } = trpc.listings.list.useQuery();
  const { data: invoices = [], isLoading: invoicesLoading, isError: invoicesError } = trpc.invoices.list.useQuery(undefined, {
    enabled: bookingsEnabled,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const [contractBookingId, setContractBookingId] = useState<number | null>(null);
  // Which document this booking needs. A car has a rental contract, a stay has
  // a lease, and the screen used to ask for the lease for every booking — so a
  // car booking answered null and the renter was told the contract was not
  // ready when it had simply never been asked for.
  const [contractIsCarRental, setContractIsCarRental] = useState(false);
  // A confirmed booking had no way out for the renter: every action here was
  // read-only or a message. The server refuses once the rental has started, so
  // the button is only a shortcut to the same rule.
  const cancelBooking = trpc.bookings.cancelByRenter.useMutation({
    onSuccess: (data) => {
      // The server answers with what happened to the email as well as the
      // cancellation, and a refused send used to look exactly like a delivered
      // one on this screen.
      if (data?.email && data.email.status === "failed") toast.warning(copy.cancelEmailFailed);
      else toast.success(copy.cancelDone);
      void refetchBookings();
    },
    onError: (error) => toast.error(error.message || copy.cancelRefused),
  });
  // The confirmation is a dialog this page owns, not `window.confirm`: a native
  // confirm is dismissed silently in the browsers the site is opened from, and
  // the click then does nothing at all with no way for a test to see why.
  const [cancelTarget, setCancelTarget] = useState<number | null>(null);
  // What the destructive confirm is about. The dialog used to ask "Cancel this
  // booking?" with nothing to check against, while the card behind it carried
  // the vehicle, the dates and the total. Same standard as the agency dialogs.
  const cancelRow = cancelTarget === null ? null : dbBookings.find((booking) => booking.id === cancelTarget) ?? null;
  const [contractWithoutDocument, setContractWithoutDocument] = useState<Set<number>>(() => new Set());
  // A booking with no generated contract yet. The button used to stay on screen
  // and do nothing at all: the query answered 200 with `null`, so the renter
  // clicked, nothing opened, and nothing said why. A promise we cannot keep is
  // worse than a plain line.
  const [reviewTarget, setReviewTarget] = useState<{ bookingId: number; listingId: number } | null>(null);
  const leaseQuery = trpc.commercialLeaseContracts.getByBooking.useQuery(
    { bookingId: contractBookingId ?? 0 },
    { enabled: contractBookingId !== null && !contractIsCarRental },
  );
  const carContractQuery = trpc.rentalContracts.forMyBooking.useQuery(
    { bookingId: contractBookingId ?? 0 },
    { enabled: contractBookingId !== null && contractIsCarRental },
  );
  const contractQuery = contractIsCarRental ? carContractQuery : leaseQuery;
  const listingById = useMemo(() => new Map(listings.map((listing) => [listing.id, listing])), [listings]);
  const invoiceByBooking = useMemo(() => new Map(invoices.map((invoice) => [invoice.bookingId, invoice])), [invoices]);

  const downloadInvoice = async (invoice: InvoicePdfInput) => {
    const { generateInvoicePdf } = await import('@/lib/invoicePdf');
    const blob = await generateInvoicePdf(invoice);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoice.invoiceNumber}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(copy.toastInvoiceDownloaded);
  };

  useEffect(() => {
    if (contractQuery.data?.pdfUrl) {
      window.open(contractQuery.data.pdfUrl, '_blank', 'noopener,noreferrer');
      setContractBookingId(null);
    } else if (contractQuery.isSuccess && contractBookingId !== null && !contractQuery.data) {
      // 200 with no contract: say so and stop offering the action.
      setContractWithoutDocument((current) => new Set(current).add(contractBookingId));
      toast.message(copy.contractNotReady);
      setContractBookingId(null);
    } else if (contractQuery.isError) {
      toast.error(copy.toastContractFailed);
      setContractBookingId(null);
    }
  }, [contractQuery.data, contractQuery.isError]);

  return (
    <div className="min-h-screen bg-bg-surface text-ink-primary py-12" dir={direction}>
      <div className="container mx-auto px-4 max-w-4xl space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-bg-surface border border-border-default p-8 rounded-3xl shadow-xl">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 on-dark-chip border rounded-2xl flex items-center justify-center on-dark-accent">
              <BookmarkCheck className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-bold on-dark-accent uppercase tracking-widest">{copy.eyebrow}</span>
              <h1 className="text-2xl md:text-3xl font-extrabold text-ink-primary">{copy.title}</h1>
            </div>
          </div>
          <Button onClick={() => setLocation('/search')} className="on-dark-primary font-bold px-6 py-3 rounded-xl">
            {copy.newBooking}
          </Button>
        </div>

        {authLoading ? (
          <div className="bg-bg-surface border border-border-default rounded-3xl p-10 text-center on-dark-muted flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin on-dark-accent" /> {copy.checkingSession}</div>
        ) : !isAuthenticated ? (
          <div className="bg-bg-surface border border-border-default rounded-3xl p-10 text-center space-y-4">
            <div className="mx-auto w-12 h-12 on-dark-chip border rounded-2xl flex items-center justify-center on-dark-accent"><AlertTriangle className="w-6 h-6" /></div>
            <p className="text-ink-primary font-bold">{copy.signInTitle}</p>
            <p className="on-dark-muted text-sm">{copy.signInBody}</p>
            <Button onClick={() => setLocation('/search')} className="on-dark-primary font-bold px-6 py-3 rounded-xl">
              {copy.backToSearch}
            </Button>
          </div>
        ) : bookingsLoading ? (
          <div className="bg-bg-surface border border-border-default rounded-3xl p-10 text-center on-dark-muted flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin on-dark-accent" /> {copy.loadingBookings}</div>
        ) : bookingsError ? (
          <div className="bg-bg-surface border border-border-default rounded-3xl p-10 text-center space-y-4">
            <div className="mx-auto w-12 h-12 bg-accent-red-soft border border-accent-red rounded-2xl flex items-center justify-center text-accent-red"><AlertTriangle className="w-6 h-6" /></div>
            <p className="text-ink-primary font-bold">{copy.loadErrorTitle}</p>
            <p className="on-dark-muted text-sm">{copy.loadErrorBody}</p>
            <Button onClick={() => refetchBookings()} className="on-dark-primary font-bold px-6 py-3 rounded-xl">
              {copy.retry}
            </Button>
          </div>
        ) : dbBookings.length === 0 ? (
          <div className="bg-bg-surface border border-border-default rounded-3xl p-10 text-center on-dark-muted">{copy.empty}</div>
        ) : (
          <div className="space-y-6">
            {dbBookings.map((booking) => {
              const listing = listingById.get(booking.listingId);
              const isContractLoading = contractBookingId === booking.id && contractQuery.isFetching;
              const isConfirmed = booking.status === "Confirmed";
              const waMessage = buildAgencyWhatsAppMessage(
                listing?.title || copy.listingFallback(booking.listingId),
                booking.listingId,
              );
              // The agency number is released with the request itself: the
              // customer can call the agency the moment the request exists.
              const waChatUrl = buildWaMeUrl(booking.agencyWhatsApp, waMessage);
              return (
                <div key={booking.id} className="bg-bg-surface border border-border-default rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-center gap-6">
                  <div className="w-full md:w-48 h-32 rounded-2xl overflow-hidden border border-border-default shrink-0 bg-bg-surface">
                    {listing?.imageUrl && <OptimizedImage src={listing.imageUrl} alt={listing.title} width={640} height={320} widthHint={640} sizes="(max-width: 768px) 100vw, 192px" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 space-y-3 text-end w-full">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-bold on-dark-accent">#{booking.id}</span>
                      {booking.status === 'Confirmed' ? (
                        <span className="inline-flex items-center gap-1 bg-accent-green-soft border border-accent-green text-accent-green px-3 py-1 rounded-full text-xs font-semibold"><CheckCircle className="w-3.5 h-3.5" /> {copy.confirmed}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 on-dark-chip border px-3 py-1 rounded-full text-xs font-semibold"><Clock className="w-3.5 h-3.5" /> {copy.statusLabels[booking.status as keyof typeof copy.statusLabels] ?? booking.status}</span>
                      )}
                    </div>
                    <h2 className="text-lg font-bold text-ink-primary">{listing?.title || copy.listingFallback(booking.listingId)}</h2>
                    {/* Cancelled by the agency because the customer never came:
                        the card used to show only "Cancelled", which reads as if
                        the renter had done it. */}
                    {booking.cancellationReason === "no_show" && (
                      <p className="rounded-lg border on-dark-chip px-3 py-2 text-xs font-semibold text-accent-amber">
                        {copy.cancelledByAgency} — {copy.cancelledNoShow}
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-ink-secondary pt-2 border-t border-border-default">
                      <div className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 on-dark-accent" /> {formatDate(booking.startDate)} — {formatDate(booking.endDate)}</div>
                      <div>{copy.city}: <span className="font-semibold text-ink-primary">{cityLabel(listing?.city ?? "", language) || copy.cityFallback}</span></div>
                      <div>{copy.total}: <span className="font-semibold on-dark-accent">{formatMoney(booking.totalPrice)}</span></div>
                    </div>
                  </div>
                  {/* The action column is a row on a phone: up to six buttons, each
                      with a label that cannot break. Without wrapping the row's
                      min-content width was the sum of them, which pushed the whole
                      layout viewport to 462px in French and 417 in English at a 390
                      device. Arabic fitted only because its labels are shorter. */}
                  <div className="w-full md:w-auto flex flex-wrap md:flex-col gap-2 shrink-0">
                    {isConfirmed && contractWithoutDocument.has(booking.id) && (
                      <p className="flex-1 md:flex-none text-xs on-dark-muted md:text-end">{copy.contractNotReady}</p>
                    )}
                    {isConfirmed && !contractWithoutDocument.has(booking.id) && (
                      <Button
                        disabled={isContractLoading}
                        onClick={() => {
                          setContractIsCarRental(isCarCategory(listing?.category));
                          setContractBookingId(booking.id);
                        }}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 on-dark-primary px-4 py-2.5 rounded-xl text-xs font-bold"
                      >
                        {isContractLoading ? <span>{copy.preparing}</span> : <><Download className="w-4 h-4" /> {copy.contract}</>}
                      </Button>
                    )}
                    {isConfirmed && new Date(booking.endDate).getTime() <= Date.now() && (
                      <Button
                        type="button"
                        onClick={() => setReviewTarget({ bookingId: booking.id, listingId: booking.listingId })}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-accent-green-soft hover:bg-accent-green-soft text-accent-green border border-accent-green px-4 py-2.5 rounded-xl text-xs font-semibold"
                      >
                        <Star className="w-4 h-4" /> {t("reviewCta")}
                      </Button>
                    )}
                    {invoiceByBooking.get(booking.id) && (
                      <Button
                        type="button"
                        onClick={() => downloadInvoice(invoiceByBooking.get(booking.id)!)}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-bg-muted hover:bg-bg-elevated text-ink-primary px-4 py-2.5 rounded-xl text-xs font-semibold"
                      >
                        <Receipt className="w-4 h-4" /> {copy.invoicePdf}
                      </Button>
                    )}
                    {waChatUrl && (
                      <div className="flex-1 md:flex-none">
                        <WhatsAppContactButton number={booking.agencyWhatsApp} message={waMessage} className="px-4 py-2.5 rounded-xl" />
                      </div>
                    )}
                    {(booking.status === "Pending" || booking.status === "Confirmed") && new Date(booking.startDate).getTime() > Date.now() && (
                      <Button
                        type="button"
                        disabled={cancelBooking.isPending}
                        onClick={() => setCancelTarget(booking.id)}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-accent-red-soft hover:bg-accent-red-soft text-accent-red border border-accent-red px-4 py-2.5 rounded-xl text-xs font-semibold"
                      >
                        <X className="w-4 h-4" /> {copy.cancelBooking}
                      </Button>
                    )}
                    {(booking.status === "Pending" || booking.status === "Confirmed") && new Date(booking.startDate).getTime() <= Date.now() && (
                      <p className="flex-1 md:flex-none text-xs on-dark-muted md:text-end">{copy.cancelClosed}</p>
                    )}
                    <Link href={`/messages/${booking.id}`} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-bg-surface hover:bg-bg-surface text-ink-primary px-4 py-2.5 rounded-xl text-xs font-semibold">
                      <MessageCircle className="w-4 h-4" /> {copy.messageOther}
                    </Link>
                    <a href="/support-tickets" className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-bg-muted hover:bg-bg-elevated text-ink-primary px-4 py-2.5 rounded-xl text-xs font-semibold">
                      <Phone className="w-4 h-4" /> {copy.support}
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {invoicesLoading && <p className="text-center text-[11px] on-dark-muted">{copy.invoicesLoading}</p>}
        {invoicesError && <p className="text-center text-[11px] on-dark-accent">{copy.invoicesError}</p>}
        <p className="text-center text-[11px] on-dark-muted">{copy.footerNote}</p>
      </div>

      {cancelTarget !== null && (
        <AlertDialog open onOpenChange={(open) => { if (!open) setCancelTarget(null); }}>
          <AlertDialogContent dir={direction}>
            <AlertDialogHeader>
              <AlertDialogTitle>{copy.cancelDialogTitle}</AlertDialogTitle>
              <AlertDialogDescription>{copy.cancelConfirm}</AlertDialogDescription>
            </AlertDialogHeader>
            {cancelRow && (
              <dl className="grid grid-cols-1 gap-3 rounded-2xl border bg-muted/40 p-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">{copy.cancelDialogListing}</dt>
                  <dd className="font-semibold">
                    {listingById.get(cancelRow.listingId)?.title || copy.listingFallback(cancelRow.listingId)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{copy.cancelDialogDates}</dt>
                  <dd className="font-semibold">
                    {formatDate(cancelRow.startDate)} — {formatDate(cancelRow.endDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{copy.cancelDialogTotal}</dt>
                  <dd className="font-semibold">{formatMoney(cancelRow.totalPrice)} MAD</dd>
                </div>
              </dl>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>{copy.cancelDialogBack}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  const bookingId = cancelTarget;
                  setCancelTarget(null);
                  if (bookingId !== null) cancelBooking.mutate({ bookingId });
                }}
              >
                {copy.cancelDialogConfirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {reviewTarget && (
        <ReviewDialog
          open={reviewTarget !== null}
          onOpenChange={(open) => { if (!open) setReviewTarget(null); }}
          listingId={reviewTarget.listingId}
          bookingId={reviewTarget.bookingId}
          listingTitle={listingById.get(reviewTarget.listingId)?.title}
        />
      )}
    </div>
  );
}
