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
  cancelling: string;
  cancelDone: string;
  cancelRefused: string;
  cancelDialogTitle: string;
  cancelDialogConfirm: string;
  cancelDialogBack: string;
  cancelEmailFailed: string;
  cancelClosed: string;
  acceptDialogTitle: string;
  acceptDialogLead: string;
  acceptDialogConfirm: string;
  acceptDialogBack: string;
  acceptDone: string;
  declineDone: string;
  answerEmailFailed: string;
  cancelNoShow: string;
  cancelNoShowLead: string;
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
    cancelling: "جاري الإلغاء...",
    cancelDone: "تلغى الحجز، والمستأجر تعلم، والتواريخ رجعو متاحين.",
    cancelRefused: "ما قدرناش نلغيو الحجز. عاود المحاولة ولا تواصل مع الدعم.",
    cancelDialogTitle: "إلغاء حجز مؤكد",
    cancelDialogConfirm: "نعم، ألغي الحجز",
    cancelDialogBack: "رجّعني",
    cancelEmailFailed: "تلغى الحجز، ولكن الإيميل ما تصيفطش للمستأجر. كيشوف الإشعار فحسابو.",
    cancelClosed: "الكراء بدا، الإلغاء كيتم عبر الدعم.",
    acceptDialogTitle: "قبول الطلب",
    acceptDialogLead: "ملي تقبل، الطلب كيتأكد، والتواريخ كيتسدّو على السيارة، والمستأجر كيتعلم بالقرار. راجع المعطيات قبل ما تأكد.",
    acceptDialogConfirm: "نعم، قبل الطلب",
    acceptDialogBack: "رجّعني",
    acceptDone: "تقبل الطلب، والمستأجر تعلم.",
    declineDone: "ترفض الطلب، والمستأجر تعلم.",
    answerEmailFailed: "تسجل القرار، ولكن الإيميل ما تصيفطش للمستأجر. كيشوف الإشعار فحسابو.",
    cancelNoShow: "الزبون ما جاش",
    cancelNoShowLead: "الكراء بدا والزبون ما جاش يستلم السيارة. ملي تأكد، الحجز كيتلغى من طرف الوكالة، والتواريخ كيتحررو، والمستأجر كيتعلم بالسبب.",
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
    cancelling: "Annulation...",
    cancelDone: "Réservation annulée, le locataire a été prévenu et les dates sont libérées.",
    cancelRefused: "L'annulation n'a pas abouti. Réessayez ou contactez l'assistance.",
  cancelDialogTitle: "Annuler une réservation confirmée",
  cancelDialogConfirm: "Oui, annuler",
  cancelDialogBack: "Retour",
  cancelEmailFailed: "Réservation annulée, mais l'e-mail au locataire n'a pas pu être envoyé. Il voit la notification dans son compte.",
  cancelClosed: "La location a commencé : l'annulation passe par l'assistance.",
    acceptDialogTitle: "Accepter la demande",
    acceptDialogLead: "En confirmant, la demande est acceptée, les dates sont bloquées sur le véhicule et le locataire est prévenu. Vérifiez les informations avant de confirmer.",
    acceptDialogConfirm: "Oui, accepter",
    acceptDialogBack: "Retour",
    acceptDone: "Demande acceptée, le locataire est prévenu.",
    declineDone: "Demande refusée, le locataire est prévenu.",
    answerEmailFailed: "La décision est enregistrée, mais l'e-mail au locataire n'est pas parti. Il voit la notification dans son compte.",
    cancelNoShow: "Le client ne s'est pas présenté",
    cancelNoShowLead: "La location a commencé et le véhicule n'a pas été retiré. En confirmant, la réservation est annulée par l'agence, les dates sont libérées et le locataire en est informé avec le motif.",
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
    cancelling: "Cancelling...",
    cancelDone: "Booking cancelled, the renter was told and the dates are free again.",
    cancelRefused: "The cancellation did not go through. Try again or contact support.",
  cancelDialogTitle: "Cancel a confirmed booking",
  cancelDialogConfirm: "Yes, cancel",
  cancelDialogBack: "Go back",
  cancelEmailFailed: "Booking cancelled, but the email to the renter could not be sent. They see the notification in their account.",
  cancelClosed: "The rental has started: cancellation goes through support.",
    acceptDialogTitle: "Accept the request",
    acceptDialogLead: "Confirming accepts the request, blocks the dates on the vehicle and tells the renter. Check the details before you confirm.",
    acceptDialogConfirm: "Yes, accept",
    acceptDialogBack: "Go back",
    acceptDone: "Request accepted, the renter has been told.",
    declineDone: "Request declined, the renter has been told.",
    answerEmailFailed: "The decision is saved, but the email to the renter did not go out. They see the notification in their account.",
    cancelNoShow: "The customer did not turn up",
    cancelNoShowLead: "The rental has started and the vehicle was not collected. Confirming cancels the booking from the agency, frees the dates, and tells the renter why.",
  },
};
