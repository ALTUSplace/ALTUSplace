/**
 * Copy for the agency application form, in the three languages the site serves.
 *
 * The page was written in Arabic only, so a French or English agency filled an
 * Arabic form — labels, placeholders, buttons and errors. Every visible string
 * on /become-partner/car-rental and /become-partner/real-estate comes from here.
 */
export type PartnerApplyLanguage = "ar" | "fr" | "en";

type Block = {
  seoTitleCar: string;
  seoTitleProperty: string;
  seoDescription: string;
  backToPaths: string;
  introTitle: string;
  introBody: string;
  agencySection: string;
  requiredHint: string;
  agencyName: string;
  agencyNamePlaceholder: string;
  city: string;
  cityPlaceholder: string;
  contactPerson: string;
  contactPersonPlaceholder: string;
  fleetSize: string;
  fleetSizePlaceholder: string;
  propertyCount: string;
  propertyCountPlaceholder: string;
  fleetSizeWithoutVehicles: (count: string) => string;
  website: string;
  websitePlaceholder: string;
  description: string;
  descriptionPlaceholder: string;
  fleetSection: string;
  fleetHint: string;
  addVehicle: string;
  noVehicles: string;
  vehicle: (index: number) => string;
  removeVehicle: (index: number) => string;
  remove: string;
  vehicleName: string;
  vehicleNamePlaceholder: string;
  vehicleYear: string;
  vehicleYearPlaceholder: string;
  vehicleSeats: string;
  vehicleSeatsPlaceholder: string;
  vehiclePrice: string;
  vehiclePricePlaceholder: string;
  fuelType: string;
  fuelPlaceholder: string;
  transmission: string;
  transmissionPlaceholder: string;
  contactSection: string;
  phone: string;
  phonePlaceholder: string;
  email: string;
  emailPlaceholder: string;
  password: (min: number) => string;
  confirmPassword: string;
  loginNote: string;
  imagesSection: string;
  imagesHint: (max: number) => string;
  logoAlt: string;
  changeLogo: string;
  uploadLogo: string;
  removeLogo: string;
  galleryUpload: (count: number, max: number) => string;
  galleryAlt: (index: number) => string;
  removeImage: string;
  submitting: string;
  submit: string;
  consent: string;
  successTitle: string;
  successBody: string;
  backHome: string;
  partnerSpace: string;
  errorImageRead: string;
  errorTimeout: string;
  errorUnexpected: string;
  errorInvalidFile: string;
  errorImageTooLarge: string;
  errorGalleryMax: (max: number) => string;
  errorTotalMax: (max: number) => string;
  errorInvalidFiles: string;
  errorOneImageTooLarge: string;
  errorImagesRead: string;
};

