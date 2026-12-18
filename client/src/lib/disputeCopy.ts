/**
 * Copy for /dispute-resolution in the three languages the site serves.
 *
 * The page was Arabic-only inside a translated frame: the H1, the form, the
 * status labels and the empty state all read Arabic on the French and English
 * site. Everything visible comes from here, and the page source holds no
 * Arabic of its own (server/dispute-trilingual.audit.test.ts holds that line).
 *
 * The five dispute types are stored on the wire in Arabic, because existing
 * rows already hold those strings and the admin views read them as they are.
 * `types[i]` is only the label for a language; `DISPUTE_TYPE_VALUES` is what
 * gets sent. A stored value that is not in that list is shown as it was saved.
 */
export type DisputeLanguage = "ar" | "fr" | "en";

/** Canonical wire values for `disputes.type`, in form order. Arabic by design. */
export const DISPUTE_TYPE_VALUES = [
  "مشكلة في تسليم السيارة (تأخير/حالة)",
  "مخالفة شروط العقد الإيجاري",
  "طلب استرداد تأمين / ضمان",
  "إلغاء حجز غير مبرر",
  "مشكلة مالية أو استرداد أموال",
] as const;

type Block = {
  seoTitle: string;
  seoDescription: string;
  kicker: string;
  title: string;
  lead: string;
  openButton: string;
  stagesTitle: string;
  stageOf: (step: number) => string;
  stages: Array<{ label: string; desc: string }>;
  statusLabels: Record<"Open" | "UnderReview" | "Resolved" | "Rejected", string>;
  dialogTitle: string;
  bookingRef: string;
  bookingRefPlaceholder: string;
  bookingRefHint: string;
  disputeType: string;
  disputeTypePlaceholder: string;
  types: string[];
  description: string;
  descriptionPlaceholder: string;
  attachments: string;
  limitBadge: string;
  dropzoneTitle: string;
  fileTypesHint: string;
  filesChosen: string;
  removeFile: (name: string) => string;
  submitIdle: string;
  submitPending: string;
  detailsTitle: (reference: string) => string;
  bookingLabel: (id: string) => string;
  lastUpdate: (date: string) => string;
  committeeNote: string;
  committeePending: string;
  evidence: string;
  close: string;
  logTitle: string;
  signInTitle: string;
  signInBody: string;
  signInButton: string;
  loading: string;
  loadError: string;
  retry: string;
  empty: string;
  openDetails: string;
  toastOpened: string;
  toastOpenFailed: string;
  toastUnsupportedType: (name: string) => string;
  toastTotalTooLarge: string;
  toastTooManyFiles: string;
  toastInvalidBookingRef: string;
  toastPrepareFailed: string;
  errorFileRead: (name: string) => string;
};

