/**
 * The About page's words, in the three site languages.
 *
 * Moved out of `client/src/pages/About.tsx` so the two prerenderers can write the
 * same words a browser reads: /about was the last page that answered a crawler
 * with a title and an empty root.
 */
export type AboutLanguage = "ar" | "fr" | "en";

export const ABOUT_COPY: Record<AboutLanguage, {
  seoTitle: string;
  seoDescription: string;
  kicker: string;
  heading: string;
  intro: string;
  cards: { title: string; body: string }[];
}> = {
  ar: {
    seoTitle: 'من نحن',
    seoDescription: 'ALTUSplace منصة مغربية للوساطة بين وكالات كراء السيارات وأصحاب العقارات والزبناء، بأسعار واضحة وتواصل مباشر مع الشريك.',
    kicker: 'منصة ALTUSplace',
    heading: 'نربط بين وكالات الكراء والزبناء في المغرب',
    intro: 'ALTUSplace منصة إعلانية وتقنية: تنشر عروض وكالات كراء السيارات وأصحاب العقارات، وتوصل إليهم طلبات الحجز. المنصة لا تملك السيارات ولا العقارات، والدفع يتم مباشرة مع الشريك.',
    cards: [
      { title: 'عروض من شركاء', body: 'كل عرض منشور من وكالة أو مالك. الإعلانات التي تأتي من بيانات تجريبية معلَّمة بوضوح، والوكالة التي أكملت التحقق تحمل شارة التحقق.' },
      { title: 'أسعار واضحة', body: 'السعر المعروض هو سعر الشريك، وسياسة الإلغاء مذكورة في كل إعلان قبل تأكيد الحجز.' },
      { title: 'دعم بالبريد الإلكتروني', body: 'التواصل الرسمي هو البريد الإلكتروني المذكور في أسفل كل صفحة، ونجيب في آجال معقولة.' },
    ],
  },
  fr: {
    seoTitle: 'À propos',
    seoDescription: 'ALTUSplace est une plateforme marocaine d’intermédiation entre agences de location, propriétaires et clients, avec des prix clairs et un contact direct avec le partenaire.',
    kicker: 'La plateforme ALTUSplace',
    heading: 'Nous relions les agences de location et les clients au Maroc',
    intro: 'ALTUSplace est une plateforme publicitaire et technique : elle publie les offres des agences de location et des propriétaires, et leur transmet les demandes de réservation. Elle ne possède ni les véhicules ni les biens, et le paiement se fait directement avec le partenaire.',
    cards: [
      { title: 'Des offres de partenaires', body: 'Chaque annonce est publiée par une agence ou un propriétaire. Les annonces issues de données de démonstration sont signalées, et l’agence qui a terminé sa vérification porte le badge correspondant.' },
      { title: 'Des prix clairs', body: 'Le prix affiché est celui du partenaire, et la politique d’annulation figure sur chaque annonce avant la confirmation.' },
      { title: 'Un support par e-mail', body: 'Le canal officiel est l’adresse e-mail indiquée en bas de chaque page ; nous répondons dans des délais raisonnables.' },
    ],
  },
  en: {
    seoTitle: 'About',
    seoDescription: 'ALTUSplace is a Moroccan platform connecting rental agencies and property owners with customers, with clear prices and direct contact with the partner.',
    kicker: 'The ALTUSplace platform',
    heading: 'We connect rental agencies and customers in Morocco',
    intro: 'ALTUSplace is an advertising and technology platform: it publishes offers from rental agencies and property owners and passes booking requests on to them. It owns neither the cars nor the properties, and payment is settled directly with the partner.',
    cards: [
      { title: 'Offers from partners', body: 'Every listing is published by an agency or an owner. Listings built from demo data are labelled, and an agency that completed verification carries the verification badge.' },
      { title: 'Clear prices', body: 'The price shown is the partner’s, and the cancellation policy appears on every listing before the booking is confirmed.' },
      { title: 'Support by e-mail', body: 'The official channel is the e-mail address at the bottom of every page, and we answer within a reasonable time.' },
    ],
  },
};


export function aboutCopy(language: AboutLanguage = "ar") {
  return ABOUT_COPY[language] ?? ABOUT_COPY.ar;
}
