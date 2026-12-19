import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight, AlertTriangle, ExternalLink } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";
import { RENTAL_TERMS_ARTICLE_PATH } from "./BlogArticleRentalTerms";

/**
 * Fourth article: driving and renting in Morocco on a foreign licence.
 *
 * The legal part is quoted from the text of Article 2 of law 52.05 (code de la
 * route, consolidated 11 August 2016) as published by madda.ma, which links the
 * official PDF on adala.justice.gov.ma:
 *   - Moroccans living abroad may drive on a valid foreign licence for at most
 *     one year from their residence in Morocco;
 *   - foreign drivers may drive on a valid foreign licence for at most one year
 *     from their temporary residence in Morocco;
 *   - article 3: after that period they must sit the Moroccan licence exams;
 *   - article 4: international driving permits are issued under the
 *     international road traffic convention.
 * Nothing beyond that text is asserted as law; what the agency adds (minimum
 * age, licence years, documents) is described as agency terms, and the page
 * says it is information, not legal advice.
 */
export const FOREIGN_LICENCE_ARTICLE_PATH = "/blog/permis-etranger-location-voiture-maroc";
export const FOREIGN_LICENCE_ARTICLE_PUBLISHED_AT = "2026-12-17";

type Block = { heading: string; body: string; items?: string[] };

type ArticleCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  intro: string;
  blocks: Block[];
  disclaimer: string;
  sourcesTitle: string;
  sources: { label: string; href: string }[];
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  termsLabel: string;
  backLabel: string;
  publishedLabel: string;
};

const LAW_URL = "https://madda.ma/ar/loi-52-05/2";
const OFFICIAL_PDF_URL =
  "https://adala.justice.gov.ma/api/uploads/2024/02/07/%D9%85%D8%AF%D9%88%D9%86%D8%A9%20%D8%A7%D9%84%D8%B3%D9%8A%D8%B1%20%D8%B9%D9%84%D9%89%20%D8%A7%D9%84%D8%B7%D8%B1%D9%82_compressed%20%281%29-1707298759783.pdf";

