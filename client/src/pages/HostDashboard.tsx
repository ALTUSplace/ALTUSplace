import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link, Redirect } from "wouter";
import { Building2, CalendarCheck, Check, Plus, TrendingUp, X, Trash2, WalletCards, Pencil, MessageCircle, RefreshCw, Copy, Eye, Loader2, Phone, Power, BarChart3, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AdvancedMediaUpload } from "@/components/AdvancedMediaUpload";
import { listingPhotoPayload } from "@/lib/listingPhotoPayload";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { CitySelect } from "@/components/CitySelect";
import { operationError, withTimeout } from "@/lib/mutationGuards";
import { useToken } from "@/lib/designTokens";
import { useDocumentTitle, useNoIndex } from "@/lib/seo";
import { ListingReviewTracker, type ReviewFilter } from "@/components/listing-review/ListingReviewTracker";
import { ReviewStatusBadge } from "@/components/listing-review/ReviewStatusBadge";
import { describeListingStatus } from "@shared/listingReview";

const labels = {
  office: "مكتب مستقل",
  coworking: "مساحة عمل مشتركة",
  meeting: "قاعة اجتماعات",
  headquarters: "مقر شركة",
} as const;

export default function HostDashboard() {
  useDocumentTitle("أضف إعلانك | ALTUSplace");
  useNoIndex();
  const { user, loading, refresh } = useAuth();
  // Renter bookings and money are owner-tier surfaces (M-1): a self-registered
  // `partner` must not fire queries the server now rejects (403).
  const { t } = useLanguage();
  const isOwnerTier = !!user && (user.role === "owner" || user.role === "admin" || user.role === "SUPER_ADMIN");
  // Recharts writes stroke to an SVG attribute, which cannot evaluate var().
  const viewsInk = useToken("--ink-primary");
  const clicksAccent = useToken("--accent-primary");
  const listings = trpc.agency.listings.useQuery(undefined, { enabled: !!user });
  const statusSummary = trpc.agency.statusSummary.useQuery(undefined, { enabled: !!user });
  const overview = trpc.agency.overview.useQuery(undefined, { enabled: !!user });
  const analyticsTimeline = trpc.agency.analyticsTimeline.useQuery(undefined, { enabled: !!user });
  const analyticsCsv = trpc.agency.exportAnalyticsCsv.useQuery(undefined, { enabled: false });
  const bookings = trpc.bookings.ownerList.useQuery(undefined, { enabled: isOwnerTier });
<<<<<<< ours
  const createListing = trpc.listings.create.useMutation({ onSuccess: async () => { await Promise.all([listings.refetch(), overview.refetch()]); toast.success("تم نشر العرض مباشرة بعد اجتياز الفحص."); setShowForm(false); } });
  const updateStatus = trpc.bookings.ownerUpdateStatus.useMutation({ onSuccess: (data) => { bookings.refetch(); if (data?.email && data.email.status === "failed") toast.warning(t("emailNotDelivered")); else toast.success("تم تحديث حالة الحجز"); } });
  const removeListing = trpc.listings.remove.useMutation({ onSuccess: async () => { await Promise.all([listings.refetch(), overview.refetch()]); toast.success("تم حذف الإعلان"); } });
  const updateListing = trpc.listings.update.useMutation({ onSuccess: async () => { await Promise.all([listings.refetch(), statusSummary.refetch(), overview.refetch()]); setEditingId(null); toast.success("تم تحديث العرض ونشر التعديلات."); } });
=======
  const createListing = trpc.listings.create.useMutation({ onSuccess: async () => { await Promise.all([listings.refetch(), statusSummary.refetch(), overview.refetch()]); toast.success("تم إرسال العرض للمراجعة. يظهر للزوار بعد موافقة الإدارة، وستصلك رسالة بالقرار."); setShowForm(false); } });
  const updateStatus = trpc.bookings.ownerUpdateStatus.useMutation({ onSuccess: () => { bookings.refetch(); toast.success("تم تحديث حالة الحجز"); } });
  const removeListing = trpc.listings.remove.useMutation({ onSuccess: async () => { await Promise.all([listings.refetch(), statusSummary.refetch(), overview.refetch()]); toast.success("تم حذف الإعلان"); } });
  const updateListing = trpc.listings.update.useMutation({ onSuccess: async () => { await Promise.all([listings.refetch(), statusSummary.refetch(), overview.refetch()]); setEditingId(null); toast.success("تم حفظ التعديلات. حالة المراجعة لم تتغير."); } });
>>>>>>> theirs
  const resubmitRejected = trpc.listings.resubmitRejected.useMutation({ onSuccess: async () => { await Promise.all([listings.refetch(), statusSummary.refetch(), overview.refetch()]); setEditingId(null); setResubmissionId(null); setShowForm(false); toast.success("تمت إعادة إرسال الإعلان للمراجعة."); } });
  const toggleAvailability = trpc.listings.toggleAvailability.useMutation({ onSuccess: async () => { await Promise.all([listings.refetch(), statusSummary.refetch(), overview.refetch()]); toast.success("تم تحديث حالة التوفر."); } });
  const setAvailability = trpc.listings.setAvailability.useMutation({ onSuccess: () => { listings.refetch(); toast.success("تم تحديث تقويم التوفر"); } });
  const saveIcal = trpc.listings.saveIcalSettings.useMutation({ onSuccess: async () => { await listings.refetch(); toast.success("تم حفظ إعدادات iCal"); } });
  const syncIcal = trpc.listings.syncIcalNow.useMutation({ onSuccess: async (result) => { await listings.refetch(); toast.success(result.synced ? `تم استيراد ${result.count ?? 0} فترة من التقويم` : "لا يوجد رابط iCal مضبوط"); } });
  const financials = trpc.admin.ownerFinancials.useQuery(undefined, { enabled: isOwnerTier });
  const requestPayout = trpc.payouts.request.useMutation({ onSuccess: async () => { toast.success("تم إرسال طلب السحب للمراجعة"); await financials.refetch(); setPayoutAmount(""); } });

  const [form, setForm] = useState({ title: "", city: "الدار البيضاء", officeType: "office", rentalPeriod: "monthly", price: "", description: "", amenities: [] as string[], imageUrl: "", imageVerificationProof: "", images: [] as { url: string; verificationProof: string }[] });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [resubmissionId, setResubmissionId] = useState<number | null>(null);
  const [availabilityDraft, setAvailabilityDraft] = useState({ listingId: 0, start: "", end: "" });
  const [payoutAmount, setPayoutAmount] = useState("");
  const [icalDrafts, setIcalDrafts] = useState<Record<number, string>>({});
  const [payoutMethod, setPayoutMethod] = useState<"bank_transfer" | "cash_plus" | "wafacash">("bank_transfer");
  const [listingStatusFilter, setListingStatusFilter] = useState<ReviewFilter>("all");
  const [busyAction, setBusyAction] = useState<{ kind: string; id: number } | null>(null);
  const [busySubmit, setBusySubmit] = useState(false);
  const [busyPayout, setBusyPayout] = useState(false);

  const runBusy = async (kind: string, id: number, promise: Promise<unknown>) => {
    setBusyAction({ kind, id });
    try {
      await withTimeout(promise);
    } catch (error) {
      toast.error(operationError(error));
    } finally {
      setBusyAction(null);
    }
  };
  const acceptBooking = (bookingId: number) => runBusy("booking", bookingId, updateStatus.mutateAsync({ bookingId, status: "Confirmed" }));
  const rejectBooking = (bookingId: number) => runBusy("booking", bookingId, updateStatus.mutateAsync({ bookingId, status: "Cancelled" }));
  const toggleListingAvailability = (listingId: number, available: boolean) => runBusy("toggle", listingId, toggleAvailability.mutateAsync({ listingId, available }));
  const deleteListing = (listingId: number) => runBusy("remove", listingId, removeListing.mutateAsync({ id: listingId }));
  const submitPayout = (event: React.FormEvent) => {
    event.preventDefault();
    if (busyPayout) return;
    const amount = Number(payoutAmount);
    if (!amount || amount <= 0) return toast.error("أدخل مبلغاً صحيحاً");
    setBusyPayout(true);
    (async () => {
      try {
        await withTimeout(requestPayout.mutateAsync({ amount, method: payoutMethod }));
      } catch (error) {
        toast.error(operationError(error));
      } finally {
        setBusyPayout(false);
      }
    })();
  };
  const fallbackActiveBookings = useMemo(() => (bookings.data ?? []).filter((b) => b.status === "Pending" || b.status === "Confirmed").length, [bookings.data]);
  const fallbackMonthlyRevenue = useMemo(() => (bookings.data ?? []).filter((b) => b.status === "Confirmed").reduce((sum, b) => sum + Number(b.netProfit ?? b.totalPrice ?? 0), 0), [bookings.data]);
  const activeBookings = overview.data?.activeBookings ?? fallbackActiveBookings;
  const timeline = useMemo(() => {
    const byDay = new Map<string, { views: number; contactClicks: number }>();
    for (const row of analyticsTimeline.data ?? []) {
      const current = byDay.get(row.day) ?? { views: 0, contactClicks: 0 };
      if (row.eventType === "view") current.views = row.total;
      if (row.eventType === "whatsapp_click" || row.eventType === "contact_click") current.contactClicks += row.total;
      byDay.set(row.day, current);
    }
    return Array.from({ length: 30 }, (_, index) => {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - (29 - index));
      const day = date.toISOString().slice(0, 10);
      return { day, label: date.toLocaleDateString("fr-MA", { day: "2-digit", month: "short" }), ...(byDay.get(day) ?? { views: 0, contactClicks: 0 }) };
    });
  }, [analyticsTimeline.data]);
  const monthlyRevenue = overview.data?.netRevenue ?? fallbackMonthlyRevenue;
  const downloadAnalyticsCsv = async () => {
    try {
      const result = await analyticsCsv.refetch();
      if (!result.data) return toast.error("تعذر إنشاء ملف الإحصائيات");
      const blob = new Blob([result.data.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.data.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success("تم تنزيل ملف إحصائيات الوكالة");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تنزيل الملف");
    }
  };

  if (loading) return <div className="container py-24 text-center">جاري تحميل لوحة المالك...</div>;
  if (!user) return <div className="container py-24 text-center">يرجى تسجيل الدخول للوصول إلى لوحة المالك.</div>;
  if (user.role !== "owner" && user.role !== "admin" && user.role !== "partner" && user.role !== "SUPER_ADMIN") return <Redirect to="/become-agency" />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busySubmit) return;
    if (!form.title || !form.price) return toast.error("أدخل اسم المكتب والسعر");
    if (resubmissionId && (!form.imageUrl || !form.imageVerificationProof)) return toast.error("يرجى رفع صورة أصلية جديدة واجتياز الفحص قبل إعادة الإرسال");
    if (!resubmissionId && !editingId && (!form.imageUrl || !form.imageVerificationProof)) return toast.error("يرجى رفع صورة أصلية واجتياز الفحص قبل نشر المكتب");
    setBusySubmit(true);
    try {
      if (resubmissionId) {
        await withTimeout(resubmitRejected.mutateAsync({ id: resubmissionId, title: form.title, city: form.city, pricePerDay: Number(form.price), description: form.description, officeType: form.officeType, rentalPeriod: form.rentalPeriod as "daily" | "monthly" | "yearly", amenities: form.amenities, imageUrl: form.imageUrl, imageVerificationProof: form.imageVerificationProof, ...(form.images.length > 0 ? { images: form.images } : {}) }));
        return;
      }
      if (editingId) {
        await withTimeout(updateListing.mutateAsync({ id: editingId, title: form.title, city: form.city, pricePerDay: Number(form.price), description: form.description, officeType: form.officeType, rentalPeriod: form.rentalPeriod as "daily" | "monthly" | "yearly", amenities: form.amenities, ...(form.imageUrl && form.imageVerificationProof ? { imageUrl: form.imageUrl, imageVerificationProof: form.imageVerificationProof } : {}), ...(form.images.length > 0 ? { images: form.images } : {}) }));
        return;
      }
      await withTimeout(createListing.mutateAsync({ title: form.title, city: form.city, category: "office", pricePerDay: Number(form.price), description: form.description, officeType: form.officeType, rentalPeriod: form.rentalPeriod as "daily" | "monthly" | "yearly", amenities: form.amenities, imageUrl: form.imageUrl, imageVerificationProof: form.imageVerificationProof, ...(form.images.length > 0 ? { images: form.images } : {}) }));
    } catch (error) {
      toast.error(operationError(error));
    } finally {
      setBusySubmit(false);
    }
  };
  const toggleAmenity = (value: string) => setForm((current) => ({ ...current, amenities: current.amenities.includes(value) ? current.amenities.filter((item) => item !== value) : [...current.amenities, value] }));

  // pb-28, not the default: the assistant bubble is fixed to the bottom-left
  // corner (z-[46]) and sat over the last booking card's controls at phone
  // width. Padding the container is what clears it; the bubble is mounted
  // globally in App.tsx and moving it would move it on every page.
  return <div className="container py-8 pb-28 space-y-8" dir="rtl">
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"><div><p className="text-sm text-muted-foreground">مساحة المالك</p><h1 className="text-3xl font-black">لوحة إدارة المكاتب</h1></div><div className="flex flex-wrap gap-2"><Link href="/host/settings"><Button type="button" variant="outline"><Building2 className="ms-2 h-4 w-4" />إعدادات الوكالة</Button></Link><Button type="button" variant="outline" onClick={downloadAnalyticsCsv} disabled={analyticsCsv.isFetching}><Download className="ms-2 h-4 w-4" />{analyticsCsv.isFetching ? "جاري التصدير..." : "تصدير CSV"}</Button><Button type="button" onClick={() => setShowForm((value) => !value)} className="bg-[var(--brand-amber)] text-[var(--primary-ink)]"><Plus className="ms-2 h-4 w-4" />إضافة مكتب جديد</Button></div></div>
    {showForm && <form onSubmit={submit} className="space-y-5 rounded-3xl border bg-card p-6 shadow-sm"><div className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold">{resubmissionId ? "تصحيح الإعلان وإعادة إرساله" : editingId ? "تعديل الإعلان" : "إضافة مكتب جديد"}</h2>{resubmissionId && <p className="mt-1 text-sm text-muted-foreground">أعد رفع صورة أصلية جديدة ليتم فحصها قبل إرسال الإعلان للمراجعة.</p>}</div><Button type="button" variant="ghost" onClick={() => { setShowForm(false); setEditingId(null); setResubmissionId(null); }}>إغلاق</Button></div><div className="grid gap-4 md:grid-cols-2"><input className="rounded-xl border bg-background p-3" placeholder="اسم المكتب" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /><CitySelect className="rounded-xl border bg-background p-3" value={form.city} onChange={(city) => setForm({ ...form, city })} /><select className="rounded-xl border bg-background p-3" value={form.officeType} onChange={(e) => setForm({ ...form, officeType: e.target.value })}>{Object.entries(labels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><select className="rounded-xl border bg-background p-3" value={form.rentalPeriod} onChange={(e) => setForm({ ...form, rentalPeriod: e.target.value })}><option value="daily">يومي</option><option value="monthly">شهري</option><option value="yearly">سنوي</option></select><input type="number" min="0" className="rounded-xl border bg-background p-3" placeholder="السعر بالدرهم" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /><textarea className="rounded-xl border bg-background p-3 md:col-span-2" placeholder="وصف المكتب" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div><div className="flex flex-wrap gap-2">{[["fiber", "ألياف بصرية"], ["ac", "مكيف"], ["parking", "موقف سيارات"], ["security", "حراسة"]].map(([value, label]) => <button type="button" key={value} onClick={() => toggleAmenity(value)} className={`rounded-full border px-4 py-2 text-sm ${form.amenities.includes(value) ? "border-amber-500 bg-amber-50 text-amber-800" : "bg-background"}`}>{label}</button>)}</div><AdvancedMediaUpload onImagesUploaded={(images) => { const payload = listingPhotoPayload(images); setForm((current) => ({ ...current, images, imageUrl: payload?.imageUrl ?? "", imageVerificationProof: payload?.imageVerificationProof ?? "" })); }} /><Button type="submit" disabled={busySubmit}>{busySubmit ? <><Loader2 className="ms-2 h-4 w-4 animate-spin" />جاري الحفظ...</> : resubmissionId ? "إعادة الإرسال للمراجعة" : editingId ? "حفظ التعديلات" : "إرسال المكتب للمراجعة"}</Button></form>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"><Stat icon={<TrendingUp />} title="الصافي المؤكد" value={`${Number(monthlyRevenue).toLocaleString("fr-MA")} MAD`} /><Stat icon={<CalendarCheck />} title="الحجوزات النشطة" value={String(activeBookings)} /><Stat icon={<Building2 />} title="إجمالي العروض" value={String(overview.data?.totalListings ?? listings.data?.length ?? 0)} /><Stat icon={<Eye />} title="المشاهدات" value={String(overview.data?.views ?? 0)} /><Stat icon={<MessageCircle />} title="نقرات التواصل" value={String((overview.data?.whatsappClicks ?? 0) + (overview.data?.contactClicks ?? 0))} /></div>
<<<<<<< ours
    <section className="rounded-3xl border bg-card p-6 shadow-sm"><div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-xl font-bold">متابعة حالة الإعلانات</h2><p className="text-sm text-muted-foreground">نظرة سريعة على وضع كل إعلان تابع لوكالتك.</p></div><span className="text-xs text-muted-foreground">{statusSummary.isLoading ? "جاري التحديث..." : `${statusSummary.data?.total ?? 0} إعلانات`}</span></div><div className="grid gap-3 sm:grid-cols-3">{(["pending", "published", "rejected"] as const).map((status) => { const meta = statusMeta[status]; return <button type="button" key={status} onClick={() => setListingStatusFilter(status)} className={`rounded-2xl border p-4 text-end transition ${meta.classes} ${listingStatusFilter === status ? "ring-2 ring-[var(--brand-navy)] ring-offset-2" : "opacity-90 hover:opacity-100"}`}><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-bold">{meta.icon}{meta.label}</span><span className="text-2xl font-black">{statusSummary.data?.counts[status] ?? 0}</span></div><p className="mt-1 text-xs opacity-75">{meta.description}</p></button>; })}</div><div className="mt-5 flex flex-wrap items-center gap-2"><Button type="button" size="sm" variant={listingStatusFilter === "all" ? "default" : "outline"} onClick={() => setListingStatusFilter("all")}>كل الإعلانات</Button>{statusSummary.isError && <span className="text-xs text-red-600">تعذر تحميل ملخص الحالات.</span>}</div><div className="mt-4 divide-y rounded-2xl border">{statusSummary.isLoading ? <div className="p-6 text-center text-sm text-muted-foreground">جاري تحميل حالات الإعلانات...</div> : filteredStatusListings.length ? filteredStatusListings.map((listing) => { const meta = statusMeta[listing.normalizedStatus as keyof typeof statusMeta]; return <div key={listing.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate font-bold">{listing.title}</p><p className="text-xs text-muted-foreground">{listing.city} · {listing.category} {listing.createdAt ? `· ${new Date(listing.createdAt).toLocaleDateString("fr-MA")}` : ""}</p></div><div className="flex flex-wrap items-center gap-2"><span className={`inline-flex w-fit items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${meta.classes}`}>{meta.icon}{meta.label}</span>{listing.normalizedStatus === "rejected" && <Button type="button" size="sm" variant="outline" onClick={() => { const source = listings.data?.find((item) => item.id === listing.id); if (!source) return toast.error("تعذر تحميل بيانات الإعلان"); setResubmissionId(listing.id); setEditingId(null); setForm({ title: source.title, city: source.city, officeType: source.officeType ?? "office", rentalPeriod: source.rentalPeriod ?? "monthly", price: String(source.pricePerDay), description: source.description ?? "", amenities: source.amenities ? source.amenities.split(",").filter(Boolean) : [], imageUrl: "", imageVerificationProof: "", images: [] }); setShowForm(true); }}>تعديل وإعادة الإرسال</Button>}</div></div>; }) : <div className="p-6 text-center text-sm text-muted-foreground">لا توجد إعلانات ضمن هذه الحالة.</div>}</div></section>
    <section className="grid gap-4 md:grid-cols-3"><div className="rounded-2xl border bg-card p-5"><div className="flex items-center gap-2 text-sm font-bold"><MessageCircle className="h-4 w-4 text-emerald-600" />نقرات واتساب</div><p className="mt-3 text-3xl font-black">{overview.data?.whatsappClicks ?? 0}</p><p className="mt-1 text-xs text-muted-foreground">إجمالي النقرات على مراسلة الوكالة</p></div><div className="rounded-2xl border bg-card p-5"><div className="flex items-center gap-2 text-sm font-bold"><Phone className="h-4 w-4 text-blue-600" />نقرات الاتصال</div><p className="mt-3 text-3xl font-black">{overview.data?.contactClicks ?? 0}</p><p className="mt-1 text-xs text-muted-foreground">إجمالي طلبات الاتصال المسجلة</p></div><div className="rounded-2xl border bg-card p-5"><div className="flex items-center gap-2 text-sm font-bold"><Power className="h-4 w-4 text-amber-600" />حالة التوفر</div><p className="mt-3 text-3xl font-black">{overview.data?.availableListings ?? 0}<span className="text-base font-medium text-muted-foreground"> متاح</span></p><p className="mt-1 text-xs text-muted-foreground">{overview.data?.unavailableListings ?? 0} عرض غير متاح حالياً</p></div></section>
    <section className="rounded-3xl border bg-card p-6 shadow-sm"><div className="mb-4 flex items-center gap-2"><BarChart3 className="h-5 w-5 text-[var(--brand-amber)]" /><div><h2 className="text-xl font-bold">تطور الأداء</h2><p className="text-xs text-muted-foreground">آخر 30 يوماً · المشاهدات ونقرات التواصل</p></div></div>{analyticsTimeline.isLoading ? <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">جاري تحميل الرسم البياني...</div> : <div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={timeline} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" className="stroke-border/60" /><XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} /><Tooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.day ?? ""} /><Line type="monotone" dataKey="views" name="المشاهدات" stroke={viewsInk} strokeWidth={3} dot={false} /><Line type="monotone" dataKey="contactClicks" name="نقرات التواصل" stroke={clicksAccent} strokeWidth={3} dot={false} /></LineChart></ResponsiveContainer></div>}</section>
    {isOwnerTier && <section className="rounded-3xl border bg-card p-6 shadow-sm"><div className="mb-4 flex items-center gap-2"><WalletCards className="h-5 w-5 text-[var(--brand-amber)]" /><h2 className="text-xl font-bold">الأرباح والتسويات</h2></div><div className="grid gap-4 sm:grid-cols-4"><Stat title="الإجمالي" value={`${Number(financials.data?.gross ?? 0).toLocaleString("fr-MA")} MAD`} /><Stat title="عدد الحجوزات" value={String(activeBookings)} /><Stat title="متاح للسحب" value={`${Math.max(0, Number(financials.data?.net ?? 0) - Number(financials.data?.requested ?? 0)).toLocaleString("fr-MA")} MAD`} /><Stat title="المصروف" value={`${Number(financials.data?.paid ?? 0).toLocaleString("fr-MA")} MAD`} /></div><form className="mt-5 grid gap-3 sm:grid-cols-[1fr_180px_auto]" onSubmit={submitPayout}><input type="number" min="1" className="rounded-xl border bg-background p-3" placeholder="مبلغ السحب بالدرهم" value={payoutAmount} onChange={(event) => setPayoutAmount(event.target.value)} /><select className="rounded-xl border bg-background p-3" value={payoutMethod} onChange={(event) => setPayoutMethod(event.target.value as typeof payoutMethod)}><option value="bank_transfer">تحويل بنكي</option><option value="cash_plus">Cash Plus</option><option value="wafacash">وفاكاش</option></select><Button type="submit" disabled={busyPayout}>{busyPayout ? <><Loader2 className="ms-2 h-4 w-4 animate-spin" />جارٍ إرسال الطلب...</> : "طلب سحب المستحقات"}</Button></form></section>}
    <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-xl font-bold">معروضاتي</h2><span className="text-sm text-muted-foreground">{listings.data?.length ?? 0} عروض</span></div>{listings.data?.length ? listings.data.map((listing) => { const isAvailable = listing.status === "Published" || listing.status === "Available"; return <div key={listing.id} className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:flex-row md:items-center md:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-bold">{listing.title}</p><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isAvailable ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{isAvailable ? "متاح" : "غير متاح"}</span></div><p className="mt-1 text-sm text-muted-foreground">{listing.city} · {Number(listing.pricePerDay).toLocaleString("fr-MA")} MAD · {listing.category === "car" ? "سيارة" : "عقار"}</p><div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{listing.analytics.views} مشاهدة</span><span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" />{listing.analytics.whatsappClicks} واتساب</span><span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{listing.analytics.contactClicks} اتصال</span></div></div><div className="flex flex-wrap gap-2"><Button size="sm" variant={isAvailable ? "outline" : "default"} onClick={() => toggleListingAvailability(listing.id, !isAvailable)} disabled={busyAction !== null}>{busyAction?.kind === "toggle" && busyAction.id === listing.id ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : <Power className="ms-1 h-4 w-4" />}{isAvailable ? "تعطيل التوفر" : "تفعيل التوفر"}</Button><Button size="sm" variant="outline" onClick={() => { setEditingId(listing.id); setForm({ title: listing.title, city: listing.city, officeType: listing.officeType ?? "office", rentalPeriod: listing.rentalPeriod ?? "monthly", price: String(listing.pricePerDay), description: listing.description ?? "", amenities: listing.amenities ? listing.amenities.split(",").filter(Boolean) : [], imageUrl: listing.imageUrl ?? "", imageVerificationProof: "", images: [] }); setShowForm(true); }}><Pencil className="ms-1 h-4 w-4" />تعديل</Button><Button size="sm" variant="outline" onClick={() => deleteListing(listing.id)} disabled={busyAction !== null}>{busyAction?.kind === "remove" && busyAction.id === listing.id ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : <Trash2 className="ms-1 h-4 w-4" />}حذف</Button>{bookingContactHref(bookings.data, listing.id) && <a className="inline-flex items-center rounded-md border px-3 py-2 text-sm" href={bookingContactHref(bookings.data, listing.id)!} target="_blank" rel="noreferrer"><MessageCircle className="ms-1 h-4 w-4" />واتساب</a>}</div></div>; }) : <div className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">لم تضف أي معروض بعد.</div>}</section>
=======
    <ListingReviewTracker
      summary={statusSummary.data}
      isLoading={statusSummary.isLoading}
      isError={statusSummary.isError}
      filter={listingStatusFilter}
      onFilterChange={setListingStatusFilter}
      onFix={(id) => {
        const source = listings.data?.find((item) => item.id === id);
        if (!source) return toast.error("تعذر تحميل بيانات الإعلان");
        setResubmissionId(id);
        setEditingId(null);
        setForm({ title: source.title, city: source.city, officeType: source.officeType ?? "office", rentalPeriod: source.rentalPeriod ?? "monthly", price: String(source.pricePerDay), description: source.description ?? "", amenities: source.amenities ? source.amenities.split(",").filter(Boolean) : [], imageUrl: "", imageVerificationProof: "" });
        setShowForm(true);
      }}
    />
    <section className="grid gap-4 md:grid-cols-3"><div className="rounded-2xl border bg-card p-5"><div className="flex items-center gap-2 text-sm font-bold"><MessageCircle className="h-4 w-4 text-emerald-600" />نقرات واتساب</div><p className="mt-3 text-3xl font-black">{overview.data?.whatsappClicks ?? 0}</p><p className="mt-1 text-xs text-muted-foreground">إجمالي النقرات على مراسلة الوكالة</p></div><div className="rounded-2xl border bg-card p-5"><div className="flex items-center gap-2 text-sm font-bold"><Phone className="h-4 w-4 text-blue-600" />نقرات الاتصال</div><p className="mt-3 text-3xl font-black">{overview.data?.contactClicks ?? 0}</p><p className="mt-1 text-xs text-muted-foreground">إجمالي طلبات الاتصال المسجلة</p></div><div className="rounded-2xl border bg-card p-5"><div className="flex items-center gap-2 text-sm font-bold"><Power className="h-4 w-4 text-amber-600" />حالة التوفر</div><p className="mt-3 text-3xl font-black">{overview.data?.availableListings ?? 0}<span className="text-base font-medium text-muted-foreground"> متاح</span></p><p className="mt-1 text-xs text-muted-foreground">{overview.data?.unavailableListings ?? 0} عرض غير متاح حالياً</p></div></section>
    <section className="rounded-3xl border bg-card p-6 shadow-sm"><div className="mb-4 flex items-center gap-2"><BarChart3 className="h-5 w-5 text-[var(--brand-amber)]" /><div><h2 className="text-xl font-bold">تطور الأداء</h2><p className="text-xs text-muted-foreground">آخر 30 يوماً · المشاهدات ونقرات التواصل</p></div></div>{analyticsTimeline.isLoading ? <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">جاري تحميل الرسم البياني...</div> : <div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={timeline} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" className="stroke-border/60" /><XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} /><Tooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.day ?? ""} /><Line type="monotone" dataKey="views" name="المشاهدات" stroke={viewsInk} strokeWidth={3} dot={false} /><Line type="monotone" dataKey="contactClicks" name="نقرات التواصل" stroke={clicksAccent} strokeWidth={3} dot={false} /></LineChart></ResponsiveContainer></div>}</section>
    {isOwnerTier && <section className="rounded-3xl border bg-card p-6 shadow-sm"><div className="mb-4 flex items-center gap-2"><WalletCards className="h-5 w-5 text-[var(--brand-amber)]" /><h2 className="text-xl font-bold">الأرباح والتسويات</h2></div><div className="grid gap-4 sm:grid-cols-4"><Stat title="الإجمالي" value={`${Number(financials.data?.gross ?? 0).toLocaleString("fr-MA")} MAD`} /><Stat title="عدد الحجوزات" value={String(activeBookings)} /><Stat title="متاح للسحب" value={`${Math.max(0, Number(financials.data?.net ?? 0) - Number(financials.data?.requested ?? 0)).toLocaleString("fr-MA")} MAD`} /><Stat title="المصروف" value={`${Number(financials.data?.paid ?? 0).toLocaleString("fr-MA")} MAD`} /></div><form className="mt-5 grid gap-3 sm:grid-cols-[1fr_180px_auto]" onSubmit={submitPayout}><input type="number" min="1" className="rounded-xl border bg-background p-3" placeholder="مبلغ السحب بالدرهم" value={payoutAmount} onChange={(event) => setPayoutAmount(event.target.value)} /><select className="rounded-xl border bg-background p-3" value={payoutMethod} onChange={(event) => setPayoutMethod(event.target.value as typeof payoutMethod)}><option value="bank_transfer">تحويل بنكي</option><option value="cash_plus">Cash Plus</option><option value="wafacash">وفاكاش</option></select><Button type="submit" disabled={busyPayout}>{busyPayout ? <><Loader2 className="ms-2 h-4 w-4 animate-spin" />جارٍ إرسال الطلب...</> : "طلب سحب المستحقات"}</Button></form></section>}
    <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-xl font-bold">معروضاتي</h2><span className="text-sm text-muted-foreground">{listings.data?.length ?? 0} عروض</span></div>{listings.data?.length ? listings.data.map((listing) => { const review = describeListingStatus(listing.status); const canToggle = review.review === "approved"; const isAvailable = review.availability === "available"; return <div key={listing.id} className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:flex-row md:items-center md:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-bold">{listing.title}</p><ReviewStatusBadge status={listing.status} /></div><p className="mt-1 text-sm text-muted-foreground">{listing.city} · {Number(listing.pricePerDay).toLocaleString("fr-MA")} MAD · {listing.category === "car" ? "سيارة" : "عقار"}</p><div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{listing.analytics.views} مشاهدة</span><span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" />{listing.analytics.whatsappClicks} واتساب</span><span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{listing.analytics.contactClicks} اتصال</span></div></div><div className="flex flex-wrap gap-2"><Button size="sm" variant={isAvailable ? "outline" : "default"} onClick={() => toggleListingAvailability(listing.id, !isAvailable)} disabled={busyAction !== null || !canToggle}>{busyAction?.kind === "toggle" && busyAction.id === listing.id ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : <Power className="ms-1 h-4 w-4" />}{isAvailable ? "تعطيل التوفر" : "تفعيل التوفر"}</Button><Button size="sm" variant="outline" onClick={() => { setEditingId(listing.id); setForm({ title: listing.title, city: listing.city, officeType: listing.officeType ?? "office", rentalPeriod: listing.rentalPeriod ?? "monthly", price: String(listing.pricePerDay), description: listing.description ?? "", amenities: listing.amenities ? listing.amenities.split(",").filter(Boolean) : [], imageUrl: listing.imageUrl ?? "", imageVerificationProof: "" }); setShowForm(true); }}><Pencil className="ms-1 h-4 w-4" />تعديل</Button><Button size="sm" variant="outline" onClick={() => deleteListing(listing.id)} disabled={busyAction !== null}>{busyAction?.kind === "remove" && busyAction.id === listing.id ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : <Trash2 className="ms-1 h-4 w-4" />}حذف</Button>{bookingContactHref(bookings.data, listing.id) && <a className="inline-flex items-center rounded-md border px-3 py-2 text-sm" href={bookingContactHref(bookings.data, listing.id)!} target="_blank" rel="noreferrer"><MessageCircle className="ms-1 h-4 w-4" />واتساب</a>}</div></div>; }) : <div className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">لم تضف أي معروض بعد.</div>}</section>
