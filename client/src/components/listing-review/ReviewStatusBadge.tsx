import { Badge } from "@/components/ui/badge";
import { describeListingStatus } from "@shared/listingReview";

/**
 * The agency's status badge, driven by `describeListingStatus`.
 *
 * It replaces the local `toFleetStatus` mapping that turned every status except
 * Rented/Maintenance into a green "available" badge — including a submission
 * that was still waiting for the owner, which the catalog was not showing at
 * all. Two badges now, because the column holds two facts: the review decision
 * and the availability the agency controls. When an approved listing is hidden
 * from the catalog (booked, in maintenance) the badge says so in words instead
 * of relying on a colour.
 */
export function ReviewStatusBadge({ status, showFrench = false }: { status: string; showFrench?: boolean }) {
  const review = describeListingStatus(status);
  const tone =
    review.review === "rejected"
      ? "bg-rose-100 text-rose-800 border-rose-200"
      : review.review === "pending"
        ? "bg-amber-100 text-amber-900 border-amber-200"
        : review.publiclyVisible
          ? "bg-emerald-100 text-emerald-800 border-emerald-200"
          : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" data-review-state={review.review} data-publicly-visible={review.publiclyVisible}>
      <Badge variant="outline" className={`border font-bold ${tone}`}>
        {review.reviewLabel.ar}
        {showFrench ? <span className="ms-1 font-normal opacity-70">· {review.reviewLabel.fr}</span> : null}
      </Badge>
      {review.availabilityLabel ? (
        <Badge variant="secondary" className="font-semibold">
          {review.availabilityLabel.ar}
          {showFrench ? <span className="ms-1 font-normal opacity-70">· {review.availabilityLabel.fr}</span> : null}
        </Badge>
      ) : null}
      {review.review === "approved" && !review.publiclyVisible ? (
        <Badge variant="outline" className="border-slate-300 font-normal text-slate-600">
          غير ظاهر للزوار
        </Badge>
      ) : null}
    </span>
  );
}

export default ReviewStatusBadge;
