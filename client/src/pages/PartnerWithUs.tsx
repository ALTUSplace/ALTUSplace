import { Building2, Car, CheckCircle2, ChevronLeft, Handshake, LogIn, ShieldCheck, TrendingUp, Users, XCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useSEO } from "@/lib/seo";

const paths = [
  {
    key: "car_rental",
    href: "/become-partner/car-rental",
    icon: Car,
    title: "وكالة كراء السيارات",
    subtitle: "اعرض أسطولك من السيارات للكراء اليومي والشهري",
    // "مدفوعات مضمونة" was untrue: the platform takes no money and holds none,
    // so the promise is about the booking reaching the agency, not a payment.
    points: ["مزامنة بسيطة لعروض سياراتك", "طلب الحجز كيوصلك بالتواريخ والوثائق", "أسعار مرنة حسب السيارة والمدة"],
    cta: "قدّم طلب انضمام — وكالة سيارات",
  },
  {
    key: "real_estate",
    href: "/become-partner/real-estate",
    icon: Building2,
    title: "وكالة عقارية",
    subtitle: "اعرض الشقق والفلل والمكاتب للكراء في مدن المغرب",
    points: ["نشر شققك وفللك ومكاتبك بسهولة", "عقود كراء إلكترونية وتوثيق", "ائتمان عبر لوحة تحكم شريكك"],
    cta: "قدّم طلب انضمام — وكالة عقارية",
  },
] as const;

export default function PartnerWithUs() {
  useSEO({
    title: "كن شريكاً مع ALTUSplace | سجّل وكالتك",
    description: "انضم إلى ALTUSplace كشريك: وكالة كراء سيارات أو وكالة عقارية. قدّم طلبك وابدأ بعرض سياراتك وعقاراتك للكراء بعد المراجعة.",
    path: "/become-partner",
    canonicalPath: "/become-partner",
  });

  return (
    <div dir="rtl" className="min-h-screen bg-bg-base text-ink-primary">
      <section className="relative isolate overflow-hidden bg-brand-panel text-brand-panel-ink">
        <div aria-hidden="true" className="pointer-events-none absolute -start-40 -top-32 h-80 w-80 rounded-full bg-brand-panel-accent/10 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-panel-line bg-white/5 px-4 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-brand-panel-accent">
            <Handshake className="h-3.5 w-3.5" />
            شريك ALTUSplace
          </span>
          <h1 className="mx-auto mt-6 max-w-2xl font-serif text-3xl leading-[1.15] tracking-[-0.01em] text-brand-panel-ink sm:text-5xl">
            كن شريكاً واعرض أسعارك للكراء
            <span className="block text-brand-panel-accent">مع ALTUSplace</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-brand-panel-ink-2 sm:text-base">
            اختر نوع وكالتك، قدّم طلبك مع بيانات وكالتك وصورها، وسيراجع فريقنا طلبك ليصدر لك حساب شريك
            كامل العتاد: لوحة تحكم، صفحة لكل وكالة، وشروط كراء واضحة على كل عرض.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-brand-panel-ink">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-brand-panel-accent" />مراجعة واعتماد يدوي</span>
            <span className="inline-flex items-center gap-1.5"><TrendingUp className="h-4 w-4 text-brand-panel-accent" />حساب شريك فور الموافقة</span>
            <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-brand-panel-accent" />0 درهم للوكالات — بلا اشتراك</span>
          </div>
        </div>
      </section>

      {/* Before / after, in the agency owner's own words. The three pains are the
          ones agencies name themselves: scattered contracts, rentals that end
          unpaid, and the same car promised twice. */}
      <section className="mx-auto max-w-5xl px-4 pt-12 sm:px-6 sm:pt-16">
        <p className="text-center text-xs font-black uppercase tracking-[0.2em] text-brand-gold-dark">قبل و بعد</p>
        <h2 className="mt-2 text-center font-serif text-2xl text-ink-primary sm:text-3xl">شنو كيتبدل فالتسيير ديالك</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
            <h3 className="flex items-center gap-2 text-sm font-black text-ink-primary">
              <XCircle className="h-4 w-4 text-red-500" aria-hidden="true" />
              قبل
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-secondary">
              <li>العقود والشروط مبعثرة بين الدفاتر والواتساب، وكل واحد كيدير الطريقة ديالو.</li>
              <li>كراء كيسالي وما كيتخلصش، وكتقاد الحساب من بعد بأيام.</li>
              <li>نفس السيارة كتحجز مرتين، والزبون كيوصل ويلقاها مشغولة.</li>
              <li>الزبون كيسول على الضمان والكيلومتراج، وكل مرة كتجاوب بطريقة مختلفة.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
            <h3 className="flex items-center gap-2 text-sm font-black text-ink-primary">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              بعد
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-secondary">
              <li>كل عرض فبلاصة وحدة، بشروطو مكتوبة: الضمان، الفرانشيز، الكيلومتراج، الوقود، السن والرخصة.</li>
              <li>طلب الحجز كيوصلك بالتواريخ والوثائق، ونتا اللي كتأكد — ولا خليها تأكيد فوري.</li>
              <li>صفحة لكل وكالة فيها العروض والتقييم الحقيقي من الحجوزات المكملة.</li>
              <li>الثمن كيبان كامل قبل التأكيد: الكراء، الإضافات، والضمان اللي كيتخلص عندك.</li>
            </ul>
          </div>
        </div>
        <p className="mt-6 rounded-2xl border border-border-subtle bg-bg-muted p-4 text-center text-sm font-black text-ink-primary">
          0 درهم للوكالات — بلا كوميسيون، بلا اشتراك، وما كنحتافظوش بالفلوس.
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-center text-xs font-black uppercase tracking-[0.2em] text-brand-gold-dark">اختر مسار التسجيل</p>
        <h2 className="mt-2 text-center font-serif text-2xl text-ink-primary sm:text-3xl">ما نوع وكالتك؟</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {paths.map((path) => (
            <div key={path.key} className="flex flex-col rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-border-default hover:shadow-gold">
              <div className="flex items-center gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-brand-panel text-brand-panel-accent">
                  <path.icon className="h-7 w-7" />
                </span>
                <div>
                  <h3 className="text-lg font-black text-ink-primary">{path.title}</h3>
                  <p className="mt-0.5 text-xs text-ink-tertiary">{path.subtitle}</p>
                </div>
              </div>
              <ul className="mt-6 space-y-2.5">
                {path.points.map((point) => (
                  <li key={point} className="flex items-start gap-2 text-sm text-ink-secondary">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-gold" />
                    {point}
                  </li>
                ))}
              </ul>
              <Link href={path.href} className="mt-auto pt-6">
                <Button className="b2-press w-full bg-brand-panel text-brand-panel-ink hover:bg-brand-panel-alt">
                  {path.cta}
                  <ChevronLeft className="me-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-border-subtle bg-bg-surface p-5 text-center">
          <p className="text-sm text-ink-secondary">
            لديك وكالة مسجلة بالفعل؟{" "}
            <Link href="/partner" className="inline-flex items-center gap-1 font-bold text-brand-gold-dark hover:underline">
              <LogIn className="h-4 w-4" />
              ادخل إلى فضاء الشركاء
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
