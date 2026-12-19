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
  // In-app confirmation, not `window.confirm`: a native dialog that the browser
  // suppresses turns this button into a control that does nothing at all.
  const [pendingCancelId, setPendingCancelId] = useState<number | null>(null);
  const list = trpc.bookings.agencyList.useQuery(undefined, { refetchInterval: 30_000 });
  const answer = trpc.bookings.agencyAnswer.useMutation({
    onSuccess: () => {
      void list.refetch();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
  // The same endpoint and the same rule the owner-tier table uses
  // (`shared/bookingCancellation.ts`); only the screen is different, because a
  // self-registered agency never sees that table.
  const cancel = trpc.bookings.cancelByPartner.useMutation({
    onSuccess: () => {
      toast.success(copy.cancelDone);
      void list.refetch();
    },
    onError: (error) => {
      toast.error(error.message || copy.cancelRefused);
    },
  });

  const rows = list.data ?? [];
  const pending = rows.filter((row) => row.status === "Pending");

  const statusLabel = (status: string) =>
    status === "Pending"
      ? copy.statusPending
      : status === "Confirmed"
        ? copy.statusConfirmed
        : status === "Cancelled"
          ? copy.statusCancelled
          : copy.statusOther;

  const money = (value: number | null | undefined) =>
    `${Number(value ?? 0).toLocaleString(locale)} MAD`;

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
    <>
      <AlertDialog open={pendingCancelId !== null} onOpenChange={(open) => { if (!open) setPendingCancelId(null); }}>
        <AlertDialogContent dir={direction}>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.cancelBooking}</AlertDialogTitle>
            <AlertDialogDescription>{copy.cancelConfirm}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.cancelKeepButton}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const bookingId = pendingCancelId;
                setPendingCancelId(null);
                if (bookingId !== null) cancel.mutate({ bookingId });
              }}
            >
              {copy.cancelConfirmButton}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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

              {row.status === "Confirmed" &&
                canCancelBooking({ status: row.status, startDate: row.startDate }, "partner")
                  .allowed && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] font-bold"
                    disabled={cancel.isPending}
                    onClick={() => setPendingCancelId(row.id)}
                  >
                    {cancel.isPending ? copy.cancelling : copy.cancelBooking}
                  </Button>
                </div>
              )}

              {row.status === "Pending" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    className="min-h-[44px] font-bold"
                    disabled={answer.isPending}
                    onClick={() => answer.mutate({ bookingId: row.id, status: "Confirmed" })}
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
    </section>
    </>
  );
}
