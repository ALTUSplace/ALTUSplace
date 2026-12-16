import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Landing page for the emailed confirmation link (/verify-email?token=...).
 *
 * The token is single-use: the API clears the stored hash on success, so opening
 * the same link twice reports that it is spent rather than pretending to succeed.
 * The page never claims the address is confirmed unless the server said so.
 */
export default function VerifyEmailPage() {
  const token = useMemo(() => new URLSearchParams(window.location.search).get("token") ?? "", []);
  const [state, setState] = useState<"working" | "done" | "failed">("working");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!token) {
        setState("failed");
        setMessage("الرابط ما فيهش رمز التأكيد. افتح الرابط اللي وصلك فـ البريد، ولا اطلب رابط جديد من لوحة الوكالة.");
        return;
      }
      try {
        const response = await fetch("/api/auth/partner/verify-email", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        if (cancelled) return;
        if (response.ok) {
          setState("done");
          setMessage("تأكد بريدك الإلكتروني. دابا تقدر تنشر إعلاناتك.");
        } else {
          setState("failed");
          setMessage(body.error ?? "ما قدرناش نأكدو البريد. عاود المحاولة من لوحة الوكالة.");
        }
      } catch {
        if (cancelled) return;
        setState("failed");
        setMessage("تعذر الاتصال بالخادم. تحقق من الشبكة وعاود المحاولة.");
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const heading =
    state === "working" ? "كنأكدو بريدك..." : state === "done" ? "تم التأكيد" : "ما تمش التأكيد";

  return (
    <section className="container flex min-h-[70vh] items-center justify-center py-16">
      <div className="w-full max-w-lg rounded-2xl border border-border-default bg-bg-base p-8 text-center shadow-sm">
        <div className="flex flex-col items-center gap-4">
          {state === "working" && <Loader2 className="h-10 w-10 animate-spin text-brand-panel-accent" />}
          {state === "done" && <CheckCircle2 className="h-10 w-10 text-emerald-600" />}
          {state === "failed" && <AlertTriangle className="h-10 w-10 text-amber-500" />}
          <h1 className="font-serif text-2xl text-ink-primary">{heading}</h1>
          {state === "working" ? (
            <p className="text-sm text-ink-secondary">ما تسدش الصفحة حتى يكمل التأكيد.</p>
          ) : (
            <p className="text-sm text-ink-secondary">{message}</p>
          )}
          {state === "done" && (
            <Link href="/agency-dashboard">
              <Button className="mt-2">الرجوع إلى لوحة الوكالة</Button>
            </Link>
          )}
          {state === "failed" && (
            <Link href="/agency-dashboard">
              <Button variant="outline" className="mt-2">لوحة الوكالة</Button>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