const ar: Block = {
  seoTitle: "حل النزاعات | ALTUSplace",
  seoDescription: "إجراءات تتبع وحل النزاعات بين الأطراف في منصة ALTUSplace بشكل عادل وشفاف.",
  kicker: "مركز حل النزاعات والوساطة القانونية",
  title: "نظام تسوية النزاعات الشفاف",
  lead: "كل طلب مرتبط بحجز حقيقي، وتُحفظ المرفقات في التخزين الآمن مع عزل بيانات المستخدم.",
  openButton: "فتح نزاع جديد وإرفاق أدلة",
  stagesTitle: "مراحل معالجة النزاع والوساطة",
  stageOf: (step) => `المرحلة ${step} من 4`,
  stages: [
    { label: "تقديم الشكوى", desc: "تم استلام الطلب" },
    { label: "مراجعة الوسيط", desc: "تدقيق المستندات" },
    { label: "فحص الأدلة", desc: "دراسة المرفقات" },
    { label: "التسوية النهائية", desc: "إغلاق النزاع" },
  ],
  statusLabels: { Open: "جديد قيد المعالجة", UnderReview: "قيد المراجعة", Resolved: "تم الحل", Rejected: "مرفوض" },
  dialogTitle: "تقديم طلب نزاع أو شكوى رسمية",
  bookingRef: "رقم الحجز",
  bookingRefPlaceholder: "مثال: BK-123",
  bookingRefHint: "استخدم رقم الحجز الظاهر في صفحة حجوزاتي.",
  disputeType: "نوع النزاع",
  disputeTypePlaceholder: "اختر نوع المشكلة",
  types: [...DISPUTE_TYPE_VALUES],
  description: "وصف تفصيلي للمشكلة والحل المطلوب",
  descriptionPlaceholder: "اكتب تفاصيل النزاع بدقة وأرفق الأدلة إن وجدت...",
  attachments: "رفع المرفقات والأدلة",
  limitBadge: "10MB / 5 ملفات",
  dropzoneTitle: "اضغط لرفع الملفات أو اسحبها هنا",
  fileTypesHint: "PNG, JPG, WEBP, PDF, DOC, DOCX",
  filesChosen: "الملفات المرفقة",
  removeFile: (name) => `حذف ${name}`,
  submitIdle: "إرسال الشكوى والأدلة وتفعيل لجنة الوساطة",
  submitPending: "جاري إرسال الطلب والأدلة...",
  detailsTitle: (reference) => `تفاصيل النزاع ${reference}`,
  bookingLabel: (id) => `الحجز: BK-${id}`,
  lastUpdate: (date) => `آخر تحديث: ${date}`,
  committeeNote: "ملاحظة لجنة الوساطة",
  committeePending: "لا توجد ملاحظة نهائية من لجنة الوساطة بعد. سيظهر الرد هنا بعد تحديث الطلب من الإدارة.",
  evidence: "المرفقات والأدلة",
  close: "إغلاق",
  logTitle: "سجل النزاعات والطلبات النشطة",
  signInTitle: "تسجيل الدخول مطلوب لعرض نزاعاتك",
  signInBody: "سجّل الدخول أولاً للاطلاع على نزاعاتك وطلباتك المرتبطة بحجوزاتك.",
  signInButton: "تسجيل الدخول",
  loading: "جاري تحميل النزاعات...",
  loadError: "تعذر تحميل النزاعات حالياً. حاول مرة أخرى.",
  retry: "إعادة المحاولة",
  empty: "لا توجد نزاعات مرتبطة بحجوزاتك. يمكنك فتح طلب جديد عند الحاجة.",
  openDetails: "عرض تفاصيل التحقيق",
  toastOpened: "تم فتح النزاع بنجاح وإرسال الأدلة إلى لجنة الوساطة",
  toastOpenFailed: "تعذر فتح النزاع حالياً.",
  toastUnsupportedType: (name) => `نوع الملف غير مدعوم: ${name}`,
  toastTotalTooLarge: "إجمالي المرفقات يجب ألا يتجاوز 10 ميجابايت.",
  toastTooManyFiles: "يمكن إرفاق 5 ملفات كحد أقصى.",
  toastInvalidBookingRef: "أدخل رقم حجز صحيحاً مثل BK-123 واكتب وصفاً واضحاً للنزاع.",
  toastPrepareFailed: "تعذر تجهيز المرفقات.",
  errorFileRead: (name) => `تعذر قراءة الملف ${name}`,
};

