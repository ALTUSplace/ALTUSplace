import { Check, Clock, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReviewStatusBadge } from "@/components/listing-review/ReviewStatusBadge";
import { formatDuration, reviewTimingSentence, type ListingStatusDescriptor } from "@shared/listingReview";

/**
 * What the agency can filter its own list by.
 *
 * Four buckets, not three: "approved but not in the catalog" (booked, in
 * maintenance) is a different fact from "approved and visible", and lumping
 * them together is how a dashboard ends up telling an agency its car is live
 * while the catalog hides it.
 */
export type ReviewFilter = "all" | "pending" | "approved" | "rejected" | "hidden";

export function matchesReviewFilter(listing: ReviewSummaryListing, filter: ReviewFilter): boolean {
  if (filter === "all") return true;
  if (filter === "hidden") return listing.review.review === "approved" && !listing.review.publiclyVisible;
  return listing.review.review === filter;
}

export type ReviewSummaryListing = {
  id: number;
  title: string;
  city: string | null;
  category: string;
  status: string;
  review: ListingStatusDescriptor;
  reviewNotes?: string | null;
  reviewSubmittedAt?: string | Date | null;
  reviewedAt?: string | Date | null;
  waitingHours?: number | null;
  createdAt?: string | Date | null;
};

export type ReviewSummary = {
  counts: { pending: number; published: number; rejected: number; unavailable: number };
  total: number;
  reviewInfo: {
    windowDays: number;
    sampleSize: number;
    medianReviewHours: number | null;
    pendingCount: number;
    oldestWaitingHours: number | null;
  };
  listings: ReviewSummaryListing[];
};

/**
 * What the agency is waiting for, and what happened to what it already sent.
 *
 * The agency had no such view: its dashboard said "available" for a listing the
 * platform had never looked at, so the first sign that anything was wrong was
 * silence. Everything here is a fact the server just computed — the wait comes
 * from `reviewSubmittedAt`, the usual review time is measured from real
 * decisions (`null` until there are some, and then the screen says so instead
 * of inventing a promise), and the reason on a rejection is the owner's own
 * words.
 */
export function ListingReviewTracker({
  summary,
  isLoading,
  isError,
  filter,
  onFilterChange,
  onFix,
  title = "متابعة حالة الإعلانات",
  subtitle = "ما يراه الزائر الآن، وليس ما نتمناه.",
}: {
  summary: ReviewSummary | undefined;
  isLoading?: boolean;
  isError?: boolean;
  filter: ReviewFilter;
  onFilterChange: (next: ReviewFilter) => void;
  onFix?: (listingId: number) => void;
  title?: string;
  subtitle?: string;
}) {
  const counts = summary?.counts ?? { pending: 0, published: 0, rejected: 0, unavailable: 0 };
  const listings = summary?.listings ?? [];
  const visible = listings.filter((listing) => matchesReviewFilter(listing, filter));
  const reviewInfo = summary?.reviewInfo;
  const waiting = reviewTimingSentence(reviewInfo?.medianReviewHours ?? null, reviewInfo?.oldestWaitingHours ?? null);

  const cards: Array<{ key: Exclude<ReviewFilter, "all">; label: string; description: string; icon: React.ReactNode; classes: string; count: number }> = [
    { key: "pending", label: "قيد المراجعة", description: "بانتظار موافقة الإدارة — غير ظاهرة للزوار", icon: <Clock className="h-4 w-4" />, classes: "border-amber-200 bg-amber-50 text-amber-900", count: counts.pending },
    { key: "approved", label: "منشورة وظاهرة", description: "يراها الزوار ويمكن الحجز عليها", icon: <Check className="h-4 w-4" />, classes: "border-emerald-200 bg-emerald-50 text-emerald-800", count: counts.published },
    { key: "rejected", label: "مرفوضة", description: "تحتاج تصحيحاً ثم إعادة إرسال", icon: <X className="h-4 w-4" />, classes: "border-rose-200 bg-rose-50 text-rose-800", count: counts.rejected },
    { key: "hidden", label: "مقبولة وغير معروضة", description: "محجوزة أو في الصيانة — خارج الكتالوج", icon: <RefreshCw className="h-4 w-4" />, classes: "border-slate-200 bg-slate-50 text-slate-700", count: counts.unavailable },
  ];

  return (
    <section className="rounded-3xl border bg-card p-6 shadow-sm" data-testid="listing-review-tracker">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <span className="text-xs text-muted-foreground">
          {isLoading ? "جاري التحديث..." : `${summary?.total ?? 0} إعلان`}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <button
            type="button"
            key={card.key}
            onClick={() => onFilterChange(filter === card.key ? "all" : card.key)}
            aria-pressed={filter === card.key}
            className={`rounded-2xl border p-4 text-start transition ${card.classes} ${filter === card.key ? "ring-2 ring-[var(--brand-navy)] ring-offset-2" : "opacity-90 hover:opacity-100"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold">
                {card.icon}
                {card.label}
              </span>
              <span className="text-2xl font-black">{card.count}</span>
            </div>
            <p className="mt-1 text-xs opacity-80">{card.description}</p>
          </button>
        ))}
      </div>

      {counts.pending > 0 ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900" data-testid="review-timing">
          <p className="font-bold">في انتظار المراجعة: {counts.pending}</p>
          <p className="mt-1">{waiting.ar}</p>
          <p className="mt-0.5 text-xs opacity-80" dir="ltr">{waiting.fr}</p>
          {reviewInfo && reviewInfo.sampleSize > 0 ? (
            <p className="mt-1 text-xs opacity-70">
              محسوب من {reviewInfo.sampleSize} قرار في آخر {reviewInfo.windowDays} يوماً.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant={filter === "all" ? "default" : "outline"} onClick={() => onFilterChange("all")}>
          كل الإعلانات
        </Button>
        {isError ? <span className="text-xs text-red-600">تعذر تحميل ملخص الحالات.</span> : null}
      </div>

      <div className="mt-4 divide-y rounded-2xl border">
        {isLoading ? (
          <div className="p-6 text-center text-sm text-muted-foreground">جاري تحميل حالات الإعلانات...</div>
        ) : visible.length ? (
          visible.map((listing) => (
            <div key={listing.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-bold">{listing.title}</p>
                <p className="text-xs text-muted-foreground">
                  {listing.city} · {listing.category}
                  {listing.createdAt ? ` · ${new Date(listing.createdAt).toLocaleDateString("fr-MA")}` : ""}
                </p>
                {listing.review.review === "pending" && listing.waitingHours !== null && listing.waitingHours !== undefined ? (
                  <p className="mt-1 text-xs text-amber-800">
                    في الانتظار منذ {formatDuration(listing.waitingHours).ar}
                  </p>
                ) : null}
                {listing.review.review === "rejected" && listing.reviewNotes ? (
                  <p className="mt-1 rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-800">
                    سبب الرفض: {listing.reviewNotes}
                  </p>
                ) : null}
                <p className="mt-1 text-[11px] text-muted-foreground">{listing.review.hint.ar}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ReviewStatusBadge status={listing.status} showFrench />
                {listing.review.review === "rejected" && onFix ? (
                  <Button type="button" size="sm" variant="outline" onClick={() => onFix(listing.id)}>
                    صحّح وأعد الإرسال
                  </Button>
                ) : null}
              </div>
            </div>
          ))
        ) : (
          <div className="p-6 text-center text-sm text-muted-foreground">لا توجد إعلانات ضمن هذه الحالة.</div>
        )}
      </div>
    </section>
  );
}

export default ListingReviewTracker;
