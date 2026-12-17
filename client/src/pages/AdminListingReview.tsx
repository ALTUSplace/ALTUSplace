import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  Building2,
  Check,
  ExternalLink,
  ImageOff,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShieldX,
  UserRound,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { trpcUnbatched as trpc } from "@/lib/trpcUnbatched";
import { useAuth } from "@/_core/hooks/useAuth";
import { useDocumentTitle } from "@/lib/seo";
import { describeListingStatus, formatDuration, reviewTimingSentence } from "@shared/listingReview";
import { VerificationControls } from "@/components/moderation/VerificationControls";

/**
 * The owner's review queue for listing submissions.
 *
 * WHY A SECOND SCREEN
 *   `/admin/moderation` already lists pending listings, but a row there carries
 *   a title, a city and a price — not the things the decision actually turns on.
 *   The owner is being asked "may this appear on my site, under my name?", and
 *   that question needs the photographs at a size where a stock photo, a
 *   watermark or a plate number can be seen, plus who is submitting: an agency
 *   with a commercial register and a verified contact, or an account created ten
 *   minutes ago with no details at all.
 *
 * WHAT IT DELIBERATELY DOES NOT DO
 *   It does not approve anything by itself, and it has no bulk action. Every
 *   decision is one explicit click on one listing, which is the whole point of
 *   the gate: nothing an agency submits reaches the catalog without the owner
 *   saying so, here or on `/admin/moderation`.
 *
 * THE DECISION PATH IS SHARED
 *   Both screens call `admin.moderateListing`. It publishes (`Published`) or
 *   refuses with a mandatory reason, writes the decision and the reason onto the
 *   listing, records an audit entry, and notifies the agency with the reason so
 *   it can fix the listing instead of guessing.
 *
 * NOT COVERED BY TESTS
 *   This repo has no DOM and no React-testing library, so nothing here verifies
 *   that a dialog opens or that a button disables. The pure helpers this page
 *   depends on (`describeListingStatus`, `formatDuration`,
 *   `reviewTimingSentence`) are tested directly.
 */
const REJECTION_PRESETS = [
  "الصور غير واضحة أو لا تُظهر السيارة/العقار كما هو",
  "الصور تبدو مأخوذة من الإنترنت أو عليها علامة مائية",
  "البيانات ناقصة: السعر أو المدينة أو الوصف غير كافٍ",
  "السعر أو الشروط غير واقعية",
  "الإعلان مكرر",
] as const;

type RouterOutputs = inferRouterOutputs<AppRouter>;
type QueueItem = RouterOutputs["admin"]["listingReview"]["queue"]["items"][number];

