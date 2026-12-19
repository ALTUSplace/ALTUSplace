import { useEffect } from "react";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, HelpCircle } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";

/**
 * The first real article behind the blog index.
 *
 * Every claim here is one the site can stand behind today: each rental term
 * named below is a field the car page already shows (deposit, excess, mileage
 * policy, fuel policy, minimum age, licence years, cancellation policy, see
 * `CarDetails.tsx`), and the payment sentence matches the checkout's own
 * "deposit paid at the agency" note. No market-wide price is quoted, because
 * the catalogue is still demo inventory and inventing a range would be a
 * fabricated statistic.
 */
export const RENTAL_TERMS_ARTICLE_PATH = "/blog/conditions-location-voiture-maroc";
export const RENTAL_TERMS_ARTICLE_PUBLISHED_AT = "2026-12-13";

type Section = { heading: string; body: string; ask?: string };

type ArticleCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  intro: string;
  sections: Section[];
  checklistTitle: string;
  checklist: string[];
  askLabel: string;
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  backLabel: string;
  publishedLabel: string;
};

const COPY: Record<"ar" | "fr" | "en", ArticleCopy> = {
  ar: {
    title: "شروط كراء السيارة فالمغرب: شنو تقرا قبل ما تحجز",
    description:
      "الضمان، الفرانشيز، الكيلومترات، الوقود، السن وسياسة الإلغاء: شرح بسيط لكل بند فشروط كراء السيارة بالمغرب، وكيفاش تقراه فكل عرض فـ ALTUSplace قبل ما تحجز.",
    kicker: "دليل الكراء",
    heading: "شنو تقرا فشروط الكراء قبل ما تحجز سيارة",
    intro:
      "الثمن فالنهار ماشي هو الثمن الحقيقي ديال الكراء. الضمان، الفرانشيز، الكيلومترات، الوقود، السن، وسياسة الإلغاء كيتبدلو من وكالة لوكالة، وهادشي هو اللي كيحدد شحال غادي تخلص فالأخير. فـ ALTUSplace كل صفحة سيارة كتبين الشروط ديال الوكالة قبل ما تحجز. هنا شنو كيعني كل بند، وشنو خاصك تسول عليه.",
    sections: [
      {
        heading: "الضمان (الكوسيون)",
        body: "مبلغ مسترد كيتخلص عند الوكالة، وكيرجع ليك من بعد ما ترجع السيارة بلا ضرر. المبلغ مكتوب بالدرهم فصفحة السيارة، حتى قبل ما تدخل للحجز.",
        ask: "واش الضمان كيتخلص كاش ولا بالكارت؟ وشحال كيبقى الوقت باش يرجع ليك من بعد الإرجاع؟",
      },
      {
        heading: "الفرانشيز (التحمل)",
        body: "أقصى مبلغ كيبقى على عاتقك فحالة حادث، حتى إلا كان التأمين شامل. كيبان فصفحة السيارة وكيتكتب فالعقد قبل ما تسيني.",
        ask: "واش التأمين كيغطي الزجاج والعجلات؟ وواش كاين تأمين زايد كينقص ليك الفرانشيز؟",
      },
      {
        heading: "الكيلومترات",
        body: "كاين عروض بكيلومترات محدودة (عدد كيلومترات فالنهار) وكاين اللي بلا حد. إلا كنت غادي تدور بزاف، هاد البند وحدو كيبدل الثمن.",
        ask: "شحال كيتكلف الكيلومتر الزايد؟ وواش الحساب كيتراكم على مدة الكراء كاملة؟",
      },
      {
        heading: "الوقود",
        body: "القاعدة المعتادة: كتاخدها عامرة وترجعها عامرة. بعض الوكالات كتطلب نفس المستوى اللي لقيت فيه السيارة، وكاين اللي كيخلص النقص.",
        ask: "واش مستوى الوقود مكتوب فالعقد؟ وواش كاين كارت وقود ديال الوكالة، وشمن محطات كتقبلها؟",
      },
      {
        heading: "السن وسنوات الرخصة",
        body: "كل عرض كيحدد السن الأدنى للسواق وعدد سنوات الرخصة المطلوبة، وكيبانو بجوج فصفحة السيارة.",
        ask: "واش الرخصة الأجنبية مقبولة؟ وواش كاين مبلغ زايد على السواق اللي عندو أقل من 25 عام؟",
      },
      {
        heading: "الإلغاء",
        body: "سياسة الإلغاء كتبين المدة والشروط: مرنة (إلغاء مجاني حتى 48 ساعة قبل الاستلام)، معتدلة (حتى 7 أيام)، ولا صارمة (ماكاينش إلغاء من بعد التأكيد).",
        ask: "واش كاين شي رسم على الإلغاء؟ وإلا تأخرت الطيارة ولا تبدل الموعد، شنو كيوقع؟",
      },
      {
        heading: "الوثائق",
        body: "فمرحلة الحجز كيتطلب منك الموقع بطاقة التعريف الوطنية ورخصة السياقة. إلا كنت أجنبي، سول الوكالة واش جواز السفر كافي قبل ما تكمل.",
      },
      {
        heading: "الدفع",
        body: "الضمان كيتخلص عند الوكالة، ماشي عند المنصة. ALTUSplace كيعرض ليك العرض والشروط، والاتفاق النهائي على التسليم كيكون مع الوكالة.",
      },
    ],
    checklistTitle: "لائحة الأسئلة قبل ما تخلص",
    checklist: [
      "واش الضمان مكتوب بالدرهم وكيرجع كامل؟",
      "واش الكيلومترات محدودة ولا بلا حد، وشحال الكيلومتر الزايد؟",
      "واش الوقود عامر فعامر ولا نفس المستوى؟",
      "واش السن وسنوات الرخصة كافيين فيك؟",
      "واش التأمين شامل، وشحال الفرانشيز؟",
      "واش سياسة الإلغاء واضحة، وواش كاين شي رسم؟",
    ],
    askLabel: "سول قبل ما تحجز",
    ctaTitle: "شوف العروض وقارن الشروط",
    ctaBody: "كل سيارة فـ ALTUSplace كتبين الضمان، الكيلومترات، الوقود، السن وسياسة الإلغاء قبل ما تحجز.",
    ctaLabel: "شوف السيارات المتاحة",
    backLabel: "رجع للمدونة",
    publishedLabel: "نشر فـ",
  },
  fr: {
    title: "Conditions de location d'une voiture au Maroc : ce qu'il faut lire",
    description:
      "Caution, franchise, kilométrage, carburant, âge minimum et politique d'annulation : ce que veut dire chaque ligne d'un contrat de location au Maroc, et où la lire sur ALTUSplace avant de réserver.",
    kicker: "Guide location",
    heading: "Ce qu'il faut lire dans les conditions avant de réserver une voiture",
    intro:
      "Le prix par jour n'est pas le vrai prix de la location. La caution, la franchise, le kilométrage, le carburant, l'âge du conducteur et la politique d'annulation changent d'une agence à l'autre, et c'est ce qui décide de la facture finale. Sur ALTUSplace, chaque page de voiture affiche les conditions de l'agence avant la réservation. Voici ce que veut dire chaque ligne, et les questions à poser.",
    sections: [
      {
        heading: "La caution",
        body: "Un montant remboursable, réglé à l'agence et restitué après le retour du véhicule sans dommage. Le montant est affiché en dirhams sur la page de la voiture, avant même d'entrer dans la réservation.",
        ask: "La caution se règle en espèces ou par carte ? Combien de temps met-elle à revenir après le retour ?",
      },
      {
        heading: "La franchise",
        body: "Le montant maximal qui reste à votre charge en cas de sinistre, même avec une assurance tous risques. Elle figure sur la page de la voiture et dans le contrat avant signature.",
        ask: "L'assurance couvre-t-elle le vitrage et les pneus ? Existe-t-il une extension qui réduit la franchise ?",
      },
      {
        heading: "Le kilométrage",
        body: "Certaines offres sont limitées (un nombre de kilomètres par jour), d'autres sont illimitées. Si vous comptez beaucoup rouler, c'est la ligne qui change le prix.",
        ask: "Combien coûte le kilomètre supplémentaire, et le décompte se fait-il sur toute la durée de la location ?",
      },
      {
        heading: "Le carburant",
        body: "La règle habituelle : le véhicule se prend plein et se rend plein. Certaines agences demandent de rendre le véhicule au même niveau, d'autres facturent le manque.",
        ask: "Le niveau de carburant est-il écrit au contrat ? Y a-t-il une carte carburant de l'agence, et quelles stations l'acceptent ?",
      },
      {
        heading: "Âge et ancienneté du permis",
        body: "Chaque offre indique l'âge minimum du conducteur et le nombre d'années de permis exigé. Les deux apparaissent sur la page de la voiture.",
        ask: "Le permis étranger est-il accepté ? Un supplément s'applique-t-il aux conducteurs de moins de 25 ans ?",
      },
      {
        heading: "L'annulation",
        body: "La politique d'annulation donne le délai et les conditions : souple (annulation gratuite jusqu'à 48 heures avant la prise en charge), modérée (jusqu'à 7 jours) ou stricte (plus d'annulation une fois confirmée).",
        ask: "Y a-t-il des frais d'annulation ? Et si le vol est retardé ou la date change, que se passe-t-il ?",
      },
      {
        heading: "Les documents",
        body: "Au moment de la réservation, le site demande la carte d'identité nationale et le permis de conduire. Si vous êtes étranger, demandez à l'agence si le passeport suffit avant de terminer.",
      },
      {
        heading: "Le paiement",
        body: "La caution se règle à l'agence, pas sur la plateforme. ALTUSplace présente l'offre et ses conditions ; l'accord final à la remise se fait avec l'agence.",
      },
    ],
    checklistTitle: "Les questions à poser avant de payer",
    checklist: [
      "La caution est-elle écrite en dirhams et entièrement remboursable ?",
      "Kilométrage limité ou illimité, et à quel prix le kilomètre en plus ?",
      "Carburant plein-plein ou même niveau ?",
      "L'âge minimum et l'ancienneté du permis me conviennent-ils ?",
      "L'assurance est-elle tous risques, et quelle est la franchise ?",
      "La politique d'annulation est-elle claire, avec ou sans frais ?",
    ],
    askLabel: "À demander avant de réserver",
    ctaTitle: "Voir les offres et comparer les conditions",
    ctaBody: "Chaque voiture sur ALTUSplace affiche la caution, le kilométrage, le carburant, l'âge minimum et l'annulation avant la réservation.",
    ctaLabel: "Voir les voitures disponibles",
    backLabel: "Retour au blog",
    publishedLabel: "Publié le",
  },
  en: {
    title: "Car rental terms in Morocco: what to read before you book",
    description:
      "Deposit, excess, mileage, fuel, minimum age and cancellation policy: what each line of a Moroccan rental agreement means, and where ALTUSplace shows it before you book.",
    kicker: "Rental guide",
    heading: "What to read in the terms before you book a car",
    intro:
      "The daily price is not the real price of a rental. The deposit, the excess, the mileage, the fuel rule, the driver's age and the cancellation policy change from one agency to the next, and they decide the final bill. On ALTUSplace every car page shows the agency's terms before you book. Here is what each line means, and what to ask.",
    sections: [
      {
        heading: "The deposit",
        body: "A refundable amount, paid at the agency and returned after the car comes back with no damage. The amount is shown in dirhams on the car page, before you even start booking.",
        ask: "Is the deposit paid in cash or by card? How long does it take to come back after the return?",
      },
      {
        heading: "The excess",
        body: "The most you pay towards damage in case of an incident, even with full insurance. It appears on the car page and in the contract before you sign.",
        ask: "Does the insurance cover glass and tyres? Is there an extension that lowers the excess?",
      },
      {
        heading: "Mileage",
        body: "Some offers are limited (a number of kilometres per day), others are unlimited. If you plan to drive a lot, this line alone changes the price.",
        ask: "What does an extra kilometre cost, and is the count taken over the whole rental or per day?",
      },
      {
        heading: "Fuel",
        body: "The usual rule: take it full, return it full. Some agencies ask for the same level you found, others charge for the difference.",
        ask: "Is the fuel level written in the contract? Is there an agency fuel card, and which stations accept it?",
      },
      {
        heading: "Age and licence",
        body: "Every offer states the minimum driver age and the number of years the licence must have been held. Both are on the car page.",
        ask: "Is a foreign licence accepted? Is there a young-driver surcharge under 25?",
      },
      {
        heading: "Cancellation",
        body: "The cancellation policy gives the deadline and the terms: flexible (free up to 48 hours before pickup), moderate (up to 7 days) or strict (no cancellation once confirmed).",
        ask: "Is there a cancellation fee? If the flight is delayed or the date changes, what happens?",
      },
      {
        heading: "Documents",
        body: "At booking the site asks for a national ID card and a driving licence. If you are a foreign visitor, ask the agency whether a passport is enough before you finish.",
      },
      {
        heading: "Payment",
        body: "The deposit is paid at the agency, not on the platform. ALTUSplace shows the offer and its terms; the final agreement at handover is with the agency.",
      },
    ],
    checklistTitle: "Questions to ask before you pay",
    checklist: [
      "Is the deposit written in dirhams and fully refundable?",
      "Limited or unlimited mileage, and what does an extra kilometre cost?",
      "Full-to-full fuel, or the same level?",
      "Do the minimum age and licence requirements fit me?",
      "Is the insurance comprehensive, and what is the excess?",
      "Is the cancellation policy clear, with or without a fee?",
    ],
    askLabel: "Ask before you book",
    ctaTitle: "See the offers and compare the terms",
    ctaBody: "Every car on ALTUSplace shows the deposit, mileage, fuel, minimum age and cancellation policy before you book.",
    ctaLabel: "See available cars",
    backLabel: "Back to the blog",
    publishedLabel: "Published",
  },
};

