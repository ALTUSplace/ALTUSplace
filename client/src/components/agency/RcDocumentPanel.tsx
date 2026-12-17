import { useRef, useState } from "react";
import { FileCheck2, FileWarning, Loader2, ShieldCheck, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { operationError, withTimeout } from "@/lib/mutationGuards";

/**
 * The registre de commerce, on the agency's own settings page.
 *
 * WHY THIS EXISTS
 *   Automatic verification starts with the RC: without a document the pipeline
 *   cannot clear a submission, so every listing would sit in the owner's queue
 *   forever. The API could already accept the file; there was nowhere to send it
 *   from, which made the whole feature inert.
 *
 * WHAT IT TELLS THE AGENCY, AND WHY EACH STATE IS DIFFERENT
 *   Nothing uploaded     → and the consequence, stated: submissions stay in review.
 *   Uploaded, unapproved → a wait, not a fault. "Nothing required from you."
 *   Approved             → done once per agency; listings then publish after the
 *                          automatic checks, and only an uncertain one comes back.
 *   Replaced             → the approval is bound to the exact file, so a new file
 *                          starts the wait again. Said plainly, so an agency that
 *                          swaps a document is not surprised by a fresh hold.
 *
 * The storage key and the hashes never reach the browser: the server projects
 * only the timestamps, the mime type, the size and whether the stored file is the
 * one the owner approved.
 */

const ACCEPTED = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
const MIN_BYTES = 20 * 1024;
const MAX_BYTES = 15 * 1024 * 1024;

/**
 * The four states the verifier distinguishes (`rcApprovalState`). "replaced" is
 * its own state on purpose: an approved agency that swaps its file loses the
 * approval, and telling it "approved" would be wrong the moment it uploads a new
 * document.
 */
export type RcState = "missing" | "pending" | "replaced" | "approved";

type RcSettings = {
  rcUploadedAt?: string | Date | null;
  rcMimeType?: string | null;
  rcSize?: number | null;
  rcVerifiedAt?: string | Date | null;
  rcState?: RcState | { state: RcState } | null;
} | null | undefined;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("تعذر قراءة الملف."));
    reader.readAsDataURL(file);
  });
}

