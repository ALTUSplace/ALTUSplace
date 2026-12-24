import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { CheckCircle2, ArrowRight, Car } from 'lucide-react';
import { toast } from 'sonner';
import { AdvancedMediaUpload } from '@/components/AdvancedMediaUpload';
import { listingPhotoPayload } from '@/lib/listingPhotoPayload';
import { trpc } from '@/lib/trpc';
import { Checkbox } from '@/components/ui/checkbox';
import { persistLegalConsent } from '@/lib/legalDisclosure';
import { Link } from 'wouter';
import { useLanguage } from "@/contexts/LanguageContext";
import { CitySelect } from '@/components/CitySelect';
import { useDocumentTitle } from "@/lib/seo";
import { AUTH_ME_QUERY_OPTIONS } from '@/lib/authMeQueryOptions';

export default function AddCar() {
  useDocumentTitle("أضف إعلانك | ALTUSplace");
  const { direction } = useLanguage();
  const [, setLocation] = useLocation();
  const [submitted, setSubmitted] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageVerificationProof, setImageVerificationProof] = useState('');
  // Every photo the uploader stored, not only the cover: a listing needs three
  // to publish, so dropping the rest here is what made a three-photo selection
  // arrive as one.
  const [photos, setPhotos] = useState<{ url: string; verificationProof: string }[]>([]);

  const createListing = trpc.listings.create.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      // It is not published: the publish gate sends a new listing to review.
      // The old message said "published" and the agency then found nothing on
      // the site, which reads as a lost listing.
      toast.success('تم رفع الإعلان. هو دابا قيد المراجعة قبل النشر.');
      window.setTimeout(() => setLocation('/host'), 1500);
    },
    onError: (error) => toast.error(error.message),
  });

  const [carName, setCarName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('SUV / سيارة رباعية');
  const [price, setPrice] = useState('800');
  // Opens on the agency's own city, not Marrakech for everyone: a Casablanca
  // agency published cars in Marrakech whenever it did not notice the field.
  // `cityTouched` keeps a later profile load from overwriting a choice the
  // agency already made on this form.
  const me = trpc.auth.me.useQuery(undefined, AUTH_ME_QUERY_OPTIONS);
  const [city, setCity] = useState('مراكش');
  const [cityTouched, setCityTouched] = useState(false);
  useEffect(() => {
    const ownCity = me.data?.agencyCity?.trim();
    if (!cityTouched && ownCity) setCity(ownCity);
  }, [me.data?.agencyCity, cityTouched]);
  // Optional, like everywhere else: a car can be listed without a plate. When
  // the agency does enter one, the rental contract prints it to identify the
  // car; when it does not, the contract is generated without that line.
  const [plateNumber, setPlateNumber] = useState('');
  const [transmission, setTransmission] = useState('أوتوماتيك');
  const [seats, setSeats] = useState('5 مقاعد');
  // Rental terms. Defaults match the column defaults, so a partner who never
  // touches this section still publishes a complete, honest terms block.
  const [deposit, setDeposit] = useState('5000');
  const [franchise, setFranchise] = useState('5000');
  const [mileagePolicy, setMileagePolicy] = useState<'limited' | 'unlimited'>('limited');
  const [mileageKmPerDay, setMileageKmPerDay] = useState('200');
  const [fuelPolicy, setFuelPolicy] = useState<'full_to_full' | 'same_level'>('full_to_full');
  const [minDriverAge, setMinDriverAge] = useState('21');
  const [minLicenceYears, setMinLicenceYears] = useState('1');
  const [cancellationPolicy, setCancellationPolicy] = useState<'flexible' | 'moderate' | 'strict'>('flexible');
  const [confirmationMode, setConfirmationMode] = useState<'request' | 'instant'>('request');
  const [acceptedLegal, setAcceptedLegal] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!carName || !brand || !price) {
      toast.error('يرجى ملء كافة الحقول الإجبارية');
      return;
    }
    if (!acceptedLegal) {
      toast.error('يرجى الموافقة على الشروط والأحكام وسياسة الخصوصية قبل نشر العرض');
      return;
    }
    persistLegalConsent();
    
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      toast.error('يرجى إدخال سعر يومي صحيح أكبر من صفر');
      return;
    }

    if (!imageUrl || !imageVerificationProof) {
      toast.error('يرجى رفع صورة أصلية واجتياز الفحص قبل نشر العرض');
      return;
    }

    createListing.mutate({
      title: `${brand} ${carName}`.trim(),
      city,
      category: 'car',
      pricePerDay: numericPrice,
      description: `الفئة: ${category} — ناقل الحركة: ${transmission} — ${seats}.`,
      imageUrl,
      imageVerificationProof,
      plateNumber: plateNumber.trim(),
      ...(photos.length > 0 ? { images: photos } : {}),
      depositAmount: Number(deposit) >= 0 && Number.isFinite(Number(deposit)) ? Number(deposit) : undefined,
      franchiseAmount: Number(franchise) >= 0 && Number.isFinite(Number(franchise)) ? Number(franchise) : undefined,
      mileagePolicy,
      mileageKmPerDay: mileagePolicy === 'unlimited'
        ? undefined
        : (Number(mileageKmPerDay) > 0 && Number.isFinite(Number(mileageKmPerDay)) ? Number(mileageKmPerDay) : undefined),
      fuelPolicy,
      minDriverAge: Number(minDriverAge) >= 18 && Number.isFinite(Number(minDriverAge)) ? Number(minDriverAge) : undefined,
      minLicenceYears: Number(minLicenceYears) >= 0 && Number.isFinite(Number(minLicenceYears)) ? Number(minLicenceYears) : undefined,
      cancellationPolicy,
      confirmationMode,
    });
  };

  return (
    <div className="min-h-screen bg-bg-surface text-ink-primary py-12 px-4" dir={direction}>
      <div className="container mx-auto max-w-2xl">
        <button
          onClick={() => setLocation('/host')}
          className="inline-flex items-center gap-2 text-sm text-accent-amber hover:text-accent-amber mb-8 font-medium transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى لوحة تحكم المالك</span>
        </button>

        <div className="bg-bg-surface border border-border-default p-8 rounded-3xl shadow-2xl space-y-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-accent-amber-soft rounded-full blur-3xl pointer-events-none"></div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-accent-amber uppercase tracking-widest flex items-center gap-1.5">
              <Car className="w-4 h-4" /> إدارة السيارات والإعلانات
            </span>
            <h1 className="text-3xl font-black text-ink-primary">إضافة سيارة جديدة إلى إعلاناتك</h1>
            <p className="text-ink-secondary text-xs leading-relaxed">
              أدخل تفاصيل المركبة والمواصفات والسعر وارفع صوراً أصلية. الإعلان كيدخل للمراجعة قبل ما ينشر.
            </p>
          </div>

          {submitted ? (
            <div className="bg-accent-green-soft border border-accent-green p-8 rounded-2xl text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-accent-green mx-auto animate-bounce" />
              <h2 className="text-xl font-bold text-ink-primary">تم رفع الإعلان — وهو قيد المراجعة</h2>
              <p className="text-ink-secondary text-xs">غادي يبان فالموقع من بعد ما يراجعو الفريق. جاري تحويلك إلى لوحة الوكالة...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2 text-end">
                <label className="text-xs font-bold text-ink-secondary">اسم السيارة / الموديل <span className="text-accent-amber">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="مثال: Range Rover Velar Autobiography 2026"
                  value={carName}
                  onChange={(e) => setCarName(e.target.value)}
                  className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2 text-end">
                  <label className="text-xs font-bold text-ink-secondary">الماركة (Brand) <span className="text-accent-amber">*</span></label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: Land Rover"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                  />
                </div>

                <div className="space-y-2 text-end">
                  <label className="text-xs font-bold text-ink-secondary">فئة المركبة</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                  >
                    <option value="SUV / سيارة رباعية">SUV / سيارة رباعية دفع رباعي</option>
                    <option value="سيارة فاخرة / Luxury">سيارة فاخرة / Luxury</option>
                    <option value="سيارة اقتصادية / Economy">سيارة اقتصادية / Economy</option>
                    <option value="سيدان عائلية / Sedan">سيدان عائلية / Sedan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2 text-end">
                  <label className="text-xs font-bold text-ink-secondary">السعر اليومي (درهم) <span className="text-accent-amber">*</span></label>
                  <input
                    type="number"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                  />
                </div>

                <div className="space-y-2 text-end">
                  <label className="text-xs font-bold text-ink-secondary">رقم لوحة الترقيم <span className="font-normal text-ink-tertiary">(اختياري)</span></label>
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value)}
                    placeholder="مثال: 12345-A-6"
                    dir="ltr"
                    className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                  />
                  <p className="text-[11px] text-ink-tertiary">اختياري. إلا دخّلتيها كتطبع فـعقد الكراء وكيحدد بيها السيارة؛ إلا ما دخّلتيها، العقد كيتولد بلاها.</p>
                </div>

                <div className="space-y-2 text-end">
                  <label className="text-xs font-bold text-ink-secondary">المدينة</label>
                  <CitySelect
                    value={city}
                    onChange={(value) => {
                      setCityTouched(true);
                      setCity(value);
                    }}
                    className="w-full bg-bg-surface border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                  />
                </div>

                <div className="space-y-2 text-end">
                  <label className="text-xs font-bold text-ink-secondary">ناقل الحركة</label>
                  <select
                    value={transmission}
                    onChange={(e) => setTransmission(e.target.value)}
                    className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                  >
                    <option value="أوتوماتيك">أوتوماتيك</option>
                    <option value="عادي">عادي</option>
                  </select>
                </div>
              </div>

              {/* Rental terms: the numbers the customer sees on the car page
                  and the agency hands over against at the counter. */}
              <div className="space-y-4 rounded-2xl border border-border-default bg-bg-surface p-4">
                <div className="space-y-1 text-end">
                  <h2 className="text-sm font-black text-ink-primary">شروط الكراء</h2>
                  <p className="text-[11px] leading-relaxed text-ink-secondary">
                    هاد الشروط كتبان للزبون فصفحة السيارة قبل ما يحجز. الدفع والضمان كيتمو مباشرة بيناتكم.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">الضمان (درهم)</label>
                    <input
                      type="number"
                      min={0}
                      value={deposit}
                      onChange={(e) => setDeposit(e.target.value)}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                    />
                    <p className="text-[10px] text-ink-secondary">مبلغ مسترد كيتخلص عند الوكالة.</p>
                  </div>
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">الفرانشيز (درهم)</label>
                    <input
                      type="number"
                      min={0}
                      value={franchise}
                      onChange={(e) => setFranchise(e.target.value)}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                    />
                    <p className="text-[10px] text-ink-secondary">أقصى مبلغ كيبقى على الزبون فحالة حادث.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">الكيلومتراج</label>
                    <select
                      value={mileagePolicy}
                      onChange={(e) => setMileagePolicy(e.target.value === 'unlimited' ? 'unlimited' : 'limited')}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                    >
                      <option value="limited">محدود بالكيلومتر فالنهار</option>
                      <option value="unlimited">بلا حدود</option>
                    </select>
                  </div>
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">كلم فالنهار</label>
                    <input
                      type="number"
                      min={0}
                      disabled={mileagePolicy === 'unlimited'}
                      value={mileageKmPerDay}
                      onChange={(e) => setMileageKmPerDay(e.target.value)}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber disabled:opacity-50"
                    />
                  </div>
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">سياسة الوقود</label>
                    <select
                      value={fuelPolicy}
                      onChange={(e) => setFuelPolicy(e.target.value === 'same_level' ? 'same_level' : 'full_to_full')}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                    >
                      <option value="full_to_full">مليان / مليان</option>
                      <option value="same_level">نفس المستوى</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">السن الأدنى للسائق</label>
                    <input
                      type="number"
                      min={18}
                      value={minDriverAge}
                      onChange={(e) => setMinDriverAge(e.target.value)}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                    />
                  </div>
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">أقدمية رخصة السياقة (سنين)</label>
                    <input
                      type="number"
                      min={0}
                      value={minLicenceYears}
                      onChange={(e) => setMinLicenceYears(e.target.value)}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">سياسة الإلغاء</label>
                    <select
                      value={cancellationPolicy}
                      onChange={(e) => setCancellationPolicy(e.target.value === 'strict' ? 'strict' : e.target.value === 'moderate' ? 'moderate' : 'flexible')}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                    >
                      <option value="flexible">مرنة — إلغاء مجاني حتى 48 ساعة</option>
                      <option value="moderate">متوسطة — إلغاء مجاني حتى 7 أيام</option>
                      <option value="strict">صارمة — بلا إلغاء من بعد التأكيد</option>
                    </select>
                  </div>
                  <div className="space-y-2 text-end">
                    <label className="text-xs font-bold text-ink-secondary">طريقة التأكيد</label>
                    <select
                      value={confirmationMode}
                      onChange={(e) => setConfirmationMode(e.target.value === 'instant' ? 'instant' : 'request')}
                      className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-xs text-ink-primary focus:outline-none focus:border-accent-amber"
                    >
                      <option value="request">طلب حجز — أنا كنأكد</option>
                      <option value="instant">تأكيد فوري</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-end">
                <label className="text-xs font-bold text-ink-secondary">صورة السيارة الرئيسية</label>
                <AdvancedMediaUpload onImagesUploaded={(images) => { const payload = listingPhotoPayload(images); setPhotos(images); setImageUrl(payload?.imageUrl ?? ''); setImageVerificationProof(payload?.imageVerificationProof ?? ''); }} />
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-border-default bg-bg-surface p-4 text-end">
                <Checkbox id="listing-legal-consent" checked={acceptedLegal} onCheckedChange={(value) => setAcceptedLegal(value === true)} className="mt-1 border-border-strong data-[state=checked]:bg-ink-primary data-[state=checked]:text-bg-surface" />
                <label htmlFor="listing-legal-consent" className="text-xs leading-6 text-ink-secondary cursor-pointer">
                  أوافق على الشروط والأحكام وسياسة الخصوصية الخاصين بـ ALTUSplace، وأقر بأن معلومات العرض وصوره أصلية ودقيقة.
                  <span className="block mt-1 text-ink-secondary"><Link href="/conditions-utilisation" className="text-accent-amber hover:underline">الشروط والأحكام</Link>{' '}و{' '}<Link href="/privacy" className="text-accent-amber hover:underline">سياسة الخصوصية</Link></span>
                </label>
              </div>

              {/* The photo upload is its own step («رفع الصور وحفظها» inside the
                  photo card), and the main button said nothing about it: an
                  agency pressed it with a photo chosen but not uploaded and got
                  a toast, which reads as a dead button. The button now says what
                  is missing and stays disabled until the photos are stored. */}
              <Button
                type="submit"
                disabled={createListing.isPending || !imageUrl || !imageVerificationProof}
                className="w-full bg-gradient-to-r from-accent-amber to-accent-amber hover:from-accent-amber hover:bg-accent-warm text-bg-page font-black py-4 rounded-xl text-xs shadow-xl shadow-accent-amber/20 transition-all disabled:opacity-50"
              >
                {createListing.isPending
                  ? 'جاري الإرسال...'
                  : !imageUrl || !imageVerificationProof
                    ? 'ارفع الصور أولاً — اضغط «رفع الصور وحفظها» فوق'
                    : 'إرسال الإعلان للمراجعة'}
              </Button>
              {(!imageUrl || !imageVerificationProof) && (
                <p className="text-center text-[11px] text-ink-secondary">
                  الإعلان ما كيتصيفطش حتى ترفع صورة وتضغط «رفع الصور وحفظها» فـكارت الصور.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
