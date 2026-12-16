import { Car, ShieldCheck, Award, Users } from 'lucide-react';

import { useSEO } from "@/lib/seo";

export default function About() {
  useSEO({ title: "من نحن | ALTUSplace", description: "ALTUSplace منصة مغربية آمنة لكراء السيارات والشقق والفيلات بين المالكين والمستأجرين مع دفع آمن.", path: "/about" });
  return (
    <div className="min-h-screen bg-slate-900 dark:bg-bg-surface text-slate-100 dark:text-ink-primary py-16">
      <div className="container mx-auto px-4 max-w-4xl space-y-12">
        <div className="text-center space-y-3">
          <span className="text-xs font-bold text-amber-400 uppercase tracking-widest">منصة ALTUSplace الرائدة</span>
          <h1 className="text-4xl font-extrabold text-white">نعيد تعريف تجربة تأجير السيارات في المغرب</h1>
          <p className="text-ink-tertiary max-w-2xl mx-auto text-base">
            تأسست ALTUSplace لتكون الجسر الموثوق بين أفضل وكالات تأجير السيارات والعملاء الباحثين عن الفخامة، الأمان، والشفافية التامة في أغادير، مراكش، الدار البيضاء، وطنجة.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-950 dark:bg-bg-page border border-slate-800 dark:border-default p-8 rounded-3xl space-y-3 shadow-xl">
            <ShieldCheck className="w-10 h-10 text-amber-400 mb-2" />
            <h2 className="text-xl font-bold text-white">موثوقية تامة</h2>
            <p className="text-ink-tertiary text-sm leading-relaxed">
              جميع الوكالات مسجلة قانونياً وتخضع لمعايير جودة صارمة لضمان راحة البال التامة.
            </p>
          </div>

          <div className="bg-slate-950 dark:bg-bg-page border border-slate-800 dark:border-default p-8 rounded-3xl space-y-3 shadow-xl">
            <Award className="w-10 h-10 text-amber-400 mb-2" />
            <h2 className="text-xl font-bold text-white">أسطول متنوع</h2>
            <p className="text-ink-tertiary text-sm leading-relaxed">
              من سيارات الدفع الرباعي الفاخرة لرحلات الصحراء إلى السيارات الاقتصادية للتنقل الحضري.
            </p>
          </div>

          <div className="bg-slate-950 dark:bg-bg-page border border-slate-800 dark:border-default p-8 rounded-3xl space-y-3 shadow-xl">
            <Users className="w-10 h-10 text-amber-400 mb-2" />
            <h2 className="text-xl font-bold text-white">دعم مستمر</h2>
            <p className="text-ink-tertiary text-sm leading-relaxed">
              فريق خدمة عملاء عبر البريد الإلكتروني، وكنجاوبو فآجال معقولة. ما عندناش خط واتساب ديال المنصة دابا، فالتواصل الرسمي هو البريد.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
