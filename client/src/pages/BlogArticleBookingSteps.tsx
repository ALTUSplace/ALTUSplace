import { useEffect } from "react";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, Info } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";
import { RENTAL_TERMS_ARTICLE_PATH } from "./BlogArticleRentalTerms";

/**
 * Second article: the booking flow end to end.
 *
 * Everything described here is what the shipped code does — dates and terms on
 * the car page, the documents shown to the agency in person (ID + licence for a
 * car, ID only for a property), the KYC gate that blocks an unverified profile
 * from opening the flow, per-agency instant-vs-request confirmation, the
 * deposit settled at the agency rather than on the platform, the `ALT-<id>`
 * booking reference on the success page, and the per-booking message thread.
 * No price, no phone number and no commission figure is published.
 */
export const BOOKING_STEPS_ARTICLE_PATH = "/blog/reserver-voiture-en-ligne-maroc";
export const BOOKING_STEPS_ARTICLE_PUBLISHED_AT = "2026-12-15";

type Step = { title: string; body: string };

type ArticleCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  intro: string;
  steps: Step[];
  notesTitle: string;
  notes: string[];
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  termsLabel: string;
  backLabel: string;
  publishedLabel: string;
};

const COPY: Record<"ar" | "fr" | "en", ArticleCopy> = {
  ar: {
    title: "كيفاش تحجز سيارة أونلاين فالمغرب: الخطوات من البحث حتى الاستلام",
    description:
      "دليل عملي لخطوات الحجز فـ ALTUSplace: اختيار السيارة والتواريخ، قراية الشروط، رفع الوثائق، التأكيد الفوري ولا طلب الحجز، والضمان اللي كيتخلص عند الوكالة.",
    kicker: "دليل الحجز",
    heading: "كيفاش كتحجز سيارة: الخطوات واحدة بواحدة",
    intro:
      "الحجز أونلاين كيخاف منو الناس حيت ما كيعرفوش شنو غادي يوقع من بعد ما يدقو على الزر. هنا الخطوات بالترتيب، وشنو كيتوقع منك فكل واحدة، وشنو كيوقع من بعد ما تصيفط الطلب.",
    steps: [
      {
        title: "اختار المدينة والتواريخ",
        body: "من صفحة البحث كتختار المدينة ونوع العرض (سيارة ولا عقار) والتواريخ. النتائج كتبين غير العروض اللي كاينة فداك المجال، وكل عرض كيبين الثمن فالنهار وشنو كاين فيه.",
      },
      {
        title: "قرا الشروط فصفحة السيارة",
        body: "قبل ما تحجز، صفحة كل سيارة كتبين الضمان، الفرانشيز، الكيلومترات، الوقود، السن الأدنى، سنوات الرخصة وسياسة الإلغاء. هاد الشروط ديال الوكالة، وماشي ديال المنصة.",
      },
      {
        title: "عمر المعطيات ديال الحجز",
        body: "كتحدد تاريخ الاستلام والإرجاع وكتزيد أي إضافة كتختارها. المجموع كيتحسب قبل ما تصيفط، باش تعرف شحال غادي تخلص بلا مفاجآت.",
      },
      {
        title: "الوثائق فعين المكان",
        body: "قبل تسليم السيارة، يعرض الزبون رخصة السياقة والبطاقة الوطنية أو جواز السفر على الوكالة مباشرة، في عين المكان. المنصة ما كتاخدش هاد الوثائق، ما كتخزنهاش، وما كتطلبش من الزبون يرفع أي صورة ديالها.",
      },
      {
        title: "تأكيد فوري ولا طلب حجز",
        body: "كل وكالة كتحدد: يا إما التأكيد فوري — الحجز كيتأكد دغيا من بعد ما تصيفط، يا إما طلب حجز — الوكالة كتأكد قبل التسليم. الحالتين مكتوبين فصفحة السيارة قبل ما تبدا.",
      },
      {
        title: "الدفع والضمان عند الوكالة",
        body: "المنصة ماكتاخذش الفلوس: الكراء والضمان كيتخلصو مباشرة مع الوكالة عند التسليم، والضمان كيرجع من بعد إرجاع السيارة بلا ضرر.",
      },
      {
        title: "من بعد الحجز",
        body: "كتوصلك صفحة فيها رقم الحجز (بصيغة ALT-…) وملخص الطلب، وكتلقى الحجز فـ«حجوزاتي». التواصل مع الوكالة كيكون فخيط رسائل خاص بكل حجز.",
      },
    ],
    notesTitle: "جوج حوايج خاصك تعرفهم",
    notes: [
      "إلا ما عندكش حساب، تقدر تصيفط طلب معلومات للوكالة بلا وثائق وبلا تسجيل حجز — مفيد إلا بغيت تسول قبل ما تخلص.",
      "الوثائق كتعرضها للوكالة فعين المكان قبل التسليم. المنصة ما كتاخدهاش وما كتخزنهاش، وما كتطلبش منك تصيفط أي صورة.",
    ],
    ctaTitle: "واجد تجرب؟",
    ctaBody: "شوف العروض المتاحة، وقرا الشروط فصفحة كل سيارة قبل ما تحجز.",
    ctaLabel: "شوف السيارات المتاحة",
    termsLabel: "قرا دليل الشروط",
    backLabel: "رجع للمدونة",
    publishedLabel: "نشر فـ",
  },
  fr: {
    title: "Réserver une voiture en ligne au Maroc : les étapes, du choix à la remise",
    description:
      "Guide pratique des étapes de réservation sur ALTUSplace : choisir la voiture et les dates, lire les conditions, envoyer les documents, confirmation immédiate ou demande, et caution réglée à l'agence.",
    kicker: "Guide réservation",
    heading: "Réserver une voiture : les étapes, une par une",
    intro:
      "Réserver en ligne fait hésiter parce qu'on ne sait pas ce qui se passe après le clic. Voici les étapes dans l'ordre, ce qui est attendu de vous à chacune, et ce qui arrive une fois la demande envoyée.",
    steps: [
      {
        title: "Choisir la ville et les dates",
        body: "Depuis la recherche, vous choisissez la ville, le type d'offre (voiture ou bien) et les dates. Les résultats ne montrent que les offres disponibles sur ce créneau, avec le prix par jour et ce qui est inclus.",
      },
      {
        title: "Lire les conditions sur la page de la voiture",
        body: "Avant de réserver, chaque page affiche la caution, la franchise, le kilométrage, le carburant, l'âge minimum, l'ancienneté du permis et la politique d'annulation. Ces conditions sont celles de l'agence, pas celles de la plateforme.",
      },
      {
        title: "Renseigner la réservation",
        body: "Vous fixez la prise en charge et le retour et ajoutez les options choisies. Le total est calculé avant l'envoi, pour savoir ce que vous payez sans surprise.",
      },
      {
        title: "Les documents, en personne",
        body: "Avant la remise du véhicule, le client présente son permis de conduire et sa carte d'identité nationale ou son passeport directement à l'agence, en personne. La plateforme ne reçoit pas ces documents, ne les conserve pas et ne demande aucune image.",
      },
      {
        title: "Confirmation immédiate ou demande",
        body: "Chaque agence choisit : soit confirmation immédiate — la réservation est validée dès l'envoi, soit demande de réservation — l'agence confirme avant la remise. Les deux cas sont indiqués sur la page de la voiture.",
      },
      {
        title: "Paiement et caution à l'agence",
        body: "La plateforme n'encaisse pas l'argent : la location et la caution se règlent directement avec l'agence à la remise, et la caution est restituée après le retour du véhicule sans dommage.",
      },
      {
        title: "Après la réservation",
        body: "Une page affiche la référence (au format ALT-…) et le récapitulatif, et la réservation apparaît dans « Mes réservations ». Les échanges avec l'agence passent par une messagerie propre à chaque réservation.",
      },
    ],
    notesTitle: "Deux choses à savoir",
    notes: [
      "Sans compte, vous pouvez envoyer une simple demande d'information à l'agence, sans documents et sans créer de réservation — utile pour poser une question avant de payer.",
      "Les documents sont présentés à l'agence en personne avant la remise. La plateforme ne les reçoit pas, ne les conserve pas et ne demande aucune image.",
    ],
    ctaTitle: "Prêt à essayer ?",
    ctaBody: "Voyez les offres disponibles et lisez les conditions sur la page de chaque voiture avant de réserver.",
    ctaLabel: "Voir les voitures disponibles",
    termsLabel: "Lire le guide des conditions",
    backLabel: "Retour au blog",
    publishedLabel: "Publié le",
  },
  en: {
    title: "Booking a car online in Morocco: the steps, from search to handover",
    description:
      "A practical walkthrough of booking on ALTUSplace: choosing the car and dates, reading the terms, uploading documents, instant confirmation or a request, and the deposit settled at the agency.",
    kicker: "Booking guide",
    heading: "Booking a car: the steps, one by one",
    intro:
      "People hesitate to book online because they do not know what happens after the button. Here are the steps in order, what is expected of you at each one, and what happens once the request is sent.",
    steps: [
      {
        title: "Pick the city and the dates",
        body: "From search you choose the city, the type of listing (car or property) and the dates. Results show only what is available for that window, with the daily price and what is included.",
      },
      {
        title: "Read the terms on the car page",
        body: "Before booking, each car page shows the deposit, the excess, the mileage, the fuel rule, the minimum age, the licence years and the cancellation policy. Those are the agency's terms, not the platform's.",
      },
      {
        title: "Fill in the booking",
        body: "You set the pickup and return dates and add any options you choose. The total is calculated before you send, so there is no surprise at the end.",
      },
      {
        title: "The documents, in person",
        body: "Before the vehicle is handed over, the customer presents their driving licence and their national identity card or passport directly to the agency, in person. The platform does not receive these documents, does not store them, and asks for no image of them.",
      },
      {
        title: "Instant confirmation or a request",
        body: "Each agency sets this: either instant confirmation — the booking is confirmed as soon as you send it, or request to book — the agency confirms before handover. Both are stated on the car page.",
      },
      {
        title: "Payment and deposit at the agency",
        body: "The platform does not take the money: the rental and the deposit are settled directly with the agency at handover, and the deposit comes back after the car is returned with no damage.",
      },
      {
        title: "After the booking",
        body: "A page shows your reference (ALT-…) and the summary, and the booking appears under My bookings. Messages with the agency go through a thread for that booking.",
      },
    ],
    notesTitle: "Two things to know",
    notes: [
      "Without an account you can send a lightweight inquiry to the agency, with no documents and no booking record — useful for asking a question before you pay.",
      "The documents are shown to the agency in person before handover. The platform does not receive them, does not store them, and asks for no image.",
    ],
    ctaTitle: "Ready to try it?",
    ctaBody: "See the available offers and read the terms on each car page before you book.",
    ctaLabel: "See available cars",
    termsLabel: "Read the terms guide",
    backLabel: "Back to the blog",
    publishedLabel: "Published",
  },
};

