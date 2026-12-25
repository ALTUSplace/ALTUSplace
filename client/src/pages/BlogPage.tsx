import { useEffect } from 'react';
import { Link } from 'wouter';
import { ArrowRight, BookOpen, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from '@/lib/seo';
import { blogIndexPath, localizedBlogPath, type BlogLanguage } from '@shared/blogCopy';
import { RENTAL_TERMS_ARTICLE_PATH } from './BlogArticleRentalTerms';
import { BOOKING_STEPS_ARTICLE_PATH } from './BlogArticleBookingSteps';
import { AGENCY_PREP_ARTICLE_PATH } from './BlogArticleAgencyPrep';
import { FOREIGN_LICENCE_ARTICLE_PATH } from './BlogArticleForeignLicence';
import { LONG_TERM_LEASE_ARTICLE_PATH } from "./BlogArticleLongTermLease";
import { NO_DEPOSIT_ARTICLE_PATH } from './BlogArticleNoDeposit';
import { PAYMENT_ARTICLE_PATH } from './BlogArticlePaymentMethod';

/**
 * The articles that get their own block on this page, in order.
 *
 * Each content patch used to append its own card to `ui.cards` and then write a
 * fifth block by hand, hardcoded to `ui.cards[4]` with its own `href`. The day
 * two articles arrived together the blocks pointed at different articles from
 * the cards they printed, and a page whose heading and link disagree is worse
 * than a missing card. The blocks are generated from this list now: adding an
 * article is one entry, and there is nothing to hand-edit and get wrong.
 * `server/blog-featured-blocks.audit.test.ts` fails if a block is written out
 * by hand again.
 */
export const FEATURED_ARTICLES = [
  { path: LONG_TERM_LEASE_ARTICLE_PATH, cardIndex: 4 },
  { path: NO_DEPOSIT_ARTICLE_PATH, cardIndex: 5 },
  { path: PAYMENT_ARTICLE_PATH, cardIndex: 6 },
] as const;

const SEO_BLOG = {
  ar: {
    title: 'مدونة ALTUSplace | دليل كراء السيارات والاستثمار العقاري في المغرب',
    description: 'أدلة وافية حول كراء السيارات في الدار البيضاء ومراكش وأكادير، نصائح القيادة الآمنة، وفرص الاستثمار العقاري في طنجة.',
  },
  fr: {
    title: 'Blog ALTUSplace | Guide location de voitures et immobilier au Maroc',
    description: 'Dossiers complets sur la location de voitures à Casablanca, Marrakech et Agadir, conseils de conduite et opportunités immobilières.',
  },
  en: {
    title: 'ALTUSplace Blog | Car rental & property guide in Morocco',
    description: 'In-depth guides on car rental in Casablanca, Marrakech and Agadir, safe driving tips, and property investment opportunities.',
  },
} as const;


/**
 * Visible copy for the blog index, in the three languages the site publishes.
 *
 * The SEO block above was already trilingual while everything on the page was
 * hardcoded Arabic, so a French or English visitor got an Arabic page with a
 * French <title>. These strings live here for the same reason the SEO ones do:
 * one place per language, so a page cannot ship in one language only.
 */
const BLOG_UI = {
  ar: {
    badge: 'مدونة ALTUSplace',
    h1: 'دلائل كراء السيارات والاستثمار العقاري في المغرب',
    intro: 'هنا كنجمعو المقالات والأدلة: كراء السيارات، الاستثمار العقاري، ونصائح القيادة في المغرب.',
    readArticle: 'قرا المقال',
    cards: [
      { kicker: 'دليل الكراء', title: 'شنو تقرا فشروط الكراء قبل ما تحجز سيارة', body: 'الضمان، الفرانشيز، الكيلومترات، الوقود، السن وسياسة الإلغاء: شنو كيعني كل بند فالعرض، وشنو خاصك تسول عليه قبل ما تخلص.' },
      { kicker: 'دليل الحجز', title: 'كيفاش كتحجز سيارة: الخطوات واحدة بواحدة', body: 'من اختيار المدينة والتواريخ، حتى التأكيد والوثائق اللي كتعرضها للوكالة فعين المكان والضمان: شنو كيتوقع منك فكل خطوة.' },
      { kicker: 'دليل الوكالات', title: 'شنو خاصك تحضر قبل ما تسجل وكالتك', body: 'المعلومات ديال الوكالة، وشنو خاصك لكل سيارة (الثمن، الضمان، الكيلومترات، الوقود، السن، الإلغاء)، وشنو كتلقى فلوحة الوكالة.' },
      { kicker: 'دليل السواقة', title: 'الرخصة الأجنبية وكراء السيارة فالمغرب', body: 'المادة 2 من مدونة السير: الرخصة الأجنبية السارية كتسمح بالسواقة حتى سنة، وشنو كتزيد الوكالة فوق القانون.' },
      { kicker: 'دليل الكراء الطويل', title: 'الكراء الطويل ديال العقار: شنو كيقول القانون 67.12', body: 'العقد المكتوب وشنو خاصو يذكر، الكوسيون ما يفوقش شهرين وكيرجع فشهر، محضر الحالة، والإشعار بجوج شهور.' },
      { kicker: 'دليل الضمانة', title: 'كراء سيارة بلا ضمانة فالمغرب', body: 'شنو كيتم حبسه بالضبط، الفرق بين الضمانة والفرانشيز، امتى كتقدر الوكالة تنقصها ولا تسقطها، وشنو خاص يكون مكتوب قبل ما تسيني.' },      { kicker: 'دليل الأداء', title: 'كراء سيارة بلا كارت ديال الكريدي', body: 'الفرق بين الأداء والضمانة، شنو معنى حبس المبلغ على الكارت، وشنو تسول عليه إلا كان عندك غير كارت ديال الديبي.' },

    ],
    note: 'هنا كنجمعو الأدلة ديالنا. الصفحة كتكبر كل مرة كنزيدو دليل جديد، وما كاينش شي زر كيدق عليه وما كيوقع والو.',
    browse: 'تصفح السيارات والعقارات',
    helpCentre: 'مركز المساعدة',
  },
  fr: {
    badge: 'Blog ALTUSplace',
    h1: 'Guides location de voitures et immobilier au Maroc',
    intro: "Nous rassemblons ici nos articles et nos guides : location de voitures, investissement immobilier et conseils de conduite au Maroc.",
    readArticle: "Lire l'article",
    cards: [
      { kicker: 'Guide de location', title: 'Ce qu’il faut lire dans les conditions avant de réserver une voiture', body: "Dépôt de garantie, franchise, kilométrage, carburant, âge minimum et politique d’annulation : ce que veut dire chaque ligne de l’offre, et ce qu’il faut demander avant de payer." },
      { kicker: 'Guide de réservation', title: 'Réserver une voiture : les étapes, une par une', body: "Du choix de la ville et des dates à la confirmation, aux documents présentés à l’agence en personne et au dépôt de garantie : ce qui est attendu de vous à chaque étape." },
      { kicker: 'Guide des agences', title: 'Ce qu’il faut préparer avant d’inscrire votre agence', body: "Les informations de l’agence, ce qu’il faut pour chaque voiture (prix, garantie, kilométrage, carburant, âge, annulation), et ce que vous trouverez dans l’espace agence." },
      { kicker: 'Guide conduite', title: 'Permis étranger et location de voiture au Maroc', body: "Article 2 du code de la route : un permis étranger en cours de validité permet de conduire un an au plus, et ce que l’agence ajoute." },
      { kicker: 'Guide location longue durée', title: 'Location longue durée : ce que dit la loi 67.12', body: "Le contrat écrit et ses mentions, la caution plafonnée à deux mois et rendue sous un mois, l’état des lieux, le préavis de deux mois." },
      { kicker: 'Guide de la caution', title: 'Location de voiture sans caution au Maroc', body: "Ce qui est immobilisé exactement, la différence entre la caution et la franchise, quand une agence la réduit ou la lève, et ce qui doit être écrit avant de signer." },      { kicker: 'Guide du paiement', title: 'Location de voiture sans carte de crédit', body: "La différence entre payer et laisser une caution, ce qu'est un blocage sur carte, et les questions à poser si vous n'avez qu'une carte de débit." },

    ],
    note: "Nous rassemblons nos guides ici. La page grandit à chaque nouveau guide, et il n’y a aucun bouton qui ne fait rien.",
    browse: 'Parcourir voitures et biens',
    helpCentre: "Centre d'aide",
  },
  en: {
    badge: 'ALTUSplace blog',
    h1: 'Car rental and property guides in Morocco',
    intro: 'We collect our articles and guides here: car rental, property investment, and driving advice in Morocco.',
    readArticle: 'Read the article',
    cards: [
      { kicker: 'Rental guide', title: 'What to read in the rental terms before you book a car', body: 'Deposit, excess, mileage, fuel, minimum age and cancellation policy: what each line of the offer means, and what to ask before you pay.' },
      { kicker: 'Booking guide', title: 'Booking a car: the steps, one at a time', body: 'From choosing the city and the dates to the confirmation, the documents you show the agency in person, and the deposit: what is expected of you at each step.' },
      { kicker: 'Agency guide', title: 'What to prepare before you register your agency', body: 'The agency details, what you need for each car (price, deposit, mileage, fuel, age, cancellation), and what you will find in the agency dashboard.' },
      { kicker: 'Driving guide', title: 'Foreign licence and renting a car in Morocco', body: 'Article 2 of the road code: a valid foreign licence lets you drive for one year at most, and what the agency adds on top.' },
      { kicker: 'Long-term rental guide', title: 'Long-term rental: what law 67.12 says', body: 'The written contract and what it must contain, the deposit capped at two months and returned within one, the inventory, the two-month notice.' },
      { kicker: 'Deposit guide', title: 'Renting a car in Morocco without a deposit', body: 'What is actually held, the difference between a deposit and an excess, when an agency lowers or waives it, and what has to be written before you sign.' },      { kicker: 'Payment guide', title: 'Renting a car without a credit card', body: 'The difference between paying and leaving a deposit, what a card hold is, and what to ask if you only have a debit card.' },

    ],
    note: 'We collect our guides here. The page grows with each new guide, and there is no button that does nothing.',
    browse: 'Browse cars and properties',
    helpCentre: 'Help centre',
  },
} as const;

/**
 * The blog index.
 *
 * It lists only articles that exist as real routes. The first one,
 * `/blog/conditions-location-voiture-maroc`, is a real page and the card below
 * links to it. Nothing not yet written is promised here — the three dead cards
 * this page used to show were removed for exactly that reason, and the JSON-LD
 * stays a `Blog` rather than a list of `BlogPosting` entries until each article
 * has a date and a body.
 */
export default function BlogPage({ locale }: { locale?: BlogLanguage } = {}) {
  const { language } = useLanguage();
  // The route decides the language when it names one (`/fr/blog`), the same way
  // the article pages do. Without a route of its own the index only existed in
  // Arabic: `/fr/blog` and `/en/blog` fell through to the 404 page.
  const lang: BlogLanguage = locale ?? (language && language in SEO_BLOG ? (language as BlogLanguage) : 'ar');
  const ui = BLOG_UI[lang];
  const direction = lang === 'ar' ? 'rtl' : 'ltr';
  const path = blogIndexPath(lang);
  useSEO({ ...SEO_BLOG[lang], path, language: lang });

  useEffect(() => {
    renderJsonLd('blog-jsonld', {
      "@context": "https://schema.org",
      "@type": "Blog",
      "@id": `${SITE_URL}${path}`,
      "name": "ALTUSplace Blog",
      "description": SEO_BLOG[lang].description,
      "inLanguage": lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      "mainEntityOfPage": { "@type": "WebPage", "@id": `${SITE_URL}${path}` },
      "url": `${SITE_URL}${path}`,
    });
  }, [lang, path]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-12 px-4" dir={direction}>
      <div className="container mx-auto max-w-4xl space-y-10">
        <div className="bg-[#1C1C1E] text-white rounded-3xl p-8 md:p-12 shadow-2xl relative overflow-hidden">
          <div className="absolute left-0 bottom-0 w-96 h-96 bg-accent-clay-soft rounded-full blur-3xl pointer-events-none"></div>
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="bg-accent-clay text-[var(--primary-ink)] text-xs font-bold px-3 py-1 rounded-full uppercase tracking-widest inline-block">
              {ui.badge}
            </span>
            <h1
              className="text-3xl md:text-5xl font-black tracking-tight"
              style={{ color: "var(--brand-panel-ink)" }}
            >
              {ui.h1}
            </h1>
            <p className="text-slate-300 text-sm md:text-base leading-relaxed">
              {ui.intro}
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <Link
            href={localizedBlogPath(RENTAL_TERMS_ARTICLE_PATH, lang)}
            className="group block space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              {ui.cards[0].kicker}
            </span>
            <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
              {ui.cards[0].title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              {ui.cards[0].body}
            </p>
            <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
              {ui.readArticle}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <Link
            href={localizedBlogPath(BOOKING_STEPS_ARTICLE_PATH, lang)}
            className="group block space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              {ui.cards[1].kicker}
            </span>
            <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
              {ui.cards[1].title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              {ui.cards[1].body}
            </p>
            <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
              {ui.readArticle}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <Link
            href={localizedBlogPath(AGENCY_PREP_ARTICLE_PATH, lang)}
            className="group block space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              {ui.cards[2].kicker}
            </span>
            <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
              {ui.cards[2].title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              {ui.cards[2].body}
            </p>
            <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
              {ui.readArticle}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <Link
            href={localizedBlogPath(FOREIGN_LICENCE_ARTICLE_PATH, lang)}
            className="group block space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              {ui.cards[3].kicker}
            </span>
            <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
              {ui.cards[3].title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              {ui.cards[3].body}
            </p>
            <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
              {ui.readArticle}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        {FEATURED_ARTICLES.map(({ path, cardIndex }) => {
          const card = ui.cards[cardIndex];
          if (!card) return null;
          return (
            <div key={path} className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
              <Link href={localizedBlogPath(path, lang)} className="group block space-y-3">
                <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
                  {card.kicker}
                </span>
                <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
                  {card.title}
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  {card.body}
                </p>
                <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
                  {ui.readArticle}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </div>
          );
        })}

        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
          <BookOpen className="mx-auto h-8 w-8 text-ink-secondary" aria-hidden="true" />
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
            {ui.note}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link href="/search">
              <Button className="gap-2 font-bold">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {ui.browse}
              </Button>
            </Link>
            <Link href="/help">
              <Button variant="outline" className="font-bold">{ui.helpCentre}</Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
