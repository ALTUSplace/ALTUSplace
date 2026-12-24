import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Loader2,
  LogIn,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { startLogin } from "@/const";
import { formatApiError } from "@/lib/apiError";
import { agencyOnboardingCopy } from "@/lib/agencyOnboarding/copy";
import { getDirectionForLanguage } from "@/contexts/LanguageContext";
import { useSEO } from "@/lib/seo";
import { normalizeWaNumber } from "@/lib/whatsapp";

const AGENCY_NAME_MIN = 2;
const AGENCY_NAME_MAX = 80;
const PARTNER_PASSWORD_MIN = 8;

const BENEFIT_ICONS = [ShieldCheck, WalletCards, TrendingUp];

/**
 * Self-service partner auth. Both endpoints mint the same `app_session_id`
 * cookie the rest of the platform uses, so refresh() below picks up the new
 * partner session immediately.
 *
 * The request is watchdogged with AbortController so a stalled network call
 * can never leave the submit button stuck mid-flight: after ~20s it aborts and
 * surfaces the timeout message through the callers' catch/finally.
 */
async function callPartnerAuth<T>(
  path: string,
  body: unknown,
  messages: { timeout: string; unexpected: string },
): Promise<T> {
  const timeoutMs = 20_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(messages.timeout);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
  let payload: { error?: string; reason?: string } | null = null;
  try {
    payload = (await response.json()) as { error?: string; reason?: string };
  } catch {
    // non-JSON error body: fall back to the generic message below
  }
  if (!response.ok) {
    throw new Error(payload?.error || messages.unexpected);
  }
  return payload as T;
}

type PartnerSession = {
  success: boolean;
  role: string;
  redirectTo: string;
};

