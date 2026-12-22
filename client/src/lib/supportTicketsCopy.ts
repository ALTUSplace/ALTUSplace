/**
 * Copy for /support-tickets in the three languages the site serves.
 *
 * The page was Arabic-only inside a translated frame: the heading, the form,
 * the status chips and the empty state all read Arabic on the French and
 * English site. Everything visible comes from here, and the page source holds
 * no Arabic of its own (server/support-tickets-trilingual.audit.test.ts holds
 * that line).
 *
 * Ticket categories are stored on the wire in Arabic, because existing rows
 * already hold those strings and the admin views read them as they are.
 * `categories[i]` is only the label for a language; TICKET_CATEGORY_VALUES is
 * what gets sent. A stored category outside that list is shown as saved.
 */
export type SupportTicketsLanguage = "ar" | "fr" | "en";

/** Canonical wire values for `supportTickets.category`, in form order. */
export const TICKET_CATEGORY_VALUES = [
  "الحجوزات والمدفوعات",
  "العقود الرقمية والتوقيع",
  "الشركاء والأرباح",
  "مشاكل تقنية في المنصة",
] as const;

type Block = {
  seoTitle: string;
  kicker: string;
  title: string;
  lead: string;
  openForm: string;
  closeForm: string;
  formTitle: string;
  subject: string;
  subjectPlaceholder: string;
  category: string;
  categories: string[];
  description: string;
  descriptionPlaceholder: string;
  cancel: string;
  submit: string;
  submitting: string;
  logTitle: (count: number) => string;
  loading: string;
  loadError: string;
  retry: string;
  empty: string;
  statusLabels: Record<"Open" | "InProgress" | "Resolved", string>;
  lastResponseLabel: (date: string) => string;
  openedLabel: (date: string) => string;
  noResponseYet: string;
  toastCreated: string;
  toastCreateFailed: string;
  toastMissingFields: string;
  toastMissingEmail: string;
  replyEmail: string;
  replyEmailPlaceholder: string;
  replyEmailHint: string;
};

const ar: Block = {
  seoTitle: "تذاكر الدعم | ALTUSplace",
  kicker: "الدعم الفني المباشر",
  title: "مركز تذاكر الاستفسارات والمساعدة",
  lead: "تذاكرك محفوظة في حسابك ويمكن لفريق الإدارة متابعة حالتها والرد عليها.",
  openForm: "فتح تذكرة دعم جديدة",
  closeForm: "إغلاق النموذج",
  formTitle: "تقديم استفسار أو مشكلة جديدة لفريق الدعم",
  subject: "موضوع التذكرة",
  subjectPlaceholder: "أدخل عنواناً مختصراً للمشكلة أو الاستفسار",
  category: "قسم التذكرة",
  categories: [...TICKET_CATEGORY_VALUES],
  description: "وصف التفاصيل",
  descriptionPlaceholder: "اشرح استفسارك بالتفصيل وسيقوم فريقنا بالرد عبر هذه التذكرة...",
  cancel: "إلغاء",
  submit: "إرسال التذكرة",
  submitting: "جاري الإرسال...",
  logTitle: (count) => `سجل التذاكر السابقة والاستجابات (${count})`,
  loading: "جاري تحميل تذاكرك...",
  loadError: "تعذر تحميل التذاكر حالياً. تحقق من تسجيل الدخول وحاول مرة أخرى.",
  retry: "إعادة المحاولة",
  empty: "لا توجد تذاكر مرتبطة بحسابك. افتح تذكرة جديدة عند الحاجة.",
  statusLabels: { Open: "مفتوحة", InProgress: "قيد المعالجة", Resolved: "محلولة" },
  lastResponseLabel: (date) => `آخر رد من الدعم (${date}):`,
  openedLabel: (date) => `تم فتح التذكرة في ${date}:`,
  noResponseYet: "تم استلام طلبكم وسيقوم فريق الدعم بالرد عليه.",
  toastCreated: "تم فتح تذكرة الدعم بنجاح وتم إشعار فريق العمل",
  toastCreateFailed: "تعذر فتح التذكرة حالياً.",
  toastMissingFields: "يرجى ملء كافة الحقول المطلوبة لفتح التذكرة",
  toastMissingEmail: "دخل بريد إلكتروني صحيح باش نقدرو نجاوبوك",
  replyEmail: "البريد الإلكتروني للرد",
  replyEmailPlaceholder: "you@example.com",
  replyEmailHint: "الجواب كيوصل لهذا العنوان. بدلو إذا بغيتي نجاوبوك على بريد آخر.",
};

