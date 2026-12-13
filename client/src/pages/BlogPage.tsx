import { useEffect } from 'react';
import { Link } from 'wouter';
import { BookOpen, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from "@/contexts/LanguageContext";
import { renderJsonLd, useSEO, SITE_URL } from '@/lib/seo';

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
 * The three article cards this page used to show had no article behind them:
 * there is no `/blog/:slug` route and no article body anywhere in the
 * repository, so «قراءة المقال» was a button that did nothing and the page
 * promised posts that do not exist. Until the first articles are written and
 * routed, the index says so plainly instead of shipping dead controls.
 *
 * The `blogPost` entries were dropped from the JSON-LD for the same reason: a
 * BlogPosting claims a published post with a date and an author.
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
            <h1 className="text-3xl md:text-5xl font-black tracking-tight">
              دلائل كراء السيارات والاستثمار العقاري في المغرب
            </h1>
            <p className="text-slate-300 text-sm md:text-base leading-relaxed">
              هنا غادي ننشرو المقالات والأدلة: كراء السيارات، الاستثمار العقاري، ونصائح القيادة في المغرب.
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm md:p-12">
          <BookOpen className="mx-auto h-10 w-10 text-ink-secondary" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-black md:text-2xl">المقالات مازال ما تنشرات</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
            كنكتبو أول المقالات دابا. منين تكون جاهزة غادي تلقاهم هنا، وماشي غادي تلقى زر كيدق عليه وما كيوقع والو.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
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