const ar: Block = {
  seoTitleCar: "الانضمام كشريك — وكالة كراء السيارات",
  seoTitleProperty: "الانضمام كشريك — وكالة عقارية",
  seoDescription:
    "قدّم طلب انضمام كشريك في ALTUSplace: بيانات وكالتك، معلومات التواصل، وشعار وصور وكالتك. سيُراجع فريقنا طلبك ويصدر لك حساب شريك بعد الموافقة.",
  backToPaths: "كل مسارات الانضمام",
  introTitle: "قدّم طلب الانضمام",
  introBody:
    "قدّم طلب انضمام مع بيانات وكالتك ومعلومات التواصل وصورها. سيُراجع فريقنا طلبك ويصدر حساب الشريك بعد الموافقة.",
  agencySection: "بيانات الوكالة",
  requiredHint: "الحقول المعلَّمة بـ * إلزامية.",
  agencyName: "اسم الوكالة *",
  agencyNamePlaceholder: "مثال: وكالة الأطلس للكراء",
  city: "المدينة *",
  cityPlaceholder: "مراكش",
  contactPerson: "الشخص المسؤول *",
  contactPersonPlaceholder: "الاسم الكامل",
  fleetSize: "حجم الأسطول — عدد السيارات *",
  fleetSizePlaceholder: "مثال: 10",
  propertyCount: "عدد العقارات المتاحة للكراء *",
  propertyCountPlaceholder: "مثال: 15",
  fleetSizeWithoutVehicles: (count) =>
    `أُدخل حجم الأسطول (${count}) دون تسجيل تفاصيل المركبات في قسم «مركبات الأسطول» أعلاه — ما غادي يتخلق حتى إعلان بعد الموافقة إلا إذا درجت مركباتك.`,
  website: "الموقع الإلكتروني (اختياري)",
  websitePlaceholder: "https://example.com",
  description: "نبذة عن الوكالة (اختياري)",
  descriptionPlaceholder: "تخصصكم، الخدمات، عدد الفروع...",
  fleetSection: "مركبات الأسطول (اختياري)",
  fleetHint: "أدرج سياراتك التي ستراجعها الإدارة بعد اعتماد طلب الشراكة، وستُنشر في الموقع بعد المراجعة — اسم المركبة، السنة، المقاعد، والسعر اليومي بالدرهم.",
  addVehicle: "إضافة مركبة",
  noVehicles: "لم تُضف أي مركبات بعد — يمكن للوكالة إضافة مركباتها لاحقاً من فضاء الشريك بعد الموافقة.",
  vehicle: (index) => `مركبة ${index}`,
  removeVehicle: (index) => `حذف المركبة ${index}`,
  remove: "حذف",
  vehicleName: "الاسم / الموديل *",
  vehicleNamePlaceholder: "مثال: داسيا داستر 2022",
  vehicleYear: "سنة الصنع",
  vehicleYearPlaceholder: "مثال: 2022",
  vehicleSeats: "عدد المقاعد",
  vehicleSeatsPlaceholder: "مثال: 5",
  vehiclePrice: "السعر اليومي (درهم) *",
  vehiclePricePlaceholder: "مثال: 350",
  fuelType: "نوع الوقود",
  fuelPlaceholder: "ديزل",
  transmission: "ناقل الحركة",
  transmissionPlaceholder: "أوتوماتيك",
  contactSection: "معلومات التواصل والحساب",
  phone: "رقم الهاتف (واتساب) *",
  phonePlaceholder: "+212 6 00 00 00 00",
  email: "البريد الإلكتروني *",
  emailPlaceholder: "أدخل بريدك الإلكتروني",
  password: (min) => `كلمة المرور (${min} أحرف على الأقل) *`,
  confirmPassword: "تأكيد كلمة المرور *",
  loginNote: "ستستخدم هذه البيانات لتسجيل الدخول إلى فضاء الشركاء فور موافقة فريقنا على طلبك.",
  imagesSection: "صور الوكالة",
  imagesHint: (max) => `الشعار اختياري، ويمكن رفع حتى ${max} صور إضافية للوكالة أو الأسطول (كل صورة حتى 6 ميجابايت).`,
  logoAlt: "شعار الوكالة",
  changeLogo: "تغيير الشعار",
  uploadLogo: "رفع شعار الوكالة (اختياري)",
  removeLogo: "إزالة الشعار",
  galleryUpload: (count, max) => `رفع صور المعرض (${count}/${max})`,
  galleryAlt: (index) => `صورة معرض ${index}`,
  removeImage: "إزالة الصورة",
  submitting: "جارٍ إرسال الطلب...",
  submit: "إرسال طلب الانضمام",
  consent: "بإرسالك الطلب فإنك توافق على مراجعة فريق ALTUSplace لبياناتك قبل إصدار حساب الشريك.",
  successTitle: "تم استلام طلبك بنجاح",
  successBody:
    "شكراً لاهتمامك بالانضمام إلى ALTUSplace. سيراجع فريقنا طلبك وسيصدر لك حساب شريك فور الموافقة، وسيمكنك بعدها من تسجيل الدخول بالبريد الإلكتروني وكلمة المرور اللذين أدخلتهما.",
  backHome: "العودة إلى الرئيسية",
  partnerSpace: "فضاء الشركاء — تسجيل الدخول",
  errorImageRead: "تعذر قراءة الصورة.",
  errorTimeout: "انتهت مهلة العملية — تحقق من اتصالك بالإنترنت وحاول مجدداً.",
  errorUnexpected: "حدث خطأ غير متوقع. حاول مرة أخرى.",
  errorInvalidFile: "يرجى اختيار ملف صورة صالح.",
  errorImageTooLarge: "حجم الصورة كبير جداً — الحد الأقصى 6 ميجابايت.",
  errorGalleryMax: (max) => `يمكن رفع ${max} صور كحد أقصى في المعرض.`,
  errorTotalMax: (max) => `يمكن رفع ${max} صور كحد أقصى (الشعار + المعرض).`,
  errorInvalidFiles: "يرجى اختيار ملفات صور صالحة.",
  errorOneImageTooLarge: "حجم صورة كبيرة جداً — الحد الأقصى 6 ميجابايت لكل صورة.",
  errorImagesRead: "تعذر قراءة الصور.",
};