const fr: Block = {
  seoTitle: "Résolution des litiges | ALTUSplace",
  seoDescription:
    "Suivi et résolution des litiges entre les parties sur ALTUSplace : ouvrir une demande, joindre les preuves et faire examiner le dossier.",
  kicker: "Centre de résolution des litiges et de médiation",
  title: "Un règlement des litiges transparent",
  lead: "Chaque demande est liée à une réservation réelle, et les pièces jointes sont conservées dans un stockage sécurisé, isolé par utilisateur.",
  openButton: "Ouvrir un litige et joindre des preuves",
  stagesTitle: "Étapes de traitement du litige",
  stageOf: (step) => `Étape ${step} sur 4`,
  stages: [
    { label: "Dépôt de la demande", desc: "Demande reçue" },
    { label: "Examen par le médiateur", desc: "Vérification des pièces" },
    { label: "Analyse des preuves", desc: "Étude des pièces jointes" },
    { label: "Règlement final", desc: "Clôture du litige" },
  ],
  statusLabels: { Open: "Nouveau, en traitement", UnderReview: "En cours d'examen", Resolved: "Résolu", Rejected: "Refusé" },
  dialogTitle: "Déposer un litige ou une réclamation",
  bookingRef: "Numéro de réservation",
  bookingRefPlaceholder: "Exemple : BK-123",
  bookingRefHint: "Utilisez le numéro affiché sur la page « Mes réservations ».",
  disputeType: "Type de litige",
  disputeTypePlaceholder: "Choisissez le type de problème",
  types: [
    "Problème à la remise du véhicule (retard / état)",
    "Non-respect des conditions du contrat de location",
    "Demande de restitution de la caution",
    "Annulation de réservation non justifiée",
    "Problème financier ou remboursement",
  ],
  description: "Description détaillée du problème et de la solution attendue",
  descriptionPlaceholder: "Décrivez le litige précisément et joignez les preuves si vous en avez...",
  attachments: "Joindre des pièces et des preuves",
  limitBadge: "10 Mo / 5 fichiers",
  dropzoneTitle: "Cliquez pour ajouter des fichiers ou glissez-les ici",
  fileTypesHint: "PNG, JPG, WEBP, PDF, DOC, DOCX",
  filesChosen: "Fichiers joints",
  removeFile: (name) => `Supprimer ${name}`,
  submitIdle: "Envoyer la demande et les preuves au comité de médiation",
  submitPending: "Envoi de la demande et des preuves...",
  detailsTitle: (reference) => `Litige ${reference}`,
  bookingLabel: (id) => `Réservation : BK-${id}`,
  lastUpdate: (date) => `Dernière mise à jour : ${date}`,
  committeeNote: "Note du comité de médiation",
  committeePending: "Le comité n'a pas encore rendu d'avis. La réponse apparaîtra ici après la mise à jour de la demande par l'administration.",
  evidence: "Pièces et preuves",
  close: "Fermer",
  logTitle: "Historique des litiges et demandes en cours",
  signInTitle: "Connectez-vous pour voir vos litiges",
  signInBody: "Connectez-vous d'abord pour consulter vos litiges et vos demandes liées à vos réservations.",
  signInButton: "Se connecter",
  loading: "Chargement des litiges...",
  loadError: "Impossible de charger les litiges. Réessayez dans un instant.",
  retry: "Réessayer",
  empty: "Aucun litige lié à vos réservations. Vous pouvez ouvrir une demande si besoin.",
  openDetails: "Voir le détail de l'examen",
  toastOpened: "Litige ouvert, les preuves ont été transmises au comité de médiation",
  toastOpenFailed: "Impossible d'ouvrir le litige pour le moment.",
  toastUnsupportedType: (name) => `Type de fichier non pris en charge : ${name}`,
  toastTotalTooLarge: "Le total des pièces jointes ne doit pas dépasser 10 Mo.",
  toastTooManyFiles: "5 fichiers au maximum.",
  toastInvalidBookingRef: "Saisissez un numéro de réservation valide, par exemple BK-123, et décrivez clairement le litige.",
  toastPrepareFailed: "Impossible de préparer les pièces jointes.",
  errorFileRead: (name) => `Impossible de lire le fichier ${name}`,
};

