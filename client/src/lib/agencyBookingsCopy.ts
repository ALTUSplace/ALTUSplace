/**
 * The agency's own requests screen, in the three languages the site serves.
 *
 * A booking used to reach an agency with no screen to open it on: `agency.overview`
 * counted it, `/host` showed the number, and the agency could not see the dates,
 * the amount, the reference or who asked. This is the copy for the screen that
 * fixes that, kept out of the component so a test can prove all three languages
 * are complete.
 */
export type AgencyBookingsLanguage = "ar" | "fr" | "en";

type Copy = {
  heading: string;
  lead: string;
  empty: string;
  emptyHint: string;
  reference: string;
  listing: string;
  dates: string;
  total: string;
  renter: string;
  statusPending: string;
  statusConfirmed: string;
  statusCancelled: string;
  statusOther: string;
  accept: string;
  decline: string;
  accepting: string;
  declining: string;
  errorAccept: string;
  errorDecline: string;
  noRenter: string;
  cancelBooking: string;
  cancelConfirm: string;
  /** The two buttons of the in-app confirmation dialog. */
  cancelConfirmButton: string;
  cancelKeepButton: string;
  cancelling: string;
  cancelDone: string;
  cancelRefused: string;
};

export const AGENCY_BOOKINGS_COPY: Record<AgencyBookingsLanguage, Copy> = {
  ar: {
    heading: "طلبات الحجز",
    lead: "الطلبات اللي وصلات لإعلاناتك. قبل أو رفض الطلب، والمستأجر كيتعلم بالقرار.",
    empty: "ما كاين حتى طلب دابا.",
    emptyHint: "ملي شي مستأجر يطلب إعلان من إعلاناتك، غادي يبان هنا.",
    reference: "رقم الطلب",
    listing: "الإعلان",
    dates: "التواريخ",
    total: "المبلغ الإجمالي",
    renter: "المستأجر",
    statusPending: "قيد الانتظار",
    statusConfirmed: "مؤكد",
    statusCancelled: "ملغي",
    statusOther: "حالة أخرى",
    accept: "قبول الطلب",
    decline: "رفض الطلب",
    accepting: "جاري القبول...",
    declining: "جاري الرفض...",
    errorAccept: "تعذر قبول الطلب. عاود المحاولة.",
    errorDecline: "تعذر رفض الطلب. عاود المحاولة.",
    noRenter: "مستأجر ALTUSplace",
    cancelBooking: "إلغاء الحجز",
    cancelConfirm: "واش بصح بغيت تلغي هاد الحجز؟ المستأجر غادي يتعلم، وما يمكنش ترجع فيه من هنا.",
    cancelConfirmButton: "نعم، لغيه",
    cancelKeepButton: "رجّعني",
    cancelling: "جاري الإلغاء...",
    cancelDone: "تلغى الحجز، والمستأجر تعلم، والتواريخ رجعو متاحين.",
    cancelRefused: "ما قدرناش نلغيو الحجز. عاود المحاولة ولا تواصل مع الدعم.",
  },
  fr: {
    heading: "Demandes de réservation",
    lead: "Les demandes reçues sur vos annonces. Acceptez ou refusez, le locataire est prévenu de la décision.",
    empty: "Aucune demande pour le moment.",
    emptyHint: "Dès qu'un locataire demande une de vos annonces, elle apparaît ici.",
    reference: "Référence",
    listing: "Annonce",
    dates: "Dates",
    total: "Montant total",
    renter: "Locataire",
    statusPending: "En attente",
    statusConfirmed: "Confirmée",
    statusCancelled: "Annulée",
    statusOther: "Autre statut",
    accept: "Accepter",
    decline: "Refuser",
    accepting: "Acceptation...",
    declining: "Refus...",
    errorAccept: "Impossible d'accepter cette demande. Réessayez.",
    errorDecline: "Impossible de refuser cette demande. Réessayez.",
    noRenter: "Locataire ALTUSplace",
    cancelBooking: "Annuler la réservation",
    cancelConfirm: "Voulez-vous vraiment annuler cette réservation ? Le locataire est prévenu et l'action ne peut pas être défaite ici.",
    cancelConfirmButton: "Oui, annuler",
    cancelKeepButton: "Retour",
    cancelling: "Annulation...",
    cancelDone: "Réservation annulée, le locataire a été prévenu et les dates sont libérées.",
    cancelRefused: "L'annulation n'a pas abouti. Réessayez ou contactez l'assistance.",
  },
  en: {
    heading: "Booking requests",
    lead: "Requests that arrived on your listings. Accept or decline, and the renter is told the decision.",
    empty: "No requests yet.",
    emptyHint: "As soon as a renter requests one of your listings, it appears here.",
    reference: "Reference",
    listing: "Listing",
    dates: "Dates",
    total: "Total",
    renter: "Renter",
    statusPending: "Pending",
    statusConfirmed: "Confirmed",
    statusCancelled: "Cancelled",
    statusOther: "Other status",
    accept: "Accept",
    decline: "Decline",
    accepting: "Accepting...",
    declining: "Declining...",
    errorAccept: "Could not accept this request. Try again.",
    errorDecline: "Could not decline this request. Try again.",
    noRenter: "ALTUSplace renter",
    cancelBooking: "Cancel booking",
    cancelConfirm: "Cancel this booking? The renter is told and this cannot be undone here.",
    cancelConfirmButton: "Yes, cancel it",
    cancelKeepButton: "Back",
    cancelling: "Cancelling...",
    cancelDone: "Booking cancelled, the renter was told and the dates are free again.",
    cancelRefused: "The cancellation did not go through. Try again or contact support.",
  },
};