export default function BlogArticleRentalTermsPage() {
  const { direction, language } = useLanguage();
  const lang: "ar" | "fr" | "en" =
    language === "fr" || language === "en" ? language : "ar";
  const copy = COPY[lang];
  // The trail ends with the article's own title.
  useBreadcrumbLabel(copy.title);

  useSEO({
    title: copy.title,
    description: copy.description,
    path: RENTAL_TERMS_ARTICLE_PATH,
    language: lang,
    type: "article",
  });

  useEffect(() => {
    const url = `${SITE_URL}${RENTAL_TERMS_ARTICLE_PATH}`;
    renderJsonLd("blog-article-jsonld", {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: copy.heading,
      description: copy.description,
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      datePublished: RENTAL_TERMS_ARTICLE_PUBLISHED_AT,
      dateModified: RENTAL_TERMS_ARTICLE_PUBLISHED_AT,
      author: {
        "@type": "Organization",
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
    });
    renderJsonLd("blog-article-breadcrumb-jsonld", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "ALTUSplace",
          item: `${SITE_URL}/`,
        },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
        { "@type": "ListItem", position: 3, name: copy.heading, item: url },
      ],
    });
  }, [copy, lang]);

  return (
    <div
      className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900"
      dir={direction}
    >
      <div className="container mx-auto max-w-3xl space-y-8">
        <article className="space-y-8">
          <header className="relative overflow-hidden rounded-3xl bg-[#1C1C1E] p-8 text-white shadow-2xl md:p-12">
            <div className="pointer-events-none absolute bottom-0 left-0 h-96 w-96 rounded-full bg-accent-clay-soft blur-3xl" />
            <div className="relative z-10 space-y-4">
              <span className="inline-block rounded-full bg-accent-clay px-3 py-1 text-xs font-bold uppercase tracking-widest text-[var(--primary-ink)]">
                {copy.kicker}
              </span>
              <h1
                className="text-3xl font-black leading-tight tracking-tight md:text-4xl"
                style={{ color: "var(--brand-panel-ink)" }}
              >
                {copy.heading}
              </h1>
              <p className="text-sm leading-8 text-slate-200 md:text-base">
                {copy.intro}
              </p>
              <p className="text-xs text-slate-300">
                {copy.publishedLabel} {RENTAL_TERMS_ARTICLE_PUBLISHED_AT}
              </p>
            </div>
          </header>

          <div className="space-y-4">
            {copy.sections.map(section => (
              <section
                key={section.heading}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h2 className="text-lg font-black text-ink-primary">
                  {section.heading}
                </h2>
                <p className="mt-3 text-sm leading-7 text-slate-700">
                  {section.body}
                </p>
                {section.ask ? (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-bg-muted p-4 text-xs leading-6 text-ink-secondary">
                    <HelpCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-clay"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-bold text-ink-primary">
                        {copy.askLabel}:
                      </strong>{" "}
                      {section.ask}
                    </span>
                  </p>
                ) : null}
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-black text-ink-primary">
              {copy.checklistTitle}
            </h2>
            <ul className="mt-4 space-y-3">
              {copy.checklist.map(item => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-sm leading-6 text-slate-700"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-xl font-black md:text-2xl">{copy.ctaTitle}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-600">
              {copy.ctaBody}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/search"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-bold text-slate-950 hover:bg-amber-400"
              >
                {copy.ctaLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/blog"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 font-bold text-ink-primary hover:bg-slate-100"
              >
                {copy.backLabel}
              </Link>
            </div>
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link href="/city/casablanca" className="text-[#1C1C1E] underline">
                Casablanca
              </Link>
              <Link
                href="/city/marrakech-car-rental"
                className="text-[#1C1C1E] underline"
              >
                Marrakech
              </Link>
              <Link
                href="/city/mohammed-v-airport-car-rental"
                className="text-[#1C1C1E] underline"
              >
                {lang === "ar" ? "مطار محمد الخامس" : "Aéroport Mohammed V"}
              </Link>
            </nav>
          </section>
        </article>
      </div>
    </div>
  );
}