function humanSize(bytes: number | null | undefined): string {
  if (!bytes || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RcDocumentPanel({ settings, onChanged }: { settings: RcSettings; onChanged: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const upload = trpc.agency.uploadRcDocument.useMutation();
  const remove = trpc.agency.deleteMyDocuments.useMutation();

  const uploadedAt = settings?.rcUploadedAt ? new Date(settings.rcUploadedAt) : null;
  // The state comes from the server, computed by the verifier's own helper; the
  // panel never derives it, so "approved" cannot survive a replaced file.
  const rawState = settings?.rcState;
  const state: RcState =
    typeof rawState === "string" ? rawState : rawState?.state ?? (uploadedAt ? "pending" : "missing");

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ACCEPTED.includes(file.type as (typeof ACCEPTED)[number])) {
      toast.error("اختر ملف PDF أو صورة JPG/PNG/WebP. / Choisissez un PDF ou une image JPG/PNG/WebP.");
      return;
    }
    if (file.size < MIN_BYTES) {
      toast.error("الملف صغير جداً (أقل من 20 كيلوبايت) وقد لا يكون مقروءاً. / Fichier trop petit (moins de 20 Ko).");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("الحد الأقصى 15 ميجابايت. / 15 Mo maximum.");
      return;
    }
    setBusy("upload");
    try {
      const contentBase64 = await fileToBase64(file);
      await withTimeout(
        upload.mutateAsync({
          fileName: file.name,
          mimeType: file.type as (typeof ACCEPTED)[number],
          contentBase64,
        }),
      );
      toast.success("تم رفع السجل التجاري. ستعتمده الإدارة مرة واحدة، ثم تُنشر إعلاناتكم آلياً بعد التحقق.");
      onChanged();
    } catch (error) {
      toast.error(operationError(error));
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    setBusy("delete");
    try {
      await withTimeout(remove.mutateAsync());
      toast.success("تم حذف الوثيقة من التخزين.");
      setConfirmDelete(false);
      onChanged();
    } catch (error) {
      // The server deletes the bytes first and only clears the row on success,
      // so a failure here means nothing was deleted and a retry is safe.
      toast.error(operationError(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-3xl border bg-card p-5 shadow-sm md:p-7" data-testid="rc-document-panel">
      <div className="mb-4 flex items-start gap-3">
        {state === "approved" ? (
          <ShieldCheck className="mt-0.5 h-6 w-6 text-emerald-600" />
        ) : state === "pending" || state === "replaced" ? (
          <FileCheck2 className="mt-0.5 h-6 w-6 text-amber-600" />
        ) : (
          <FileWarning className="mt-0.5 h-6 w-6 text-rose-600" />
        )}
        <div>
          <h2 className="text-xl font-bold">السجل التجاري (RC)</h2>
          <p className="text-sm text-muted-foreground" dir="ltr">
            Registre de commerce · Commercial register
          </p>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        يُعتمد السجل مرة واحدة لكل وكالة. بعد الاعتماد تُنشر إعلاناتكم تلقائياً بعد التحقق من الصور ومطابقة السيارة، وإن احتاج إعلان مراجعة بشرية يبقى في قائمة الإدارة مع السبب.
      </p>
      <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
        Validé une seule fois par agence. Ensuite vos annonces sont publiées après vérification automatique ; celles qui demandent un examen restent dans la file avec le motif.
      </p>

      <div className="mt-4 rounded-2xl border p-4">
        {state === "missing" ? (
          <>
            <Badge variant="outline" className="border-rose-200 bg-rose-50 font-bold text-rose-800">
              لم تُرفع أي وثيقة
            </Badge>
            <p className="mt-2 text-sm text-rose-900">
              بدون سجل تجاري معتمد لا يمكن نشر أي إعلان: كل إعلان يبقى في المراجعة.
            </p>
            <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
              Sans registre validé, aucune annonce ne peut être publiée : tout reste en attente.
            </p>
          </>
        ) : state === "replaced" ? (
          <>
            <Badge variant="outline" className="border-amber-200 bg-amber-50 font-bold text-amber-900">
              الوثيقة تغيّرت · بانتظار اعتماد جديد
            </Badge>
            <p className="mt-2 text-sm text-amber-900">
              رفعتم وثيقة جديدة بعد الاعتماد، لذلك عاد السجل إلى الانتظار: الاعتماد مرتبط بالملف نفسه. لا شيء مطلوب منكم إن كانت هذه هي الوثيقة الصحيحة.
            </p>
            <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
              New file after validation, so the approval no longer applies: it is bound to the exact document. Nothing required if this is the right file.
            </p>
            <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
              Uploaded {uploadedAt?.toLocaleString("fr-MA")} · {settings?.rcMimeType ?? "—"} · {humanSize(settings?.rcSize)}
            </p>
          </>
        ) : state === "pending" ? (
          <>
            <Badge variant="outline" className="border-amber-200 bg-amber-50 font-bold text-amber-900">
              مرفوع · بانتظار الاعتماد
            </Badge>
            <p className="mt-2 text-sm text-amber-900">
              وصلتنا الوثيقة. لا شيء مطلوب منك الآن؛ نعتمد سجل الوكالة مرة واحدة، وبعدها تُنشر إعلاناتكم آلياً.
            </p>
            <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
              Document reçu. Rien à faire : nous validons le registre une seule fois, ensuite vos annonces sont publiées automatiquement.
            </p>
            <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
              Uploaded {uploadedAt?.toLocaleString("fr-MA")} · {settings?.rcMimeType ?? "—"} · {humanSize(settings?.rcSize)}
            </p>
          </>
        ) : (
          <>
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 font-bold text-emerald-800">
              معتمد
            </Badge>
            <p className="mt-2 text-sm text-emerald-900">
              السجل التجاري معتمد. إعلاناتكم تُنشر تلقائياً بعد التحقق، وتعود إليكم مع السبب فقط عندما تحتاج مراجعة.
            </p>
            <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
              Registre validé. Vos annonces sont publiées après vérification, et reviennent avec le motif seulement si elles demandent un examen.
            </p>
            <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
              Approved {settings?.rcVerifiedAt ? new Date(settings.rcVerifiedAt).toLocaleDateString("fr-MA") : "—"}
              {uploadedAt ? ` · file uploaded ${uploadedAt.toLocaleDateString("fr-MA")}` : ""}
            </p>
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPTED.join(",")}
          className="hidden"
          onChange={handleFile}
        />
        <Button
          type="button"
          variant={state === "missing" ? "default" : "outline"}
          disabled={busy !== null}
          onClick={() => fileRef.current?.click()}
        >
          {busy === "upload" ? <Loader2 className="ms-2 h-4 w-4 animate-spin" /> : <Upload className="ms-2 h-4 w-4" />}
          {state === "missing" ? "رفع السجل التجاري" : "استبدال الوثيقة"}
        </Button>
        {state !== "missing" ? (
          confirmDelete ? (
            <span className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-900">
              حذف الوثيقة نهائياً؟ ستُحذف من التخزين، وتبقى الإعلانات في المراجعة حتى ترفع سجلاً جديداً.
              <Button type="button" size="sm" variant="destructive" disabled={busy !== null} onClick={handleDelete}>
                {busy === "delete" ? <Loader2 className="ms-1 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="ms-1 h-3.5 w-3.5" />}
                تأكيد الحذف
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                إلغاء
              </Button>
            </span>
          ) : (
            <Button type="button" variant="ghost" className="text-rose-700 hover:bg-rose-50" disabled={busy !== null} onClick={() => setConfirmDelete(true)}>
              <Trash2 className="ms-2 h-4 w-4" />
              حذف وثائقي
            </Button>
          )
        ) : null}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        PDF أو JPG/PNG/WebP، بين 20 كيلوبايت و15 ميجابايت. الوثيقة خاصة: لا يراها إلا حسابك والإدارة، ولا تُرسل إلى أي خدمة خارجية.
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground" dir="ltr">
        PDF or JPG/PNG/WebP, 20 KB to 15 MB. Private: only your account and the administration can read it, and it is never sent to an outside service.
      </p>
    </section>
  );
}

export default RcDocumentPanel;