export default function AgencyOnboarding({ initialMode = "register", locale }: { initialMode?: "register" | "login"; locale?: "ar" | "fr" | "en" } = {}) {
  const { t, language } = useLanguage();
  // The URL names the language (/fr/become-agency), so a French agency reading
  // a shared or indexed link gets French even when the stored preference is
  // Arabic. Without the locale these two URLs did not exist at all.
  const lang = locale ?? language;
  const a = agencyOnboardingCopy(lang);
  const path = locale && locale !== "ar" ? `/${locale}/become-agency` : "/become-agency";
  useSEO({
    title: t("partnerSeoTitle"),
    description: t("partnerSeoDescription"),
    path,
    canonicalPath: path,
    language: lang,
  });
  const { user, loading, refresh } = useAuth();
  const [, setLocation] = useLocation();

  const [mode, setMode] = useState<"register" | "login">(initialMode);
  const [agencyName, setAgencyName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [emailStepError, setEmailStepError] = useState<string | null>(null);
  const [emailStepDone, setEmailStepDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isPrivileged =
    user?.role === "owner" || user?.role === "admin" || user?.role === "partner" || user?.role === "SUPER_ADMIN";

  const goToDashboard = async () => {
    try {
      await refresh();
    } catch {
      // best-effort refresh; the session cookie already carries the partner
    }
    setLocation("/agency-dashboard");
  };

  const clearErrors = () => {
    if (fieldError) setFieldError(null);
    if (serverError) setServerError(null);
  };

  const scrollToCard = () => {
    document.getElementById("partner-start")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // `/agency/login` opens this page on the login tab; without the scroll the
  // visitor lands on the hero and has to hunt for the form.
  useEffect(() => {
    if (initialMode === "login") scrollToCard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode]);

  useEffect(() => {
    if (emailStepDone) {
      document.getElementById("agency-name")?.focus();
    }
  }, [emailStepDone]);

  const submitEmailStep = (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setEmailStepError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailStepError(a.errors.invalidEmail);
      return;
    }
    setEmailStepDone(true);
  };

  const submitRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setServerError(null);
    const trimmed = agencyName.trim();
    if (trimmed.length < AGENCY_NAME_MIN) {
      setFieldError(a.errors.nameTooShort(AGENCY_NAME_MIN));
      return;
    }
    if (trimmed.length > AGENCY_NAME_MAX) {
      setFieldError(a.errors.nameTooLong(AGENCY_NAME_MAX));
      return;
    }
    if (!city.trim()) {
      setFieldError(a.errors.cityRequired);
      return;
    }
    if (!phone.trim()) {
      setFieldError(a.errors.phoneRequired);
      return;
    }
    if (whatsappNumber.trim() && normalizeWaNumber(whatsappNumber.trim()) === null) {
      setFieldError(a.errors.whatsappInvalid);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError(a.errors.invalidEmail);
      return;
    }
    if (password.length < PARTNER_PASSWORD_MIN) {
      setFieldError(a.errors.passwordTooShort(PARTNER_PASSWORD_MIN));
      return;
    }
    if (password !== confirmPassword) {
      setFieldError(a.errors.passwordMismatch);
      return;
    }
    setFieldError(null);
    setSubmitting(true);
    try {
      await callPartnerAuth<PartnerSession>("/api/auth/partner/register", {
        agencyName: trimmed,
        city: city.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
        whatsappNumber: whatsappNumber.trim() || undefined,
      }, a.errors);
      toast.success(a.toasts.registerSuccess);
      await goToDashboard();
    } catch (error) {
      const message = formatApiError(error, a.errors.registerFailed);
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const submitLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setServerError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError(a.errors.invalidEmail);
      return;
    }
    if (!password) {
      setFieldError(a.errors.passwordRequired);
      return;
    }
    setFieldError(null);
    setSubmitting(true);
    try {
      await callPartnerAuth<PartnerSession>("/api/auth/partner/login", {
        email: email.trim(),
        password,
      }, a.errors);
      toast.success(a.toasts.loginSuccess);
      await goToDashboard();
    } catch (error) {
      const message = formatApiError(error, a.errors.loginFailed);
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const card =
    "mx-auto mt-6 max-w-md space-y-4 rounded-2xl border border-border-subtle bg-bg-surface p-6 text-start shadow-sm";

  return (
    <div dir={getDirectionForLanguage(language)}>
      {loading ? (
        <p className="py-24 text-center text-sm font-semibold text-ink-secondary">{a.loading}</p>
      ) : isPrivileged ? (
        <div className="container py-16">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-3 flex items-center justify-center gap-2 text-sm font-bold text-brand-gold-dark">
              <ShieldCheck className="h-5 w-5" />
              <span>{a.badge}</span>
            </div>
            <h1 className="text-3xl font-black sm:text-4xl">{t("partnerJoinTitle")}</h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-secondary">{t("partnerJoinSubtitle")}</p>
            <div className={card}>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 text-brand-gold-dark" />
                <div>
                  <p className="font-bold">{a.privilegedTitle}</p>
                  <p className="mt-1 text-sm text-ink-secondary">
                    {user?.agencyName ? a.privilegedAgency(user.agencyName) : a.privilegedNoAgency}
                  </p>
                </div>
              </div>
              <Link href="/agency-dashboard">
                <Button className="b2-press w-full bg-brand-panel-accent text-brand-panel">{t("partnerGoToDashboard")}</Button>
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="relative isolate overflow-hidden bg-brand-panel text-brand-panel-ink">
            <div className="relative overflow-hidden">
              <div aria-hidden className="pointer-events-none absolute -top-24 end-1/4 h-72 w-72 rounded-full bg-brand-panel-accent/10 blur-3xl" />
              <div aria-hidden className="pointer-events-none absolute -bottom-16 start-10 h-56 w-56 rounded-full bg-brand-panel-accent/10 blur-3xl" />
              <div className="container relative py-12 sm:py-16 lg:py-20">
                <div className="mx-auto grid max-w-5xl items-center gap-12 lg:grid-cols-2">
                  <div>
                    <span className="inline-flex items-center gap-2 rounded-full border border-brand-panel-line bg-white/5 px-4 py-1.5 text-sm font-black text-brand-panel-accent">
                      <Sparkles className="h-4 w-4" />
                      {a.badge}
                    </span>
                    {/* The headline follows the mode: /agency/login used to carry the
                        register-your-property promise above a correct login form. */}
                    <h1 className="mt-5 font-serif text-3xl leading-[1.12] text-brand-panel-ink sm:text-4xl lg:text-[2.75rem]">
                      {mode === "login" ? a.heroTitleLogin : a.heroTitleRegister}
                    </h1>
                    <p className="mt-3 max-w-md text-sm leading-relaxed text-brand-panel-ink-2 sm:text-base">
                      {mode === "login" ? a.heroSubLogin : a.heroSubRegister}
                    </p>
                    <ul className="mt-6 space-y-3">
                      {a.heroBullets.map((item) => (
                        <li key={item} className="flex items-start gap-3">
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-panel-accent" />
                          <span className="text-sm font-semibold text-white sm:text-base">{item}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                      <Button onClick={() => { setMode("register"); clearErrors(); setEmailStepDone(false); setEmailStepError(null); scrollToCard(); }} className="b2-press gap-2 bg-brand-panel-accent text-brand-panel">
                        {a.ctaStart}
                        <ArrowLeft className="h-4 w-4" />
                      </Button>
                      <button type="button" onClick={() => { setMode("login"); clearErrors(); scrollToCard(); }} className="text-sm font-bold text-brand-panel-ink underline decoration-brand-panel-line underline-offset-4 transition hover:text-brand-panel-accent">
                        {a.ctaResume}
                      </button>
                    </div>
                  </div>

                  <div id="partner-start" className="scroll-mt-24 rounded-2xl border border-border-default bg-bg-surface p-6 text-ink-primary shadow-2xl sm:p-8">
                    <div className="mb-5 h-1.5 w-16 rounded-full bg-brand-panel-accent" />
                    <div role="tablist" aria-label={t("partnerJoinTitle")} className="mx-auto inline-flex rounded-full border border-border-subtle bg-bg-muted p-1 shadow-sm">
                      <button type="button" role="tab" aria-selected={mode === "register"} onClick={() => { setMode("register"); clearErrors(); setEmailStepDone(false); }} className={`rounded-full px-5 py-2 text-sm font-bold transition ${mode === "register" ? "bg-brand-panel text-brand-panel-ink shadow" : "text-ink-tertiary hover:text-ink-primary"}`}>{t("partnerRegisterNew")}</button>
                      <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => { setMode("login"); clearErrors(); }} className={`rounded-full px-5 py-2 text-sm font-bold transition ${mode === "login" ? "bg-brand-panel text-brand-panel-ink shadow" : "text-ink-tertiary hover:text-ink-primary"}`}>{t("partnerExistingLogin")}</button>
                    </div>

                    {mode === "register" ? (
                      emailStepDone ? (
                        <form className={card} onSubmit={submitRegister} noValidate>
                          <div className="flex items-center gap-2 font-bold">
                            <Building2 className="h-4 w-4 text-brand-gold-dark" />
                            <span>{a.formTitle}</span>
                          </div>
                          <div className="space-y-1.5">
                            <label htmlFor="agency-name" className="block text-sm font-semibold text-ink-primary">{a.agencyNameLabel}</label>
                            <input
                              id="agency-name"
                              className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                              placeholder={a.agencyNameLabel}
                              value={agencyName}
                              minLength={AGENCY_NAME_MIN}
                              maxLength={AGENCY_NAME_MAX}
                              required
                              aria-invalid={Boolean(fieldError)}
                              aria-describedby={fieldError ? "agency-name-error" : undefined}
                              onChange={(event) => { setAgencyName(event.target.value); clearErrors(); }}
                            />
                            {fieldError ? (
                              <p id="agency-name-error" role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs font-semibold text-red-700">{fieldError}</p>
                            ) : (
                              <p className="text-xs text-ink-secondary">{a.agencyNameHint}</p>
                            )}
                          </div>
                          <div className="space-y-1.5">
                            <label htmlFor="agency-city" className="block text-sm font-semibold text-ink-primary">{a.cityLabel}</label>
                            <input
                              id="agency-city"
                              className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                              placeholder={a.cityPlaceholder}
                              value={city}
                              maxLength={120}
                              required
                              onChange={(event) => { setCity(event.target.value); clearErrors(); }}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label htmlFor="agency-phone" className="block text-sm font-semibold text-ink-primary">{a.phoneLabel} <span className="font-normal text-ink-secondary">{a.phoneIntlNote}</span></label>
                            <input
                              id="agency-phone"
                              className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                              placeholder={a.phonePlaceholder}
                              value={phone}
                              maxLength={32}
                              required
                              onChange={(event) => { setPhone(event.target.value); clearErrors(); }}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label htmlFor="agency-whatsapp" className="block text-sm font-semibold text-ink-primary">{a.whatsappLabel} <span className="font-normal text-ink-secondary">{a.whatsappNote}</span></label>
                            <input
                              id="agency-whatsapp"
                              className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                              placeholder={a.whatsappPlaceholder}
                              value={whatsappNumber}
                              maxLength={32}
                              dir="ltr"
                              onChange={(event) => { setWhatsappNumber(event.target.value); clearErrors(); }}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label htmlFor="agency-email" className="block text-sm font-semibold text-ink-primary">{a.emailLabel}</label>
                            <input
                              id="agency-email"
                              type="email"
                              className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                              placeholder={a.emailPlaceholder}
                              value={email}
                              maxLength={320}
                              required
                              onChange={(event) => { setEmail(event.target.value); clearErrors(); }}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label htmlFor="agency-password" className="block text-sm font-semibold text-ink-primary">{a.passwordLabel}</label>
                            <input
                              id="agency-password"
                              type="password"
                              className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                              placeholder={a.passwordPlaceholder}
                              value={password}
                              minLength={PARTNER_PASSWORD_MIN}
                              required
                              onChange={(event) => { setPassword(event.target.value); clearErrors(); }}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label htmlFor="agency-password-confirm" className="block text-sm font-semibold text-ink-primary">{a.confirmLabel}</label>
                            <input
                              id="agency-password-confirm"
                              type="password"
                              className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                              placeholder={a.confirmPlaceholder}
                              value={confirmPassword}
                              minLength={PARTNER_PASSWORD_MIN}
                              required
                              onChange={(event) => { setConfirmPassword(event.target.value); clearErrors(); }}
                            />
                          </div>
                          {serverError ? (
                            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{serverError}</p>
                          ) : null}
                          <Button type="submit" className="b2-press w-full bg-brand-panel text-brand-panel-ink hover:bg-brand-panel-alt" disabled={submitting}>
                            {submitting ? <><Loader2 className="ms-2 h-4 w-4 animate-spin" />{a.submittingRegister}</> : a.submitRegister}
                          </Button>
                        </form>
                      ) : (
                        <div className="space-y-4 pt-2">
                          <div className="text-start">
                            <h2 className="text-lg font-black text-foreground">{a.emailStepTitle}</h2>
                            <p className="mt-1 text-sm text-ink-secondary">{a.emailStepSub}</p>
                          </div>
                          <form onSubmit={submitEmailStep} noValidate>
                            <div className="space-y-1.5">
                              <label htmlFor="partner-email-entry" className="block text-sm font-semibold text-foreground">{a.emailLabel}</label>
                              <input
                                id="partner-email-entry"
                                type="email"
                                autoComplete="email"
                                className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                                placeholder={a.emailPlaceholder}
                                value={email}
                                maxLength={320}
                                required
                                aria-invalid={Boolean(emailStepError)}
                                aria-describedby={emailStepError ? "partner-email-entry-error" : undefined}
                                onChange={(event) => { setEmail(event.target.value); if (emailStepError) setEmailStepError(null); }}
                              />
                              {emailStepError ? (
                                <p id="partner-email-entry-error" role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs font-semibold text-red-700">{emailStepError}</p>
                              ) : null}
                            </div>
                            <Button type="submit" className="b2-press mt-4 w-full bg-brand-panel-accent text-brand-panel" disabled={submitting}>
                              {a.emailStepContinue}
                            </Button>
                          </form>
                          <div className="border-t border-border pt-4 text-center">
                            <span className="text-xs text-ink-secondary">{a.haveAccount}</span>
                            <button type="button" onClick={() => setMode("login")} className="text-xs font-bold text-brand-panel hover:underline">
                              {a.signInLink}
                            </button>
                        </div>
                        </div>
                      )
                    ) : (
                      <form className={card} onSubmit={submitLogin} noValidate>
                        <div className="flex items-center gap-2 font-bold">
                          <LogIn className="h-4 w-4 text-brand-gold-dark" />
                          <span>{a.loginCardTitle}</span>
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="partner-login-email" className="block text-sm font-semibold text-ink-primary">{a.emailLabel}</label>
                          <input
                            id="partner-login-email"
                            type="email"
                            className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                            placeholder={a.emailPlaceholder}
                            value={email}
                            maxLength={320}
                            required
                            onChange={(event) => { setEmail(event.target.value); clearErrors(); }}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="partner-login-password" className="block text-sm font-semibold text-ink-primary">{a.passwordLabel}</label>
                          <input
                            id="partner-login-password"
                            type="password"
                            className="w-full rounded-xl border border-border-default bg-bg-base p-3 text-center text-ink-primary placeholder:text-ink-tertiary focus:border-brand-panel-accent focus:outline-none focus:ring-2 focus:ring-brand-panel-accent/25"
                            placeholder={a.passwordLabel}
                            value={password}
                            required
                            onChange={(event) => { setPassword(event.target.value); clearErrors(); }}
                          />
                        </div>
                        {serverError ? (
                          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{serverError}</p>
                        ) : null}
                        <Button type="submit" className="b2-press w-full bg-brand-panel text-brand-panel-ink hover:bg-brand-panel-alt" disabled={submitting}>
                          {submitting ? <><Loader2 className="ms-2 h-4 w-4 animate-spin" />{a.submittingLogin}</> : a.submitLogin}
                        </Button>
                        <button type="button" onClick={() => startLogin()} className="w-full text-center text-xs font-bold text-brand-panel hover:underline">
                          {t("partnerExistingLogin")}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <section className="bg-bg-base">
            <div className="container py-14 sm:py-16">
              <div className="text-center">
                <h2 className="font-serif text-2xl sm:text-3xl">{a.whyTitle}</h2>
                <p className="mx-auto mt-2 max-w-2xl text-sm text-ink-secondary">
                  {a.whySub}
                </p>
              </div>
              <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {a.benefits.map((benefit, index) => (
                  <div key={benefit.title} className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm transition-[border-color,box-shadow] hover:border-border-default hover:shadow-gold">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-panel/10 text-brand-gold-dark">
                        {(() => { const Icon = BENEFIT_ICONS[index] ?? ShieldCheck; return <Icon className="h-5 w-5" />; })()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-brand-gold-dark">{benefit.label}</p>
                        <h3 className="font-serif font-bold leading-snug text-ink-primary">{benefit.title}</h3>
                        <p className="mt-1 text-xs text-ink-tertiary">{benefit.description}</p>
                      </div>
                    </div>
                    <ul className="mt-5 space-y-2.5">
                      {benefit.points.map((point) => (
                        <li key={point} className="flex items-start gap-2 text-sm font-semibold text-ink-secondary">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold-dark" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="container pb-14">
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/my-bookings">
                <Button variant="outline">{a.goToBookings}</Button>
              </Link>
              <Link href="/">
                <Button variant="ghost" className="gap-2">
                  <ArrowLeft className="h-4 w-4" />
                  {a.home}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