export default function BlogArticleBookingStepsPage() {
  const { direction, language } = useLanguage();
  const lang: "ar" | "fr" | "en" =
    language === "fr" || language === "en" ? language : "ar";
  const copy = COPY[lang];
  // The trail ends with the article's own title.
  useBreadcrumbLabel(copy.title);

  useSEO({
    title: copy.title,
    description: copy.description,
    path: BOOKING_STEPS_ARTICLE_PATH,
    language: lang,
    type: "article",
  });

  useEffect(() => {
    const url = `${SITE_URL}${BOOKING_STEPS_ARTICLE_PATH}`;
    renderJsonLd("blog-booking-jsonld", {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: copy.heading,
      description: copy.description,
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      datePublished: BOOKING_STEPS_ARTICLE_PUBLISHED_AT,
      dateModified: BOOKING_STEPS_ARTICLE_PUBLISHED_AT,
      author: {
        "@type": "Organization",
        name: "ALTUSplace",
        url: `${SITE_URL}/`,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
    });
    renderJsonLd("blog-booking-breadcrumb-jsonld", {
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
                {copy.publishedLabel} {BOOKING_STEPS_ARTICLE_PUBLISHED_AT}
              </p>
            </div>
          </header>

          <ol className="space-y-4">
            {copy.steps.map((step, index) => (
              <li
                key={step.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1C1C1E] text-xs font-black text-[var(--brand-panel-ink)]">
                    {index + 1}
                  </span>
                  <div>
                    <h2 className="text-lg font-black text-ink-primary">
                      {step.title}
                    </h2>
                    <p className="mt-2 text-sm leading-7 text-slate-700">
                      {step.body}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>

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
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {copy.termsLabel}
              </Link>
            </div>
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link href="/blog" className="text-[#1C1C1E] underline">
                {copy.backLabel}
              </Link>
              <Link href="/city/casablanca" className="text-[#1C1C1E] underline">
                Casablanca
              </Link>
              <Link
                href="/city/marrakech-car-rental"
                className="text-[#1C1C1E] underline"
              >
                Marrakech
              </Link>
            </nav>
          </section>
        </article>
      </div>
    </div>
  );
}