>>>>>>> theirs
    <section className="space-y-4"><h2 className="text-xl font-bold">تقويم التوفر</h2>{listings.data?.map((listing) => <div key={`availability-${listing.id}`} className="rounded-2xl border bg-card p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="font-bold">{listing.title}</p><p className="text-sm text-muted-foreground">الفترات المحجوبة: {listing.availability ? JSON.parse(listing.availability).length : 0}</p></div><Button size="sm" onClick={() => { if (!availabilityDraft.start || !availabilityDraft.end) return toast.error("حدد تاريخ البداية والنهاية"); const current = listing.availability ? JSON.parse(listing.availability) : []; runBusy("availability", listing.id, setAvailability.mutateAsync({ listingId: listing.id, blockedRanges: [...current, { start: availabilityDraft.start, end: availabilityDraft.end }] })); }} disabled={busyAction !== null || availabilityDraft.listingId !== listing.id}>{busyAction?.kind === "availability" && busyAction.id === listing.id ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : <CalendarCheck className="ms-1 h-4 w-4" />}حفظ الفترة</Button></div><div className="grid gap-3 sm:grid-cols-2"><input type="date" className="rounded-xl border bg-background p-3" aria-label="تاريخ بداية عدم التوفر" value={availabilityDraft.listingId === listing.id ? availabilityDraft.start : ""} onChange={(e) => setAvailabilityDraft({ listingId: listing.id, start: e.target.value, end: availabilityDraft.listingId === listing.id ? availabilityDraft.end : "" })} /><input type="date" className="rounded-xl border bg-background p-3" aria-label="تاريخ نهاية عدم التوفر" value={availabilityDraft.listingId === listing.id ? availabilityDraft.end : ""} onChange={(e) => setAvailabilityDraft({ listingId: listing.id, start: availabilityDraft.listingId === listing.id ? availabilityDraft.start : "", end: e.target.value })} /></div></div>)}</section>
    <section className="space-y-4"><h2 className="text-xl font-bold">مزامنة التقويم الخارجي (iCal)</h2><p className="text-sm text-muted-foreground">الصق رابط iCal الخاص بإعلانك من Airbnb أو Booking.com لاستيراد الفترات المحجوبة. رابط التصدير يمكن إضافته داخل المنصة الخارجية.</p>{listings.data?.map((listing) => <div key={`ical-${listing.id}`} className="rounded-2xl border bg-card p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="font-bold">{listing.title}</p><p className="text-sm text-muted-foreground">الحالة: {listing.icalSyncStatus === "ok" ? "متزامن" : listing.icalSyncStatus === "error" ? `خطأ: ${listing.icalSyncError ?? "تعذر الجلب"}` : "لم تتم المزامنة بعد"}{listing.icalLastSyncedAt ? ` · آخر تحديث ${new Date(listing.icalLastSyncedAt).toLocaleString("fr-MA")}` : ""}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => runBusy("sync", listing.id, syncIcal.mutateAsync({ listingId: listing.id }))} disabled={busyAction !== null}>{busyAction?.kind === "sync" && busyAction.id === listing.id ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : <RefreshCw className="ms-1 h-4 w-4" />}مزامنة الآن</Button></div></div><div className="grid gap-3 md:grid-cols-[1fr_auto]"><input dir="ltr" className="rounded-xl border bg-background p-3 text-start" placeholder="https://.../calendar.ics" value={icalDrafts[listing.id] ?? listing.icalImportUrl ?? ""} onChange={(event) => setIcalDrafts((current) => ({ ...current, [listing.id]: event.target.value }))} /><Button onClick={() => runBusy("ical", listing.id, saveIcal.mutateAsync({ listingId: listing.id, importUrl: (icalDrafts[listing.id] ?? listing.icalImportUrl ?? "").trim() || null }))} disabled={busyAction !== null}>{busyAction?.kind === "ical" && busyAction.id === listing.id ? <><Loader2 className="ms-1 h-4 w-4 animate-spin" />جاري الحفظ...</> : "حفظ الرابط"}</Button></div>{listing.icalExportToken && <div className="mt-3 flex flex-col gap-2 rounded-xl bg-muted/50 p-3 text-sm"><span>رابط تصدير حجوزات ALTUSplace:</span><div className="flex items-center gap-2"><code dir="ltr" className="min-w-0 flex-1 overflow-x-auto text-xs">{`${window.location.origin}/api/ical/export/${listing.icalExportToken}`}</code><Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/api/ical/export/${listing.icalExportToken}`)}><Copy className="ms-1 h-4 w-4" />نسخ</Button></div></div>}</div>)}</section>
    {isOwnerTier && <section className="space-y-4"><h2 className="text-xl font-bold">طلبات الحجز</h2>{bookings.data?.length ? bookings.data.map((booking) => <div key={booking.id} className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:flex-row md:items-center md:justify-between"><div><p className="font-bold">{booking.listingTitle ?? "مكتب"}</p><p className="text-sm text-muted-foreground">{booking.renterName ?? "مستأجر"} · {({ Pending: "قيد المراجعة", Confirmed: "مؤكد", Completed: "مكتمل", Cancelled: "ملغي", Rejected: "مرفوض" } as Record<string, string>)[booking.status] ?? booking.status} · {Number(booking.totalPrice ?? 0).toLocaleString("fr-MA")} MAD</p></div>{booking.status === "Pending" && <div className="flex gap-2"><Button size="sm" onClick={() => acceptBooking(booking.id)} disabled={busyAction !== null}>{busyAction?.kind === "booking" && busyAction.id === booking.id ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : <Check className="ms-1 h-4 w-4" />}قبول</Button><Button size="sm" variant="outline" onClick={() => rejectBooking(booking.id)} disabled={busyAction !== null}>{busyAction?.kind === "booking" && busyAction.id === booking.id ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : <X className="ms-1 h-4 w-4" />}رفض</Button></div>}</div>) : <div className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">لا توجد حجوزات واردة حالياً.</div>}</section>}
  </div>;
}

function bookingContactHref(rows: Array<{ listingId: number; renterName?: string | null; status: string }> | undefined, listingId: number) { const booking = rows?.find((item) => item.listingId === listingId && item.status === "Confirmed"); return booking ? `https://wa.me/?text=${encodeURIComponent(`مرحباً، بخصوص حجز ${booking.renterName ?? "المستأجر"} في هذا المكتب`)}` : null; }
function Stat({ icon, title, value }: { icon?: React.ReactNode; title: string; value: string }) { return <div className="rounded-2xl border bg-card p-5"><div className="mb-3 flex items-center gap-2 text-[var(--brand-amber)]">{icon}<span className="text-sm text-muted-foreground">{title}</span></div><strong className="text-2xl">{value}</strong></div>; }
