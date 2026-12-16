/**
 * Listing review state, in one place, for both the server and the client.
 *
 * WHY THIS EXISTS
 *   `listings.status` carries two independent facts in one column: whether the
 *   platform has approved the submission, and whether the agency currently has
 *   the item on the road. The agency dashboard used to collapse that column
 *   into "available / booked / maintenance", which rendered a submission that
 *   was still waiting for the owner as a green "available" badge. The agency
 *   read that as "live", got no enquiries, and concluded the platform was
 *   broken. The catalog never showed the listing, so the dashboard was the only
 *   thing that was wrong.
 *
 *   So the column is mapped once, here, into the two facts it actually holds:
 *
 *     review        pending | approved | rejected   (the owner's decision)
 *     availability  available | booked | maintenance (the agency's own state)
 *
 *   and into `publiclyVisible`, which is derived from the SAME constant the
 *   catalog queries use (`PUBLIC_LISTING_STATUSES`). A label can therefore not
 *   drift away from what the public catalog does: if a status is not in that
 *   list, the descriptor says the listing is not visible, whatever the badge
 *   colour happens to be.
 *
 *   Every label is written in the three languages the product speaks: Arabic
 *   (the interface), French (the agencies' working language) and English (the
 *   repository and the tests).
 */

/** Every value of the `listing_status` Postgres enum. */
export const LISTING_STATUSES = [
  "Pending",
  "Approved",
  "Available",
  "Rented",
  "Rejected",
  "Published",
  "Maintenance",
] as const;

export type ListingStatus = (typeof LISTING_STATUSES)[number];

/**
 * Statuses that make a listing publicly visible across the marketplace.
 *
 * Every customer-facing surface that exposes a listing (homepage, search,
 * listing detail, booking guards, admin KPIs, sitemap, prerender) must agree on
 * this list, so it lives in one place instead of being copy-pasted per query.
 */
export const PUBLIC_LISTING_STATUSES: readonly ListingStatus[] = [
  "Published",
  "Available",
  "Approved",
];

/**
 * Statuses used for SEO output (sitemap + prerendered JSON-LD).
 *
 * This used to be a narrower list that excluded "Approved", while the catalog
 * showed Approved listings. The result was a page that was public to visitors
 * and missing from the sitemap. An approved listing is public, so the two lists
 * are the same list; keeping a second literal was the only thing that let them
 * disagree.
 */
export const SEO_LISTING_STATUSES: readonly ListingStatus[] = PUBLIC_LISTING_STATUSES;

export function isListingStatus(value: unknown): value is ListingStatus {
  return typeof value === "string" && (LISTING_STATUSES as readonly string[]).includes(value);
}

/** True when the public catalog, the detail page and the sitemap show it. */
export function isPublicListingStatus(value: unknown): boolean {
  return isListingStatus(value) && PUBLIC_LISTING_STATUSES.includes(value);
}

/**
 * True once the owner has decided: everything except the two states that mean
 * "the platform has not accepted this yet".
 *
 * This is the guard for agency-side writes such as availability and fleet
 * status. It is deliberately NOT `isPublicListingStatus`: an approved car that
 * the agency marks as being in maintenance is still approved, and must stay
 * editable.
 */
export function isReviewApprovedStatus(value: unknown): boolean {
  return isListingStatus(value) && value !== "Pending" && value !== "Rejected";
}

export type ListingReviewState = "pending" | "approved" | "rejected";

export type ListingAvailability = "available" | "booked" | "maintenance";

export type LocalizedText = { ar: string; fr: string; en: string };

export type ListingStatusDescriptor = {
  status: ListingStatus;
  review: ListingReviewState;
  /** Null while the submission has not been approved: availability is not a fact yet. */
  availability: ListingAvailability | null;
  /** Derived from PUBLIC_LISTING_STATUSES, never from the badge. */
  publiclyVisible: boolean;
  reviewLabel: LocalizedText;
  availabilityLabel: LocalizedText | null;
  /** One sentence telling the agency what this state means for them right now. */
  hint: LocalizedText;
};

const REVIEW_LABELS: Record<ListingReviewState, LocalizedText> = {
  pending: {
    ar: "قيد المراجعة",
    fr: "En attente de validation",
    en: "Pending review",
  },
  approved: {
    ar: "مقبول",
    fr: "Validé",
    en: "Approved",
  },
  rejected: {
    ar: "مرفوض",
    fr: "Refusé",
    en: "Rejected",
  },
};

const AVAILABILITY_LABELS: Record<ListingAvailability, LocalizedText> = {
  available: { ar: "متاح", fr: "Disponible", en: "Available" },
  booked: { ar: "محجوز", fr: "Réservé", en: "Booked" },
  maintenance: { ar: "في الصيانة", fr: "En maintenance", en: "In maintenance" },
};

const HINTS = {
  pending: {
    ar: "بانتظار موافقة الإدارة — لا يظهر للزوار بعد.",
    fr: "En attente de l'administration — invisible pour les visiteurs.",
    en: "Waiting for the owner's approval — not visible to visitors yet.",
  },
  live: {
    ar: "ظاهر للزوار ويمكن الحجز عليه.",
    fr: "Visible pour les visiteurs et réservable.",
    en: "Visible to visitors and bookable.",
  },
  booked: {
    ar: "مقبول، لكنه غير ظاهر في الكتالوج لأنه محجوز حالياً.",
    fr: "Validé, mais masqué du catalogue car réservé.",
    en: "Approved, but hidden from the catalogue while booked.",
  },
  maintenance: {
    ar: "مقبول، لكنه غير ظاهر في الكتالوج أثناء الصيانة.",
    fr: "Validé, mais masqué du catalogue pendant la maintenance.",
    en: "Approved, but hidden from the catalogue during maintenance.",
  },
  rejected: {
    ar: "رفضته الإدارة — اقرأ السبب، صحّح الإعلان ثم أعد إرساله.",
    fr: "Refusé — lisez le motif, corrigez l'annonce puis renvoyez-la.",
    en: "Rejected — read the reason, fix the listing, then resubmit it.",
  },
} satisfies Record<string, LocalizedText>;

