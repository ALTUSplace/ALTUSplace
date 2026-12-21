/**
 * The long-term rental page: its URLs and its words, in the three site languages.
 *
 * Kamal asked for a separate section for long-term rental («خانة بوحدها») on
 * 20 December 2026: a request for a car or a property for a month or more that
 * comes straight to the site's own inbox, so he can take it to the agencies
 * himself. That makes this page a lead form, not the booking flow — it never
 * touches listings, prices or the checkout.
 *
 * The copy lives here, import-free, for the same reason `contactCopy` and
 * `routePages` do: the client page and the prerenderer must serve the same
 * words, and a second hand-written copy is how a crawler ends up with a title
 * the browser never shows.
 *
 * Two rules on the text itself:
 *  - Arabic is Modern Standard Arabic, the site's register. No Darija.
 *  - Nothing here promises a reply time, a number of agencies, or a price. The
 *    page says the request reaches ALTUSplace and that offers come from
 *    agencies; it cannot know either number in advance.
 */

export type LongTermRentalLocale = "ar" | "fr" | "en";

/** Arabic is the site default and carries no prefix, like every other page. */
export const LONG_TERM_RENTAL_LOCALES: readonly LongTermRentalLocale[] = ["ar", "fr", "en"];

export const LONG_TERM_RENTAL_SLUG = "long-term-rental";

export function longTermRentalPath(locale: LongTermRentalLocale = "ar"): string {
  return locale === "ar" ? `/${LONG_TERM_RENTAL_SLUG}` : `/${locale}/${LONG_TERM_RENTAL_SLUG}`;
}

/**
 * The three URLs of this page plus the x-default, which points at the Arabic
 * one. All three languages have copy, so every alternate is a real page.
 */
export function longTermRentalAlternates(): { hreflang: string; path: string }[] {
  return [
    ...LONG_TERM_RENTAL_LOCALES.map((locale) => ({ hreflang: locale as string, path: longTermRentalPath(locale) })),
    { hreflang: "x-default", path: longTermRentalPath("ar") },
  ];
}

/** The locale of a long-term rental URL, or null when the path is another page. */
export function longTermRentalLocaleFromPath(pathname: string): LongTermRentalLocale | null {
  const path = (pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "");
  const match = path.match(/^\/(?:(fr|en)\/)?long-term-rental$/);
  if (!match) return null;
  return (match[1] as LongTermRentalLocale | undefined) ?? "ar";
}

/** Which of the two things the visitor wants to rent. */
export type LongTermRentalKind = "car" | "property";

export type LongTermRentalCopy = {
  /** <title> and the og:title. */
  title: string;
  /** The meta description, and the sentence under the heading. */
  description: string;
  heading: string;
  intro: string;
  /** How the request is handled, in order. Three steps, no promises. */
  howHeading: string;
  howSteps: readonly string[];
  /** What happens after the request, said plainly. */
  afterHeading: string;
  afterBody: string;
  formHeading: string;
  formIntro: string;
  kindLabel: string;
  kindCar: string;
  kindProperty: string;
  cityLabel: string;
  cityPlaceholder: string;
  startLabel: string;
  monthsLabel: string;
  monthsHint: string;
  budgetLabel: string;
  budgetHint: string;
  nameLabel: string;
  namePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  phoneLabel: string;
  phoneHint: string;
  requiredNote: string;
  submit: string;
  submitting: string;
  successHeading: string;
  successBody: string;
  errorHeading: string;
  errorBody: string;
  /** The field-level errors the form can raise, keyed by what went wrong. */
  errors: {
    required: string;
    email: string;
    months: string;
    city: string;
  };
  /** The one sentence that keeps the page honest about price. */
  priceNote: string;
};

