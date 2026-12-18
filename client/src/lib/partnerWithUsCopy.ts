/**
 * Copy for /become-partner in the three languages the platform ships.
 *
 * The page was written in Arabic and only its frame was translated, so a French
 * visitor got an Arabic hero and Arabic feature chips. Every string lives here
 * now, in all three languages, and the type makes a missing key a build error.
 *
 * Claims kept exactly as they were, nothing added: hand review before approval,
 * a partner account on approval, and 0 dirham for agencies with no subscription
 * and no commission. The platform never holds the money.
 */
export type PartnerWithUsCopy = {
  seoTitle: string;
  seoDescription: string;
  badge: string;
  h1Line1: string;
  h1Line2: string;
  intro: string;
  chips: readonly [string, string, string];
  beforeAfterEyebrow: string;
  beforeAfterTitle: string;
  beforeTitle: string;
  before: readonly string[];
  afterTitle: string;
  after: readonly string[];
  feeLine: string;
  pathsEyebrow: string;
  pathsTitle: string;
  paths: readonly {
    title: string;
    subtitle: string;
    points: readonly string[];
    cta: string;
  }[];
  existingAgency: string;
  existingAgencyCta: string;
};

export const PARTNER_WITH_US_COPY: Record<"ar" | "fr" | "en", PartnerWithUsCopy> = {
  ar: {
    seoTitle: "كن شريكاً مع ALTUSplace | سجّل وكالتك",
    seoDescription:
      "انضم إلى ALTUSplace كشريك: وكالة كراء سيارات أو وكالة عقارية. قدّم طلبك وابدأ بعرض سياراتك وعقاراتك للكراء بعد المراجعة.",
    badge: "شريك ALTUSplace",
    h1Line1: "كن شريكاً واعرض أسعارك للكراء",
    h1Line2: "مع ALTUSplace",
    intro:
      "اختر نوع وكالتك، قدّم طلبك مع بيانات وكالتك وصورها، وسيراجع فريقنا طلبك ليصدر لك حساب شريك كامل العتاد: لوحة تحكم، صفحة لكل وكالة، وشروط كراء واضحة على كل عرض.",
    chips: ["مراجعة واعتماد يدوي", "حساب شريك فور الموافقة", "0 درهم للوكالات — بلا اشتراك"],
    beforeAfterEyebrow: "قبل و بعد",
    beforeAfterTitle: "شنو كيتبدل فالتسيير ديالك",
    beforeTitle: "قبل",
    before: [
      "العقود والشروط مبعثرة بين الدفاتر والواتساب، وكل واحد كيدير الطريقة ديالو.",
      "كراء كيسالي وما كيتخلصش، وكتقاد الحساب من بعد بأيام.",
      "نفس السيارة كتحجز مرتين، والزبون كيوصل ويلقاها مشغولة.",
      "الزبون كيسول على الضمان والكيلومتراج، وكل مرة كتجاوب بطريقة مختلفة.",
    ],
    afterTitle: "بعد",
    after: [
      "كل عرض فبلاصة وحدة، بشروطو مكتوبة: الضمان، الفرانشيز، الكيلومتراج، الوقود، السن والرخصة.",
      "طلب الحجز كيوصلك بالتواريخ والوثائق، ونتا اللي كتأكد — ولا خليها تأكيد فوري.",
      "صفحة لكل وكالة فيها العروض والتقييم الحقيقي من الحجوزات المكملة.",
      "الثمن كيبان كامل قبل التأكيد: الكراء، الإضافات، والضمان اللي كيتخلص عندك.",
    ],
    feeLine: "0 درهم للوكالات — بلا كوميسيون، بلا اشتراك، وما كنحتافظوش بالفلوس.",
    pathsEyebrow: "اختر مسار التسجيل",
    pathsTitle: "ما نوع وكالتك؟",
    paths: [
      {
        title: "وكالة كراء السيارات",
        subtitle: "اعرض أسطولك من السيارات للكراء اليومي والشهري",
        points: ["مزامنة بسيطة لعروض سياراتك", "طلب الحجز كيوصلك بالتواريخ والوثائق", "أسعار مرنة حسب السيارة والمدة"],
        cta: "قدّم طلب انضمام — وكالة سيارات",
      },
      {
        title: "وكالة عقارية",
        subtitle: "اعرض الشقق والفلل والمكاتب للكراء في مدن المغرب",
        points: ["نشر شققك وفللك ومكاتبك بسهولة", "عقود كراء إلكترونية وتوثيق", "ائتمان عبر لوحة تحكم شريكك"],
        cta: "قدّم طلب انضمام — وكالة عقارية",
      },
    ],
    existingAgency: "لديك وكالة مسجلة بالفعل؟",
    existingAgencyCta: "ادخل إلى فضاء الشركاء",
  },
  fr: {
    seoTitle: "Devenir partenaire d'ALTUSplace | Inscrivez votre agence",
    seoDescription:
      "Rejoignez ALTUSplace comme partenaire : agence de location de voitures ou agence immobilière. Envoyez votre demande et publiez vos offres après vérification.",
    badge: "Partenaire ALTUSplace",
    h1Line1: "Devenez partenaire et publiez vos prix",
    h1Line2: "avec ALTUSplace",
    intro:
      "Choisissez le type de votre agence, envoyez votre demande avec les informations et les photos de l'agence, et notre équipe l'examine pour vous ouvrir un compte partenaire complet : un tableau de bord, une page par agence et des conditions de location claires sur chaque offre.",
    chips: ["Vérification et approbation manuelles", "Compte partenaire dès l'approbation", "0 dirham pour les agences — sans abonnement"],
    beforeAfterEyebrow: "Avant et après",
    beforeAfterTitle: "Ce qui change dans votre gestion",
    beforeTitle: "Avant",
    before: [
      "Les contrats et les conditions sont éparpillés entre les cahiers et WhatsApp, et chacun fait à sa manière.",
      "Une location se termine sans être payée, et le compte se règle des jours plus tard.",
      "La même voiture est réservée deux fois, et le client arrive pour la trouver déjà prise.",
      "Le client demande la caution et le kilométrage, et la réponse change à chaque fois.",
    ],
    afterTitle: "Après",
    after: [
      "Chaque offre au même endroit, avec ses conditions écrites : caution, franchise, kilométrage, carburant, âge et permis.",
      "La demande de réservation vous arrive avec les dates et les documents, et c'est vous qui confirmez — ou vous activez la confirmation immédiate.",
      "Une page par agence, avec les offres et la note réelle issue des réservations terminées.",
      "Le prix complet s'affiche avant confirmation : la location, les options et la caution réglée chez vous.",
    ],
    feeLine: "0 dirham pour les agences — sans commission, sans abonnement, et nous ne détenons pas l'argent.",
    pathsEyebrow: "Choisissez votre parcours",
    pathsTitle: "Quel type d'agence ?",
    paths: [
      {
        title: "Agence de location de voitures",
        subtitle: "Présentez votre flotte à la location, à la journée ou au mois",
        points: ["Mise en ligne simple de vos voitures", "La demande de réservation arrive avec les dates et les documents", "Des prix adaptés à chaque voiture et à chaque durée"],
        cta: "Envoyer une demande — agence de voitures",
      },
      {
        title: "Agence immobilière",
        subtitle: "Présentez appartements, villas et bureaux à la location dans les villes du Maroc",
        points: ["Publiez vos appartements, villas et bureaux facilement", "Contrats de location électroniques et vérification", "Le suivi depuis votre tableau de bord partenaire"],
        cta: "Envoyer une demande — agence immobilière",
      },
    ],
    existingAgency: "Vous avez déjà une agence enregistrée ?",
    existingAgencyCta: "Accéder à l'espace partenaires",
  },
  en: {
    seoTitle: "Partner with ALTUSplace | Register your agency",
    seoDescription:
      "Join ALTUSplace as a partner: a car rental agency or a real estate agency. Send your application and publish your offers after review.",
    badge: "ALTUSplace partner",
    h1Line1: "Become a partner and publish your rates",
    h1Line2: "with ALTUSplace",
    intro:
      "Choose your agency type, send your application with the agency's details and photos, and our team reviews it to open a full partner account: a dashboard, one page per agency, and clear rental terms on every listing.",
    chips: ["Hand review and approval", "Partner account on approval", "0 dirham for agencies — no subscription"],
    beforeAfterEyebrow: "Before and after",
    beforeAfterTitle: "What changes in how you run it",
    beforeTitle: "Before",
    before: [
      "Contracts and terms are scattered across notebooks and WhatsApp, and everyone does it their own way.",
      "A rental ends unpaid, and the account is settled days later.",
      "The same car is booked twice, and the customer arrives to find it taken.",
      "The customer asks about the deposit and the mileage, and the answer changes every time.",
    ],
    afterTitle: "After",
    after: [
      "Every listing in one place, with its terms written down: deposit, excess, mileage, fuel, age and licence.",
      "The booking request reaches you with the dates and the documents, and you confirm — or you turn on instant confirmation.",
      "One page per agency, with the offers and the real rating from completed bookings.",
      "The full price shows before confirmation: the rental, the add-ons and the deposit paid at your desk.",
    ],
    feeLine: "0 dirham for agencies — no commission, no subscription, and we never hold the money.",
    pathsEyebrow: "Choose your route",
    pathsTitle: "What kind of agency?",
    paths: [
      {
        title: "Car rental agency",
        subtitle: "Show your fleet for daily and monthly rental",
        points: ["Simple listing of your cars", "The booking request arrives with the dates and the documents", "Rates that flex by car and by duration"],
        cta: "Send an application — car agency",
      },
      {
        title: "Real estate agency",
        subtitle: "Show flats, villas and offices for rent across Moroccan cities",
        points: ["Publish your flats, villas and offices easily", "Electronic rental contracts and verification", "Tracking from your partner dashboard"],
        cta: "Send an application — property agency",
      },
    ],
    existingAgency: "Already have a registered agency?",
    existingAgencyCta: "Go to the partner space",
  },
};

export function partnerWithUsCopy(language: "ar" | "fr" | "en"): PartnerWithUsCopy {
  return PARTNER_WITH_US_COPY[language] ?? PARTNER_WITH_US_COPY.ar;
}
