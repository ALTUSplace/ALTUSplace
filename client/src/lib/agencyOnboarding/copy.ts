/**
 * Copy for the agency onboarding page (`/become-agency`, `/agency/register`,
 * `/agency/login`) in the three languages the platform ships.
 *
 * Kept in one map rather than inline in the component so a language can never
 * be half-translated: every key exists in ar, fr and en, and the type makes a
 * missing one a build error. `ar` is the source language — the page was written
 * in Arabic first and the other two follow it.
 *
 * The claims here are deliberately the same three the page already made in
 * Arabic, nothing added: hand review of every agency, no commission and no
 * subscription fee, and the platform never touching the money. Do not add a
 * count, a review claim or a "thousands of visitors" style promise while
 * translating.
 */
import type { Language } from "@/contexts/LanguageContext";

export type AgencyOnboardingCopy = {
  badge: string;
  heroTitleLogin: string;
  heroTitleRegister: string;
  heroSubLogin: string;
  heroSubRegister: string;
  heroBullets: readonly string[];
  ctaStart: string;
  ctaResume: string;
  formTitle: string;
  agencyNameLabel: string;
  agencyNameHint: string;
  cityLabel: string;
  cityPlaceholder: string;
  phoneLabel: string;
  phoneIntlNote: string;
  phonePlaceholder: string;
  whatsappLabel: string;
  whatsappNote: string;
  whatsappPlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  confirmLabel: string;
  confirmPlaceholder: string;
  submitRegister: string;
  submittingRegister: string;
  submitLogin: string;
  submittingLogin: string;
  loginCardTitle: string;
  emailStepTitle: string;
  emailStepSub: string;
  emailStepContinue: string;
  haveAccount: string;
  signInLink: string;
  whyTitle: string;
  whySub: string;
  benefits: readonly {
    label: string;
    title: string;
    description: string;
    points: readonly string[];
  }[];
  loading: string;
  privilegedTitle: string;
  privilegedAgency: (name: string) => string;
  privilegedNoAgency: string;
  goToDashboard: string;
  goToBookings: string;
  home: string;
  errors: {
    invalidEmail: string;
    nameTooShort: (min: number) => string;
    nameTooLong: (max: number) => string;
    cityRequired: string;
    phoneRequired: string;
    whatsappInvalid: string;
    passwordTooShort: (min: number) => string;
    passwordMismatch: string;
    passwordRequired: string;
    timeout: string;
    unexpected: string;
    registerFailed: string;
    loginFailed: string;
  };
  toasts: {
    registerSuccess: string;
    loginSuccess: string;
  };
};

