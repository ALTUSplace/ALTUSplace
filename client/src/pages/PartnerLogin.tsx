import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/LanguageContext";
import { useDocumentTitle, useNoIndex } from "@/lib/seo";
import { trpc } from "@/lib/trpc";

/**
 * The agency door.
 *
 * `/api/auth/renter/login` refuses a partner account with a 403 telling it to
 * "use the appropriate portal" — and until this page there was no such portal,
 * so an approved agency could not sign in anywhere while the application form
 * promised it could. This page posts to `/api/auth/partner/login`, which runs the
 * same password check as the renter door and admits only `role === "partner"`.
 */
const COPY = {
  ar: {
    title: "دخول الوكالات | ALTUSplace",
    heading: "دخول الوكالات والشركاء",
    lead: "استعمل البريد الإلكتروني وكلمة المرور اللي سجلتيهم فطلب الشراكة.",
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    submit: "دخول",
    submitting: "جاري الدخول...",
    toRenter: "مستأجر؟ سجّل الدخول من هنا",
    toApply: "مازال ما عندكش حساب وكالة؟ قدّم طلب شراكة",
    invalid: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    notPartner: "هاد الحساب ماشي حساب وكالة. سجّل الدخول من صفحة المستأجرين.",
    suspended: "هاد الحساب موقوف. تواصل مع الدعم.",
    server: "تعذر تسجيل الدخول. حاول مرة أخرى.",
    unreachable: "تعذر الوصول للسيرفر. حدّث الصفحة.",
  },
  fr: {
    title: "Connexion agences | ALTUSplace",
    heading: "Connexion agences et partenaires",
    lead: "Utilisez l'e-mail et le mot de passe saisis lors de votre demande de partenariat.",
    email: "E-mail",
    password: "Mot de passe",
    submit: "Se connecter",
    submitting: "Connexion...",
    toRenter: "Vous êtes locataire ? Connectez-vous ici",
    toApply: "Pas encore de compte agence ? Déposez une demande",
    invalid: "E-mail ou mot de passe incorrect.",
    notPartner: "Ce compte n'est pas un compte agence. Connectez-vous depuis la page locataire.",
    suspended: "Ce compte est suspendu. Contactez l'assistance.",
    server: "Impossible de se connecter. Réessayez.",
    unreachable: "Serveur injoignable. Actualisez la page.",
  },
  en: {
    title: "Agency sign-in | ALTUSplace",
    heading: "Agency and partner sign-in",
    lead: "Use the email and password you entered on your partnership application.",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    submitting: "Signing in...",
    toRenter: "Are you a renter? Sign in here",
    toApply: "No agency account yet? Send an application",
    invalid: "Wrong email or password.",
    notPartner: "This account is not an agency account. Sign in from the renter page.",
    suspended: "This account is suspended. Contact support.",
    server: "Could not sign in. Try again.",
    unreachable: "Could not reach the server. Refresh the page.",
  },
} as const;

export default function PartnerLogin() {
  const { language, direction } = useLanguage();
  const copy = COPY[language === "fr" || language === "en" ? language : "ar"];
  useDocumentTitle(copy.title);
  useNoIndex();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/auth/partner/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, next: null }),
      });
      const body = (await response.json().catch(() => null)) as { reason?: string; redirectTo?: string } | null;
      if (response.ok) {
        // auth.me is cache-first (read once, refetch only on an explicit
        // action), so the anonymous `null` this page loaded with survived the
        // sign-in. AccessGuard then read it and bounced the freshly signed-in
        // partner to the renter login. Drop the cached answer first.
        await utils.auth.me.invalidate();
        setLocation(body?.redirectTo ?? "/agency-dashboard");
        return;
      }
      if (response.status === 401) setError(copy.invalid);
      else if (body?.reason === "not_partner") setError(copy.notPartner);
      else if (body?.reason === "account_suspended") setError(copy.suspended);
      else setError(copy.server);
    } catch {
      setError(copy.unreachable);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-page py-12 px-4" dir={direction}>
      <div className="mx-auto w-full max-w-md space-y-6 rounded-3xl border border-border-subtle bg-bg-surface p-8 shadow-card">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-ink-primary">{copy.heading}</h1>
          <p className="text-sm text-ink-secondary">{copy.lead}</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-ink-primary">{copy.email}</span>
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-ink-primary">{copy.password}</span>
            <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />
          </label>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
          <Button type="submit" disabled={busy} className="w-full font-bold">
            {busy ? copy.submitting : copy.submit}
          </Button>
        </form>
        <div className="space-y-2 border-t border-border-subtle pt-4 text-sm">
          <Link href="/login" className="block text-accent-clay hover:underline">{copy.toRenter}</Link>
          <Link href="/become-partner/car-rental" className="block text-accent-clay hover:underline">{copy.toApply}</Link>
        </div>
      </div>
    </div>
  );
}
