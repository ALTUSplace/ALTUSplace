import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Building2, ImagePlus, Loader2, Save, ShieldCheck, MapPin, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { operationError, withTimeout } from "@/lib/mutationGuards";
import { normalizeWaNumber } from "@/lib/whatsapp";
import { useDocumentTitle } from "@/lib/seo";
import { RcDocumentPanel } from "@/components/agency/RcDocumentPanel";

const initialForm = {
  agencyName: "",
  agencyPhone: "",
  agencyEmail: "",
  agencyAddress: "",
  agencyWebsite: "",
  agencyLatitude: "",
  agencyLongitude: "",
  agencyHours: "",
  commercialRegister: "",
  whatsappPhone: "",
  whatsappNumber: "",
};

type AgencyForm = typeof initialForm;

type LogoMime = "image/jpeg" | "image/png" | "image/webp";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("تعذر قراءة ملف الشعار."));
    reader.readAsDataURL(file);
  });
}

export default function AgencySettings() {
  useDocumentTitle("إعدادات الوكالة | ALTUSplace");
  const { user, loading: authLoading } = useAuth({
    redirectOnUnauthenticated: true,
    redirectPath: "/become-agency",
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const settingsQuery = trpc.agency.settings.useQuery(undefined, { enabled: !!user });
  const updateSettings = trpc.agency.updateSettings.useMutation({
    onSuccess: async () => {
      await settingsQuery.refetch();
      toast.success("تم حفظ إعدادات الوكالة بنجاح.");
    },
  });
  const uploadLogo = trpc.storage.uploadAgencyLogo.useMutation({
    onSuccess: async () => {
      await settingsQuery.refetch();
      toast.success("تم تحديث شعار الوكالة.");
    },
  });
  const [form, setForm] = useState<AgencyForm>(initialForm);
  const [formSynced, setFormSynced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [settingsLoadTimedOut, setSettingsLoadTimedOut] = useState(false);

  // If the agency settings fetch never settles, stop the spinner and let the
  // user retry instead of leaving the page loading forever.
  useEffect(() => {
    if (!settingsQuery.isLoading) {
      setSettingsLoadTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setSettingsLoadTimedOut(true), 15_000);
    return () => clearTimeout(timer);
  }, [settingsQuery.isLoading]);

  // Hydrate the form from the server only once, so background refetches
  // (e.g. window refocus) never wipe in-progress edits mid-typing.
  useEffect(() => {
    const data = settingsQuery.data;
    if (!data || formSynced) return;
    setForm({
      agencyName: data.agencyName ?? "",
      agencyPhone: data.agencyPhone ?? "",
      agencyEmail: data.agencyEmail ?? "",
      agencyAddress: data.agencyAddress ?? "",
      agencyWebsite: data.agencyWebsite ?? "",
      agencyLatitude: data.agencyLatitude ?? "",
      agencyLongitude: data.agencyLongitude ?? "",
      agencyHours: data.agencyHours ?? "",
      commercialRegister: data.commercialRegister ?? "",
      whatsappPhone: data.whatsappPhone ?? "",
      whatsappNumber: data.whatsappNumber ?? "",
    });
    setFormSynced(true);
  }, [settingsQuery.data, formSynced]);

  if (authLoading) {
    return <div className="container grid min-h-[50vh] place-items-center" dir="rtl">جاري تحميل إعدادات الوكالة...</div>;
  }
  if (!user) {
    // Unauthenticated visitors are auto-redirected to /become-agency by useAuth;
    // this is only a fallback while the redirect navigates.
    return <div className="container grid min-h-[50vh] place-items-center p-6 text-center" dir="rtl"><p>يرجى تسجيل الدخول للوصول إلى إعدادات الوكالة.</p><Link href="/become-agency" className="mt-4"><Button className="bg-[var(--brand-amber)] text-[var(--primary-ink)]">إنشاء حساب وكالة</Button></Link></div>;
  }
  if (user.role !== "owner" && user.role !== "admin" && user.role !== "partner") {
    return <div className="container grid min-h-[50vh] place-items-center p-6 text-center" dir="rtl"><p>هذه الصفحة مخصصة لأصحاب الوكالات.</p><Link href="/become-agency" className="mt-4"><Button className="bg-[var(--brand-amber)] text-[var(--primary-ink)]">إنشاء حساب وكالة</Button></Link></div>;
  }
  if (settingsQuery.isLoading && !settingsLoadTimedOut) {
    return <div className="container grid min-h-[50vh] place-items-center" dir="rtl">جاري تحميل إعدادات الوكالة...</div>;
  }
  if (settingsQuery.isError || settingsLoadTimedOut) {
    return <div className="container grid min-h-[50vh] place-items-center p-6 text-center" dir="rtl">
      <div className="space-y-3"><p className="font-bold">تعذر تحميل إعدادات الوكالة.</p><p className="text-sm text-muted-foreground">تحقق من اتصالك بالإنترنت ثم أعد المحاولة.</p><Button onClick={() => { setSettingsLoadTimedOut(false); settingsQuery.refetch(); }}>إعادة المحاولة</Button></div>
    </div>;
  }

  const updateField = (field: keyof AgencyForm, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (form.whatsappPhone.trim()) {
      const digits = form.whatsappPhone.replace(/\D/g, "");
      if (digits.length < 8 || digits.length > 15) {
        toast.error("رقم الواتساب غير صالح - أدخل الرقم بالصيغة الدولية مثال +212 6XXXXXXXXX.");
        return;
      }
    }
    if (form.whatsappNumber.trim() && normalizeWaNumber(form.whatsappNumber) === null) {
      toast.error("رقم الواتساب غير صالح - أدخل 06XXXXXXXX أو +2126XXXXXXXX.");
      return;
    }
    setSaving(true);
    try {
      await withTimeout(updateSettings.mutateAsync(Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim() || null])) as AgencyForm));
    } catch (error) {
      toast.error(operationError(error));
    } finally {
      setSaving(false);
    }
  };
  const handleLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type as LogoMime)) {
      toast.error("اختر صورة JPG أو PNG أو WebP.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("يجب ألا يتجاوز حجم الشعار 3 ميجابايت.");
      return;
    }
    let contentBase64: string;
    try {
      contentBase64 = await fileToBase64(file);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تجهيز الشعار.");
      return;
    }
    setUploading(true);
    try {
      await withTimeout(uploadLogo.mutateAsync({ fileName: file.name, mimeType: file.type as LogoMime, contentBase64 }));
    } catch (error) {
      toast.error(operationError(error));
    } finally {
      setUploading(false);
    }
  };

  return <div className="container max-w-4xl space-y-6 py-6 md:py-10" dir="rtl">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <Link href="/host" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowRight className="h-4 w-4" />العودة إلى لوحة المالك</Link>
        <p className="text-sm text-muted-foreground">إعدادات الحساب التجاري</p>
        <h1 className="text-3xl font-black tracking-tight">إعدادات الوكالة</h1>
      </div>
      <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><ShieldCheck className="h-5 w-5" />بياناتك خاصة بحسابك</div>
    </div>

    {/* The registre de commerce, before anything else: without an approved one
        no submission can publish, so it is the first thing an agency needs. */}
    <RcDocumentPanel settings={settingsQuery.data} onChanged={() => void settingsQuery.refetch()} />

    <section className="rounded-3xl border bg-card p-5 shadow-sm md:p-7">
      <div className="mb-6 flex items-center gap-3"><Building2 className="h-6 w-6 text-[var(--brand-amber)]" /><div><h2 className="text-xl font-bold">هوية الوكالة</h2><p className="text-sm text-muted-foreground">هذه البيانات تساعد الزبناء على التعرف على وكالتك بعد تأكيد الحجز.</p></div></div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="grid h-28 w-28 shrink-0 place-items-center overflow-hidden rounded-3xl border-2 border-dashed bg-muted/40">
          {settingsQuery.data?.agencyLogoUrl ? <img src={settingsQuery.data.agencyLogoUrl} alt="شعار الوكالة" className="h-full w-full object-contain" /> : <Building2 className="h-10 w-10 text-muted-foreground" />}
        </div>
        <div><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleLogo} /><Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading || saving}><ImagePlus className="ms-2 h-4 w-4" />{uploading ? <><Loader2 className="ms-1 h-4 w-4 animate-spin" />جاري رفع الشعار...</> : "تغيير الشعار"}</Button><p className="mt-2 text-xs text-muted-foreground">JPG أو PNG أو WebP، بحد أقصى 3MB.</p></div>
      </div>
    </section>

    <form onSubmit={submit} className="space-y-6 rounded-3xl border bg-card p-5 shadow-sm md:p-7">
      <div><h2 className="text-xl font-bold">بيانات الاتصال</h2><p className="mt-1 text-sm text-muted-foreground">يمكنك تعديل هذه البيانات في أي وقت من دون تغيير إعلاناتك.</p></div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="اسم الوكالة" value={form.agencyName} onChange={(value) => updateField("agencyName", value)} placeholder="مثال: ALTUSplace Casablanca" />
        <Field label="الهاتف" value={form.agencyPhone} onChange={(value) => updateField("agencyPhone", value)} placeholder="+212 6..." dir="ltr" inputMode="tel" />
        <Field label="البريد الإلكتروني" value={form.agencyEmail} onChange={(value) => updateField("agencyEmail", value)} placeholder="contact@agency.ma" type="email" dir="ltr" />
        <Field label="واتساب (إشعارات الحجز)" value={form.whatsappPhone} onChange={(value) => updateField("whatsappPhone", value)} placeholder="+212 6XXXXXXXXX" dir="ltr" inputMode="tel" hint="يُرسل تنبيه كل حجز جديد إلى هذا الرقم مباشرة — الصيغة الدولية مطلوبة، مثال +212 6XXXXXXXXX." />
        <Field label="رقم الواتساب" value={form.whatsappNumber} onChange={(value) => updateField("whatsappNumber", value)} placeholder="06XXXXXXXX أو +2126XXXXXXXX" dir="ltr" inputMode="tel" hint="رقم الواتساب العمومي للتواصل المباشر مع زبنائك عبر wa.me — يظهر زر «تواصل عبر واتساب» للزبناء بعد تأكيد الحجز وفي صفحة «حجوزاتي». مثال: 06XXXXXXXX أو 2126XXXXXXXX." />
        <Field label="السجل التجاري RC" value={form.commercialRegister} onChange={(value) => updateField("commercialRegister", value)} placeholder="رقم السجل التجاري" dir="ltr" />
        <Field label="الموقع الإلكتروني" value={form.agencyWebsite} onChange={(value) => updateField("agencyWebsite", value)} placeholder="https://..." dir="ltr" type="url" />
        <label className="grid gap-2 text-sm font-medium md:col-span-2">العنوان الكامل<textarea value={form.agencyAddress} onChange={(event) => updateField("agencyAddress", event.target.value)} placeholder="المدينة، الشارع، رقم المكتب" className="min-h-24 rounded-xl border bg-background p-3 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring" /></label>
      </div>
      <div className="border-t pt-6"><div className="mb-4 flex items-center gap-3"><MapPin className="h-5 w-5 text-[var(--brand-amber)]" /><div><h3 className="font-bold">موقع الوكالة وساعات العمل</h3><p className="text-xs text-muted-foreground">أدخل إحداثيات Google Maps لتسهيل الوصول إلى مقر الوكالة.</p></div></div><div className="grid gap-4 md:grid-cols-2"><Field label="خط العرض" value={form.agencyLatitude} onChange={(value) => updateField("agencyLatitude", value)} placeholder="33.5731" dir="ltr" /><Field label="خط الطول" value={form.agencyLongitude} onChange={(value) => updateField("agencyLongitude", value)} placeholder="-7.5898" dir="ltr" /><label className="grid gap-2 text-sm font-medium md:col-span-2"><span className="flex items-center gap-2"><Clock className="h-4 w-4 text-muted-foreground" />ساعات العمل</span><textarea value={form.agencyHours} onChange={(event) => updateField("agencyHours", event.target.value)} placeholder="الإثنين - السبت: 09:00 - 18:00\nالأحد: مغلق" className="min-h-24 rounded-xl border bg-background p-3 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring" /></label></div>{form.agencyLatitude && form.agencyLongitude && <a href={`https://www.google.com/maps?q=${encodeURIComponent(`${form.agencyLatitude},${form.agencyLongitude}`)}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent-clay hover:underline"><MapPin className="h-4 w-4" />معاينة الموقع على Google Maps</a>}</div>
      <div className="flex justify-start"><Button type="submit" disabled={saving} className="bg-[var(--brand-amber)] text-[var(--primary-ink)] hover:opacity-90">{saving ? <><Loader2 className="ms-2 h-4 w-4 animate-spin" />جاري الحفظ...</> : <><Save className="ms-2 h-4 w-4" />حفظ التغييرات</>}</Button></div>
    </form>
  </div>;
}

function Field({ label, value, onChange, placeholder, type = "text", dir, inputMode, hint }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; type?: string; dir?: "ltr" | "rtl"; inputMode?: "tel"; hint?: string }) {
  return <label className="grid gap-2 text-sm font-medium">{label}<input type={type} dir={dir} inputMode={inputMode} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="rounded-xl border bg-background p-3 outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring" />{hint ? <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span> : null}</label>;
}
