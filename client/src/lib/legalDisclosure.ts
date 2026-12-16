import { LEGAL_CONSENT_EVENT } from "@/config/brand";

export const LEGAL_CONSENT_VERSION = "platform-protection-v1";

/**
 * Short-lived marker proving the user actively started a login/consent flow
 * (set by startLogin() right before navigating). The SPA route guard and the
 * server middleware use it to let an IN-FLOW visitor reach /register, /terms
 * or /owner-login, while anonymous direct/hotlink/crawler hits are redirected
 * to the public homepage.
 */
export const AUTH_INTENT_COOKIE = "b2_auth_intent";

export function hasAuthIntent(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((cookie) => cookie.trim().startsWith(`${AUTH_INTENT_COOKIE}=1`));
}

export function persistAuthIntent(): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${AUTH_INTENT_COOKIE}=1; Path=/; Max-Age=600; SameSite=Lax${secure}`;
}

export const legalDisclosure = {
  ar: {
        title: "بنود حماية منصة ALTUSplace",
    summary: "أوافق على قراءة وقبول بنود حماية المنصة قبل إنشاء الحساب أو إتمام أي عملية.",
    sections: [
      {
        title: "طبيعة الخدمة",
        body: "منصة ALTUSplace هي وسيط تقني وإعلاني يربط بين مقدمي الخدمات، مثل شركات كراء السيارات وأصحاب العقارات، وبين المستأجرين. لا تملك المنصة السيارات أو العقارات ولا تديرها، ولا تحل محل الشريك في المعاينة أو التسليم.",
      },
      {
        title: "المسؤولية القانونية",
        body: "يتحمل الشريك مسؤولية دقة الإعلان والحالة الميكانيكية للسيارة والسلامة والنظافة ومطابقة العقار للصور والوصف. لا تتحمل ALTUSplace، في حدود ما يسمح به القانون المغربي ودون المساس بالحقوق الآمرة، مسؤولية العيوب أو الحوادث أو السرقة أو الأضرار التي تقع أثناء الكراء. وتخضع العلاقة النهائية للعقد المكتوب والموقع بين الشريك والزبون عند الاستلام.",
      },
      {
        title: "المبالغ المدفوعة",
        body: "لا تتقاضى ALTUSplace أي مبلغ ولا أي رسوم تأكيد: الثمن والضمان يُدفعان مباشرة إلى الشريك. سياسة الإلغاء الخاصة بكل إعلان معروضة قبل تأكيد الحجز، وتطبقها الوكالة وفق العقد المكتوب والحقوق التي يمنحها القانون للزبون.",
      },
      {
        title: "النزاعات والتعويضات",
        body: "إذا تخلف الشريك عن تقديم الخدمة المتفق عليها رغم أداء الزبون للمبلغ المتفق عليه، تراجع المنصة الحالة عبر مركز النزاعات لتسهيل الحل، ويمكنها تعليق أو حظر حساب الشريك المخالف، دون أن تكون طرفاً في الأداء المالي بين الطرفين.",
      },
    ],
  },
  fr: {
    title: "Clauses de protection de la plateforme ALTUSplace",
    summary: "J'accepte de lire et d'accepter les clauses de protection de la plateforme avant de créer un compte ou d'effectuer une opération.",
    sections: [
      {
        title: "Nature du service",
        body: "ALTUSplace est une plateforme publicitaire et un intermédiaire technologique reliant les prestataires, notamment les agences de location de voitures et les propriétaires immobiliers, aux locataires. La plateforme ne possède ni n'exploite les véhicules ou les biens et ne remplace pas le Partenaire lors de l'inspection ou de la remise.",
      },
      {
        title: "Responsabilité juridique",
        body: "Le Partenaire est responsable de l'exactitude de l'annonce, de l'état mécanique et de la sécurité du véhicule, ainsi que de la propreté et de la conformité du bien aux photos et à la description. Dans les limites permises par le droit marocain et sans préjudice des droits impératifs, ALTUSplace n'est pas responsable des défauts, accidents, vols ou dommages survenus pendant la location. La relation finale est régie par le contrat écrit signé entre le Partenaire et le Client lors de la remise.",
      },
      {
        title: "Sommes payées",
        body: "ALTUSplace n'encaisse aucun montant et aucun frais de confirmation : le prix et la caution sont réglés directement au Partenaire. La politique d'annulation de chaque annonce est affichée avant la confirmation ; le Partenaire l'applique selon le contrat écrit et les droits reconnus au client par la loi.",
      },
      {
        title: "Litiges et remboursements",
        body: "Si le Partenaire ne fournit pas le service convenu malgré le paiement du montant convenu par le Client, la plateforme examine le dossier via le centre des litiges pour faciliter une solution et peut suspendre ou bannir le Partenaire fautif, sans être partie au règlement financier entre les deux.",
      },
    ],
  },
  en: {
    title: "ALTUSplace platform protection terms",
    summary: "I agree to read and accept the platform protection terms before creating an account or completing any transaction.",
    sections: [
      {
        title: "Nature of the service",
        body: "ALTUSplace is an advertising and technology intermediary connecting service providers, including car-rental agencies and property owners, with tenants. The platform does not own or operate the vehicles or properties and does not replace the Partner during inspection or handover.",
      },
      {
        title: "Legal responsibility",
        body: "The Partner is responsible for listing accuracy, the vehicle's mechanical condition and safety, and the property's cleanliness and conformity with its photos and description. To the extent permitted by Moroccan law and without limiting mandatory rights, ALTUSplace is not responsible for defects, accidents, theft, or damage occurring during the rental. The final relationship is governed by the written contract signed by the Partner and Client at handover.",
      },
      {
        title: "Payments",
        body: "ALTUSplace takes no payment and no confirmation fee: the price and the deposit are paid directly to the Partner. Each listing's cancellation policy is shown before the booking is confirmed, and the Partner applies it according to the written contract and the rights the law gives the client.",
      },
      {
        title: "Disputes and refunds",
        body: "If the Partner fails to provide the agreed service despite the Client paying the agreed amount, the platform reviews the case through the dispute center to help reach a solution and may suspend or ban the breaching Partner, without being party to the payment between them.",
      },
    ],
  },
} as const;

export const cancellationRefundPolicy = {
  ar: {
    title: "سياسة الإلغاء والاسترداد",
    summary: "المنصة لا تحصّل أي مبلغ: الثمن والضمان يُدفعان مباشرة إلى الوكالة أو صاحب العقار، وسياسة الإلغاء هي سياسة الشريك المعروضة في كل إعلان قبل الحجز.",
    points: [
      "ALTUSplace مجانية للوكالات: لا عمولة، ولا رسوم تأكيد، ولا اشتراك. لا تستقبل المنصة أي مبلغ من الزبون ولا تحتفظ بأي ضمان.",
      "كل إعلان يعرض سياسة الإلغاء الخاصة بالشريك قبل تأكيد الحجز. طلب الإلغاء أو الاسترداد يوجه إلى الشريك، ويُطبق وفق سياسة الإعلان والعقد المكتوب والحقوق التي يمنحها القانون المغربي للزبون.",
      "إذا تعذر على الشريك تقديم الخدمة المتفق عليها، يمكن للزبون فتح شكاية من مركز الدعم، وتراجع المنصة الحالة ويمكنها تعليق أو حظر حساب الشريك، دون أن تكون طرفاً في الأداء.",
    ],
  },
  fr: {
    title: "Politique d'annulation et de remboursement",
    summary: "La plateforme n'encaisse aucun montant : le prix et la caution se règlent directement à l'agence ou au propriétaire, et la politique d'annulation est celle du partenaire, affichée sur chaque annonce avant la réservation.",
    points: [
      "ALTUSplace est gratuite pour les agences : aucune commission, aucun frais de confirmation, aucun abonnement. La plateforme n'encaisse aucun montant du client et ne détient aucune caution.",
      "Chaque annonce affiche la politique d'annulation du partenaire avant la confirmation. Toute demande d'annulation ou de remboursement est adressée au partenaire, qui l'applique selon la politique de l'annonce, le contrat écrit et les droits reconnus au consommateur par la loi marocaine.",
      "Si le partenaire ne peut pas fournir le service convenu, le client peut ouvrir un litige depuis le centre d'aide ; la plateforme examine le dossier et peut suspendre ou bannir le partenaire, sans être partie au paiement.",
    ],
  },
  en: {
    title: "Cancellation and refund policy",
    summary: "The platform takes no money: the price and the deposit are paid directly to the agency or owner, and the cancellation policy is the partner's, shown on each listing before booking.",
    points: [
      "ALTUSplace is free for agencies: no commission, no confirmation fee, no subscription. The platform takes no payment from the client and holds no deposit.",
      "Each listing shows the partner's cancellation policy before the booking is confirmed. Any cancellation or refund request goes to the partner, who applies it according to the listing's policy, the written contract and the rights Moroccan law gives the consumer.",
      "If the partner cannot provide the agreed service, the client can open a dispute from the help centre; the platform reviews the case and may suspend or ban the partner, without being party to the payment.",
    ],
  },
} as const;

export type LegalLanguage = keyof typeof legalDisclosure;

export function hasLegalConsent() {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((cookie) => cookie.trim().startsWith(`b2_legal_consent=${LEGAL_CONSENT_VERSION}`));
}

export function persistLegalConsent() {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `b2_legal_consent=${LEGAL_CONSENT_VERSION}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  window.dispatchEvent(new CustomEvent(LEGAL_CONSENT_EVENT));
}

export function clearLegalConsent() {
  if (typeof document === "undefined") return;
  document.cookie = "b2_legal_consent=; Path=/; Max-Age=0; SameSite=Lax";
}

export function getLegalDisclosurePlainText(language: LegalLanguage = "ar") {
  const content = legalDisclosure[language];
  return [content.title, ...content.sections.map((section) => `${section.title}: ${section.body}`)].join("\n\n");
}

export function getCancellationRefundPlainText(language: LegalLanguage = "ar") {
  const content = cancellationRefundPolicy[language];
  return [content.title, content.summary, ...content.points].join("\n\n");
}

export function getLegalDisclosureHtml(language: LegalLanguage = "ar") {
  return getLegalDisclosurePlainText(language)
    .split("\n\n")
    .map((paragraph) => `<p>${paragraph}</p>`)
    .join("");
}
