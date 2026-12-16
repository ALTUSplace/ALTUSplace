import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight, HelpCircle } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from "@/lib/seo";
import { RENTAL_TERMS_ARTICLE_PATH } from "./BlogArticleRentalTerms";
import { BOOKING_STEPS_ARTICLE_PATH } from "./BlogArticleBookingSteps";

/**
 * Public FAQ.
 *
 * Every answer here is a behaviour of the shipped product, not a policy we
 * hope to have: the deposit is quoted per car and settled at the agency, the
 * platform does not take the money, a car booking needs an ID and a licence,
 * a signed-in profile must be verified before the booking flow opens, guests
 * can send an inquiry with no documents, the confirmation mode and the
 * cancellation policy are per agency, and a booking gets an `ALT-…` reference
 * plus a message thread. Nothing here quotes a price or a commission.
 */
export const FAQ_PATH = "/faq";

type Qa = { q: string; a: string };

type FaqCopy = {
  title: string;
  description: string;
  heading: string;
  intro: string;
  items: Qa[];
  moreTitle: string;
  termsLabel: string;
  stepsLabel: string;
  searchLabel: string;
};

const COPY: Record<"ar" | "fr" | "en", FaqCopy> = {
  ar: {
    title: "الأسئلة الشائعة على الكراء والحجز",
    description:
      "أجوبة قصيرة على أكثر الأسئلة فالحجز: الضمان، الدفع، الوثائق، الكيلومترات، التأكيد، الإلغاء، والتواصل مع الوكالة.",
    heading: "الأسئلة اللي كيتسولو الزبناء قبل الحجز",
    intro:
      "أجوبة قصيرة، وكل واحدة فيها فين تلقى التفاصيل فالسيت. إلا كان الجواب كيتبدل من وكالة لوكالة، قلنا ليك فين تشوفو فصفحة السيارة.",
    items: [
      {
        q: "شحال الضمان ووقتاش كيرجع؟",
        a: "الضمان كيبان بالدرهم فصفحة كل سيارة قبل ما تحجز، وكيتخلص عند الوكالة ماشي فالمنصة. كيرجع ليك من بعد ما ترجع السيارة بلا ضرر. المدة بالضبط كتبقى بيد الوكالة، سولها عليها.",
      },
      {
        q: "واش خاصني نخلص أونلاين؟",
        a: "لا. المنصة ماكتاخذش الفلوس: الكراء والضمان كيتخلصو مباشرة مع الوكالة عند التسليم. الحجز كيتأكد مع الوكالة، والتفاصيل كتبان فملخص الطلب قبل ما تصيفط.",
      },
      {
        q: "شنو الوثائق المطلوبة؟",
        a: "للسيارة: بطاقة التعريف الوطنية ورخصة السياقة، كترفعهم فمرحلة الحجز. للعقار: بطاقة التعريف. الوثائق كتستعمل غير باش الوكالة تراجع الملف قبل التسليم.",
      },
      {
        q: "واش خاصني حساب باش نحجز؟",
        a: "إلا درت حساب، خاصو يكون متحقق منو قبل ما تحل مسار الحجز. وإلا ما بغيتيش تسجل، تقدر تصيفط طلب معلومات للوكالة بلا وثائق وبلا تسجيل حجز.",
      },
      {
        q: "الكيلومترات محدودة ولا لا؟",
        a: "كيتبدل من سيارة لسيارة: كاين عروض بعدد كيلومترات فالنهار وكاين اللي بلا حد. كيبان فصفحة السيارة، وثمن الكيلومتر الزايد كيتفق عليه مع الوكالة.",
      },
      {
        q: "كيفاش كنعرف واش الحجز تأكد؟",
        a: "كل وكالة كتحدد طريقة التأكيد: فوري — كيتأكد دغيا من بعد ما تصيفط، ولا طلب حجز — الوكالة كتأكد قبل التسليم. من بعد التأكيد كتلقى رقم الحجز (بصيغة ALT-…) والحجز فـ«حجوزاتي».",
      },
      {
        q: "واش نقدر نلغي الحجز؟",
        a: "سياسة الإلغاء كتبان فصفحة كل سيارة: مرنة (مجانا حتى 48 ساعة قبل الاستلام)، معتدلة (حتى 7 أيام)، ولا صارمة (ماكاينش إلغاء من بعد التأكيد).",
      },
      {
        q: "كيفاش نتواصل مع الوكالة؟",
        a: "كل حجز عندو خيط رسائل خاص بيه، كتلقاه من «حجوزاتي». الأسئلة ديال التسليم والتعديلات كتبقى فبلاصة وحدة.",
      },
    ],
    moreTitle: "بغيت التفاصيل؟",
    termsLabel: "دليل الشروط",
    stepsLabel: "خطوات الحجز",
    searchLabel: "شوف السيارات",
  },
  fr: {
    title: "Questions fréquentes sur la location et la réservation",
    description:
      "Des réponses courtes aux questions les plus posées : caution, paiement, documents, kilométrage, confirmation, annulation et contact avec l'agence.",
    heading: "Les questions posées avant de réserver",
    intro:
      "Des réponses courtes, et pour chacune où trouver le détail sur le site. Quand la réponse dépend de l'agence, nous indiquons où la lire sur la page de la voiture.",
    items: [
      {
        q: "Quel est le montant de la caution, et quand revient-elle ?",
        a: "La caution est affichée en dirhams sur la page de chaque voiture avant la réservation, et se règle à l'agence, pas sur la plateforme. Elle est restituée après le retour du véhicule sans dommage. Le délai exact reste celui de l'agence : demandez-le lui.",
      },
      {
        q: "Dois-je payer en ligne ?",
        a: "Non. La plateforme n'encaisse pas l'argent : la location et la caution se règlent directement avec l'agence à la remise. La réservation est confirmée avec l'agence et le récapitulatif s'affiche avant l'envoi.",
      },
      {
        q: "Quels documents faut-il ?",
        a: "Pour une voiture : carte d'identité et permis de conduire, joints à l'étape de réservation. Pour un bien : la carte d'identité. Les documents servent uniquement à l'agence pour vérifier le dossier avant la remise.",
      },
      {
        q: "Faut-il un compte pour réserver ?",
        a: "Si vous avez un compte, il doit être vérifié avant d'ouvrir le parcours de réservation. Sans compte, vous pouvez envoyer une demande d'information à l'agence, sans documents et sans créer de réservation.",
      },
      {
        q: "Le kilométrage est-il limité ?",
        a: "Cela dépend de chaque voiture : certaines offres ont un nombre de kilomètres par jour, d'autres sont illimitées. C'est indiqué sur la page du véhicule, et le prix du kilomètre supplémentaire se convient avec l'agence.",
      },
      {
        q: "Comment savoir si la réservation est confirmée ?",
        a: "Chaque agence choisit : confirmation immédiate — validée dès l'envoi, ou demande de réservation — l'agence confirme avant la remise. Une fois confirmée, vous avez une référence (ALT-…) et la réservation apparaît dans « Mes réservations ».",
      },
      {
        q: "Puis-je annuler ?",
        a: "La politique d'annulation figure sur la page de chaque voiture : souple (gratuite jusqu'à 48 heures avant la prise en charge), modérée (jusqu'à 7 jours) ou stricte (aucune annulation après confirmation).",
      },
      {
        q: "Comment contacter l'agence ?",
        a: "Chaque réservation a son propre fil de messages, accessible depuis « Mes réservations ». Les questions de remise et les modifications restent au même endroit.",
      },
    ],
    moreTitle: "Vous voulez le détail ?",
    termsLabel: "Guide des conditions",
    stepsLabel: "Étapes de réservation",
    searchLabel: "Voir les voitures",
  },
  en: {
    title: "Frequently asked questions about renting and booking",
    description:
      "Short answers to the questions people ask most: deposit, payment, documents, mileage, confirmation, cancellation and how to reach the agency.",
    heading: "The questions people ask before booking",
    intro:
      "Short answers, each one saying where the detail lives on the site. Where the answer depends on the agency, we say where to read it on the car page.",
    items: [
      {
        q: "How much is the deposit, and when does it come back?",
        a: "The deposit is shown in dirhams on each car page before you book, and it is paid at the agency, not on the platform. It comes back after the car is returned with no damage. The exact timing stays with the agency: ask them.",
      },
      {
        q: "Do I pay online?",
        a: "No. The platform does not take the money: the rental and the deposit are settled directly with the agency at handover. The booking is confirmed with the agency, and the summary is shown before you send it.",
      },
      {
        q: "Which documents do I need?",
        a: "For a car: an ID card and a driving licence, attached at the booking step. For a property: the ID card. The documents are used only by the agency to check the file before handover.",
      },
      {
        q: "Do I need an account to book?",
        a: "If you have an account, it has to be verified before the booking flow opens. Without an account you can send a lightweight inquiry to the agency, with no documents and no booking record.",
      },
      {
        q: "Is the mileage limited?",
        a: "It depends on the car: some offers include a number of kilometres per day, others are unlimited. It is stated on the vehicle's page, and the price of extra kilometres is agreed with the agency.",
      },
      {
        q: "How do I know the booking is confirmed?",
        a: "Each agency sets it: instant confirmation — confirmed as soon as you send it, or a request to book — the agency confirms before handover. Once confirmed you get a reference (ALT-…) and the booking appears under My bookings.",
      },
      {
        q: "Can I cancel?",
        a: "The cancellation policy is on each car page: flexible (free up to 48 hours before pickup), moderate (up to 7 days) or strict (no cancellation once confirmed).",
      },
      {
        q: "How do I reach the agency?",
        a: "Every booking has its own message thread, reachable from My bookings. Handover questions and changes stay in one place.",
      },
    ],
    moreTitle: "Want the detail?",
    termsLabel: "Terms guide",
    stepsLabel: "Booking steps",
    searchLabel: "See the cars",
  },
};

