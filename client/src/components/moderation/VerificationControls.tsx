import { useState } from "react";
import { AlertTriangle, Check, FileCheck2, Loader2, Power, ShieldX, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { trpcUnbatched as trpc } from "@/lib/trpcUnbatched";
import { AGENCY_MESSAGES, verdictForCode } from "@shared/listingVerification";

/**
 * The two controls automatic verification needs on the owner's side.
 *
 * 1. THE KILL SWITCH. Off means every submission goes back to his queue: nothing
 *    publishes without him. The switch shows the position that is actually in
 *    force, including the case where `AUTO_PUBLISH_LISTINGS=off` in the
 *    environment overrides the database row — a switch that reads "on" while an
 *    operator has forced it off is a lie, and this screen exists because of one.
 *    Both values come from the verifier's own helpers, so the rule is read once.
 *
 * 2. THE RC QUEUE. The pipeline can check that an RC is attached and that it is
 *    the file the owner approved, but it will not read the document (Kamal ruled
 *    that out), so approval is his, once per agency. The alert that says "approve
 *    it once" used to lead to a screen with nothing to click; this is the list.
 *    Rejection uses the verifier's own reason codes, so the message the agency
 *    receives is the same quality as an automatic one.
 */

const REJECT_CODES = ["rc_unreadable", "rc_name_mismatch", "rc_number_mismatch", "rc_expired"] as const;
type RejectCode = (typeof REJECT_CODES)[number];

const CODE_LABEL: Record<RejectCode, { ar: string; fr: string }> = {
  rc_unreadable: { ar: "الوثيقة غير قابلة للقراءة", fr: "Document illisible" },
  rc_name_mismatch: { ar: "اسم الشركة لا يطابق اسم الوكالة", fr: "Raison sociale différente du nom de l'agence" },
  rc_number_mismatch: { ar: "رقم السجل لا يطابق الرقم المسجل", fr: "Numéro de registre différent de celui du compte" },
  rc_expired: { ar: "الوثيقة قديمة", fr: "Document trop ancien" },
};

function humanSize(bytes: number | null | undefined): string {
  if (!bytes || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function VerificationControls() {
  const settings = trpc.admin.verificationSettings.useQuery();
  const pending = trpc.admin.pendingRcDocuments.useQuery();

  const setAutoPublish = trpc.admin.setAutoPublish.useMutation({
    onSuccess: async (result) => {
      toast.success(
        result.autoPublishEnabled
          ? "تم تشغيل النشر الآلي: الإعلانات التي تجتاز كل الفحوص تُنشر دون مراجعة."
          : "تم إيقاف النشر الآلي: كل إعلان جديد يعود إلى قائمة المراجعة.",
      );
      await settings.refetch();
    },
    onError: (error) => toast.error(error.message),
  });
  const approveRc = trpc.admin.approveAgencyRc.useMutation({
    onSuccess: async () => {
      toast.success("تم اعتماد السجل التجاري. إعلانات هذه الوكالة تُنشر آلياً بعد التحقق.");
      await pending.refetch();
    },
    onError: (error) => toast.error(error.message),
  });
  const rejectRc = trpc.admin.rejectAgencyRc.useMutation({
    onSuccess: async () => {
      toast.success("تم رفض الوثيقة وأُرسل السبب إلى الوكالة.");
      setRejecting(null);
      setNote("");
      await pending.refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const [rejecting, setRejecting] = useState<{ userId: number; label: string } | null>(null);
  const [code, setCode] = useState<RejectCode>("rc_unreadable");
  const [note, setNote] = useState("");

  // The switch shows what the owner set (`rowEnabled`), not the effective value:
  // the environment can force automation off, and a switch that jumps to "off"
  // on its own would look like it moved without him touching it.
  const autoOn = settings.data?.rowEnabled !== false;
  const forcedOff = settings.data?.disabledByEnv === true;
  const effectiveOff = settings.data?.effectiveEnabled === false && !forcedOff;

  return (
    <div className="space-y-4">
      <KillSwitchCard
        rowEnabled={autoOn}
        effectiveEnabled={settings.data?.effectiveEnabled !== false}
        disabledByEnv={forcedOff}
        loading={settings.isLoading}
        failed={settings.isError}
        pending={setAutoPublish.isPending}
        onToggle={(next) => setAutoPublish.mutate({ enabled: next })}
      />
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
            <FileCheck2 className="h-5 w-5 text-accent-clay" />
            سجلات تجارية بانتظار اعتمادك
            <Badge variant="secondary">{pending.data?.length ?? 0}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-slate-600">
            الوثيقة لا تُقرأ آلياً ولا تُرسل إلى أي خدمة خارجية، لذلك اعتمادها يدوي مرة واحدة لكل وكالة. بعد الاعتماد تُنشر إعلاناتها آلياً بعد الفحوص.
          </p>
          {pending.isLoading ? (
            <div className="grid place-items-center py-6"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></div>
          ) : pending.data?.length ? (
            pending.data.map((row) => (
              <div key={row.userId} className="flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink-primary">{row.agencyName || row.ownerName || `وكالة #${row.userId}`}</p>
                  <p className="text-xs text-slate-500" dir="ltr">
                    {row.email ?? "—"} · {row.phone ?? "—"} · RC {row.commercialRegister ?? "—"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    رُفع {row.uploadedAt ? new Date(row.uploadedAt).toLocaleString("fr-MA") : "—"} · {humanSize(row.size)} · {row.mimeType ?? "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {row.approved ? (
                    <Badge variant="outline" className="border-emerald-200 bg-emerald-50 font-bold text-emerald-800">
                      معتمد {row.verifiedAt ? `· ${new Date(row.verifiedAt).toLocaleDateString("fr-MA")}` : ""}
                    </Badge>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        className="bg-emerald-600 font-bold text-white hover:bg-emerald-500"
                        disabled={approveRc.isPending}
                        onClick={() => approveRc.mutate({ userId: row.userId })}
                      >
                        <Check className="ms-1 h-4 w-4" />
                        اعتماد السجل
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-rose-300 text-rose-700 hover:bg-rose-50"
                        disabled={rejectRc.isPending}
                        onClick={() => {
                          setRejecting({ userId: row.userId, label: row.agencyName || row.ownerName || `#${row.userId}` });
                          setCode("rc_unreadable");
                          setNote("");
                        }}
                      >
                        <X className="ms-1 h-4 w-4" />
                        رفض مع سبب
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="rounded-xl border border-dashed p-4 text-center text-sm text-slate-500">لا توجد وثائق بانتظار الاعتماد.</p>
          )}
        </CardContent>
      </Card>

      <Dialog open={rejecting !== null} onOpenChange={(open) => { if (!open) setRejecting(null); }}>
        <DialogContent dir="rtl" className="max-w-xl">
          <DialogHeader>
            <DialogTitle>رفض السجل التجاري — {rejecting?.label}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-ink-secondary">
              اختر السبب: تُرسل الوكالة نفس الجملة التي كان سيرسلها التحقق الآلي، مع ما يجب فعله.
            </p>
            <div className="space-y-2">
              {REJECT_CODES.map((value) => {
                // The sentence and the action come from the verifier's module at
                // render time, never from a copy kept here: it reclassifies codes
                // as it learns (rc_name_mismatch and friends moved from holds to
                // refusals), and a cached sentence would then be wrong.
                const message = AGENCY_MESSAGES[value];
                const verdict = verdictForCode(value);
                return (
                  <label key={value} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm ${code === value ? "border-accent-clay bg-amber-50/40" : ""}`}>
                    <input type="radio" name="rc-reject-code" checked={code === value} onChange={() => setCode(value)} className="mt-1" />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{CODE_LABEL[value].ar}</span>
                        <Badge
                          variant="outline"
                          className={verdict === "fail" ? "border-rose-200 bg-rose-50 text-[11px] text-rose-800" : "border-amber-200 bg-amber-50 text-[11px] text-amber-900"}
                        >
                          {verdict === "fail" ? "رفض · على الوكالة التصحيح" : "انتظار · لا تصحيح مطلوب"}
                        </Badge>
                      </span>
                      <span className="mt-1 block text-xs text-slate-700">{message.ar}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-600">{message.actionAr}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-500" dir="ltr">{message.fr}</span>
                      <span className="block text-[11px] text-slate-500" dir="ltr">{message.actionFr}</span>
                      <span className="block text-[11px] text-slate-400" dir="ltr">{message.en} {message.actionEn}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="ملاحظة داخلية اختيارية تُسجَّل في سجل التدقيق (لا تُرسل للوكالة)."
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRejecting(null)}>إلغاء</Button>
            <Button
              className="bg-rose-600 font-bold text-white hover:bg-rose-500"
              disabled={rejectRc.isPending}
              onClick={() => {
                if (!rejecting) return;
                rejectRc.mutate({ userId: rejecting.userId, code, ...(note.trim() ? { note: note.trim() } : {}) });
              }}
            >
              إرسال القرار وإبلاغ الوكالة
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


/**
 * The kill switch, as a presentation of four facts: the effective position, the
 * environment override, whether the read failed, and whether a change is in
 * flight. Props rather than hooks so every state can be inspected directly —
 * "off", "forced off by the environment", and "could not read" are the three
 * states a person must be able to tell apart before touching it.
 */
export function KillSwitchCard({
  rowEnabled,
  effectiveEnabled,
  disabledByEnv,
  loading = false,
  failed = false,
  pending = false,
  onToggle,
}: {
  /** What the owner set. This is the switch position. */
  rowEnabled: boolean;
  /** What the verifier will actually do. Differs when the environment overrides. */
  effectiveEnabled: boolean;
  disabledByEnv: boolean;
  loading?: boolean;
  failed?: boolean;
  pending?: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <Card data-testid="kill-switch">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          <Power className="h-5 w-5 text-accent-clay" />
          النشر الآلي
          <Badge
            variant="outline"
            className={rowEnabled ? "border-emerald-200 bg-emerald-50 font-bold text-emerald-800" : "border-amber-200 bg-amber-50 font-bold text-amber-900"}
          >
            {rowEnabled ? "مُشغّل" : "متوقف"}
          </Badge>
          {loading ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : null}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-slate-600">
          {rowEnabled
            ? "الإعلان الذي يجتاز كل الفحوص (السجل التجاري، الصور، مطابقة السيارة) يُنشر دون أن تراه. أي شك يبقى في قائمتك مع السبب."
            : "كل إعلان يعود إلى قائمتك، حتى لو اجتاز كل الفحوص. لا شيء يُنشر دونك."}
        </p>
        <p className="text-xs text-slate-500" dir="ltr">
          {rowEnabled
            ? "A submission that passes every check (RC, photos, vehicle match) publishes without you seeing it. Any doubt stays in your queue with the reason."
            : "Every submission returns to your queue, even when it passes every check. Nothing publishes without you."}
        </p>
        {disabledByEnv ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>المتغير AUTO_PUBLISH_LISTINGS في البيئة يفرض الإيقاف.</strong> المفتاح هنا لا يستطيع تشغيله حتى يُزال المتغير.
              <span className="mt-1 block text-xs" dir="ltr">
                The AUTO_PUBLISH_LISTINGS environment variable forces this off. This switch cannot turn it on until that variable is removed.
              </span>
            </span>
          </div>
        ) : null}
        {rowEnabled && !effectiveEnabled && !disabledByEnv ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              المفتاح مُشغّل، لكن التحقق لا ينشر الآن (قراءة الإعدادات فشلت لحظياً أو الفحص الخارجي غير متاح). الإعلانات تبقى في قائمتك.
              <span className="mt-1 block text-xs" dir="ltr">
                The switch is on, but nothing is publishing right now (the settings read failed or external checks are unavailable). Submissions stay in your queue.
              </span>
            </span>
          </div>
        ) : null}
        {failed ? (
          <p className="text-sm text-rose-700">تعذر قراءة الحالة الحالية. لا تغيّر المفتاح قبل أن تُقرأ: قد يظهر مُشغّلاً وهو متوقف.</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={rowEnabled ? "outline" : "default"}
            disabled={pending || loading || failed || disabledByEnv}
            onClick={() => onToggle(!rowEnabled)}
          >
            {pending ? <Loader2 className="ms-2 h-4 w-4 animate-spin" /> : rowEnabled ? <ShieldX className="ms-2 h-4 w-4" /> : <Check className="ms-2 h-4 w-4" />}
            {rowEnabled ? "إيقاف النشر الآلي وإرجاع كل شيء إليّ" : "تشغيل النشر الآلي"}
          </Button>
          <span className="text-xs text-slate-500">يُسجَّل التغيير في سجل التدقيق، ويظهر للوكالات في إشعاراتها.</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default VerificationControls;