export const LONG_TERM_RENTAL_COPY: Record<LongTermRentalLocale, LongTermRentalCopy> = {
  ar: {
    title: "الكراء الطويل في المغرب: سيارة أو عقار لمدة شهر أو أكثر",
    description:
      "أرسل طلب كراء طويل الأمد لسيارة أو عقار في المغرب: المدينة، تاريخ البداية، المدة والميزانية. يصل الطلب إلى ALTUSplace التي تبحث لك عن عروض من الوكالات.",
    heading: "الكراء الطويل",
    intro:
      "كراء سيارة أو عقار لمدة شهر أو أكثر، بطلب واحد. أخبرنا بما تبحث عنه، ونتواصل مع الوكالات المسجلة في المنصة للحصول على عروض تناسب طلبك.",
    howHeading: "كيف يُعالج الطلب",
    howSteps: [
      "تملأ النموذج: نوع الكراء، المدينة، تاريخ البداية، المدة والميزانية التي تفكر فيها.",
      "يصل الطلب إلى ALTUSplace، ونتواصل مع الوكالات المناسبة لطلبك.",
      "نعود إليك بالعروض المتاحة، وتختار ما يناسبك وتتعامل مباشرة مع الوكالة.",
    ],
    afterHeading: "ما يحدث بعد الإرسال",
    afterBody:
      "الطلب يصل إلى ALTUSplace مباشرة. نحن الوسيط بينك وبين الوكالات: نبحث عن العروض ونتواصل معك على البريد الإلكتروني أو الهاتف الذي أدخلته. لا يوجد رد فوري، وقد يستغرق البحث بعض الوقت.",
    formHeading: "أرسل طلبك",
    formIntro: "كل ما نحتاجه لبدء البحث. الحقول المعلّمة بـ * ضرورية.",
    kindLabel: "نوع الكراء *",
    kindCar: "سيارة",
    kindProperty: "عقار",
    cityLabel: "المدينة *",
    cityPlaceholder: "مثال: الدار البيضاء",
    startLabel: "تاريخ البداية *",
    monthsLabel: "المدة بالأشهر *",
    monthsHint: "من شهر إلى 60 شهراً.",
    budgetLabel: "الميزانية الشهرية التي تفكر فيها (درهم)",
    budgetHint: "اختياري. تساعدنا على تقديم عروض قريبة من ميزانيتك.",
    nameLabel: "الاسم الكامل *",
    namePlaceholder: "الاسم الكامل",
    emailLabel: "البريد الإلكتروني *",
    emailPlaceholder: "name@example.com",
    phoneLabel: "رقم الهاتف",
    phoneHint: "اختياري. نستعمله فقط للتواصل بشأن هذا الطلب.",
    requiredNote: "الحقول المعلّمة بـ * ضرورية. رقم الهاتف اختياري.",
    submit: "إرسال الطلب",
    submitting: "جارٍ الإرسال...",
    successHeading: "تم استلام طلبك",
    successBody:
      "سجّلنا طلبك وأرسلناه إلى ALTUSplace. سنتواصل معك على البريد الإلكتروني الذي أدخلته، أو على الهاتف إن أضفته.",
    errorHeading: "لم يصل الطلب",
    errorBody:
      "تعذر إرسال الطلب. حاول مرة أخرى بعد قليل، أو راسلنا مباشرة على contact.altusplace@gmail.com.",
    errors: {
      required: "هذا الحقل ضروري.",
      email: "أدخل بريداً إلكترونياً صحيحاً.",
      months: "أدخل مدة بين شهر و60 شهراً.",
      city: "أدخل المدينة.",
    },
    priceNote:
      "لا نعرض أسعاراً مسبقة على هذه الصفحة: الثمن يأتي من الوكالة حسب ما هو متاح لديها، وتتعامل معها مباشرة.",
  },
  fr: {
    title: "Location longue durée au Maroc : voiture ou logement, un mois ou plus",
    description:
      "Envoyez une demande de location longue durée pour une voiture ou un logement au Maroc : ville, date de début, durée et budget. La demande arrive à ALTUSplace, qui cherche des offres auprès des agences.",
    heading: "Location longue durée",
    intro:
      "Louez une voiture ou un logement pour un mois ou plus, avec une seule demande. Dites-nous ce que vous cherchez : nous interrogeons les agences inscrites sur la plateforme pour trouver des offres adaptées.",
    howHeading: "Comment la demande est traitée",
    howSteps: [
      "Vous remplissez le formulaire : type de location, ville, date de début, durée et budget envisagé.",
      "La demande arrive à ALTUSplace, qui contacte les agences correspondant à votre besoin.",
      "Nous revenons vers vous avec les offres disponibles ; vous choisissez et traitez directement avec l'agence.",
    ],
    afterHeading: "Ce qui se passe après l'envoi",
    afterBody:
      "La demande arrive directement à ALTUSplace. Nous sommes l'intermédiaire entre vous et les agences : nous cherchons les offres et vous répondons à l'adresse e-mail ou au numéro de téléphone que vous avez indiqués. Il n'y a pas de réponse immédiate : la recherche peut prendre un peu de temps.",
    formHeading: "Envoyez votre demande",
    formIntro: "Tout ce dont nous avons besoin pour commencer la recherche. Les champs marqués d'un * sont nécessaires.",
    kindLabel: "Type de location *",
    kindCar: "Voiture",
    kindProperty: "Logement",
    cityLabel: "Ville *",
    cityPlaceholder: "Exemple : Casablanca",
    startLabel: "Date de début *",
    monthsLabel: "Durée en mois *",
    monthsHint: "D'un mois à 60 mois.",
    budgetLabel: "Budget mensuel envisagé (dirhams)",
    budgetHint: "Facultatif. Cela nous aide à proposer des offres proches de votre budget.",
    nameLabel: "Nom complet *",
    namePlaceholder: "Nom complet",
    emailLabel: "Adresse e-mail *",
    emailPlaceholder: "nom@exemple.com",
    phoneLabel: "Numéro de téléphone",
    phoneHint: "Facultatif. Utilisé uniquement pour cette demande.",
    requiredNote: "Les champs marqués d'un * sont nécessaires. Le téléphone est facultatif.",
    submit: "Envoyer la demande",
    submitting: "Envoi en cours...",
    successHeading: "Votre demande est bien arrivée",
    successBody:
      "Nous avons enregistré votre demande et l'avons transmise à ALTUSplace. Nous vous répondrons à l'adresse e-mail indiquée, ou par téléphone si vous avez ajouté un numéro.",
    errorHeading: "La demande n'est pas partie",
    errorBody:
      "L'envoi a échoué. Réessayez dans un instant, ou écrivez-nous directement à contact.altusplace@gmail.com.",
    errors: {
      required: "Ce champ est nécessaire.",
      email: "Indiquez une adresse e-mail valide.",
      months: "Indiquez une durée entre 1 et 60 mois.",
      city: "Indiquez la ville.",
    },
    priceNote:
      "Aucun prix n'est affiché sur cette page : le tarif vient de l'agence selon ce qu'elle propose, et vous traitez directement avec elle.",
  },
  en: {
    title: "Long-term rental in Morocco: a car or a home for a month or more",
    description:
      "Send a long-term rental request for a car or a home in Morocco: city, start date, duration and budget. The request reaches ALTUSplace, which looks for offers from agencies.",
    heading: "Long-term rental",
    intro:
      "Rent a car or a home for a month or more with a single request. Tell us what you are looking for and we ask the agencies listed on the platform for offers that fit.",
    howHeading: "How the request is handled",
    howSteps: [
      "You fill in the form: what you want to rent, the city, the start date, the duration and the budget you have in mind.",
      "The request reaches ALTUSplace, which contacts the agencies that match it.",
      "We come back to you with the available offers; you choose and deal with the agency directly.",
    ],
    afterHeading: "What happens after you send it",
    afterBody:
      "The request goes straight to ALTUSplace. We sit between you and the agencies: we look for the offers and answer you at the email address or phone number you gave. There is no instant reply, and the search can take a little time.",
    formHeading: "Send your request",
    formIntro: "Everything we need to start the search. Fields marked * are required.",
    kindLabel: "What do you want to rent? *",
    kindCar: "Car",
    kindProperty: "Home",
    cityLabel: "City *",
    cityPlaceholder: "For example: Casablanca",
    startLabel: "Start date *",
    monthsLabel: "Duration in months *",
    monthsHint: "From one month to 60 months.",
    budgetLabel: "Monthly budget you have in mind (dirhams)",
    budgetHint: "Optional. It helps us look for offers close to your budget.",
    nameLabel: "Full name *",
    namePlaceholder: "Full name",
    emailLabel: "Email address *",
    emailPlaceholder: "name@example.com",
    phoneLabel: "Phone number",
    phoneHint: "Optional. Used only about this request.",
    requiredNote: "Fields marked * are required. The phone number is optional.",
    submit: "Send the request",
    submitting: "Sending...",
    successHeading: "We have your request",
    successBody:
      "We recorded your request and sent it to ALTUSplace. We will reply to the email address you gave, or by phone if you added a number.",
    errorHeading: "The request did not go through",
    errorBody:
      "Sending failed. Try again in a moment, or write to us directly at contact.altusplace@gmail.com.",
    errors: {
      required: "This field is required.",
      email: "Enter a valid email address.",
      months: "Enter a duration between 1 and 60 months.",
      city: "Enter the city.",
    },
    priceNote:
      "No price is shown on this page: the price comes from the agency, according to what it has available, and you deal with it directly.",
  },
};

export function longTermRentalCopy(locale: LongTermRentalLocale): LongTermRentalCopy {
  return LONG_TERM_RENTAL_COPY[locale];
}
