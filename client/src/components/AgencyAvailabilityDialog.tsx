import { useEffect, useMemo, useState } from "react";
import { CalendarOff, Check, Copy, Link2, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import {
  mergeRanges,
  normalizeRange,
  parseStoredRanges,
  rangeDays,
  removeRange,
  type BlockedRange,
} from "@/lib/agencyAvailability";

/**
 * One car's availability panel for the agency dashboard: block dates by hand
 * (holidays, maintenance, an off-platform rental) and connect an external iCal
 * calendar in both directions.
 *
 * Both halves write to columns the public listing already reads, so a date
 * blocked here stops being bookable straight away — no second source of truth.
 */
export type AvailabilityCar = {
  id: number;
  title: string | null;
  availability?: string | null;
  icalImportedRanges?: string | null;
};

const SYNC_STATUS_LABEL: Record<string, string> = {
  never: "ما تمتش المزامنة بعد",
  ok: "آخر مزامنة نجحات",
  error: "آخر مزامنة فشلات",
};

export function AgencyAvailabilityDialog({
  car,
  open,
  onOpenChange,
  onSaved,
}: {
  car: AvailabilityCar | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}) {
  const [ranges, setRanges] = useState<BlockedRange[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [importUrl, setImportUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const manualRanges = useMemo(() => mergeRanges(parseStoredRanges(car?.availability)), [car?.availability]);
  const importedRanges = useMemo(() => parseStoredRanges(car?.icalImportedRanges), [car?.icalImportedRanges]);

  useEffect(() => {
    if (!open) return;
    setRanges(manualRanges);
    setStart("");
    setEnd("");
    setCopied(false);
  }, [open, car?.id, manualRanges]);

  const icalSettings = trpc.listings.getIcalSettings.useQuery(
    { listingId: car?.id ?? 0 },
    { enabled: open && !!car },
  );

  useEffect(() => {
    if (!open) return;
    setImportUrl(icalSettings.data?.icalImportUrl ?? "");
  }, [open, icalSettings.data?.icalImportUrl]);

  const saveAvailability = trpc.listings.setAvailability.useMutation({
    onSuccess: (result) => {
      setRanges(mergeRanges(result.blockedRanges));
      toast.success("الأيام المحجوبة تحفظات.");
      onSaved?.();
    },
    onError: (error) => toast.error(error.message || "تعذر حفظ التواريخ المحجوبة."),
  });
  const saveIcal = trpc.listings.saveIcalSettings.useMutation({
    onSuccess: () => {
      icalSettings.refetch();
      onSaved?.();
      toast.success("إعدادات iCal تحفظات.");
    },
    onError: (error) => toast.error(error.message || "تعذر حفظ إعدادات iCal."),
  });
  const syncIcal = trpc.listings.syncIcalNow.useMutation({
    onSuccess: (result) => {
      icalSettings.refetch();
      onSaved?.();
      if (result.synced) {
        const count = "count" in result ? result.count : 0;
        toast.success(`تزامنات ${count} فترة من التقويم الخارجي.`);
      } else {
        toast.error(("error" in result && result.error) || "ما قدرناش نقراو التقويم الخارجي.");
      }
    },
    onError: (error) => toast.error(error.message || "تعذرت المزامنة."),
  });

  const dirty = JSON.stringify(ranges) !== JSON.stringify(manualRanges);
  const exportUrl = icalSettings.data?.exportPath ? `${window.location.origin}${icalSettings.data.exportPath}` : "";

  const addRange = () => {
    const next = normalizeRange(start, end);
    if (!next) {
      toast.error("تاريخ النهاية خاصو يكون من بعد تاريخ البداية.");
      return;
    }
    setRanges((current) => mergeRanges([...current, next]));
    setStart("");
    setEnd("");
  };

  const copyExportUrl = async () => {
    try {
      await navigator.clipboard.writeText(exportUrl);
      setCopied(true);
      toast.success("الرابط تنسخ.");
    } catch {
      toast.error("ما قدرناش ننسخو الرابط — نسخو بيدك من الخانة.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarOff className="h-5 w-5 text-amber-500" />
            التوفر والتقويم — {car?.title ?? (car ? `سيارة #${car.id}` : "")}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="blocked" dir="rtl">
          <TabsList className="w-full justify-start rounded-2xl border bg-card p-1">
            <TabsTrigger value="blocked">الأيام المحجوبة</TabsTrigger>
            <TabsTrigger value="ical">تزامن iCal</TabsTrigger>
          </TabsList>

          <TabsContent value="blocked" className="space-y-4 pt-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              حجب التواريخ كيحيّد السيارة من الحجز فداك الأيام (عطلة، صيانة، كراء خارج المنصة). الزبون كيشوفها غير متاحة،
              وما كيقدرش يحجز فيها.
            </p>

            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs font-semibold">
                من
                <input
                  type="date"
                  value={start}
                  onChange={(event) => setStart(event.target.value)}
                  className="mt-1 block rounded-lg border bg-background px-2.5 py-1.5 text-sm"
                />
              </label>
              <label className="text-xs font-semibold">
                حتى
                <input
                  type="date"
                  value={end}
                  onChange={(event) => setEnd(event.target.value)}
                  className="mt-1 block rounded-lg border bg-background px-2.5 py-1.5 text-sm"
                />
              </label>
              <Button type="button" variant="outline" onClick={addRange} disabled={!start || !end}>
                زيد الفترة
              </Button>
            </div>

            {ranges.length === 0 ? (
              <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                ما كاين حتى تاريخ محجوب — السيارة متاحة كل نهار.
              </div>
            ) : (
              <ul className="space-y-2">
                {ranges.map((range) => (
                  <li
                    key={`${range.start}-${range.end}`}
                    className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2 text-sm"
                  >
                    <span className="font-semibold" dir="ltr">
                      {range.start} → {range.end}
                    </span>
                    <span className="text-xs text-muted-foreground">{rangeDays(range)} يوم</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setRanges((current) => removeRange(current, range))}
                      aria-label={`حيد الفترة من ${range.start}`}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            {importedRanges.length > 0 && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-900">
                <p className="font-bold">من التقويم الخارجي (iCal): {importedRanges.length} فترة محجوبة</p>
                <p className="mt-1">
                  هاد التواريخ كتجي أوتوماتيك من رابط iCal، وما كتتحيدش من هنا. باش تبدلها، بدل الرابط فخانة «تزامن iCal».
                </p>
              </div>
            )}

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                سد
              </Button>
              <Button
                type="button"
                onClick={() => car && saveAvailability.mutate({ listingId: car.id, blockedRanges: ranges })}
                disabled={!car || !dirty || saveAvailability.isPending}
              >
                {saveAvailability.isPending ? (
                  <Loader2 className="me-1 h-4 w-4 animate-spin" />
                ) : (
                  <Check className="me-1 h-4 w-4" />
                )}
                حفظ الأيام المحجوبة
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="ical" className="space-y-4 pt-4">
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold">
                <Link2 className="h-4 w-4 text-[var(--accent-green)]" />
                التصدير — حجوزات ALTUSplace فتقويم الوكالة
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                زيد هاد الرابط فتقويمك (Google Calendar، Outlook، Apple) باش الحجوزات المؤكدة تبان عندك أوتوماتيك. الرابط
                خاص — عطيه غير للتقويم ديالك.
              </p>
              {exportUrl ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    readOnly
                    value={exportUrl}
                    dir="ltr"
                    aria-label="رابط تصدير تقويم السيارة"
                    className="min-w-0 flex-1 rounded-lg border bg-muted/40 px-2.5 py-1.5 font-mono text-[11px]"
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={copyExportUrl}>
                    {copied ? <Check className="me-1 h-4 w-4" /> : <Copy className="me-1 h-4 w-4" />}
                    نسخ
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">الرابط كيتولد أول مرة كتحفظ إعدادات iCal لهاد السيارة.</p>
              )}
            </section>

            <section className="space-y-2 border-t pt-4">
              <h3 className="flex items-center gap-1.5 text-sm font-bold">
                <RefreshCw className="h-4 w-4 text-[var(--accent-green)]" />
                الاستيراد — تقويم خارجي كيحجب التواريخ
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                إذا كتسيّر حجوزات فتقويم آخر، دخل رابط iCal ديالو هنا: كل فترة فداك التقويم كتحجب نفس التواريخ فهاد
                السيارة. الرابط خاصو يكون HTTPS.
              </p>
              <input
                value={importUrl}
                onChange={(event) => setImportUrl(event.target.value)}
                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                dir="ltr"
                aria-label="رابط التقويم الخارجي"
                className="w-full rounded-lg border bg-background px-2.5 py-1.5 font-mono text-[11px]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={() =>
                    car && saveIcal.mutate({ listingId: car.id, importUrl: importUrl.trim() ? importUrl.trim() : null })
                  }
                  disabled={!car || saveIcal.isPending}
                >
                  {saveIcal.isPending && <Loader2 className="me-1 h-4 w-4 animate-spin" />}
                  حفظ الرابط
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => car && syncIcal.mutate({ listingId: car.id })}
                  disabled={!car || syncIcal.isPending || !icalSettings.data?.icalImportUrl}
                >
                  {syncIcal.isPending ? (
                    <Loader2 className="me-1 h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="me-1 h-4 w-4" />
                  )}
                  زامن دابا
                </Button>
              </div>
              <dl className="grid gap-1 rounded-xl border bg-muted/30 p-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">الحالة</dt>
                  <dd className="font-semibold">
                    {SYNC_STATUS_LABEL[icalSettings.data?.icalSyncStatus ?? "never"] ?? "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">آخر مزامنة</dt>
                  <dd className="font-semibold">
                    {icalSettings.data?.icalLastSyncedAt
                      ? new Date(icalSettings.data.icalLastSyncedAt).toLocaleString("ar-MA")
                      : "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">تواريخ مستوردة</dt>
                  <dd className="font-semibold">{importedRanges.length}</dd>
                </div>
                {icalSettings.data?.icalSyncError && (
                  <div className="flex justify-between gap-2 text-rose-700">
                    <dt>الخطأ</dt>
                    <dd className="max-w-[70%] text-end font-semibold" dir="ltr">
                      {icalSettings.data.icalSyncError}
                    </dd>
                  </div>
                )}
              </dl>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                ملاحظة: كل مرة كتبدل الرابط، التواريخ المستوردة القديمة كتمسح حتى تتم مزامنة جديدة.
              </p>
            </section>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
