import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { trpc } from "@/lib/trpc";
import { getDirectionForLanguage, getLocaleForLanguage, useLanguage } from "@/contexts/LanguageContext";
import { formatMad } from "@/lib/format";
import { AGENCY_BOOKINGS_COPY } from "@/lib/agencyBookingsCopy";
import { canCancelBooking } from "@shared/bookingCancellation";
import { toast } from "sonner";

/**
 * The agency's own booking requests.
 *
 * Before this screen a request reached the agency — `agency.overview` counted it,
 * the notification told it the dates — and there was nowhere to open it: no list,
 * no amount, no reference, no accept or decline. This reads `bookings.agencyList`,
 * which is scoped to the caller's own listings and carries no renter documents,
 * email or phone.
 */
export default function AgencyBookingsPanel() {
  // The panel reads the language itself: the dashboard page around it is still
  // Arabic-only, and this screen must not inherit that limitation.
  const { language } = useLanguage();
  const copy = AGENCY_BOOKINGS_COPY[language];
  const direction = getDirectionForLanguage(language);
  const locale = getLocaleForLanguage(language);
  const list = trpc.bookings.agencyList.useQuery(undefined, { refetchInterval: 30_000 });
  const answer = trpc.bookings.agencyAnswer.useMutation({
    onSuccess: (data, variables) => {
      void list.refetch();
      // The server says what happened to the email in the same answer. Accepting
      // and declining both send one, and both used to drop that answer: a refused
      // send looked exactly like a delivered one on this screen.
      if (data?.email && data.email.status === "failed") toast.warning(copy.answerEmailFailed);
      else toast.success(variables.status === "Confirmed" ? copy.acceptDone : copy.declineDone);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
  // The same endpoint and the same rule the owner-tier table uses
  // (`shared/bookingCancellation.ts`); only the screen is different, because a
  // self-registered agency never sees that table.
  const cancel = trpc.bookings.cancelByPartner.useMutation({
    onSuccess: (data) => {
      // The cancellation can succeed while the email to the renter does not.
      // The server says so in the same answer; the screen used to drop it.
      if (data?.email && data.email.status === "failed") toast.warning(copy.cancelEmailFailed);
      else toast.success(copy.cancelDone);
      void list.refetch();
    },
    onError: (error) => {
      toast.error(error.message || copy.cancelRefused);
    },
  });
  // A dialog in the panel, not `window.confirm`: the native confirm is dismissed
  // without a word in embedded browsers and by any browser told to stop showing
  // dialogs, which left the button looking dead.
  const [cancelTarget, setCancelTarget] = useState<number | null>(null);
  // Accepting is a commitment: it blocks the dates and tells the renter. It used
  // to be one click with no dialog and no amount on screen, so an agency could
  // commit a customer to a rental without ever seeing what it was committing to.
  // The dialog states the dates, the vehicle and the total the customer pays.
  const [acceptTarget, setAcceptTarget] = useState<number | null>(null);

  const rows = list.data ?? [];
  // Which case the confirm is about: a started rental is a no-show, not an
  // agency cancellation, and the two read differently to the customer.
  const cancelRow = cancelTarget === null ? null : rows.find((row) => row.id === cancelTarget) ?? null;
  const noShowTarget = cancelRow
    ? canCancelBooking({ status: cancelRow.status, startDate: cancelRow.startDate }, "partner").allowed &&
      canCancelBooking({ status: cancelRow.status, startDate: cancelRow.startDate }, "partner").reason === "no_show"
    : false;
  const acceptRow = acceptTarget === null ? null : rows.find((row) => row.id === acceptTarget) ?? null;
  const pending = rows.filter((row) => row.status === "Pending");

  const statusLabel = (status: string) =>
    status === "Pending"
      ? copy.statusPending
      : status === "Confirmed"
        ? copy.statusConfirmed
        : status === "Cancelled"
          ? copy.statusCancelled
          : copy.statusOther;

  const money = (value: number | null | undefined) => formatMad(Number(value ?? 0), language);

  const day = (value: string | Date | null | undefined) => {
    if (!value) return "";
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(locale);
  };

  if (list.isPending) {
    return (
      <section dir={direction} className="rounded-3xl border bg-card p-5 shadow-sm">
        <h2 className="text-xl font-bold">{copy.heading}</h2>
        <div className="mt-4 space-y-3" aria-busy="true">
          {[0, 1].map((key) => (
            <div key={key} className="h-20 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section dir={direction} className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">{copy.heading}</h2>
        <p className="text-sm text-muted-foreground">{copy.lead}</p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-3xl border bg-card p-8 text-center shadow-sm">
          <p className="font-bold">{copy.empty}</p>
          <p className="mt-1 text-sm text-muted-foreground">{copy.emptyHint}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-3xl border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-muted-foreground">
                    {copy.reference} #{row.id}
                  </p>
                  <p className="text-lg font-bold">{row.listingTitle}</p>
                  <p className="text-sm text-ink-secondary">
                    {copy.renter}: {row.renterName || copy.noRenter}
                  </p>
                </div>
                <span
                  className={
                    row.status === "Pending"
                      ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900"
                      : row.status === "Confirmed"
                        ? "rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900"
                        : "rounded-full bg-muted px-3 py-1 text-xs font-bold text-ink-secondary"
                  }
                >
                  {statusLabel(row.status)}
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">{copy.dates}</dt>
                  <dd className="text-sm font-semibold">
                    {day(row.startDate)} — {day(row.endDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{copy.total}</dt>
                  <dd className="text-sm font-semibold">{money(row.totalPrice)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{copy.listing}</dt>
                  <dd className="text-sm font-semibold">#{row.listingId}</dd>
                </div>
              </dl>

              {row.status === "Confirmed" && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {(() => {
                    const decision = canCancelBooking({ status: row.status, startDate: row.startDate }, "partner");
                    return decision.allowed ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-[44px] font-bold"
                      disabled={cancel.isPending}
                      onClick={() => setCancelTarget(row.id)}
                    >
                      {cancel.isPending ? copy.cancelling : decision.reason === "no_show" ? copy.cancelNoShow : copy.cancelBooking}
                    </Button>
                  ) : (
                    <p className="text-xs text-muted-foreground">{copy.cancelClosed}</p>
                  );
                  })()}
                </div>
              )}

              {row.status === "Pending" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    className="min-h-[44px] font-bold"
                    disabled={answer.isPending}
                    onClick={() => setAcceptTarget(row.id)}
                  >
                    {answer.isPending ? copy.accepting : copy.accept}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] font-bold"
                    disabled={answer.isPending}
                    onClick={() => answer.mutate({ bookingId: row.id, status: "Cancelled" })}
                  >
                    {answer.isPending ? copy.declining : copy.decline}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && pending.length === 0 && (
        <p className="text-xs text-muted-foreground">{copy.emptyHint}</p>
      )}

      {acceptRow && (
        <AlertDialog open onOpenChange={(open) => { if (!open) setAcceptTarget(null); }}>
          <AlertDialogContent dir={direction}>
            <AlertDialogHeader>
              <AlertDialogTitle>{copy.acceptDialogTitle}</AlertDialogTitle>
              <AlertDialogDescription>{copy.acceptDialogLead}</AlertDialogDescription>
            </AlertDialogHeader>
            <dl className="grid grid-cols-1 gap-3 rounded-2xl border bg-muted/40 p-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">{copy.dates}</dt>
                <dd className="font-semibold">{day(acceptRow.startDate)} — {day(acceptRow.endDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{copy.listing}</dt>
                <dd className="font-semibold">{acceptRow.listingTitle}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{copy.total}</dt>
                <dd className="font-semibold">{money(acceptRow.totalPrice)}</dd>
              </div>
            </dl>
            <AlertDialogFooter>
              <AlertDialogCancel>{copy.acceptDialogBack}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  const bookingId = acceptRow.id;
                  setAcceptTarget(null);
                  answer.mutate({ bookingId, status: "Confirmed" });
                }}
              >
                {copy.acceptDialogConfirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {cancelTarget !== null && (
        <AlertDialog open onOpenChange={(open) => { if (!open) setCancelTarget(null); }}>
          <AlertDialogContent dir={direction}>
            <AlertDialogHeader>
              <AlertDialogTitle>{copy.cancelDialogTitle}</AlertDialogTitle>
              <AlertDialogDescription>
                {noShowTarget ? copy.cancelNoShowLead : copy.cancelConfirm}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{copy.cancelDialogBack}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  const bookingId = cancelTarget;
                  // A started rental is closed as a no-show, and the server refuses
                  // the cancellation unless it is named as one.
                  const reason = noShowTarget ? "no_show" as const : "agency" as const;
                  setCancelTarget(null);
                  if (bookingId !== null) cancel.mutate({ bookingId, reason });
                }}
              >
                {copy.cancelDialogConfirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </section>
  );
}