const fr: Block = {
  seoTitleCar: "Devenir partenaire — agence de location de voitures",
  seoTitleProperty: "Devenir partenaire — agence immobilière",
  seoDescription:
    "Déposez une demande de partenariat sur ALTUSplace : les informations de votre agence, vos coordonnées, votre logo et vos photos. Notre équipe étudie la demande et ouvre votre compte partenaire après validation.",
  backToPaths: "Tous les parcours de partenariat",
  introTitle: "Déposer une demande",
  introBody:
    "Déposez une demande avec les informations de votre agence, vos coordonnées et vos photos. Notre équipe étudie la demande et ouvre le compte partenaire après validation.",
  agencySection: "Votre agence",
  requiredHint: "Les champs marqués d'un * sont obligatoires.",
  agencyName: "Nom de l'agence *",
  agencyNamePlaceholder: "Exemple : Atlas Location",
  city: "Ville *",
  cityPlaceholder: "Marrakech",
  contactPerson: "Personne de contact *",
  contactPersonPlaceholder: "Nom complet",
  fleetSize: "Taille de la flotte — nombre de voitures *",
  fleetSizePlaceholder: "Exemple : 10",
  propertyCount: "Nombre de biens à louer *",
  propertyCountPlaceholder: "Exemple : 15",
  fleetSizeWithoutVehicles: (count) =>
    `Vous avez indiqué une flotte de ${count} sans détailler les véhicules dans la section « Véhicules de la flotte » ci-dessus — aucune annonce ne sera créée à la validation tant que vous n'aurez pas ajouté vos véhicules.`,
  website: "Site web (facultatif)",
  websitePlaceholder: "https://exemple.com",
  description: "Présentation de l'agence (facultatif)",
  descriptionPlaceholder: "Votre spécialité, vos services, le nombre d'agences...",
  fleetSection: "Véhicules de la flotte (facultatif)",
  fleetHint:
    "Ajoutez les voitures que notre équipe examinera après validation du partenariat ; elles seront mises en ligne une fois cet examen fait — nom du véhicule, année, places et prix par jour en dirhams.",
  addVehicle: "Ajouter un véhicule",
  noVehicles: "Aucun véhicule ajouté pour l'instant — l'agence pourra en ajouter plus tard depuis l'espace partenaire.",
  vehicle: (index) => `Véhicule ${index}`,
  removeVehicle: (index) => `Supprimer le véhicule ${index}`,
  remove: "Supprimer",
  vehicleName: "Nom / modèle *",
  vehicleNamePlaceholder: "Exemple : Dacia Duster 2022",
  vehicleYear: "Année",
  vehicleYearPlaceholder: "Exemple : 2022",
  vehicleSeats: "Nombre de places",
  vehicleSeatsPlaceholder: "Exemple : 5",
  vehiclePrice: "Prix par jour (dirhams) *",
  vehiclePricePlaceholder: "Exemple : 350",
  fuelType: "Carburant",
  fuelPlaceholder: "Diesel",
  transmission: "Boîte de vitesses",
  transmissionPlaceholder: "Automatique",
  contactSection: "Contact et compte",
  phone: "Téléphone (WhatsApp) *",
  phonePlaceholder: "+212 6 00 00 00 00",
  email: "E-mail *",
  emailPlaceholder: "Saisissez votre e-mail",
  password: (min) => `Mot de passe (${min} caractères minimum) *`,
  confirmPassword: "Confirmer le mot de passe *",
  loginNote: "Ces identifiants servent à vous connecter à l'espace partenaire dès que notre équipe a validé votre demande.",
  imagesSection: "Photos de l'agence",
  imagesHint: (max) =>
    `Le logo est facultatif. Vous pouvez ajouter jusqu'à ${max} photos de l'agence ou de la flotte (6 Mo maximum par photo).`,
  logoAlt: "Logo de l'agence",
  changeLogo: "Changer le logo",
  uploadLogo: "Ajouter le logo de l'agence (facultatif)",
  removeLogo: "Retirer le logo",
  galleryUpload: (count, max) => `Ajouter des photos (${count}/${max})`,
  galleryAlt: (index) => `Photo ${index}`,
  removeImage: "Retirer la photo",
  submitting: "Envoi de la demande...",
  submit: "Envoyer la demande",
  consent: "En envoyant cette demande, vous acceptez que l'équipe ALTUSplace examine vos informations avant l'ouverture du compte partenaire.",
  successTitle: "Demande bien reçue",
  successBody:
    "Merci de votre intérêt pour ALTUSplace. Notre équipe examine votre demande et ouvre votre compte partenaire dès validation : vous pourrez ensuite vous connecter avec l'e-mail et le mot de passe saisis ici.",
  backHome: "Retour à l'accueil",
  partnerSpace: "Espace partenaire — connexion",
  errorImageRead: "Impossible de lire l'image.",
  errorTimeout: "L'opération a expiré — vérifiez votre connexion et réessayez.",
  errorUnexpected: "Une erreur inattendue est survenue. Réessayez.",
  errorInvalidFile: "Choisissez un fichier image valide.",
  errorImageTooLarge: "Image trop lourde — 6 Mo maximum.",
  errorGalleryMax: (max) => `La galerie accepte ${max} photos au maximum.`,
  errorTotalMax: (max) => `${max} photos au maximum au total (logo + galerie).`,
  errorInvalidFiles: "Choisissez des fichiers image valides.",
  errorOneImageTooLarge: "Une image est trop lourde — 6 Mo maximum par photo.",
  errorImagesRead: "Impossible de lire les images.",
};

