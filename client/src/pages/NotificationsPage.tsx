/**
 * The notifications page, in the three languages the site serves.
 *
 * Every label here used to be `language === "ar" ? arabic : french`, so an
 * English visitor read French: "Historique des notifications", "Tout marquer
 * comme lu", "Besoin d'aide ?". The page is not moved onto the shared language
 * layer yet; this is its own copy, and a guard test fails if a ternary comes
 * back.
 */
const COPY = {
  ar: {
    savedCount: "{n} إشعار محفوظ",
    unreadTab: "غير المقروءة ({n})",
    n1: "تعذر تحديث الإشعار",
    n2: "تم تحديد الكل كمقروء",
    n3: "تعذر تحديث الإشعارات",
    n4: "مركز الإشعارات",
    n5: "سجّل الدخول لمتابعة الحجوزات وتنبيهات العقود.",
    n6: "تسجيل الدخول",
    n7: "تنبيهات ALTUSplace",
    n8: "إشعاراتك في مكان واحد",
    n9: "ستظهر هنا تحديثات الحجوزات، قبول الطلبات، وتذكيرات عقود الكراء قبل 48 ساعة.",
    n10: "غير مقروءة",
    n11: "داخل المنصة",
    n12: "مفعّلة فورياً للحجوزات والعقود.",
    n13: "البريد الإلكتروني",
    n14: "جاهز للتفعيل عند إضافة مفتاح مزود البريد.",
    n15: "الخصوصية",
    n16: "كل مستخدم يرى إشعاراته فقط.",
    n17: "سجل الإشعارات",
    n18: "الكل",
    n19: "تعليم الكل كمقروء",
    n20: "جاري تحميل الإشعارات...",
    n21: "تعذر تحميل الإشعارات. أعد المحاولة لاحقاً.",
    n22: "لا توجد إشعارات غير مقروءة.",
    n23: "لا توجد إشعارات بعد.",
    n24: "جديد",
    n25: "فتح",
    n26: "قراءة",
    n27: "تحتاج مساعدة في إشعار؟ تواصل مع الدعم",
  },
  fr: {
    savedCount: "{n} notification(s)",
    unreadTab: "Non lues ({n})",
    n1: "Impossible de mettre à jour la notification",
    n2: "Toutes les notifications sont marquées comme lues",
    n3: "Impossible de mettre à jour les notifications",
    n4: "Centre de notifications",
    n5: "Connectez-vous pour suivre vos réservations et les alertes de bail.",
    n6: "Se connecter",
    n7: "Alertes ALTUSplace",
    n8: "Toutes vos notifications au même endroit",
    n9: "Retrouvez ici les mises à jour de réservation, les décisions des propriétaires et les rappels de bail 48 heures à l’avance.",
    n10: "non lues",
    n11: "Dans l’application",
    n12: "Activées instantanément pour réservations et baux.",
    n13: "E-mail",
    n14: "Prêt à être activé après l’ajout de la clé du fournisseur.",
    n15: "Confidentialité",
    n16: "Chaque utilisateur ne voit que ses propres alertes.",
    n17: "Historique des notifications",
    n18: "Toutes",
    n19: "Tout marquer comme lu",
    n20: "Chargement des notifications…",
    n21: "Impossible de charger les notifications. Réessayez plus tard.",
    n22: "Aucune notification non lue.",
    n23: "Aucune notification pour le moment.",
    n24: "Nouveau",
    n25: "Ouvrir",
    n26: "Lire",
    n27: "Besoin d’aide ? Contacter le support",
  },
  en: {
    savedCount: "{n} notification(s)",
    unreadTab: "Unread ({n})",
    n1: "Could not update the notification",
    n2: "All notifications are marked as read",
    n3: "Could not update the notifications",
    n4: "Notification centre",
    n5: "Sign in to follow your bookings and contract alerts.",
    n6: "Sign in",
    n7: "ALTUSplace alerts",
    n8: "Your notifications in one place",
    n9: "Booking updates, request decisions and contract reminders 48 hours ahead appear here.",
    n10: "unread",
    n11: "In the app",
    n12: "Instant for bookings and contracts.",
    n13: "Email",
    n14: "Ready to switch on once the mail provider key is added.",
    n15: "Privacy",
    n16: "Each user sees only their own alerts.",
    n17: "Notification history",
    n18: "All",
    n19: "Mark all as read",
    n20: "Loading notifications…",
    n21: "Could not load notifications. Try again later.",
    n22: "No unread notifications.",
    n23: "No notifications yet.",
    n24: "New",
    n25: "Open",
    n26: "Read",
    n27: "Need help with a notification? Contact support",
  },
} as const;

import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, Bell, CheckCircle2, Clock3, Loader2, Mail, Settings, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Language, useLanguage } from "@/contexts/LanguageContext";
import { startLogin } from "@/const";
import { toast } from "sonner";

type Filter = "all" | "unread";

