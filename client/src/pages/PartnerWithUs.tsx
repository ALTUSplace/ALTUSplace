import { Building2, Car, CheckCircle2, ChevronLeft, Handshake, LogIn, ShieldCheck, TrendingUp, Users, XCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useSEO } from "@/lib/seo";
import { useLanguage } from "@/contexts/LanguageContext";
import { getDirectionForLanguage } from "@/contexts/LanguageContext";
import { partnerWithUsCopy } from "@/lib/partnerWithUsCopy";

const PATHS = [
  { key: "car_rental", href: "/become-partner/car-rental", icon: Car },
  { key: "real_estate", href: "/become-partner/real-estate", icon: Building2 },
] as const;

export default function PartnerWithUs() {
  const { language } = useLanguage();
  const c = partnerWithUsCopy(language);
  useSEO({
    title: c.seoTitle,
    description: c.seoDescription,
    path: "/become-partner",
    canonicalPath: "/become-partner",
    language,
  });

  return (
    <div dir={getDirectionForLanguage(language)} className="min-h-screen bg-bg-base text-ink-primary">
      <section className="relative isolate overflow-hidden bg-brand-panel text-brand-panel-ink">
        <div aria-hidden="true" className="pointer-events-none absolute -start-40 -top-32 h-80 w-80 rounded-full bg-brand-panel-accent/10 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-panel-line bg-white/5 px-4 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-brand-panel-accent">
            <Handshake className="h-3.5 w-3.5" />
            {c.badge}
          </span>
          <h1 className="mx-auto mt-6 max-w-2xl font-serif text-3xl leading-[1.15] tracking-[-0.01em] text-brand-panel-ink sm:text-5xl">
            {c.h1Line1}
            <span className="block text-brand-panel-accent">{c.h1Line2}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-brand-panel-ink-2 sm:text-base">
            {c.intro}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-brand-panel-ink">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-brand-panel-accent" />{c.chips[0]}</span>
            <span className="inline-flex items-center gap-1.5"><TrendingUp className="h-4 w-4 text-brand-panel-accent" />{c.chips[1]}</span>
            <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-brand-panel-accent" />{c.chips[2]}</span>
          </div>
        </div>
      </section>

      {/* Before / after, in the agency owner's own words. The three pains are the
          ones agencies name themselves: scattered contracts, rentals that end
          unpaid, and the same car promised twice. */}
      <section className="mx-auto max-w-5xl px-4 pt-12 sm:px-6 sm:pt-16">
        <p className="text-center text-xs font-black uppercase tracking-[0.2em] text-brand-gold-dark">{c.beforeAfterEyebrow}</p>
        <h2 className="mt-2 text-center font-serif text-2xl text-ink-primary sm:text-3xl">{c.beforeAfterTitle}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
            <h3 className="flex items-center gap-2 text-sm font-black text-ink-primary">
              <XCircle className="h-4 w-4 text-red-500" aria-hidden="true" />
              {c.beforeTitle}
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-secondary">
              {c.before.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-bg-surface p-6">
            <h3 className="flex items-center gap-2 text-sm font-black text-ink-primary">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              {c.afterTitle}
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-secondary">
              {c.after.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-6 rounded-2xl border border-border-subtle bg-bg-muted p-4 text-center text-sm font-black text-ink-primary">
          {c.feeLine}
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-center text-xs font-black uppercase tracking-[0.2em] text-brand-gold-dark">{c.pathsEyebrow}</p>
        <h2 className="mt-2 text-center font-serif text-2xl text-ink-primary sm:text-3xl">{c.pathsTitle}</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {PATHS.map((path, index) => { const card = c.paths[index]; return (
            // min-w-0 on the card and on the text column: a grid item defaults to
            // min-width:auto, so one long unbreakable label in the title widened the
            // card past its track (417px inside a 358px grid at a 390 viewport) and
            // pushed the paragraph and the CTA off the right edge in French.
            <div key={path.key} className="flex min-w-0 flex-col rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-border-default hover:shadow-gold">
              <div className="flex min-w-0 items-center gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-brand-panel text-brand-panel-accent">
                  <path.icon className="h-7 w-7" />
                </span>
                <div className="min-w-0">
                  <h3 className="break-words text-lg font-black text-ink-primary">{card.title}</h3>
                  <p className="mt-0.5 break-words text-xs text-ink-tertiary">{card.subtitle}</p>
                </div>
              </div>
              <ul className="mt-6 space-y-2.5">
                {card.points.map((point) => (
                  <li key={point} className="flex items-start gap-2 text-sm text-ink-secondary">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-gold" />
                    <span className="min-w-0 break-words">{point}</span>
                  </li>
                ))}
              </ul>
              <Link href={path.href} className="mt-auto pt-6">
                <Button className="b2-press w-full bg-brand-panel text-brand-panel-ink hover:bg-brand-panel-alt">
                  {card.cta}
                  <ChevronLeft className="me-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          ); })}
        </div>

        <div className="mt-8 rounded-2xl border border-border-subtle bg-bg-surface p-5 text-center">
          <p className="text-sm text-ink-secondary">
            {c.existingAgency}{" "}
            <Link href="/partner-login" className="inline-flex items-center gap-1 font-bold text-brand-gold-dark hover:underline">
              <LogIn className="h-4 w-4" />
              {c.existingAgencyCta}
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
