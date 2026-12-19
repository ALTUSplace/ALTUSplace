import { ShieldCheck, Award, Users } from 'lucide-react';

import { useLanguage, type Language } from '@/contexts/LanguageContext';
import { ABOUT_COPY as COPY } from '@shared/aboutCopy';
import { useSEO } from '@/lib/seo';

/**
 * Copy in the three site languages. The kicker used to be `text-amber-400`,
 * which the palette kill-switch maps to the deep navy ramp (#4A6785) — dark
 * blue on this page's near-black panel. It is now the warm accent token, which
 * is legible on the dark surface.
 */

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