const ar: AgencyOnboardingCopy = {
  badge: "ALTUSplace — فضاء الشركاء",
  heroTitleLogin: "ادخل إلى فضاءك",
  heroTitleRegister: "سجّل وكالتك: سيارات وعقارات",
  heroSubLogin: "لقي إعلاناتك وحجوزاتك والرسائل ديالك.",
  heroSubRegister:
    "انضم إلى ALTUSplace واعرض سياراتك وعقاراتك للكراء أمام الباحثين في المغرب — بدون رسوم إدراج.",
  heroBullets: [
    "كل وكالة كتراجع بيد من الفريق قبل الموافقة",
    "اختر الحجز الفوري أو طلب إجراء الحجز",
    "الزبون كيخلصك مباشرة، والمنصة ما كتاخدش عمولة",
  ],
  ctaStart: "ابدأ الآن",
  ctaResume: "قمت ببدء عملية التسجيل مسبقاً؟ تابع عملية تسجيلك",
  formTitle: "بيانات الوكالة",
  agencyNameLabel: "اسم الوكالة / الشركة",
  agencyNameHint: "من 2 إلى 80 حرفاً.",
  cityLabel: "المدينة",
  cityPlaceholder: "مثال: الدار البيضاء",
  phoneLabel: "رقم الهاتف",
  phoneIntlNote: "(بالصيغة الدولية)",
  phonePlaceholder: "مثال: +212612345678",
  whatsappLabel: "رقم الواتساب",
  whatsappNote: "(اختياري — للتواصل المباشر مع زبنائك)",
  whatsappPlaceholder: "مثال: 06XXXXXXXX أو +2126XXXXXXXX",
  emailLabel: "البريد الإلكتروني",
  emailPlaceholder: "أدخل بريد الوكالة",
  passwordLabel: "كلمة المرور",
  passwordPlaceholder: "8 أحرف على الأقل",
  confirmLabel: "تأكيد كلمة المرور",
  confirmPlaceholder: "أعد كتابة كلمة المرور",
  submitRegister: "التسجيل كوكالة تأجير",
  submittingRegister: "جاري التسجيل...",
  submitLogin: "دخول",
  submittingLogin: "جاري الدخول...",
  loginCardTitle: "دخول الشريك",
  emailStepTitle: "أنشئ حساب الشريك الخاص بك",
  emailStepSub: "أدخل عنوان بريدك الإلكتروني لاستكمال التسجيل مجاناً — لا حاجة لبطاقة ائتمانية.",
  emailStepContinue: "متابعة",
  haveAccount: "هل لديك حساب شريك بالفعل؟ ",
  signInLink: "تسجيل الدخول",
  whyTitle: "لماذا تصبح شريكاً مع ALTUSplace؟",
  whySub:
    "بيئة متكاملة تحمي عروضك، تنظّم أموالك، وتُظهرك أمام الباحثين عن الكراء في المغرب.",
  benefits: [
    {
      label: "Safety & Protection",
      title: "حفظ على حمايتك",
      description: "فحص يدوي لكل وكالة، والوكالة كتتحقق من الرخصة والهوية قبل التسليم.",
      points: [
        "فحص يدوي لكل وكالة قبل الموافقة",
        "الوكالة كتتحقق من رخصة السياقة والهوية قبل التسليم",
        "عقد كراء رقمي تولّده أنت لكل حجز مؤكد",
      ],
    },
    {
      label: "Direct Payments",
      title: "فلوسك كتبقى عندك",
      description: "الزبون كيخلص الوكالة مباشرة، والمنصة ما كتدخلش فالفلوس.",
      points: [
        "بلا عمولة على الحجوزات وبلا رسوم اشتراك",
        "الثمن وطريقة الأداء كيتفقو عليهم الوكالة والزبون",
        "المنصة كتوفّر العرض والتواصل والعقود الرقمية فقط",
      ],
    },
    {
      label: "Market Visibility",
      title: "تميز في السوق",
      description: "انتشار أوسع للعروض فالبحث وفصفحات المدن.",
      points: [
        "صفحة وكالة بالعروض والشروط",
        "ظهور عروضك فالبحث وفصفحات المدن",
        "إعلانات بالعربية موجهة لكل مدن المغرب",
      ],
    },
  ],
  loading: "جاري التحقق من الحساب...",
  privilegedTitle: "حسابك مسجل بالفعل كوكالة أو مشرف.",
  privilegedAgency: (name: string) => `الوكالة: ${name}`,
  privilegedNoAgency: "يمكنك إدارة عروضك وحجوزاتك من لوحة الوكالة.",
  goToDashboard: "لوحة الوكالة",
  goToBookings: "الانتقال إلى حجوزاتي",
  home: "الصفحة الرئيسية",
  errors: {
    invalidEmail: "يرجى إدخال بريد إلكتروني صالح.",
    nameTooShort: (min) => `اسم الوكالة يجب أن يحتوي على ${min} أحرف على الأقل.`,
    nameTooLong: (max) => `اسم الوكالة يجب ألا يتجاوز ${max} حرفاً.`,
    cityRequired: "يرجى إدخال مدينة الوكالة.",
    phoneRequired: "يرجى إدخال رقم هاتف الوكالة بالصيغة الدولية.",
    whatsappInvalid: "رقم الواتساب غير صالح - أدخل 06XXXXXXXX أو +2126XXXXXXXX.",
    passwordTooShort: (min) => `كلمة المرور يجب أن تحتوي على ${min} أحرف على الأقل.`,
    passwordMismatch: "كلمتا المرور غير متطابقتين.",
    passwordRequired: "يرجى إدخال كلمة المرور.",
    timeout: "انتهت مهلة العملية — تحقق من اتصالك بالإنترنت وحاول مجدداً.",
    unexpected: "حدث خطأ غير متوقع. حاول مرة أخرى.",
    registerFailed: "تعذر إتمام التسجيل. حاول مرة أخرى أو تواصل مع الدعم.",
    loginFailed: "تعذر تسجيل الدخول. حاول مرة أخرى.",
  },
  toasts: {
    registerSuccess: "تم إنشاء حساب الشريك — مرحباً بك!",
    loginSuccess: "تم تسجيل الدخول — مرحباً بك!",
  },
};

