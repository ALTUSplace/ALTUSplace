import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Car, CheckCircle2, Clock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBreadcrumbLabel } from "@/lib/breadcrumbLabel";
import { getLocaleForLanguage, useLanguage } from "@/contexts/LanguageContext";
import { useReadOnlyMode } from "@/hooks/useReadOnlyMode";
import { trpc } from "@/lib/trpc";
import { useSEO } from "@/lib/seo";
import { Link } from "wouter";
import {
  LONG_TERM_RENTAL_COPY,
  LONG_TERM_RENTAL_LOCALES,
  longTermRentalAlternates,
  longTermRentalPath,
  type LongTermRentalKind,
  type LongTermRentalLocale,
} from "@shared/longTermRental";

/**
 * The long-term rental page: /long-term-rental in Arabic, /fr/... and /en/... for
 * the other two languages.
 *
 * Kamal asked for this section on 20 December 2026: a request for a car or a
 * property for a month or more that comes to the site's own inbox, so he can
 * take it to the agencies himself. Two consequences shape this page:
 *
 *  - It is a lead form, not the booking flow. It reads no listing, shows no
 *    price and reserves nothing, so nothing here can break the booking funnel
 *    or the search filters.
 *  - The words after submitting are the important ones. The server stores the
 *    lead before it tries to email it, and the email is refused on this
 *    deployment (no verified sending domain), so the page says the request was
 *    RECEIVED — never "we sent you an email", which would be a promise the site
 *    cannot keep.
 *
 * The URL decides the language, exactly like the route pages: /long-term-rental
 * is Arabic, /fr/... is French, /en/... is English. The copy comes from
 * `shared/longTermRental.ts`, the same module the prerenderer reads, so a
 * crawler and a browser never see different words.
 */

type FormState = {
  kind: LongTermRentalKind;
  city: string;
  startMonth: string;
  months: string;
  budget: string;
  name: string;
  email: string;
  phone: string;
};