const en: Block = {
  seoTitle: "Dispute resolution | ALTUSplace",
  seoDescription:
    "Tracking and resolving disputes between parties on ALTUSplace: open a request, attach evidence and have the mediation committee review the file.",
  kicker: "Dispute resolution and mediation centre",
  title: "Transparent dispute resolution",
  lead: "Every request is tied to a real booking, and attachments are kept in secure storage, isolated per user.",
  openButton: "Open a dispute and attach evidence",
  stagesTitle: "Dispute handling stages",
  stageOf: (step) => `Stage ${step} of 4`,
  stages: [
    { label: "Request filed", desc: "Request received" },
    { label: "Mediator review", desc: "Documents checked" },
    { label: "Evidence review", desc: "Attachments studied" },
    { label: "Final settlement", desc: "Dispute closed" },
  ],
  statusLabels: { Open: "New, being processed", UnderReview: "Under review", Resolved: "Resolved", Rejected: "Rejected" },
  dialogTitle: "File a dispute or a formal complaint",
  bookingRef: "Booking number",
  bookingRefPlaceholder: "Example: BK-123",
  bookingRefHint: "Use the number shown on your bookings page.",
  disputeType: "Dispute type",
  disputeTypePlaceholder: "Choose the type of problem",
  types: [
    "Problem at vehicle handover (delay / condition)",
    "Breach of the rental contract terms",
    "Deposit refund request",
    "Unjustified booking cancellation",
    "Payment or refund problem",
  ],
  description: "Detailed description of the problem and the outcome you expect",
  descriptionPlaceholder: "Describe the dispute precisely and attach any evidence you have...",
  attachments: "Attach documents and evidence",
  limitBadge: "10 MB / 5 files",
  dropzoneTitle: "Click to add files or drag them here",
  fileTypesHint: "PNG, JPG, WEBP, PDF, DOC, DOCX",
  filesChosen: "Attached files",
  removeFile: (name) => `Remove ${name}`,
  submitIdle: "Send the request and the evidence to the mediation committee",
  submitPending: "Sending the request and evidence...",
  detailsTitle: (reference) => `Dispute ${reference}`,
  bookingLabel: (id) => `Booking: BK-${id}`,
  lastUpdate: (date) => `Last update: ${date}`,
  committeeNote: "Mediation committee note",
  committeePending: "The committee has not issued a final note yet. The answer will appear here once the request is updated by the administration.",
  evidence: "Documents and evidence",
  close: "Close",
  logTitle: "Dispute log and open requests",
  signInTitle: "Sign in to see your disputes",
  signInBody: "Sign in first to see your disputes and the requests tied to your bookings.",
  signInButton: "Sign in",
  loading: "Loading disputes...",
  loadError: "Could not load disputes. Try again in a moment.",
  retry: "Try again",
  empty: "No disputes tied to your bookings. You can open a request if you need to.",
  openDetails: "View the review details",
  toastOpened: "Dispute opened and the evidence sent to the mediation committee",
  toastOpenFailed: "Could not open the dispute right now.",
  toastUnsupportedType: (name) => `Unsupported file type: ${name}`,
  toastTotalTooLarge: "Attachments must not exceed 10 MB in total.",
  toastTooManyFiles: "You can attach up to 5 files.",
  toastInvalidBookingRef: "Enter a valid booking number such as BK-123 and describe the dispute clearly.",
  toastPrepareFailed: "Could not prepare the attachments.",
  errorFileRead: (name) => `Could not read the file ${name}`,
};

export const DISPUTE_COPY: Record<DisputeLanguage, Block> = { ar, fr, en };

export function disputeCopy(language: string | null | undefined): Block {
  return language === "fr" || language === "en" ? DISPUTE_COPY[language] : DISPUTE_COPY.ar;
}

/**
 * A stored `disputes.type` shown in the reader's language. Rows saved before
 * this change, and rows saved from another language, may hold a value that is
 * not one of the five canonical strings; those are shown exactly as saved
 * rather than guessed at.
 */
export function disputeTypeLabel(value: string, language: string | null | undefined): string {
  const index = (DISPUTE_TYPE_VALUES as readonly string[]).indexOf(value);
  if (index === -1) return value;
  return disputeCopy(language).types[index];
}