export default function FaqPage() {
  const { direction, language } = useLanguage();
  const lang: "ar" | "fr" | "en" =
    language === "fr" || language === "en" ? language : "ar";
  const copy = COPY[lang];

  useSEO({
    title: copy.title,
    description: copy.description,
    path: FAQ_PATH,
    language: lang,
  });

  useEffect(() => {
    const url = `${SITE_URL}${FAQ_PATH}`;
    renderJsonLd("faq-jsonld", {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage: lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      url,
      mainEntity: copy.items.map(item => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    });
  }, [copy, lang]);

  return (
    <div
      className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900"
      dir={direction}
    >
      <div className="container mx-auto max-w-3xl space-y-8">
        <header className="relative overflow-hidden rounded-3xl bg-[#1C1C1E] p-8 text-white shadow-2xl md:p-12">
          <div className="pointer-events-none absolute bottom-0 left-0 h-96 w-96 rounded-full bg-accent-clay-soft blur-3xl" />
          <div className="relative z-10 space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent-clay px-3 py-1 text-xs font-bold uppercase tracking-widest text-[var(--primary-ink)]">
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              FAQ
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
          </div>
        </header>

        <div className="space-y-3">
          {copy.items.map(item => (
            <details
              key={item.q}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <summary className="cursor-pointer list-none text-base font-bold text-ink-primary marker:hidden">
                {item.q}
              </summary>
              <p className="mt-3 text-sm leading-7 text-slate-700">{item.a}</p>
            </details>
          ))}
        </div>

        <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-black md:text-2xl">{copy.moreTitle}</h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/search"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-bold text-slate-950 hover:bg-amber-400"
            >
              {copy.searchLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={RENTAL_TERMS_ARTICLE_PATH}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 font-bold text-ink-primary hover:bg-slate-100"
            >
              {copy.termsLabel}
            </Link>
            <Link
              href={BOOKING_STEPS_ARTICLE_PATH}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 font-bold text-ink-primary hover:bg-slate-100"
            >
              {copy.stepsLabel}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