const fr: Block = {
  seoTitle: "Tickets d'assistance | ALTUSplace",
  kicker: "Assistance directe",
  title: "Centre de demandes et d'aide",
  lead: "Vos tickets sont conservés dans votre compte et l'équipe d'administration peut suivre leur état et y répondre.",
  openForm: "Ouvrir un ticket d'assistance",
  closeForm: "Fermer le formulaire",
  formTitle: "Poser une question ou signaler un problème à l'équipe d'assistance",
  subject: "Objet du ticket",
  subjectPlaceholder: "Saisissez un titre court pour le problème ou la question",
  category: "Rubrique du ticket",
  categories: [
    "Réservations et paiements",
    "Contrats numériques et signature",
    "Partenaires et revenus",
    "Problèmes techniques sur la plateforme",
  ],
  description: "Description détaillée",
  descriptionPlaceholder: "Expliquez votre demande en détail, notre équipe répondra dans ce ticket...",
  cancel: "Annuler",
  submit: "Envoyer le ticket",
  submitting: "Envoi en cours...",
  logTitle: (count) => `Historique des tickets et des réponses (${count})`,
  loading: "Chargement de vos tickets...",
  loadError: "Impossible de charger les tickets. Vérifiez votre connexion et réessayez.",
  retry: "Réessayer",
  empty: "Aucun ticket lié à votre compte. Ouvrez un ticket si vous en avez besoin.",
  statusLabels: { Open: "Ouvert", InProgress: "En cours de traitement", Resolved: "Résolu" },
  lastResponseLabel: (date) => `Dernière réponse de l'assistance (${date}) :`,
  openedLabel: (date) => `Ticket ouvert le ${date} :`,
  noResponseYet: "Votre demande a été reçue, l'équipe d'assistance y répondra.",
  toastCreated: "Ticket ouvert, l'équipe a été prévenue",
  toastCreateFailed: "Impossible d'ouvrir le ticket pour le moment.",
  toastMissingFields: "Remplissez tous les champs obligatoires pour ouvrir le ticket",
  toastMissingEmail: "Indiquez une adresse e-mail valide pour recevoir la réponse",
  replyEmail: "E-mail pour la réponse",
  replyEmailPlaceholder: "vous@exemple.com",
  replyEmailHint: "La réponse arrive à cette adresse. Changez-la si vous préférez être joint ailleurs.",
};

const en: Block = {
  seoTitle: "Support tickets | ALTUSplace",
  kicker: "Direct support",
  title: "Questions and help centre",
  lead: "Your tickets are kept in your account, and the admin team can follow their status and reply.",
  openForm: "Open a support ticket",
  closeForm: "Close the form",
  formTitle: "Ask a question or report a problem to the support team",
  subject: "Ticket subject",
  subjectPlaceholder: "Enter a short title for the problem or question",
  category: "Ticket category",
  categories: [
    "Bookings and payments",
    "Digital contracts and signing",
    "Partners and earnings",
    "Technical problems on the platform",
  ],
  description: "Detailed description",
  descriptionPlaceholder: "Explain your request in detail, our team will reply inside this ticket...",
  cancel: "Cancel",
  submit: "Send the ticket",
  submitting: "Sending...",
  logTitle: (count) => `Previous tickets and replies (${count})`,
  loading: "Loading your tickets...",
  loadError: "Could not load the tickets. Check that you are signed in and try again.",
  retry: "Try again",
  empty: "No tickets tied to your account. Open a new one if you need to.",
  statusLabels: { Open: "Open", InProgress: "In progress", Resolved: "Resolved" },
  lastResponseLabel: (date) => `Last reply from support (${date}):`,
  openedLabel: (date) => `Ticket opened on ${date}:`,
  noResponseYet: "Your request has been received and the support team will reply.",
  toastCreated: "Ticket opened and the team has been notified",
  toastCreateFailed: "Could not open the ticket right now.",
  toastMissingFields: "Fill in every required field to open the ticket",
  toastMissingEmail: "Enter a valid e-mail address so we can answer you",
  replyEmail: "Reply e-mail",
  replyEmailPlaceholder: "you@example.com",
  replyEmailHint: "The answer goes to this address. Change it if you would rather be reached elsewhere.",
};

export const SUPPORT_TICKETS_COPY: Record<SupportTicketsLanguage, Block> = { ar, fr, en };

export function supportTicketsCopy(language: string | null | undefined): Block {
  return language === "fr" || language === "en" ? SUPPORT_TICKETS_COPY[language] : SUPPORT_TICKETS_COPY.ar;
}

/** A stored `supportTickets.category` shown in the reader's language. */
export function ticketCategoryLabel(value: string, language: string | null | undefined): string {
  const index = (TICKET_CATEGORY_VALUES as readonly string[]).indexOf(value);
  if (index === -1) return value;
  return supportTicketsCopy(language).categories[index];
}
