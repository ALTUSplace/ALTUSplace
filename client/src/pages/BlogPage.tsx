import { useEffect } from 'react';
import { Link } from 'wouter';
import { ArrowRight, BookOpen, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from '@/lib/seo';
import { RENTAL_TERMS_ARTICLE_PATH } from './BlogArticleRentalTerms';
import { BOOKING_STEPS_ARTICLE_PATH } from './BlogArticleBookingSteps';
import { AGENCY_PREP_ARTICLE_PATH } from './BlogArticleAgencyPrep';
import { FOREIGN_LICENCE_ARTICLE_PATH } from './BlogArticleForeignLicence';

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
 * The blog index.
 *
 * It lists only articles that exist as real routes. The first one,
 * `/blog/conditions-location-voiture-maroc`, is a real page and the card below
 * links to it. Nothing not yet written is promised here — the three dead cards
 * this page used to show were removed for exactly that reason, and the JSON-LD
 * stays a `Blog` rather than a list of `BlogPosting` entries until each article
 * has a date and a body.
 */
export default function BlogPage() {
  const { direction, language } = useLanguage();
  const lang = language && language in SEO_BLOG ? language : 'ar';
  useSEO({ ...SEO_BLOG[lang], path: '/blog', language: lang });

  useEffect(() => {
    renderJsonLd('blog-jsonld', {
      "@context": "https://schema.org",
      "@type": "Blog",
      "@id": `${SITE_URL}/blog`,
      "name": "ALTUSplace Blog",
      "description": SEO_BLOG[lang].description,
      "inLanguage": lang === "ar" ? "ar-MA" : lang === "fr" ? "fr" : "en",
      "mainEntityOfPage": { "@type": "WebPage", "@id": `${SITE_URL}/blog` },
      "url": `${SITE_URL}/blog`,
    });
  }, [lang]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-12 px-4" dir={direction}>
      <div className="container mx-auto max-w-4xl space-y-10">
        <div className="bg-[#1C1C1E] text-white rounded-3xl p-8 md:p-12 shadow-2xl relative overflow-hidden">
          <div className="absolute left-0 bottom-0 w-96 h-96 bg-accent-clay-soft rounded-full blur-3xl pointer-events-none"></div>
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="bg-accent-clay text-[var(--primary-ink)] text-xs font-bold px-3 py-1 rounded-full uppercase tracking-widest inline-block">
              مدونة ALTUSplace
            </span>
            <h1
              className="text-3xl md:text-5xl font-black tracking-tight"
              style={{ color: "var(--brand-panel-ink)" }}
            >
              دلائل كراء السيارات والاستثمار العقاري في المغرب
            </h1>
            <p className="text-slate-300 text-sm md:text-base leading-relaxed">
              هنا غادي ننشرو المقالات والأدلة: كراء السيارات، الاستثمار العقاري، ونصائح القيادة في المغرب.
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <Link
            href={RENTAL_TERMS_ARTICLE_PATH}
            className="group block space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              دليل الكراء
            </span>
            <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
              شنو تقرا فشروط الكراء قبل ما تحجز سيارة
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              الضمان، الفرانشيز، الكيلومترات، الوقود، السن وسياسة الإلغاء: شنو كيعني كل بند فالعرض، وشنو خاصك تسول عليه قبل ما تخلص.
            </p>
            <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
              قرا المقال
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <Link
            href={BOOKING_STEPS_ARTICLE_PATH}
            className="group block space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              دليل الحجز
            </span>
            <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
              كيفاش كتحجز سيارة: الخطوات واحدة بواحدة
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              من اختيار المدينة والتواريخ، حتى رفع الوثائق والتأكيد والضمان عند الوكالة: شنو كيتوقع منك فكل خطوة.
            </p>
            <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
              قرا المقال
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <Link
            href={AGENCY_PREP_ARTICLE_PATH}
            className="group block space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              دليل الوكالات
            </span>
            <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
              شنو خاصك تحضر قبل ما تسجل وكالتك
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              المعلومات ديال الوكالة، وشنو خاصك لكل سيارة (الثمن، الضمان، الكيلومترات، الوقود، السن، الإلغاء)، وشنو كتلقى فلوحة الوكالة.
            </p>
            <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
              قرا المقال
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <Link
            href={FOREIGN_LICENCE_ARTICLE_PATH}
            className="group block space-y-3"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              دليل السواقة
            </span>
            <h2 className="text-xl font-black leading-snug group-hover:text-accent-clay md:text-2xl">
              الرخصة الأجنبية وكراء السيارة فالمغرب
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              شنو كتقول المادة 2 من مدونة السير، ومن بعد عام شنو كيوقع، وشنو كتزيد الوكالة فوق القانون قبل ما تحجز.
            </p>
            <span className="inline-flex items-center gap-2 font-bold text-ink-primary">
              قرا المقال
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
          <BookOpen className="mx-auto h-8 w-8 text-ink-secondary" aria-hidden="true" />
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
            مقال جديد كل أسبوع على كراء السيارات والعقارات فالمغرب. هاد الصفحة كتكبر بواحد، وماشي غادي تلقى زر كيدق عليه وما كيوقع والو.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link href="/search">
              <Button className="gap-2 font-bold">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                تصفح السيارات والعقارات
              </Button>
            </Link>
            <Link href="/help">
              <Button variant="outline" className="font-bold">مركز المساعدة</Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