const fr: AgencyOnboardingCopy = {
  badge: "ALTUSplace — espace partenaires",
  heroTitleLogin: "Connectez-vous à votre espace",
  heroTitleRegister: "Inscrivez votre agence : voitures et biens",
  heroSubLogin: "Retrouvez vos annonces, vos réservations et vos messages.",
  heroSubRegister:
    "Rejoignez ALTUSplace et présentez vos voitures et vos biens à des visiteurs au Maroc, sans frais d'annonce.",
  heroBullets: [
    "Chaque agence est vérifiée à la main avant approbation",
    "Réservation instantanée ou demande de réservation, à votre choix",
    "Le client vous paie directement, la plateforme ne prend aucune commission",
  ],
  ctaStart: "Commencer",
  ctaResume: "Vous avez déjà commencé une inscription ? Reprenez-la",
  formTitle: "Informations de l'agence",
  agencyNameLabel: "Nom de l'agence / société",
  agencyNameHint: "De 2 à 80 caractères.",
  cityLabel: "Ville",
  cityPlaceholder: "Exemple : Casablanca",
  phoneLabel: "Téléphone",
  phoneIntlNote: "(format international)",
  phonePlaceholder: "Exemple : +212612345678",
  whatsappLabel: "Numéro WhatsApp",
  whatsappNote: "(facultatif — pour joindre vos clients directement)",
  whatsappPlaceholder: "Exemple : 06XXXXXXXX ou +2126XXXXXXXX",
  emailLabel: "Adresse e-mail",
  emailPlaceholder: "E-mail de l'agence",
  passwordLabel: "Mot de passe",
  passwordPlaceholder: "8 caractères minimum",
  confirmLabel: "Confirmer le mot de passe",
  confirmPlaceholder: "Saisissez à nouveau le mot de passe",
  submitRegister: "S'inscrire comme agence de location",
  submittingRegister: "Inscription en cours...",
  submitLogin: "Se connecter",
  submittingLogin: "Connexion en cours...",
  loginCardTitle: "Connexion partenaire",
  emailStepTitle: "Créez votre compte partenaire",
  emailStepSub:
    "Saisissez votre adresse e-mail pour terminer l'inscription gratuitement — aucune carte bancaire demandée.",
  emailStepContinue: "Continuer",
  haveAccount: "Vous avez déjà un compte partenaire ? ",
  signInLink: "Se connecter",
  whyTitle: "Pourquoi devenir partenaire d'ALTUSplace ?",
  whySub:
    "Un cadre qui protège vos annonces, clarifie vos paiements et vous montre aux visiteurs qui cherchent à louer au Maroc.",
  benefits: [
    {
      label: "Safety & Protection",
      title: "Votre protection avant tout",
      description: "Vérification manuelle de chaque agence ; l'agence vérifie le permis et la pièce d'identité avant la remise.",
      points: [
        "Vérification manuelle de chaque agence avant approbation",
        "L'agence vérifie le permis et la pièce d'identité avant la remise",
        "Un contrat de location numérique que vous générez pour chaque réservation confirmée",
      ],
    },
    {
      label: "Direct Payments",
      title: "Votre argent reste chez vous",
      description: "Le client paie l'agence directement ; la plateforme ne touche pas à l'argent.",
      points: [
        "Aucune commission sur les réservations, aucun abonnement",
        "Le prix et le moyen de paiement se règlent entre l'agence et le client",
        "La plateforme fournit l'annonce, la messagerie et le contrat numérique",
      ],
    },
    {
      label: "Market Visibility",
      title: "Une place visible sur le marché",
      description: "Une diffusion plus large de vos offres dans la recherche et les pages villes.",
      points: [
        "Une page agence avec vos offres et vos conditions",
        "Vos offres visibles dans la recherche et les pages villes",
        "Annonces en arabe, visibles dans toutes les villes du Maroc",
      ],
    },
  ],
  loading: "Vérification du compte...",
  privilegedTitle: "Votre compte est déjà enregistré comme agence ou administrateur.",
  privilegedAgency: (name: string) => `Agence : ${name}`,
  privilegedNoAgency: "Vous pouvez gérer vos annonces et vos réservations depuis l'espace agence.",
  goToDashboard: "Espace agence",
  goToBookings: "Voir mes réservations",
  home: "Accueil",
  errors: {
    invalidEmail: "Saisissez une adresse e-mail valide.",
    nameTooShort: (min) => `Le nom de l'agence doit contenir au moins ${min} caractères.`,
    nameTooLong: (max) => `Le nom de l'agence ne doit pas dépasser ${max} caractères.`,
    cityRequired: "Indiquez la ville de l'agence.",
    phoneRequired: "Indiquez le téléphone de l'agence au format international.",
    whatsappInvalid: "Numéro WhatsApp invalide — saisissez 06XXXXXXXX ou +2126XXXXXXXX.",
    passwordTooShort: (min) => `Le mot de passe doit contenir au moins ${min} caractères.`,
    passwordMismatch: "Les deux mots de passe ne correspondent pas.",
    passwordRequired: "Saisissez votre mot de passe.",
    timeout: "Délai dépassé — vérifiez votre connexion puis réessayez.",
    unexpected: "Une erreur inattendue est survenue. Réessayez.",
    registerFailed: "L'inscription n'a pas abouti. Réessayez ou contactez le support.",
    loginFailed: "La connexion a échoué. Réessayez.",
  },
  toasts: {
    registerSuccess: "Compte partenaire créé — bienvenue !",
    loginSuccess: "Connexion réussie — bienvenue !",
  },
};