const COPY: Record<"ar" | "fr" | "en", ArticleCopy> = {
  ar: {
    title: "الرخصة الأجنبية وكراء السيارة فالمغرب: شنو كيقول القانون",
    description:
      "المادة 2 من مدونة السير (القانون 52.05): الرخصة الوطنية الأجنبية السارية كتسمح بالسواقة فالمغرب حتى سنة، وشروطها للمغاربة القاطنين بالخارج وللسواق الأجانب، وشنو كتزيد الوكالة من عندها.",
    kicker: "دليل السواقة",
    heading: "الرخصة الأجنبية وكراء السيارة فالمغرب",
    intro:
      "سؤال كيتسولو السواح والمغاربة القاطنين بالخارج قبل ما يحجزو: واش الرخصة ديالي كافية؟ الجواب كاين فمدونة السير، وهاد الصفحة كتنقل ليك النص وشنو كتزيد الوكالة فوقو.",
    blocks: [
      {
        heading: "شنو كتقول المادة 2 من مدونة السير",
        body: "القانون رقم 52.05 (مدونة السير على الطرق) كيعطي استثناء من القاعدة العامة: الرخصة الأجنبية السارية كتسمح بالسواقة فالمغرب، ولكن بمدة محددة:",
        items: [
          "المغاربة القاطنين بالخارج: حتى سنة واحدة كحد أقصى ابتداء من إقامتهم بالمغرب، برخصة مسلمة بالخارج وسارية الصلاحية.",
          "السواق من جنسية أجنبية: برخصة مسلمة بالخارج وسارية الصلاحية، ولكن فقط حتى سنة من تاريخ إقامتهم المؤقتة بالمغرب كما هي محددة فالنصوص ديال الدخول والإقامة.",
        ],
      },
      {
        heading: "من بعد هاد المدة",
        body: "المادة 3 كتبين بلي السواق اللي عندهم رخصة مسلمة بالخارج، من بعد ما تنتهي المدة اللي فالمادة 2، خاصهم يتقدمو لامتحانات الحصول على رخصة السياقة المغربية. يعني المدة ماشي غير شكل: هي حد كيتحسب من الإقامة.",
      },
      {
        heading: "الرخصة الدولية ديال السواقة",
        body: "المادة 4 كتشير للرخصة الدولية اللي كتتسلم وفق الاتفاقية الدولية للسير على الطرق. هي وثيقة أخرى، ماشي بديل للرخصة الوطنية. إلا كانت الوكالة كتطلبها ولا كتطلب ترجمة، هادشي كيبان فالشروط ديالها — سول قبل ما تحجز.",
      },
      {
        heading: "شنو كتزيد الوكالة فوق القانون",
        body: "القانون كيحط الحد العام، والوكالة كتحط شروطها: السن الأدنى للسواق، عدد سنوات الرخصة، والوثائق اللي كتطلب. هاد الشروط كتبان فصفحة كل سيارة قبل ما تحجز:",
        items: [
          "السن الأدنى للسائق وأقدمية الرخصة بالسنين — مكتوبين فصفحة السيارة.",
          "الوثائق فمرحلة الحجز: بطاقة التعريف الوطنية ولا جواز السفر، ورخصة السياقة.",
          "إلا كانت الرخصة ديالك ماشي بالحروف اللاتينية، سول الوكالة واش كتطلب ترجمة ولا رخصة دولية.",
        ],
      },
      {
        heading: "قبل ما تحجز: أربع نقط",
        body: "باش ما تتفاجأش فالتسليم، تأكد من هادشي قبل ما تصيفط الطلب: الرخصة سارية الصلاحية، والصنف ديالها كيغطي السيارة، والسن ديالك كيدخل فالشرط، والمدة ديال الإقامة ديالك مازال ما فاتتش السنة إلا كنت كتسوق برخصة أجنبية.",
      },
    ],
    disclaimer:
      "هادشي معلومات عامة على النص القانوني، ماشي استشارة قانونية. النص الرسمي هو المرجع، وإلا كانت الحالة ديالك خاصة (إقامة، تحويل رخصة، صنف خاص) سول السلطة المختصة.",
    sourcesTitle: "المصادر",
    sources: [
      { label: "مادة 2 من القانون 52.05 (نص محين، 11 غشت 2016)", href: LAW_URL },
      { label: "مدونة السير على الطرق — النسخة الرسمية (PDF)", href: OFFICIAL_PDF_URL },
    ],
    ctaTitle: "شوف السيارات المتاحة",
    ctaBody: "كل صفحة سيارة كتبين السن الأدنى، أقدمية الرخصة، والوثائق المطلوبة قبل ما تحجز.",
    ctaLabel: "شوف السيارات",
    termsLabel: "دليل شروط الكراء",
    backLabel: "رجع للمدونة",
    publishedLabel: "نشر فـ",
  },
  fr: {
    title: "Permis étranger et location de voiture au Maroc : ce que dit la loi",
    description:
      "Article 2 du code de la route (loi 52.05) : un permis national étranger en cours de validité permet de conduire au Maroc pendant un an au plus, pour les Marocains résidant à l'étranger comme pour les conducteurs étrangers, et ce que l'agence ajoute.",
    kicker: "Guide conduite",
    heading: "Permis étranger et location de voiture au Maroc",
    intro:
      "C'est la question que posent les visiteurs et les Marocains résidant à l'étranger avant de réserver : mon permis suffit-il ? La réponse est dans le code de la route ; cette page cite le texte et dit ce que l'agence ajoute par-dessus.",
    blocks: [
      {
        heading: "Ce que dit l'article 2 du code de la route",
        body: "La loi 52.05 (code de la route) prévoit une exception à la règle générale : un permis étranger en cours de validité permet de conduire au Maroc, mais pour une durée limitée :",
        items: [
          "Marocains résidant à l'étranger : un an au maximum à compter de leur résidence au Maroc, avec un permis délivré à l'étranger et en cours de validité.",
          "Conducteurs de nationalité étrangère : avec un permis délivré à l'étranger et en cours de validité, mais seulement pendant un an à compter de leur résidence temporaire au Maroc, telle que définie par les textes sur l'entrée et le séjour des étrangers.",
        ],
      },
      {
        heading: "Après ce délai",
        body: "L'article 3 prévoit que les conducteurs titulaires d'un permis délivré à l'étranger doivent, une fois la durée de l'article 2 écoulée, se présenter aux examens du permis marocain. La durée n'est donc pas une formalité : elle se compte à partir de la résidence.",
      },
      {
        heading: "Le permis international",
        body: "L'article 4 vise le permis international délivré conformément à la convention internationale sur la circulation routière. C'est un document distinct, pas un remplacement du permis national. Si l'agence l'exige, ou exige une traduction, cela figure dans ses conditions : demandez avant de réserver.",
      },
      {
        heading: "Ce que l'agence ajoute",
        body: "La loi fixe le cadre général ; l'agence fixe ses conditions : âge minimum du conducteur, ancienneté du permis, documents demandés. Ces conditions figurent sur la page de chaque voiture avant la réservation :",
        items: [
          "L'âge minimum et l'ancienneté du permis sont indiqués sur la page du véhicule.",
          "Les documents à l'étape de réservation : carte d'identité ou passeport, et permis de conduire.",
          "Si votre permis n'est pas en caractères latins, demandez à l'agence si elle exige une traduction ou un permis international.",
        ],
      },
      {
        heading: "Avant de réserver : quatre points",
        body: "Pour éviter la mauvaise surprise à la remise : vérifiez que le permis est en cours de validité, que sa catégorie couvre le véhicule, que votre âge respecte la condition, et que votre séjour n'a pas dépassé l'année si vous conduisez avec un permis étranger.",
      },
    ],
    disclaimer:
      "Ceci est une information générale sur le texte de loi, pas un conseil juridique. Le texte officiel fait foi ; pour une situation particulière (séjour, échange de permis, catégorie spécifique), adressez-vous à l'autorité compétente.",
    sourcesTitle: "Sources",
    sources: [
      { label: "Article 2 de la loi 52.05 (texte consolidé, 11 août 2016)", href: LAW_URL },
      { label: "Code de la route — version officielle (PDF)", href: OFFICIAL_PDF_URL },
    ],
    ctaTitle: "Voir les voitures disponibles",
    ctaBody: "Chaque page de voiture indique l'âge minimum, l'ancienneté du permis et les documents demandés avant la réservation.",
    ctaLabel: "Voir les voitures",
    termsLabel: "Guide des conditions",
    backLabel: "Retour au blog",
    publishedLabel: "Publié le",
  },
  en: {
    title: "Driving on a foreign licence and renting a car in Morocco",
    description:
      "Article 2 of the Moroccan road code (law 52.05): a valid foreign national licence allows driving in Morocco for up to one year, for Moroccans living abroad and for foreign drivers, plus what the agency adds on top.",
    kicker: "Driving guide",
    heading: "Foreign licence and renting a car in Morocco",
    intro:
      "It is the question visitors and Moroccans living abroad ask before booking: is my licence enough? The answer is in the road code; this page quotes the text and says what the agency adds on top of it.",
    blocks: [
      {
        heading: "What article 2 of the road code says",
        body: "Law 52.05 (road code) makes an exception to the general rule: a valid foreign licence allows you to drive in Morocco, but for a limited period:",
        items: [
          "Moroccans living abroad: up to one year from their residence in Morocco, with a licence issued abroad and valid.",
          "Drivers of foreign nationality: with a licence issued abroad and valid, but only for one year from their temporary residence in Morocco as defined by the rules on entry and stay of foreigners.",
        ],
      },
      {
        heading: "After that period",
        body: "Article 3 provides that drivers holding a licence issued abroad must, once the period in article 2 has run, sit the Moroccan licence exams. The period is not a formality: it runs from residence.",
      },
      {
        heading: "The international permit",
        body: "Article 4 refers to the international driving permit issued under the international convention on road traffic. It is a separate document, not a replacement for the national licence. If the agency requires it, or requires a translation, that is in its conditions: ask before booking.",
      },
      {
        heading: "What the agency adds",
        body: "The law sets the general frame; the agency sets its conditions: minimum driver age, how long the licence must have been held, and which documents it wants. Those are on each car page before you book:",
        items: [
          "Minimum age and licence years are stated on the vehicle's page.",
          "Documents at the booking step: ID card or passport, and driving licence.",
          "If your licence is not in Latin characters, ask the agency whether it needs a translation or an international permit.",
        ],
      },
      {
        heading: "Before you book: four checks",
        body: "To avoid a surprise at handover: the licence is valid, its category covers the car, your age meets the condition, and your stay has not passed the one-year mark if you are driving on a foreign licence.",
      },
    ],
    disclaimer:
      "This is general information about the legal text, not legal advice. The official text governs; for a particular situation (residence, exchanging a licence, a specific category) ask the competent authority.",
    sourcesTitle: "Sources",
    sources: [
      { label: "Article 2 of law 52.05 (consolidated text, 11 August 2016)", href: LAW_URL },
      { label: "Road code — official version (PDF)", href: OFFICIAL_PDF_URL },
    ],
    ctaTitle: "See the available cars",
    ctaBody: "Every car page states the minimum age, the licence years and the documents required before you book.",
    ctaLabel: "See the cars",
    termsLabel: "Terms guide",
    backLabel: "Back to the blog",
    publishedLabel: "Published",
  },
};