const en: Block = {
  seoTitleCar: "Become a partner — car rental agency",
  seoTitleProperty: "Become a partner — real estate agency",
  seoDescription:
    "Apply to partner with ALTUSplace: your agency details, contact information, logo and photos. Our team reviews the application and opens your partner account once it is approved.",
  backToPaths: "All partner paths",
  introTitle: "Send an application",
  introBody:
    "Send an application with your agency details, contact information and photos. Our team reviews it and opens the partner account once approved.",
  agencySection: "Your agency",
  requiredHint: "Fields marked * are required.",
  agencyName: "Agency name *",
  agencyNamePlaceholder: "Example: Atlas Car Rental",
  city: "City *",
  cityPlaceholder: "Marrakech",
  contactPerson: "Contact person *",
  contactPersonPlaceholder: "Full name",
  fleetSize: "Fleet size — number of cars *",
  fleetSizePlaceholder: "Example: 10",
  propertyCount: "Number of properties to rent *",
  propertyCountPlaceholder: "Example: 15",
  fleetSizeWithoutVehicles: (count) =>
    `You entered a fleet of ${count} without listing the vehicles in the "Fleet vehicles" section above — no listing will be created at approval until you add them.`,
  website: "Website (optional)",
  websitePlaceholder: "https://example.com",
  description: "About the agency (optional)",
  descriptionPlaceholder: "Your specialty, services, number of branches...",
  fleetSection: "Fleet vehicles (optional)",
  fleetHint:
    "Add the cars our team will review after the partnership is approved; they go live once that review is done — vehicle name, year, seats and daily price in dirhams.",
  addVehicle: "Add a vehicle",
  noVehicles: "No vehicles added yet — the agency can add them later from the partner space.",
  vehicle: (index) => `Vehicle ${index}`,
  removeVehicle: (index) => `Remove vehicle ${index}`,
  remove: "Remove",
  vehicleName: "Name / model *",
  vehicleNamePlaceholder: "Example: Dacia Duster 2022",
  vehicleYear: "Year",
  vehicleYearPlaceholder: "Example: 2022",
  vehicleSeats: "Seats",
  vehicleSeatsPlaceholder: "Example: 5",
  vehiclePrice: "Daily price (dirhams) *",
  vehiclePricePlaceholder: "Example: 350",
  fuelType: "Fuel",
  fuelPlaceholder: "Diesel",
  transmission: "Transmission",
  transmissionPlaceholder: "Automatic",
  contactSection: "Contact and account",
  phone: "Phone (WhatsApp) *",
  phonePlaceholder: "+212 6 00 00 00 00",
  email: "Email *",
  emailPlaceholder: "Enter your email",
  password: (min) => `Password (at least ${min} characters) *`,
  confirmPassword: "Confirm password *",
  loginNote: "These credentials sign you in to the partner space as soon as our team approves your application.",
  imagesSection: "Agency photos",
  imagesHint: (max) => `The logo is optional. You can add up to ${max} photos of the agency or the fleet (6 MB per photo).`,
  logoAlt: "Agency logo",
  changeLogo: "Change logo",
  uploadLogo: "Upload agency logo (optional)",
  removeLogo: "Remove logo",
  galleryUpload: (count, max) => `Upload gallery photos (${count}/${max})`,
  galleryAlt: (index) => `Gallery photo ${index}`,
  removeImage: "Remove photo",
  submitting: "Sending the application...",
  submit: "Send application",
  consent: "By sending this application you agree that the ALTUSplace team reviews your details before the partner account is opened.",
  successTitle: "Application received",
  successBody:
    "Thank you for your interest in ALTUSplace. Our team reviews your application and opens your partner account once approved; you will then sign in with the email and password you entered here.",
  backHome: "Back to home",
  partnerSpace: "Partner space — sign in",
  errorImageRead: "Could not read the image.",
  errorTimeout: "The operation timed out — check your connection and try again.",
  errorUnexpected: "Something went wrong. Please try again.",
  errorInvalidFile: "Choose a valid image file.",
  errorImageTooLarge: "Image too large — 6 MB maximum.",
  errorGalleryMax: (max) => `The gallery accepts ${max} photos at most.`,
  errorTotalMax: (max) => `${max} photos at most in total (logo + gallery).`,
  errorInvalidFiles: "Choose valid image files.",
  errorOneImageTooLarge: "One image is too large — 6 MB maximum per photo.",
  errorImagesRead: "Could not read the images.",
};

export const PARTNER_APPLY_COPY: Record<PartnerApplyLanguage, Block> = { ar, fr, en };

export function partnerApplyCopy(language: string | null | undefined): Block {
  return language === "fr" || language === "en" ? PARTNER_APPLY_COPY[language] : PARTNER_APPLY_COPY.ar;
}
