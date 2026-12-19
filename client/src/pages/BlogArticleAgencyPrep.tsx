import { useEffect } from "react";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, Info } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";

/**
 * Third article, aimed at the rental agency rather than the renter.
 *
 * Every field named here is one the add-car form actually asks for (see
 * `AddCar.tsx`: model, brand, category, daily price, city, transmission,
 * deposit, excess, mileage policy and km/day, fuel policy, minimum driver age,
 * licence years, cancellation policy, confirmation mode, main photo, legal
 * consent), and every dashboard capability named is one that shipped: blocked
 * dates, iCal sync and per-car stats (#119), the public agency page and rental
 * terms (#118), and the per-booking message thread. No price, no phone number
 * and no commission figure is published.
 */
export const AGENCY_PREP_ARTICLE_PATH = "/blog/preparer-agence-location-altusplace";
export const AGENCY_PREP_ARTICLE_PUBLISHED_AT = "2026-12-16";

type Block = { title: string; body: string; items?: string[] };

type ArticleCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  intro: string;
  blocks: Block[];
  notesTitle: string;
  notes: string[];
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  backLabel: string;
  publishedLabel: string;
};

const COPY: Record<"ar" | "fr" | "en", ArticleCopy> = {
  ar: {
    title: "شنو خاصك تحضر قبل ما تسجل وكالتك فـ ALTUSplace",
    description:
      "لائحة عملية للوكالة: المعلومات ديال الوكالة، وشنو خاصك لكل سيارة (الموديل، الثمن، الضمان، الكيلومترات، الوقود، السن، الإلغاء)، وشنو كتلقى فلوحة الوكالة من بعد التسجيل.",
    kicker: "دليل الوكالات",
    heading: "شنو خاصك تحضر قبل ما تسجل وكالتك",
    intro:
      "التسجيل بوحدو ما كيكفي: اللي كيدير الفرق هو المعلومات اللي كتعمرها لكل سيارة. إلا حضرت هاد اللائحة قبل ما تبدا، التسجيل كياخد دقايق، والعروض ديالك كتكون واضحة للزبون من أول نظرة.",
    blocks: [
      {
        title: "1. معلومات الوكالة",
        body: "الاسم التجاري، المدينة، ووصف قصير للخدمة ديالك. هادشي كيبان فالصفحة العامة ديال الوكالة اللي كيقدر الزبون يشوفها قبل ما يحجز.",
      },
      {
        title: "2. لكل سيارة: المعلومات الأساسية",
        body: "هادي اللي كتكتبها مرة وحدة وكتعاودها لكل سيارة فالمجموعة:",
        items: [
          "اسم الموديل والماركة (مثال: Dacia Logan، Renault)",
          "فئة المركبة (اقتصادية، عائلية، رباعية الدفع…)",
          "الثمن فالنهار بالدرهم",
          "المدينة اللي كتخدم فيها",
          "ناقل الحركة (يدوي ولا أوتوماتيك) ونوع الوقود",
          "صورة رئيسية واضحة للسيارة",
        ],
      },
      {
        title: "3. الشروط ديال كل سيارة",
        body: "هاد البنود هي اللي كتنقص الأسئلة قبل الحجز، وكتحمي الزبون والوكالة بجوج. كلها كتتعمر فبطاقة السيارة:",
        items: [
          "الضمان بالدرهم، والفرانشيز",
          "الكيلومترات: محدودة (وكم فالنهار) ولا بلا حد",
          "سياسة الوقود: عامر فعامر ولا نفس المستوى",
          "السن الأدنى للسائق وأقدمية الرخصة بالسنين",
          "سياسة الإلغاء: مرنة، معتدلة ولا صارمة",
          "طريقة التأكيد: فوري ولا طلب حجز كتأكدوه نتوما",
        ],
      },
      {
        title: "4. شنو كتلقى فلوحة الوكالة",
        body: "من بعد التسجيل، اللوحة كتعطيك أدوات الخدمة اليومية: حجب التواريخ اللي السيارة فيها محجوزة ولا خارج الخدمة، مزامنة التقويم (iCal) باش تمنع الحجز المزدوج، وإحصائيات لكل سيارة (المشاهدات، النقرات، الحجوزات).",
      },
      {
        title: "5. الحجوزات والرسائل",
        body: "كل حجز كيوصلك بطلب ديالو، وكل حجز عندو خيط رسائل خاص بيه مع الزبون — باش الأسئلة ديال التسليم تبقى فبلاصة وحدة، ماشي فواتساب ديال الموظفين.",
      },
    ],
    notesTitle: "جوج نصائح من الداخل",
    notes: [
      "الشروط الواضحة كتنقص الأسئلة: العروض اللي فيها الضمان والكيلومترات مكتوبين كيتوصلو لأسئلة أقل قبل الحجز.",
      "الجواب بسرعة على الطلبات كيبان فالسمعة ديال الوكالة عند الزبون، حتى قبل ما يشوف السيارة.",
    ],
    ctaTitle: "واجد تبدا؟",
    ctaBody: "التسجيل كيتدار من صفحة «كن شريك»، ومن بعد كتزيد السيارات ديالك من لوحة الوكالة.",
    ctaLabel: "سجل وكالتك",
    backLabel: "رجع للمدونة",
    publishedLabel: "نشر فـ",
  },
  fr: {
    title: "Ce qu'il faut préparer avant d'inscrire votre agence sur ALTUSplace",
    description:
      "Une liste pratique pour l'agence : les informations de l'agence, ce qu'il faut pour chaque voiture (modèle, prix, caution, kilométrage, carburant, âge, annulation) et ce que donne le tableau de bord après l'inscription.",
    kicker: "Guide agences",
    heading: "Ce qu'il faut préparer avant d'inscrire votre agence",
    intro:
      "L'inscription seule ne suffit pas : ce qui fait la différence, ce sont les informations saisies pour chaque voiture. Préparez cette liste avant de commencer et l'inscription prend quelques minutes, avec des offres claires dès le premier coup d'œil.",
    blocks: [
      {
        title: "1. Les informations de l'agence",
        body: "Le nom commercial, la ville et une courte description du service. Cela apparaît sur la page publique de l'agence, que le client peut consulter avant de réserver.",
      },
      {
        title: "2. Pour chaque voiture : l'essentiel",
        body: "À saisir une fois, puis à répéter pour chaque véhicule de votre flotte :",
        items: [
          "Le modèle et la marque (par exemple : Dacia Logan, Renault)",
          "La catégorie (économique, familiale, 4x4…)",
          "Le prix par jour en dirhams",
          "La ville où vous opérez",
          "La boîte (manuelle ou automatique) et le carburant",
          "Une photo principale nette du véhicule",
        ],
      },
      {
        title: "3. Les conditions de chaque voiture",
        body: "Ce sont ces lignes qui suppriment les questions avant la réservation, et qui protègent le client comme l'agence. Elles se saisissent sur la fiche du véhicule :",
        items: [
          "La caution en dirhams, et la franchise",
          "Le kilométrage : limité (et combien de km par jour) ou illimité",
          "La politique carburant : plein-plein ou même niveau",
          "L'âge minimum du conducteur et l'ancienneté du permis",
          "La politique d'annulation : souple, modérée ou stricte",
          "Le mode de confirmation : immédiat ou demande à valider par vous",
        ],
      },
      {
        title: "4. Ce que donne le tableau de bord",
        body: "Après l'inscription, le tableau de bord fournit les outils du quotidien : bloquer les dates où la voiture est louée ou hors service, synchroniser le calendrier (iCal) pour éviter la double réservation, et des statistiques par voiture (vues, clics, réservations).",
      },
      {
        title: "5. Réservations et messages",
        body: "Chaque réservation arrive avec sa demande, et chaque réservation a son fil de messages avec le client — les questions de remise restent au même endroit, pas sur le WhatsApp d'un employé.",
      },
    ],
    notesTitle: "Deux conseils",
    notes: [
      "Des conditions explicites réduisent les questions : les offres qui affichent caution et kilométrage reçoivent moins de questions avant réservation.",
      "Répondre vite aux demandes se voit dans la relation client, avant même la remise du véhicule.",
    ],
    ctaTitle: "Prêt à commencer ?",
    ctaBody: "L'inscription se fait depuis la page « Devenir partenaire », puis vous ajoutez vos voitures depuis le tableau de bord.",
    ctaLabel: "Inscrire mon agence",
    backLabel: "Retour au blog",
    publishedLabel: "Publié le",
  },
  en: {
    title: "What to prepare before you register your agency on ALTUSplace",
    description:
      "A practical checklist for the agency: your agency details, what each car needs (model, price, deposit, mileage, fuel, age, cancellation) and what the dashboard gives you after you register.",
    kicker: "Agency guide",
    heading: "What to prepare before you register your agency",
    intro:
      "Registering alone is not enough: what makes the difference is the information you fill in for each car. Prepare this list first and registration takes minutes, with offers a customer understands at a glance.",
    blocks: [
      {
        title: "1. Your agency details",
        body: "Trading name, city and a short description of the service. This is what shows on the public agency page a customer can read before booking.",
      },
      {
        title: "2. For each car: the basics",
        body: "Entered once, then repeated for every vehicle in your fleet:",
        items: [
          "Model and brand (for example Dacia Logan, Renault)",
          "Category (economy, family, 4x4…)",
          "Daily price in dirhams",
          "The city you operate in",
          "Gearbox (manual or automatic) and fuel type",
          "One clear main photo of the car",
        ],
      },
      {
        title: "3. Each car's terms",
        body: "These lines are what remove the questions before booking, and they protect both the customer and the agency. They are filled in on the car's record:",
        items: [
          "Deposit in dirhams, and the excess",
          "Mileage: limited (and how many km per day) or unlimited",
          "Fuel policy: full-to-full or same level",
          "Minimum driver age and how long the licence must have been held",
          "Cancellation policy: flexible, moderate or strict",
          "Confirmation: instant, or a request you approve",
        ],
      },
      {
        title: "4. What the dashboard gives you",
        body: "After registering, the dashboard carries the daily work: block the dates a car is rented or off the road, sync the calendar (iCal) so a car cannot be double-booked, and see stats per car (views, clicks, bookings).",
      },
      {
        title: "5. Bookings and messages",
        body: "Each booking arrives with its request, and each booking has its own message thread with the customer — handover questions stay in one place instead of an employee's WhatsApp.",
      },
    ],
    notesTitle: "Two things from the inside",
    notes: [
      "Explicit terms cut questions: offers that show deposit and mileage get fewer questions before booking.",
      "Answering requests quickly shows in how the customer reads the agency, before they even see the car.",
    ],
    ctaTitle: "Ready to start?",
    ctaBody: "Registration happens on the Become a partner page; you then add your cars from the agency dashboard.",
    ctaLabel: "Register my agency",
    backLabel: "Back to the blog",
    publishedLabel: "Published",
  },
};

