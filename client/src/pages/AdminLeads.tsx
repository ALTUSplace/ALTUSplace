import { useMemo, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

/**
 * Long-term rental leads, for the owner.
 *
 * The form stores a lead and then had nowhere to show it: no screen read the
 * table, and the notification email is refused until a sending domain exists.
 * This page is the read. It is deliberately read-only apart from one control
 * that marks a lead handled - the lead's own fields are what the visitor typed
 * and are never edited here, and nothing is deleted.
 */

const COPY = {
  ar: {
    title: "طلبات الكراء الطويل",
    intro: "الطلبات التي وصلت من صفحة الكراء الطويل، الأحدث أولاً. لا يمكن تعديل ما كتبه الزائر ولا حذف الطلب.",
    count: "الطلبات",
    unhandled: "غير معالَجة",
    showHandled: "إظهار المعالَجة",
    markHandled: "علّم كمعالَج",
    markNew: "رجّع كجديد",
    empty: "لا توجد طلبات بعد.",
    cols: {
      id: "#",
      createdAt: "التاريخ",
      kind: "النوع",
      city: "المدينة",
      startMonth: "بداية الكراء",
      months: "المدة",
      budget: "الميزانية",
      name: "الاسم",
      email: "البريد",
      emailStatus: "حالة البريد",
      handled: "الحالة",
    },
    car: "سيارة",
    property: "عقار",
    handledYes: "معالَج",
    handledNo: "جديد",
  },
  fr: {
    title: "Demandes de location longue durée",
    intro: "Les demandes reçues depuis la page location longue durée, les plus récentes d'abord. Le contenu saisi par le visiteur n'est pas modifiable et rien ne se supprime ici.",
    count: "Demandes",
    unhandled: "non traitées",
    showHandled: "Afficher les traitées",
    markHandled: "Marquer traitée",
    markNew: "Remettre en nouvelle",
    empty: "Aucune demande pour le moment.",
    cols: {
      id: "#",
      createdAt: "Date",
      kind: "Type",
      city: "Ville",
      startMonth: "Début",
      months: "Durée",
      budget: "Budget",
      name: "Nom",
      email: "E-mail",
      emailStatus: "État de l'e-mail",
      handled: "État",
    },
    car: "Voiture",
    property: "Logement",
    handledYes: "traitée",
    handledNo: "nouvelle",
  },
  en: {
    title: "Long-term rental leads",
    intro: "Requests received from the long-term rental page, newest first. What the visitor typed is not editable here, and nothing is deleted.",
    count: "Leads",
    unhandled: "unhandled",
    showHandled: "Show handled",
    markHandled: "Mark handled",
    markNew: "Mark new",
    empty: "No leads yet.",
    cols: {
      id: "#",
      createdAt: "Date",
      kind: "Type",
      city: "City",
      startMonth: "Starts",
      months: "Months",
      budget: "Budget",
      name: "Name",
      email: "Email",
      emailStatus: "Email status",
      handled: "State",
    },
    car: "Car",
    property: "Property",
    handledYes: "handled",
    handledNo: "new",
  },
} as const;

export default function AdminLeads() {
  const { language, direction } = useLanguage();
  const copy = COPY[language] ?? COPY.ar;
  const [showHandled, setShowHandled] = useState(true);
  const leads = trpc.admin.super.longTermLeads.useQuery({ includeHandled: showHandled }, { refetchInterval: 60_000 });
  const mark = trpc.admin.super.markLongTermLeadHandled.useMutation({
    onSuccess: () => {
      void leads.refetch();
    },
    onError: () => toast.error(copy.title),
  });

  const rows = leads.data?.rows ?? [];
  const count = leads.data?.count ?? 0;
  const unhandled = leads.data?.unhandled ?? 0;

  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(language === "ar" ? "ar-MA" : language === "fr" ? "fr-MA" : "en-GB", {
      dateStyle: "short",
      timeStyle: "short",
    }),
    [language],
  );

  return (
    <div dir={direction} className="container mx-auto px-4 py-8">
      <h1 className="font-display text-2xl font-bold text-ink-primary">{copy.title}</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-secondary">{copy.intro}</p>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-ink-secondary">
        <span>{copy.count}: <strong className="text-ink-primary">{count}</strong></span>
        <span>{copy.unhandled}: <strong className="text-ink-primary">{unhandled}</strong></span>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={showHandled} onChange={(e) => setShowHandled(e.target.checked)} />
          {copy.showHandled}
        </label>
      </div>

      {rows.length === 0 ? (
        <p className="mt-8 text-sm text-ink-secondary">{copy.empty}</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-lg border border-border-subtle">
          <table className="w-full text-start text-sm">
            <thead className="bg-bg-muted text-ink-secondary">
              <tr>
                {Object.values(copy.cols).map((label) => (
                  <th key={label} className="px-3 py-2 text-start font-semibold">{label}</th>
                ))}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border-subtle align-top">
                  <td className="px-3 py-2 text-ink-secondary">{row.id}</td>
                  <td className="px-3 py-2 text-ink-secondary">{dateFormat.format(new Date(row.createdAt))}</td>
                  <td className="px-3 py-2">{row.kind === "car" ? copy.car : copy.property}</td>
                  <td className="px-3 py-2">{row.city}</td>
                  <td className="px-3 py-2" dir="ltr">{row.startMonth}</td>
                  <td className="px-3 py-2">{row.months}</td>
                  <td className="px-3 py-2" dir="ltr">{row.budgetMad ?? "—"}</td>
                  <td className="px-3 py-2">{row.name}</td>
                  <td className="px-3 py-2" dir="ltr">{row.email}</td>
                  <td className="px-3 py-2 text-xs" dir="ltr" title={row.emailReason ?? ""}>{row.emailStatus}</td>
                  <td className="px-3 py-2 text-xs">{row.handledAt ? copy.handledYes : copy.handledNo}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="rounded-md border border-border-subtle px-3 py-1 text-xs font-bold text-ink-primary hover:border-accent-clay hover:text-accent-clay"
                      onClick={() => mark.mutate({ id: row.id, handled: !row.handledAt })}
                      disabled={mark.isPending}
                    >
                      {row.handledAt ? copy.markNew : copy.markHandled}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
