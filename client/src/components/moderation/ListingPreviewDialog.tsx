import { Badge } from "@/components/ui/badge";
import { listingFacts, listingPhotos, type PreviewListing } from "@/lib/listingPreview";
import { photosBelowMinimum } from "@shared/listingPhotoRules";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * The listing a moderator is about to approve or reject.
 *
 * The queue showed a title, a city and two buttons, so an approval was made
 * blind: no photo at a size anyone could judge, no description, no vehicle
 * fields. This is the page that was missing - every photo the listing has, the
 * agency, the price, the description and the vehicle details - with the same
 * approve and reject the queue already had, so the decision is made after
 * looking rather than before.
 *
 * Read-only: nothing here writes except the two decision buttons, which call the
 * handlers the queue already uses.
 */
export type { PreviewListing } from "@/lib/listingPreview";

export function ListingPreviewDialog({
  open,
  item,
  busy,
  onClose,
  onApprove,
  onReject,
}: {
  open: boolean;
  item: PreviewListing | null;
  busy?: boolean;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const photos = listingPhotos(item);
  const facts = item ? listingFacts(item) : [];
  // The same rule the server enforces, so the moderator is told before clicking
  // rather than after a 412.
  const photoRule = photosBelowMinimum({ category: item?.category, images: photos });

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      {/* This dialog's whole body is Arabic - the title, the photo rule, the
          three buttons - and it is pinned RTL for that reason. Its close control
          therefore takes its label from Arabic too: with the page in French the
          default label read «Fermer» next to a button saying «إغلاق». */}
      <DialogContent
        className="max-h-[90vh] max-w-3xl overflow-y-auto"
        dir="rtl"
        closeLabel="إغلاق"
      >
        <DialogHeader>
          <DialogTitle>{item?.title ?? "الإعلان"}</DialogTitle>
        </DialogHeader>

        {photos.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-sm text-ink-secondary">
            هذا الإعلان بلا صور. لا يمكن نشره بلا صورة.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {photos.map((photo: string, index: number) => (
              <a
                key={`${photo}-${index}`}
                href={photo}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-xl border"
                title="فتح الصورة بالحجم الكامل"
              >
                <img
                  src={photo}
                  alt={`${item?.title ?? "الإعلان"} — صورة ${index + 1}`}
                  loading="lazy"
                  className="h-64 w-full bg-slate-100 object-contain"
                />
              </a>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Badge variant={photoRule.short ? "destructive" : "outline"}>
            {photos.length} صورة{photoRule.short ? ` من ${photoRule.needed}` : ""}
          </Badge>
          <Badge variant="outline">#{String(item?.id ?? "?")}</Badge>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {facts.map((fact: { label: string; value: string }) => (
            <div key={fact.label} className="rounded-xl border p-3">
              <dt className="text-[10px] text-slate-500">{fact.label}</dt>
              <dd className="mt-1 text-sm font-bold text-ink-primary">{fact.value}</dd>
            </div>
          ))}
        </dl>

        <div className="rounded-xl border p-3">
          <p className="text-[10px] text-slate-500">الوصف</p>
          <p className="mt-1 whitespace-pre-line text-sm text-ink-primary">
            {item?.description?.trim() || "بلا وصف."}
          </p>
        </div>

        {photoRule.short ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            ما يمكنش نقبلو هاد الإعلان بـ{photoRule.found} تصاور: خاصنا {photoRule.needed} على الأقل.
            الإعلان كيبقى فقائمة المراجعة حتى تكمل التصاور.
          </p>
        ) : null}

        <DialogFooter className="flex-wrap gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            إغلاق
          </Button>
          <Button variant="destructive" onClick={onReject} disabled={busy}>
            رفض
          </Button>
          <Button
            onClick={onApprove}
            disabled={busy || photoRule.short}
            title={photoRule.short ? "زيد التصاور قبل ما تقبل الإعلان" : undefined}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            قبول
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
