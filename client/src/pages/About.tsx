import { ShieldCheck, Award, Users } from 'lucide-react';

import { useLanguage, type Language } from '@/contexts/LanguageContext';
import { useSEO } from '@/lib/seo';

/**
 * Copy in the three site languages. The kicker used to be `text-amber-400`,
 * which the palette kill-switch maps to the deep navy ramp (#4A6785) — dark
 * blue on this page's near-black panel. It is now the warm accent token, which
 * is legible on the dark surface.
 */
const COPY: Record<Language, {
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

const ICONS = [ShieldCheck, Award, Users];

export default function About() {
  const { language, direction } = useLanguage();
  const copy = COPY[language];

  useSEO({
    title: copy.seoTitle,
    description: copy.seoDescription,
    path: '/about',
    language,
  });

  return (
    <div dir={direction} className="min-h-screen bg-slate-900 dark:bg-[#1C1C1E] text-slate-100 dark:text-[#F1F1F3] py-16">
      <div className="container mx-auto px-4 max-w-4xl space-y-12">
        <div className="text-center space-y-3">
          <span className="text-xs font-bold text-accent-warm uppercase tracking-widest">{copy.kicker}</span>
          <h1 className="text-4xl font-extrabold text-white">{copy.heading}</h1>
          <p className="text-[#98989E] max-w-2xl mx-auto text-base">{copy.intro}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {copy.cards.map((card, index) => {
            const Icon = ICONS[index] ?? ShieldCheck;
            return (
              <div key={card.title} className="bg-slate-950 dark:bg-[#111113] border border-slate-800 dark:border-[#2C2C2E] p-8 rounded-3xl space-y-3 shadow-xl">
                <Icon className="w-10 h-10 text-accent-warm mb-2" aria-hidden="true" />
                <h2 className="text-xl font-bold text-white">{card.title}</h2>
                <p className="text-[#98989E] text-sm leading-relaxed">{card.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