export default function BlogArticleAgencyPrepPage() {
  const { direction, language } = useLanguage();
  const lang: "ar" | "fr" | "en" =
    language === "fr" || language === "en" ? language : "ar";
  const copy = COPY[lang];
  // The trail ends with the article's own title.
  useBreadcrumbLabel(copy.title);

  useSEO({
    title: copy.title,
    description: copy.description,
    path: AGENCY_PREP_ARTICLE_PATH,
    language: lang,
    type: "article",
  });

  useEffect(() => {
    const url = `${SITE_URL}${AGENCY_PREP_ARTICLE_PATH}`;
    renderJsonLd("blog-agency-jsonld", {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: copy.heading,
      description: copy.description,
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      datePublished: AGENCY_PREP_ARTICLE_PUBLISHED_AT,
      dateModified: AGENCY_PREP_ARTICLE_PUBLISHED_AT,
      author: {
        "@type": "Organization",
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
    });
    renderJsonLd("blog-agency-breadcrumb-jsonld", {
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
                {copy.publishedLabel} {AGENCY_PREP_ARTICLE_PUBLISHED_AT}
              </p>
            </div>
          </header>

          <div className="space-y-4">
            {copy.blocks.map(block => (
              <section
                key={block.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h2 className="text-lg font-black text-ink-primary">
                  {block.title}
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
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-black text-ink-primary">
              {copy.notesTitle}
            </h2>
            <ul className="mt-4 space-y-3">
              {copy.notes.map(note => (
                <li
                  key={note}
                  className="flex items-start gap-2 text-sm leading-6 text-slate-700"
                >
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent-clay"
                    aria-hidden="true"
                  />
                  <span>{note}</span>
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
                href="/become-partner"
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
              <Link href="/blog/conditions-location-voiture-maroc" className="text-[#1C1C1E] underline">
                {lang === "ar" ? "دليل الشروط" : lang === "fr" ? "Guide des conditions" : "Terms guide"}
              </Link>
              <Link href="/blog/reserver-voiture-en-ligne-maroc" className="text-[#1C1C1E] underline">
                {lang === "ar" ? "دليل الحجز" : lang === "fr" ? "Guide réservation" : "Booking guide"}
              </Link>
            </nav>
          </section>
        </article>
      </div>
    </div>
  );
}