/**
 * Maps one `listings.status` value to everything a screen needs to state the
 * truth about it. Total over `ListingStatus`; an unexpected string is treated as
 * pending, because the only safe assumption about a status this code does not
 * recognise is "not published".
 */
export function describeListingStatus(status: unknown): ListingStatusDescriptor {
  const known = isListingStatus(status) ? status : "Pending";

  if (known === "Pending") {
    return {
      status: known,
      review: "pending",
      availability: null,
      publiclyVisible: isPublicListingStatus(known),
      reviewLabel: REVIEW_LABELS.pending,
      availabilityLabel: null,
      hint: HINTS.pending,
    };
  }

  if (known === "Rejected") {
    return {
      status: known,
      review: "rejected",
      availability: null,
      publiclyVisible: isPublicListingStatus(known),
      reviewLabel: REVIEW_LABELS.rejected,
      availabilityLabel: null,
      hint: HINTS.rejected,
    };
  }

  const availability: ListingAvailability =
    known === "Rented" ? "booked" : known === "Maintenance" ? "maintenance" : "available";

  return {
    status: known,
    review: "approved",
    availability,
    publiclyVisible: isPublicListingStatus(known),
    reviewLabel: REVIEW_LABELS.approved,
    availabilityLabel: AVAILABILITY_LABELS[availability],
    hint:
      availability === "booked"
        ? HINTS.booked
        : availability === "maintenance"
          ? HINTS.maintenance
          : HINTS.live,
  };
}

/**
 * Median of a list of durations, in hours, rounded to one decimal.
 *
 * Returns null for an empty list instead of 0: "no decisions yet" and "decided
 * instantly" are different facts, and the agency screen must be able to say the
 * first without implying the second.
 */
export function medianHours(values: readonly number[]): number | null {
  const clean = values.filter((value) => Number.isFinite(value) && value >= 0).sort((a, b) => a - b);
  if (clean.length === 0) return null;
  const middle = Math.floor(clean.length / 2);
  const median = clean.length % 2 === 1 ? clean[middle]! : (clean[middle - 1]! + clean[middle]!) / 2;
  return Math.round(median * 10) / 10;
}

/** Whole hours between two instants, floored, never negative. */
export function hoursBetween(from: Date | string | null | undefined, to: Date | string | null | undefined): number | null {
  if (!from || !to) return null;
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.max(0, Math.floor((end - start) / 3_600_000));
}

/**
 * Human duration in the three languages, at the coarsest useful precision.
 * "3 hours", not "3 hours 12 minutes": the agency needs an order of magnitude,
 * and a fake precision would suggest a timer the platform does not run.
 */
export function formatDuration(hours: number | null | undefined): LocalizedText {
  if (hours === null || hours === undefined || !Number.isFinite(hours) || hours < 0) {
    return { ar: "غير معروف", fr: "Inconnu", en: "Unknown" };
  }
  const whole = Math.floor(hours);
  if (whole < 1) return { ar: "أقل من ساعة", fr: "moins d'une heure", en: "less than an hour" };
  if (whole < 24) {
    return {
      // Arabic has a dual form: "ساعتين" (two hours), not "2 ساعات".
      ar: whole === 1 ? "ساعة" : whole === 2 ? "ساعتين" : `${whole} ساعات`,
      fr: `${whole} heure${whole === 1 ? "" : "s"}`,
      en: `${whole} hour${whole === 1 ? "" : "s"}`,
    };
  }
  const days = Math.floor(whole / 24);
  return {
    ar: days === 1 ? "يوم" : days === 2 ? "يومين" : `${days} أيام`,
    fr: `${days} jour${days === 1 ? "" : "s"}`,
    en: `${days} day${days === 1 ? "" : "s"}`,
  };
}

/**
 * The one sentence an agency needs while it waits, or after a decision.
 *
 * `medianReviewHours` is measured from real decisions, so it is null until the
 * platform has made some. The fallback says exactly that instead of inventing a
 * service promise nobody has made.
 */
export function reviewTimingSentence(medianReviewHours: number | null | undefined, waitingHours: number | null | undefined): LocalizedText {
  const waited = formatDuration(waitingHours);
  const typical = medianReviewHours === null || medianReviewHours === undefined
    ? null
    : formatDuration(medianReviewHours);
  if (!typical) {
    return {
      ar: `في الانتظار منذ ${waited.ar}. لم تُحسم أي إعلانات بعد، لذلك لا يوجد متوسط زمني بعد — ستتلقى إشعاراً فور اتخاذ القرار.`,
      fr: `En attente depuis ${waited.fr}. Aucune décision n'a encore été prise, donc il n'y a pas encore de délai moyen — vous serez notifié dès la décision.`,
      en: `Waiting for ${waited.en}. No listing has been decided yet, so there is no typical review time yet — you will be notified the moment a decision is made.`,
    };
  }
  return {
    ar: `في الانتظار منذ ${waited.ar}. المدة المعتادة للمراجعة: حوالي ${typical.ar}.`,
    fr: `En attente depuis ${waited.fr}. Délai habituel de validation : environ ${typical.fr}.`,
    en: `Waiting for ${waited.en}. Listings are usually reviewed in about ${typical.en}.`,
  };
}