const en: AgencyOnboardingCopy = {
  badge: "ALTUSplace — partner space",
  heroTitleLogin: "Sign in to your space",
  heroTitleRegister: "Register your agency: cars and properties",
  heroSubLogin: "Find your listings, your bookings and your messages.",
  heroSubRegister:
    "Join ALTUSplace and show your cars and properties to visitors in Morocco, with no listing fee.",
  heroBullets: [
    "Every agency is reviewed by hand before approval",
    "Instant booking or booking on request, your choice",
    "The customer pays you directly, and the platform takes no commission",
  ],
  ctaStart: "Get started",
  ctaResume: "Already started signing up? Pick up where you left off",
  formTitle: "Agency details",
  agencyNameLabel: "Agency / company name",
  agencyNameHint: "2 to 80 characters.",
  cityLabel: "City",
  cityPlaceholder: "Example: Casablanca",
  phoneLabel: "Phone number",
  phoneIntlNote: "(international format)",
  phonePlaceholder: "Example: +212612345678",
  whatsappLabel: "WhatsApp number",
  whatsappNote: "(optional — to reach your customers directly)",
  whatsappPlaceholder: "Example: 06XXXXXXXX or +2126XXXXXXXX",
  emailLabel: "Email address",
  emailPlaceholder: "Agency email",
  passwordLabel: "Password",
  passwordPlaceholder: "8 characters minimum",
  confirmLabel: "Confirm password",
  confirmPlaceholder: "Type the password again",
  submitRegister: "Sign up as a rental agency",
  submittingRegister: "Signing up...",
  submitLogin: "Sign in",
  submittingLogin: "Signing in...",
  loginCardTitle: "Partner sign-in",
  emailStepTitle: "Create your partner account",
  emailStepSub: "Enter your email address to finish signing up for free — no card needed.",
  emailStepContinue: "Continue",
  haveAccount: "Already have a partner account? ",
  signInLink: "Sign in",
  whyTitle: "Why partner with ALTUSplace?",
  whySub:
    "A setup that protects your listings, keeps payments clear, and puts you in front of visitors looking to rent in Morocco.",
  benefits: [
    {
      label: "Safety & Protection",
      title: "Your protection first",
      description: "Every agency is checked by hand; the agency checks the licence and ID before the handover.",
      points: [
        "Hand check of every agency before approval",
        "The agency checks the licence and ID before the handover",
        "A digital rental contract you generate for every confirmed booking",
      ],
    },
    {
      label: "Direct Payments",
      title: "Your money stays with you",
      description: "The customer pays the agency directly; the platform never touches the money.",
      points: [
        "No commission on bookings and no subscription fee",
        "The agency and the customer agree the price and the payment method",
        "The platform provides the listing, the messaging and the digital contract",
      ],
    },
    {
      label: "Market Visibility",
      title: "Stand out in the market",
      description: "Wider reach for your offers in search and on city pages.",
      points: [
        "An agency page with your offers and your terms",
        "Your offers shown in search and on city pages",
        "Arabic listings shown across every city in Morocco",
      ],
    },
  ],
  loading: "Checking your account...",
  privilegedTitle: "Your account is already registered as an agency or an administrator.",
  privilegedAgency: (name: string) => `Agency: ${name}`,
  privilegedNoAgency: "You can manage your listings and bookings from the agency dashboard.",
  goToDashboard: "Agency dashboard",
  goToBookings: "Go to my bookings",
  home: "Home",
  errors: {
    invalidEmail: "Enter a valid email address.",
    nameTooShort: (min) => `The agency name must be at least ${min} characters.`,
    nameTooLong: (max) => `The agency name must not be longer than ${max} characters.`,
    cityRequired: "Enter the agency's city.",
    phoneRequired: "Enter the agency's phone number in international format.",
    whatsappInvalid: "That WhatsApp number is not valid — enter 06XXXXXXXX or +2126XXXXXXXX.",
    passwordTooShort: (min) => `The password must be at least ${min} characters.`,
    passwordMismatch: "The two passwords do not match.",
    passwordRequired: "Enter your password.",
    timeout: "The request timed out — check your connection and try again.",
    unexpected: "Something unexpected went wrong. Try again.",
    registerFailed: "Signing up did not go through. Try again or contact support.",
    loginFailed: "Signing in failed. Try again.",
  },
  toasts: {
    registerSuccess: "Partner account created — welcome!",
    loginSuccess: "Signed in — welcome!",
  },
};

export const AGENCY_ONBOARDING_COPY: Record<Language, AgencyOnboardingCopy> = { ar, fr, en };

export function agencyOnboardingCopy(language: Language): AgencyOnboardingCopy {
  return AGENCY_ONBOARDING_COPY[language] ?? AGENCY_ONBOARDING_COPY.ar;
}