export default function AdminListingReview() {
  useDocumentTitle("مراجعة الإعلانات | ALTUSplace");
  const { user, loading } = useAuth();
  const enabled = user?.role === "admin" || user?.role === "SUPER_ADMIN";

  const queue = trpc.admin.listingReview.queue.useQuery({ limit: 20 }, { enabled });
  const moderate = trpc.admin.moderateListing.useMutation({
    onSuccess: async (result) => {
      toast.success(
        result.status === "Rejected"
          ? "تم رفض الإعلان وأُرسل السبب إلى الوكالة."
          : "تم نشر الإعلان. ظاهر للزوار الآن، دون إعادة نشر للموقع.",
      );
      setRejecting(null);
      setReason("");
      await queue.refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const [rejecting, setRejecting] = useState<QueueItem | null>(null);
  const [reason, setReason] = useState("");

  const items = useMemo(() => queue.data?.items ?? [], [queue.data?.items]);
  const reviewInfo = queue.data?.reviewInfo;
  const pendingCount = queue.data?.counts.pending ?? 0;
  const shown = items.length;
  const timing = reviewTimingSentence(reviewInfo?.medianReviewHours ?? null, reviewInfo?.oldestWaitingHours ?? null);

  if (loading || !user) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="animate-spin text-cyan-500" />
      </div>
    );
  }
  if (!enabled) return null;

  return (
    <div dir="rtl" className="min-h-screen bg-[#f4f7f6] px-4 py-5 text-slate-900 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1200px] space-y-5">
        <header className="flex flex-col gap-4 rounded-2xl bg-brand-panel p-6 text-brand-panel-ink shadow-xl sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-3 flex items-center gap-2 text-accent-clay">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-xs font-bold uppercase tracking-[0.2em]">ALTUSplace / LISTING REVIEW</span>
            </div>
            {/* The base layer paints every h1 with --ink-primary, which is the
                dark reading colour; on the navy header the title needs the panel
                ink explicitly. */}
            <h1 className="text-3xl font-black tracking-tight text-brand-panel-ink">مراجعة الإعلانات قبل النشر</h1>
            <p className="mt-2 max-w-2xl text-sm text-brand-panel-ink/70">
              لا يظهر أي إعلان للزوار قبل موافقتك. راجع الصور وبيانات الوكالة، ثم انشر أو ارفض مع سبب يصل للوكالة.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              className="w-fit border-white/20 bg-transparent text-white hover:bg-white/10"
              onClick={() => queue.refetch()}
            >
              <RefreshCw className="ms-2 h-4 w-4" />
              تحديث
            </Button>
            <Link href="/admin">
              <Button className="w-fit bg-white/10 text-white hover:bg-white/20">لوحة الإدارة</Button>
            </Link>
          </div>
        </header>

        <VerificationControls />

        <section className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">بانتظار قرارك</p>
              <p className="mt-1 text-3xl font-black text-ink-primary">{pendingCount}</p>
              <p className="mt-1 text-[11px] text-ink-secondary">
                {shown < pendingCount ? `تُعرض أقدم ${shown} إعلاناً من ${pendingCount}` : "كل الإعلانات المعلّقة معروضة"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">أطول انتظار حالياً</p>
              <p className="mt-1 text-3xl font-black text-ink-primary">{formatDuration(reviewInfo?.oldestWaitingHours ?? null).ar}</p>
              <p className="mt-1 text-[11px] text-ink-secondary">{timing.ar}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">زمن المراجعة المعتاد</p>
              <p className="mt-1 text-3xl font-black text-ink-primary">
                {reviewInfo?.medianReviewHours === null || reviewInfo?.medianReviewHours === undefined
                  ? "—"
                  : formatDuration(reviewInfo.medianReviewHours).ar}
              </p>
              <p className="mt-1 text-[11px] text-ink-secondary">
                {reviewInfo?.sampleSize
                  ? `محسوب من ${reviewInfo.sampleSize} قرار في آخر ${reviewInfo.windowDays} يوماً`
                  : "لا قرارات سابقة بعد"}
              </p>
            </CardContent>
          </Card>
        </section>

        {queue.isError ? (
          <Card>
            <CardContent className="p-6 text-sm text-rose-700">
              تعذر تحميل قائمة المراجعة. أعد المحاولة قبل اعتبار القائمة فارغة.
            </CardContent>
          </Card>
        ) : null}

        {queue.isLoading ? (
          <Card>
            <CardContent className="grid min-h-32 place-items-center">
              <Loader2 className="animate-spin text-cyan-500" />
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="grid min-h-32 place-items-center text-center text-sm text-ink-secondary">
              <div>
                <p className="font-bold text-ink-primary">لا يوجد إعلان بانتظار المراجعة</p>
                <p className="mt-1">كل ما أرسلته الوكالات تمت مراجعته.</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <SubmissionCard
                key={item.id}
                item={item}
                busy={moderate.isPending}
                onApprove={() => moderate.mutate({ listingId: item.id, status: "Published" })}
                onReject={() => {
                  setRejecting(item);
                  setReason("");
                }}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={rejecting !== null} onOpenChange={(open) => { if (!open) setRejecting(null); }}>
        <DialogContent dir="rtl" className="max-w-xl">
          <DialogHeader>
            <DialogTitle>رفض الإعلان — {rejecting?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-ink-secondary">
              السبب يُرسل إلى الوكالة داخل الإشعار، ويظهر على لوحتها أسفل الإعلان، حتى تصحّحه وتعيد إرساله.
            </p>
            <div className="flex flex-wrap gap-2">
              {REJECTION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason((current) => (current ? `${current}\n${preset}` : preset))}
                  className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400"
                >
                  {preset}
                </button>
              ))}
            </div>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={4}
              maxLength={500}
              placeholder="اكتب سبباً واضحاً ومحدداً (مثال: صورتان مأخوذتان من الإنترنت، والصورتان الباقيتان لا تُظهران لوحة السيارة)."
            />
            <p className="text-[11px] text-slate-500">{reason.trim().length}/500 — السبب إلزامي.</p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRejecting(null)}>إلغاء</Button>
            <Button
              className="bg-rose-600 font-bold text-white hover:bg-rose-500"
              disabled={!reason.trim() || moderate.isPending}
              onClick={() => {
                if (!rejecting) return;
                moderate.mutate({ listingId: rejecting.id, status: "Rejected", reason: reason.trim() });
              }}
            >
              <X className="ms-1 h-4 w-4" />
              رفض وإرسال السبب
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function SubmissionCard({
  item,
  busy,
  onApprove,
  onReject,
}: {
  item: QueueItem;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const review = describeListingStatus(item.status);
  const photos = useMemo(() => {
    const list = [item.imageUrl, ...((item.images ?? []) as string[])].filter(
      (value): value is string => typeof value === "string" && value.trim().length > 0,
    );
    return Array.from(new Set(list));
  }, [item.imageUrl, item.images]);
  const [active, setActive] = useState(0);
  const main = photos[Math.min(active, Math.max(photos.length - 1, 0))];
  const waiting = formatDuration(item.waitingHours ?? null).ar;
  const price = item.category === "car" ? `${item.pricePerDay} د.م. / يوم` : `${item.pricePerMonth ?? item.pricePerDay} د.م. / شهر`;
  const terms = item.category === "car"
    ? [
        item.fuelType ? `الوقود: ${item.fuelType}` : null,
        item.transmission ? `ناقل الحركة: ${item.transmission}` : null,
        item.mileagePolicy === "unlimited" ? "الكيلومترات: غير محدودة" : item.mileageKmPerDay ? `الكيلومترات: ${item.mileageKmPerDay}/يوم` : null,
        `الضمان: ${item.depositAmount ?? "—"} د.م.`,
        `الفرانشيز: ${item.franchiseAmount ?? "—"} د.م.`,
        `السن الأدنى: ${item.minDriverAge ?? "—"}`,
        `الرخصة: ${item.minLicenceYears ?? 0} سنة`,
        `الإلغاء: ${item.cancellationPolicy ?? "—"}`,
        `تأكيد الحجز: ${item.confirmationMode === "instant" ? "فوري" : "بطلب"}`,
      ]
    : [
        item.propertyType ? `النوع: ${item.propertyType}` : null,
        item.rooms ? `الغرف: ${item.rooms}` : null,
        item.rentalPeriod ? `مدة الكراء: ${item.rentalPeriod}` : null,
      ];

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b bg-white/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="truncate text-lg">{item.title}</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              #{item.id} · {item.category === "car" ? "سيارة" : "عقار"} · <MapPin className="inline h-3 w-3" /> {item.city || "مدينة غير محددة"} · {price}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-amber-200 bg-amber-50 font-bold text-amber-900">
              {review.reviewLabel.ar} · {review.reviewLabel.fr}
            </Badge>
            <Badge variant="secondary" className="font-normal">بانتظارك منذ {waiting}</Badge>
          </div>
          {item.reviewNotes ? (
            // The verifier writes its reason here. On a held row that sentence is
            // an explanation of the wait, not a refusal — the agency is told the
            // same thing, so the owner reads it in the same words.
            <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-900">
              سبب الإحالة: {item.reviewNotes}
            </p>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-5 p-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div>
          {main ? (
            <>
              <a href={main} target="_blank" rel="noreferrer" className="group relative block">
                <img
                  src={main}
                  alt={`صورة ${item.title}`}
                  className="h-[320px] w-full rounded-xl border bg-slate-100 object-contain sm:h-[380px]"
                />
                <span className="absolute bottom-2 end-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[11px] text-white opacity-0 transition group-hover:opacity-100">
                  <ExternalLink className="h-3 w-3" /> فتح بالحجم الكامل
                </span>
              </a>
              {photos.length > 1 ? (
                <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                  {photos.map((photo, index) => (
                    <button
                      key={photo}
                      type="button"
                      onClick={() => setActive(index)}
                      aria-label={`عرض الصورة ${index + 1}`}
                      aria-pressed={index === active}
                      className={`shrink-0 overflow-hidden rounded-lg border-2 ${index === active ? "border-accent-clay" : "border-transparent"}`}
                    >
                      <img src={photo} alt="" className="h-16 w-24 object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
              <p className="mt-1 text-[11px] text-slate-500">{photos.length} صورة مرفقة.</p>
            </>
          ) : (
            <div className="grid h-[320px] place-items-center rounded-xl border border-dashed bg-slate-50 text-slate-400">
              <div className="text-center text-sm">
                <ImageOff className="mx-auto mb-2 h-8 w-8" />
                لا توجد صورة مرفقة بهذا الإعلان
              </div>
            </div>
          )}

          <div className="mt-3 rounded-xl border bg-slate-50/60 p-3">
            <p className="text-xs font-bold text-slate-700">الوصف</p>
            <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{item.description?.trim() || "لم تكتب الوكالة وصفاً."}</p>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {(terms.filter(Boolean) as string[]).map((term) => (
              <span key={term} className="rounded-full border bg-white px-2.5 py-1 text-[11px] text-slate-700">{term}</span>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Building2 className="h-3.5 w-3.5" /> الوكالة المُرسِلة
            </p>
            <p className="mt-2 text-sm font-bold text-ink-primary">{item.agencyName || item.ownerName || `مستخدم #${item.ownerId}`}</p>
            <ul className="mt-1 space-y-1 text-xs text-slate-600">
              <li className="flex items-center gap-1.5"><UserRound className="h-3 w-3" /> المسؤول: {item.ownerName || "غير محدد"}</li>
              <li className="flex items-center gap-1.5">
                <Phone className="h-3 w-3" />
                {item.agencyPhone ? <a className="underline" href={`tel:${item.agencyPhone}`} dir="ltr">{item.agencyPhone}</a> : "لا يوجد هاتف مسجل"}
              </li>
              <li className="flex items-center gap-1.5">
                <Mail className="h-3 w-3" />
                {item.agencyEmail || item.ownerEmail ? (
                  <a className="underline" href={`mailto:${item.agencyEmail || item.ownerEmail}`} dir="ltr">{item.agencyEmail || item.ownerEmail}</a>
                ) : "لا يوجد بريد مسجل"}
              </li>
              <li>السجل التجاري: {item.commercialRegister || <span className="text-amber-700">غير مُدخل</span>}</li>
              <li>العنوان: {item.agencyAddress || "غير مُدخل"}</li>
              <li>عضو منذ: {item.ownerCreatedAt ? new Date(item.ownerCreatedAt).toLocaleDateString("fr-MA") : "غير معروف"}</li>
            </ul>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.ownerKycStatus === "verified" ? (
                <Badge className="bg-emerald-100 text-emerald-800"><ShieldCheck className="ms-1 h-3 w-3" />هوية موثقة</Badge>
              ) : (
                <Badge variant="outline" className="border-amber-300 text-amber-800"><ShieldX className="ms-1 h-3 w-3" />هوية غير موثقة</Badge>
              )}
              {item.ownerAccountStatus && item.ownerAccountStatus !== "active" ? (
                <Badge variant="destructive">الحساب {item.ownerAccountStatus}</Badge>
              ) : null}
              {!item.commercialRegister ? (
                <Badge variant="outline" className="border-amber-300 text-amber-800">بدون سجل تجاري</Badge>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
            <p>
              أُرسل للمراجعة: {item.reviewSubmittedAt ? new Date(item.reviewSubmittedAt).toLocaleString("fr-MA") : new Date(item.createdAt).toLocaleString("fr-MA")}
            </p>
            <p className="mt-1">الانتظار: {waiting}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              النشر من هنا فوري: يتحول الإعلان إلى «منشور» ويظهر في الكتالوج دون إعادة نشر للموقع.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="flex-1 bg-emerald-600 font-bold text-white hover:bg-emerald-500" disabled={busy} onClick={onApprove}>
              <Check className="ms-1 h-4 w-4" />
              نشر الآن
            </Button>
            <Button variant="outline" className="flex-1 border-rose-300 font-bold text-rose-700 hover:bg-rose-50" disabled={busy} onClick={onReject}>
              <X className="ms-1 h-4 w-4" />
              رفض مع سبب
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