function notificationTime(value: Date | string, language: Language) {
  return new Date(value).toLocaleString(language === "ar" ? "ar-MA" : language === "fr" ? "fr-MA" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

import { useDocumentTitle, useNoIndex } from "@/lib/seo";

export default function NotificationsPage() {
  useDocumentTitle("الإشعارات | ALTUSplace");
  useNoIndex();
  const { isAuthenticated } = useAuth();
  const { language, direction } = useLanguage();
  const copy = COPY[language];
  const [filter, setFilter] = useState<Filter>("all");
  const utils = trpc.useUtils();
  const notificationsQuery = trpc.notifications.list.useQuery({ unreadOnly: false }, {
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });
  const unreadQuery = trpc.notifications.unreadCount.useQuery(undefined, {
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });
  const markReadMutation = trpc.notifications.markRead.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.notifications.list.invalidate(),
        utils.notifications.unreadCount.invalidate(),
      ]);
    },
    onError: () => toast.error(copy.n1),
  });
  const markAllMutation = trpc.notifications.markAllRead.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.notifications.list.invalidate(),
        utils.notifications.unreadCount.invalidate(),
      ]);
      toast.success(copy.n2);
    },
    onError: () => toast.error(copy.n3),
  });

  const notifications = notificationsQuery.data ?? [];
  const filteredNotifications = useMemo(
    () => filter === "unread" ? notifications.filter((item) => item.readAt === null) : notifications,
    [filter, notifications],
  );

  if (!isAuthenticated) {
    return (
      <div className="min-h-[70vh] bg-background px-4 py-16 text-foreground" dir={direction}>
        <section className="mx-auto max-w-xl rounded-3xl border border-border bg-card p-8 text-center shadow-sm">
          <Bell className="mx-auto mb-4 h-10 w-10 text-amber-600" />
          <h1 className="text-2xl font-black">{copy.n4}</h1>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            {copy.n5}
          </p>
          <Button onClick={() => startLogin()} className="mt-6 bg-amber-500 text-white hover:bg-amber-600">
            {copy.n6}
          </Button>
        </section>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:py-12" dir={direction}>
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="relative overflow-hidden rounded-3xl bg-[#1C1C1E] p-6 text-white shadow-xl sm:p-8">
          <div className="absolute -left-16 -top-20 h-48 w-48 rounded-full bg-amber-500/20 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
                <Bell className="h-4 w-4" />
                {copy.n7}
              </div>
              <h1 className="text-2xl font-black sm:text-3xl">
                {copy.n8}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-white/75">
                {copy.n9}
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3">
              <span className="text-3xl font-black text-amber-300">{unreadQuery.data ?? 0}</span>
              <span className="max-w-24 text-xs font-bold leading-5 text-white/80">{copy.n10}</span>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-black"><CheckCircle2 className="h-5 w-5 text-emerald-600" />{copy.n11}</div>
            <p className="text-xs leading-6 text-muted-foreground">{copy.n12}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-black"><Mail className="h-5 w-5 text-accent-clay" />{copy.n13}</div>
            <p className="text-xs leading-6 text-muted-foreground">{copy.n14}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-black"><ShieldCheck className="h-5 w-5 text-amber-600" />{copy.n15}</div>
            <p className="text-xs leading-6 text-muted-foreground">{copy.n16}</p>
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-black">{copy.n17}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{copy.savedCount.replace("{n}", String(notifications.length))}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl border border-border bg-muted p-1">
                <button type="button" onClick={() => setFilter("all")} className={`rounded-lg px-3 py-2 text-xs font-bold ${filter === "all" ? "bg-amber-500 text-white" : "text-muted-foreground"}`}>{copy.n18}</button>
                <button type="button" onClick={() => setFilter("unread")} className={`rounded-lg px-3 py-2 text-xs font-bold ${filter === "unread" ? "bg-amber-500 text-white" : "text-muted-foreground"}`}>{copy.unreadTab.replace("{n}", String(unreadQuery.data ?? 0))}</button>
              </div>
              <Button variant="outline" disabled={markAllMutation.isPending || (unreadQuery.data ?? 0) === 0} onClick={() => markAllMutation.mutate()} className="text-xs">
                {markAllMutation.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
                {copy.n19}
              </Button>
            </div>
          </div>

          <div className="space-y-3 pt-5">
            {notificationsQuery.isLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />{copy.n20}</div>
            ) : notificationsQuery.isError ? (
              <div className="py-12 text-center text-sm text-rose-600">{copy.n21}</div>
            ) : filteredNotifications.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border py-14 text-center text-sm text-muted-foreground">{filter === "unread" ? (copy.n22) : (copy.n23)}</div>
            ) : filteredNotifications.map((item) => {
              const unread = item.readAt === null;
              return (
                <article key={item.id} className={`flex flex-col gap-4 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-start sm:justify-between sm:p-5 ${unread ? "border-amber-500/40 bg-amber-500/5" : "border-border bg-background"}`}>
                  <div className="flex min-w-0 gap-3">
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${unread ? "bg-amber-500/15 text-amber-700" : "bg-muted text-muted-foreground"}`}><Bell className="h-5 w-5" /></div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-black">{item.title}</h3>{unread && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white">{copy.n24}</span>}</div>
                      <p className="mt-2 whitespace-pre-line text-sm leading-7 text-muted-foreground">{item.message}</p>
                      <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />{notificationTime(item.createdAt, language)}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                    {item.href && <Link href={item.href} className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:underline">{copy.n25}<ArrowUpRight className="h-3.5 w-3.5" /></Link>}
                    {unread && <Button size="sm" variant="outline" disabled={markReadMutation.isPending} onClick={() => markReadMutation.mutate({ notificationId: item.id })} className="text-xs">{copy.n26}</Button>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <Link href="/support-tickets" className="flex items-center justify-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground"><Settings className="h-4 w-4" />{copy.n27}</Link>
      </div>
    </div>
  );
}