export default function BlogArticleForeignLicencePage() {
  const { direction, language } = useLanguage();
  const lang: "ar" | "fr" | "en" =
    language === "fr" || language === "en" ? language : "ar";
  const copy = COPY[lang];

  useSEO({
    title: copy.title,
    description: copy.description,
    path: FOREIGN_LICENCE_ARTICLE_PATH,
    language: lang,
    type: "article",
  });

  useEffect(() => {
    const url = `${SITE_URL}${FOREIGN_LICENCE_ARTICLE_PATH}`;
    renderJsonLd("blog-licence-jsonld", {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: copy.heading,
      description: copy.description,
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      datePublished: FOREIGN_LICENCE_ARTICLE_PUBLISHED_AT,
      dateModified: FOREIGN_LICENCE_ARTICLE_PUBLISHED_AT,
      author: {
        "@type": "Organization",
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
    });
    renderJsonLd("blog-licence-breadcrumb-jsonld", {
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
                {copy.publishedLabel} {FOREIGN_LICENCE_ARTICLE_PUBLISHED_AT}
              </p>
            </div>
          </header>

          <div className="space-y-4">
            {copy.blocks.map(block => (
              <section
                key={block.heading}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h2 className="text-lg font-black text-ink-primary">
                  {block.heading}
                </h2>
                <p className="mt-3 text-sm leading-7 text-slate-700">
                  {block.body}
                </p>
                {block.items ? (
                  <ul className="mt-4 space-y-2">
                    {block.items.map(item => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-sm leading-6 text-slate-700"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-clay"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <p className="flex items-start gap-2 text-xs leading-6 text-slate-700">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <span>{copy.disclaimer}</span>
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-black text-ink-primary">
              {copy.sourcesTitle}
            </h2>
            <ul className="mt-3 space-y-2">
              {copy.sources.map(source => (
                <li key={source.href} className="text-sm leading-6">
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 text-[#1C1C1E] underline"
                  >
                    {source.label}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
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
                href={RENTAL_TERMS_ARTICLE_PATH}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 font-bold text-ink-primary hover:bg-slate-100"
              >
                {copy.termsLabel}
              </Link>
            </div>
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link href="/blog" className="text-[#1C1C1E] underline">
                {copy.backLabel}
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