const EMPTY_FORM: FormState = {
  kind: "car",
  city: "",
  startMonth: "",
  months: "",
  budget: "",
  name: "",
  email: "",
  phone: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The month the form opens on: this month, so the picker is not empty. */
function currentMonthValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export default function LongTermRental({ locale }: { locale: LongTermRentalLocale }) {
  const copy = LONG_TERM_RENTAL_COPY[locale];
  const dir = locale === "ar" ? "rtl" : "ltr";
  const path = longTermRentalPath(locale);

  useBreadcrumbLabel(copy.heading);
  useSEO({
    title: copy.title,
    description: copy.description,
    path,
    canonicalPath: path,
    language: locale,
    alternates: longTermRentalAlternates(),
  });

  // The URL decides the language of this page, so it also decides the document's
  // `lang` and `dir`: the prerendered shell already carries them, and leaving the
  // hydrated document on the visitor's saved UI language would flip a French page
  // back to `lang="ar-MA" dir="rtl"` the moment React mounts. The UI language is
  // restored on the way out, so every other page keeps behaving as before.
  const { language, direction, setLanguageForVisit } = useLanguage();
  const readOnly = useReadOnlyMode();
  /**
   * The page's language is the URL's language, and the chrome has to follow it.
   *
   * Setting `lang`/`dir` on the document was only half of it: the footer and
   * every other shared component read the context, which follows the visitor's
   * saved preference. So `/long-term-rental` - the un-prefixed Arabic page -
   * answered with an Arabic h1 and an English footer whenever the visitor had
   * chosen English before. The route pages have pinned the context to their
   * locale since they were written; this page now does the same.
   */
  useEffect(() => {
    if (language !== locale) setLanguageForVisit(locale);
  }, [language, locale, setLanguageForVisit]);
  useEffect(() => {
    const root = document.documentElement;
    root.lang = getLocaleForLanguage(locale);
    root.dir = dir;
    return () => {
      root.lang = getLocaleForLanguage(language);
      root.dir = direction;
    };
  }, [locale, dir, language, direction]);

  const [form, setForm] = useState<FormState>(() => ({ ...EMPTY_FORM, startMonth: currentMonthValue() }));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // One id per page load: a double-click or a retry after a dropped connection
  // is the same intent and must not become two leads in the inbox.
  const requestId = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `ltr-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const mutation = trpc.longTermRental.submit.useMutation({
    onSuccess: () => {
      setFailure(null);
      setSubmitted(true);
    },
    onError: (error) => {
      setFailure(error.message?.trim() ? error.message : copy.errorBody);
    },
  });

  const budgetValue = useMemo(() => {
    const digits = form.budget.replace(/[^\d]/g, "");
    return digits ? Number(digits) : null;
  }, [form.budget]);

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.city.trim().length < 2) next.city = copy.errors.city;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(form.startMonth.trim())) next.startMonth = copy.errors.required;
    const months = Number(form.months);
    if (!Number.isInteger(months) || months < 1 || months > 60) next.months = copy.errors.months;
    if (form.name.trim().length < 2) next.name = copy.errors.required;
    if (!EMAIL_PATTERN.test(form.email.trim())) next.email = copy.errors.email;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mutation.isPending) return;
    if (!validate()) return;
    mutation.mutate({
      kind: form.kind,
      city: form.city.trim(),
      startMonth: form.startMonth.trim(),
      months: Number(form.months),
      budgetMad: budgetValue,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() ? form.phone.trim() : undefined,
      requestId: requestId.current,
    });
  };

  const fieldError = (key: keyof FormState) =>
    errors[key] ? (
      <span role="alert" className="mt-1 block text-xs font-semibold text-red-700">
        {errors[key]}
      </span>
    ) : null;

  return (
    <div dir={dir} className="bg-bg-page">
      <section className="border-b border-border-subtle bg-brand-panel text-brand-panel-ink">
        <div className="container mx-auto max-w-5xl px-4 py-12 md:py-16">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-300">
            <Clock className="h-4 w-4" aria-hidden="true" />
            ALTUSplace Morocco
          </p>
          {/* The hero sits on the navy panel, so the heading needs the panel's
              own ink: the default body colour is dark and disappeared into it. */}
          <h1
            className="mt-3 font-display text-3xl font-black leading-tight tracking-tight sm:text-4xl"
            style={{ color: "var(--brand-panel-ink)" }}
          >
            {copy.heading}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-200 sm:text-base">{copy.intro}</p>
          {/* This page exists once per language and the URL decides which, so a
              visitor who lands on the Arabic URL in a French or English browser
              has no way out except the navbar. These are the sibling URLs, the
              same affordance the route pages carry. */}
          <nav aria-label={copy.heading} className="mt-6 flex flex-wrap items-center gap-2">
            {LONG_TERM_RENTAL_LOCALES.filter((other) => other !== locale).map((other) => (
              <Link
                key={other}
                href={longTermRentalPath(other)}
                hrefLang={getLocaleForLanguage(other)}
                className="rounded-full border border-brand-panel-line px-3 py-1.5 text-xs font-bold text-brand-panel-ink transition-colors hover:bg-brand-panel-alt"
              >
                {LONG_TERM_RENTAL_COPY[other].heading}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <div className="container mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-5 md:py-14">
        <div className="space-y-8 md:col-span-2">
          <section>
            <h2 className="text-lg font-bold text-ink-primary">{copy.howHeading}</h2>
            <ol className="mt-4 space-y-3">
              {copy.howSteps.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-relaxed text-ink-secondary">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center corner-cut-sm bg-bg-muted text-xs font-black text-accent-clay">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-lg border border-border-subtle bg-bg-surface p-5">
            <h2 className="text-sm font-bold text-ink-primary">{copy.afterHeading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{copy.afterBody}</p>
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink-secondary">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-clay" aria-hidden="true" />
              <span dir="ltr">contact.altusplace@gmail.com</span>
            </p>
          </section>

          <p className="text-xs leading-relaxed text-ink-tertiary">{copy.priceNote}</p>
        </div>

        <div className="md:col-span-3">
          <section className="rounded-xl border border-border-subtle bg-bg-surface p-6 shadow-card md:p-8">
            {submitted ? (
              <div role="status" aria-live="polite" className="space-y-3">
                <CheckCircle2 className="h-8 w-8 text-accent-green" aria-hidden="true" />
                <h2 className="text-xl font-bold text-ink-primary">{copy.successHeading}</h2>
                <p className="text-sm leading-relaxed text-ink-secondary">{copy.successBody}</p>
              </div>
            ) : (
              <>
                <h2 className="text-xl font-bold text-ink-primary">{copy.formHeading}</h2>
                <p className="mt-1 text-sm text-ink-secondary">{copy.formIntro}</p>

{/* Browse-only: this request form collects a name, an email and a phone number, so it does not render at all. */}
{!readOnly && (                <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
                  <fieldset>
                    <legend className="text-sm font-medium text-ink-primary">{copy.kindLabel}</legend>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {(["car", "property"] as const).map((kind) => {
                        const Icon = kind === "car" ? Car : Building2;
                        const label = kind === "car" ? copy.kindCar : copy.kindProperty;
                        const active = form.kind === kind;
                        return (
                          <label
                            key={kind}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                              active
                                ? "border-accent-clay bg-bg-muted text-ink-primary"
                                : "border-border-subtle text-ink-secondary hover:bg-bg-muted"
                            }`}
                          >
                            <input
                              type="radio"
                              name="kind"
                              value={kind}
                              checked={active}
                              onChange={() => set("kind", kind)}
                              className="sr-only"
                            />
                            <Icon className="h-4 w-4 text-accent-clay" aria-hidden="true" />
                            {label}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-ink-primary">{copy.cityLabel}</span>
                    <Input
                      value={form.city}
                      onChange={(event) => set("city", event.target.value)}
                      placeholder={copy.cityPlaceholder}
                      autoComplete="address-level2"
                      required
                      aria-invalid={Boolean(errors.city)}
                    />
                    {fieldError("city")}
                  </label>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-ink-primary">{copy.startLabel}</span>
                      <Input
                        type="month"
                        value={form.startMonth}
                        min={currentMonthValue()}
                        onChange={(event) => set("startMonth", event.target.value)}
                        required
                        aria-invalid={Boolean(errors.startMonth)}
                      />
                      {fieldError("startMonth")}
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-ink-primary">{copy.monthsLabel}</span>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={60}
                        step={1}
                        value={form.months}
                        onChange={(event) => set("months", event.target.value)}
                        required
                        aria-invalid={Boolean(errors.months)}
                      />
                      <span className="block text-xs text-ink-tertiary">{copy.monthsHint}</span>
                      {fieldError("months")}
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-ink-primary">{copy.budgetLabel}</span>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={50}
                      value={form.budget}
                      onChange={(event) => set("budget", event.target.value)}
                    />
                    <span className="block text-xs text-ink-tertiary">{copy.budgetHint}</span>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-ink-primary">{copy.nameLabel}</span>
                    <Input
                      value={form.name}
                      onChange={(event) => set("name", event.target.value)}
                      placeholder={copy.namePlaceholder}
                      autoComplete="name"
                      required
                      aria-invalid={Boolean(errors.name)}
                    />
                    {fieldError("name")}
                  </label>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-ink-primary">{copy.emailLabel}</span>
                      <Input
                        type="email"
                        value={form.email}
                        onChange={(event) => set("email", event.target.value)}
                        placeholder={copy.emailPlaceholder}
                        autoComplete="email"
                        dir="ltr"
                        required
                        aria-invalid={Boolean(errors.email)}
                      />
                      {fieldError("email")}
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-ink-primary">{copy.phoneLabel}</span>
                      <Input
                        type="tel"
                        value={form.phone}
                        onChange={(event) => set("phone", event.target.value)}
                        placeholder="+212 6 00 00 00 00"
                        autoComplete="tel"
                        dir="ltr"
                      />
                      <span className="block text-xs text-ink-tertiary">{copy.phoneHint}</span>
                    </label>
                  </div>

                  {failure && (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
                      <p>{copy.errorHeading}</p>
                      <p className="mt-1 font-normal">{failure}</p>
                    </div>
                  )}

                  <Button type="submit" disabled={mutation.isPending} className="b2-press w-full font-bold">
                    {mutation.isPending ? copy.submitting : copy.submit}
                  </Button>
                  <p className="text-xs text-ink-tertiary">{copy.requiredNote}</p>
                </form>
)}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
