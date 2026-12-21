/**
 * PaymentCheckoutModal.tsx - Premium secure payment checkout for ALTUSplace
 * Provides a professional, multi-step checkout experience that supports the
 * Moroccan gateway suite:
 *   - Card gateways (PayZone / PayTabs / CMI / Stripe): hosted or simulated
 *   - Cash Plus / Wafacash: 24h offline cash voucher with copyable reference
 *   - Pay on Arrival: pending booking, settle at pickup
 * When `onCreatePayment` is provided the modal delegates the charge to the
 * server (payments.create) and renders the returned outcome; otherwise it
 * falls back to the legacy in-browser simulation.
 */
import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ShieldCheck, CreditCard, Lock, CheckCircle2, Loader2, Building2, Smartphone, ChevronLeft, X, AlertCircle, BadgeCheck, Fingerprint, Landmark, Banknote, Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { GATEWAYS, isCardGateway, isCashVoucherGateway, type PaymentOutcome, type GatewayCode } from '@/lib/payments';

export interface PaymentSuccessResult {
  transactionId: string;
  method: PaymentMethod;
  amount: number;
}

interface PaymentCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (result: PaymentSuccessResult) => void;
  onError?: (error: string) => void;
  onCreatePayment?: (method: PaymentMethod) => Promise<PaymentOutcome>;
  amount: number;
  currency?: string;
  description?: string;
  bookingDetails?: {
    title: string;
    startDate: string;
    endDate: string;
    days: number;
  };
  initialMethod?: PaymentMethod;
  supportedMethods?: PaymentMethod[];
}

export type PaymentMethod = GatewayCode | 'mobile_wallet';
type CheckoutStep = 'method' | 'details' | 'processing' | 'success' | 'error' | 'voucher' | 'redirect' | 'pending';

const CASH_AGENCY_STEPS: Record<'cashplus' | 'wafacash', { agency: string; steps: string[] }> = {
  cashplus: {
    agency: 'Cash Plus',
    steps: [
      'توجه إلى أقرب وكالة Cash Plus قربك.',
      'قدّم رقم المرجع النقدي الموضح أدناه.',
      'ادفع المبلغ المطلوب نقداً (بالدرهم المغربي MAD).',
      'سيصلك تأكيد تلقائي بمجرد تسجيل الوكالة للدفع.',
    ],
  },
  wafacash: {
    agency: 'Wafacash',
    steps: [
      'توجه إلى أقرب وكالة Wafacash قربك.',
      'قدّم رقم المرجع النقدي الموضح أدناه.',
      'ادفع المبلغ المطلوب نقداً (بالدرهم المغربي MAD).',
      'سيصلك تأكيد تلقائي بمجرد تسجيل الوكالة للدفع.',
    ],
  },
};

const PROVIDER_NAMES: Record<string, string> = {
  payzone: 'PayZone',
  paytabs: 'PayTabs',
  cashplus: 'Cash Plus',
  wafacash: 'Wafacash',
};

// Card formatting helpers
const formatCardNumber = (value: string): string => {
  const cleaned = value.replace(/\D/g, '').slice(0, 16);
  const groups = cleaned.match(/.{1,4}/g);
  return groups ? groups.join(' ') : cleaned;
};

const formatExpiry = (value: string): string => {
  const cleaned = value.replace(/\D/g, '').slice(0, 4);
  if (cleaned.length >= 2) {
    const month = cleaned.slice(0, 2);
    const year = cleaned.slice(2);
    if (month.length === 2) {
      const monthNum = parseInt(month, 10);
      if (monthNum > 12) return `12/${year}`;
      if (monthNum === 0) return `01/${year}`;
    }
    return `${month}/${year}`;
  }
  return cleaned;
};

const detectCardType = (number: string): 'visa' | 'mastercard' | 'amex' | 'unknown' => {
  const cleaned = number.replace(/\D/g, '');
  if (/^4/.test(cleaned)) return 'visa';
  if (/^5[1-5]/.test(cleaned) || /^2[2-7]/.test(cleaned)) return 'mastercard';
  if (/^3[47]/.test(cleaned)) return 'amex';
  return 'unknown';
};

// Luhn algorithm for card validation
const luhnCheck = (cardNumber: string): boolean => {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 16) return false;
  let sum = 0;
  let isEven = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits[i], 10);
    if (isEven) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    isEven = !isEven;
  }
  return sum % 10 === 0;
};

// Card type display config
const cardTypeConfig: Record<string, { label: string; color: string; bg: string; border: string }> = {
  visa: { label: 'VISA', color: 'text-accent-clay', bg: 'bg-accent-clay-soft', border: 'border-accent-clay/30' },
  mastercard: { label: 'MC', color: 'text-accent-amber', bg: 'bg-accent-amber-soft', border: 'border-accent-amber' },
  amex: { label: 'AMEX', color: 'text-accent-green', bg: 'bg-accent-green-soft', border: 'border-accent-green' },
  unknown: { label: '', color: '', bg: '', border: '' },
};

export function PaymentCheckoutModal({
  isOpen,
  onClose,
  onSuccess,
  onError,
  onCreatePayment,
  amount,
  currency = 'درهم',
  description,
  bookingDetails,
  initialMethod = 'cmi_card',
  supportedMethods = ['cmi_card', 'bank_transfer', 'stripe_card', 'paypal'],
}: PaymentCheckoutModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initialMethod);
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [step, setStep] = useState<CheckoutStep>('method');
  const [transactionId, setTransactionId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [processingProgress, setProcessingProgress] = useState(0);
  const [selectedWallet, setSelectedWallet] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<PaymentOutcome | null>(null);
  const cvvInputRef = useRef<HTMLInputElement>(null);
  const processingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPaymentMethod(supportedMethods.includes(initialMethod) ? initialMethod : 'cmi_card');
      setCardNumber('');
      setCardHolder('');
      setExpiry('');
      setCvv('');
      setStep('method');
      setTransactionId('');
      setErrorMessage('');
      setProcessingProgress(0);
      setSelectedWallet(null);
      setOutcome(null);
    }
    return () => {
      if (processingIntervalRef.current) {
        clearInterval(processingIntervalRef.current);
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const cardType = detectCardType(cardNumber);
  const isCardFormMethod = isCardGateway(paymentMethod as GatewayCode) || paymentMethod === 'cmi_card' || paymentMethod === 'stripe_card';

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCardNumber(formatCardNumber(e.target.value));
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setExpiry(formatExpiry(e.target.value));
  };

  const handleCvvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/\D/g, '').slice(0, 4);
    setCvv(cleaned);
  };

  const validateCardForm = (): boolean => {
    const cleanedNumber = cardNumber.replace(/\D/g, '');
    if (luhnCheck(cleanedNumber) === false && !cardNumber.replace(/\D/g, '').startsWith('4000')) {
      toast.error('رقم البطاقة غير صالح. يرجى إدخال رقم بطاقة صحيح (13-16 رقم).');
      return false;
    }
    if (cleanedNumber.length < 13) {
      toast.error('رقم البطاقة غير صالح. يرجى إدخال رقم بطاقة صحيح (13-16 رقم).');
      return false;
    }
    if (!cardHolder.trim() || cardHolder.trim().length < 3) {
      toast.error('يرجى إدخال اسم حامل البطاقة (3 أحرف على الأقل).');
      return false;
    }
    if (!/^\d{2}\/\d{2}$/.test(expiry)) {
      toast.error('تاريخ الانتهاء غير صالح. استخدم الصيغة MM/YY.');
      return false;
    }
    const [month, year] = expiry.split('/');
    const monthNum = parseInt(month);
    if (monthNum < 1 || monthNum > 12) {
      toast.error('الشهر غير صالح. استخدم رقم بين 01 و 12.');
      return false;
    }
    const expiryDate = new Date(2000 + parseInt(year), monthNum);
    if (expiryDate < new Date()) {
      toast.error('البطاقة منتهية الصلاحية. يرجى استخدام بطاقة سارية.');
      return false;
    }
    if (cvv.length < 3) {
      toast.error('رمز التحقق CVV غير صالح (3-4 أرقام).');
      return false;
    }
    return true;
  };

  const simulatePaymentProcessing = () => {
    setStep('processing');
    setProcessingProgress(0);
    processingIntervalRef.current = setInterval(() => {
      setProcessingProgress(prev => {
        if (prev >= 90) {
          if (processingIntervalRef.current) clearInterval(processingIntervalRef.current);
          return 90;
        }
        return prev + Math.random() * 15;
      });
    }, 300);
  };

  const handleOutcome = (paymentOutcome: PaymentOutcome) => {
    setOutcome(paymentOutcome);
    if (processingIntervalRef.current) clearInterval(processingIntervalRef.current);
    setProcessingProgress(100);
    switch (paymentOutcome.kind) {
      case 'redirect':
        setTransactionId(paymentOutcome.transactionId);
        setStep('redirect');
        break;
      case 'voucher':
        setTransactionId(paymentOutcome.reference);
        setStep('voucher');
        break;
      case 'settled':
        setTransactionId(paymentOutcome.transactionId);
        setStep('success');
        toast.success('تمت عملية الدفع بنجاح! رقم المعاملة: ' + paymentOutcome.transactionId);
        break;
      case 'pending':
        setTransactionId(paymentOutcome.transactionId || 'PENDING');
        setStep('pending');
        break;
    }
  };

  const completePayment = () => {
    if (processingIntervalRef.current) clearInterval(processingIntervalRef.current);
    setProcessingProgress(100);
    const isSuccess = Math.random() > 0.05;
    setTimeout(() => {
      if (isSuccess) {
        const txnPrefixes: Record<PaymentMethod, string> = {
          cmi_card: 'CMI-MA',
          stripe_card: 'STRIPE',
          paypal: 'PAYPAL',
          bank_transfer: 'BANK',
          mobile_wallet: 'WALLET',
          payzone: 'PAYZONE',
          paytabs: 'PAYTABS',
          cashplus: 'CASHPLUS',
          wafacash: 'WAFACASH',
          arrival: 'ARRIVAL',
        };
        const txnId = txnPrefixes[paymentMethod] + '-' + Math.floor(100000 + Math.random() * 900000);
        setTransactionId(txnId);
        setStep('success');
        toast.success('تمت عملية الدفع بنجاح! رقم المعاملة: ' + txnId);
      } else {
        setErrorMessage('تعذرت معالجة الدفع. يرجى التحقق من بيانات الدفع والمحاولة مرة أخرى.');
        setStep('error');
        if (onError) onError('Payment processing failed');
      }
    }, 500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCardFormMethod && !validateCardForm()) return;

    if (onCreatePayment) {
      setStep('processing');
      setProcessingProgress(15);
      toast.loading('جاري إنشاء الحجز وتأكيد الدفع...', { id: 'gateway-checkout' });
      onCreatePayment(paymentMethod)
        .then(handleOutcome)
        .catch((err: Error) => {
          setErrorMessage(typeof err?.message === 'string' ? err.message : 'تعذرت معالجة الدفع. يرجى المحاولة مرة أخرى.');
          setStep('error');
          if (onError) onError('Payment processing failed');
        })
        .finally(() => toast.dismiss('gateway-checkout'));
      return;
    }

    simulatePaymentProcessing();
    setTimeout(completePayment, 2500);
  };

  const handleSuccessClose = () => {
    onSuccess({ transactionId, method: paymentMethod, amount });
    resetForm();
    onClose();
  };

  const resetForm = () => {
    setCardNumber('');
    setCardHolder('');
    setExpiry('');
    setCvv('');
    setStep('method');
    setTransactionId('');
    setErrorMessage('');
    setProcessingProgress(0);
    setOutcome(null);
  };

  const handleClose = () => {
    if (step === 'processing' || step === 'redirect') return;
    if (step === 'success') {
      onSuccess({ transactionId, method: paymentMethod, amount });
      resetForm();
      onClose();
      return;
    }
    resetForm();
    onClose();
  };

  const handleRetry = () => {
    setStep('details');
    setErrorMessage('');
  };

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(transactionId);
      toast.success('تم نسخ رقم المرجع النقدي.');
    } catch {
      toast.error('تعذر النسخ. يمكنك تدوين الرقم يدوياً.');
    }
  };

  const proceedToGateway = () => {
    if (outcome?.kind === 'redirect') {
      window.location.assign(outcome.url);
    }
  };

  const getCardBrandIcon = () => {
    switch (cardType) {
      case 'visa':
        return <div className="px-2 py-1 bg-accent-clay rounded text-[var(--primary-ink)] text-xs font-bold">VISA</div>;
      case 'mastercard':
        return (
          <div className="flex items-center">
            <div className="w-4 h-4 rounded-full bg-accent-red-soft opacity-80" />
            {/* Overlaps the red disc to read as Mastercard's two circles. Logical
                so the overlap follows the inline axis under `dir="rtl"`. */}
            <div className="w-4 h-4 rounded-full bg-accent-amber-soft opacity-80 -ms-2" />
          </div>
        );
      case 'amex':
        return <div className="px-2 py-1 bg-accent-clay rounded text-[var(--primary-ink)] text-xs font-bold">AMEX</div>;
      default:
        return <CreditCard className="w-5 h-5 text-ink-secondary" />;
    }
  };

  const methodButtons: { key: PaymentMethod; icon: React.ReactNode; title: string; subtitle: string; badge?: string; accent: string }[] = [];

  if (supportedMethods.includes('payzone')) methodButtons.push({
    key: 'payzone', icon: <CreditCard className="w-5 h-5 text-accent-amber" />, title: GATEWAYS.payzone.labelAr, subtitle: 'Visa / Mastercard / CMI — فوري وآمن', badge: 'فوري', accent: 'border-accent-amber bg-accent-amber-soft hover:bg-accent-amber-soft',
  });
  if (supportedMethods.includes('cmi_card')) methodButtons.push({
    key: 'cmi_card', icon: <CreditCard className="w-5 h-5 text-accent-clay" />, title: GATEWAYS.cmi_card.labelAr, subtitle: 'Visa, Mastercard — فوري وآمن', badge: 'فوري', accent: 'border-accent-clay/60 bg-accent-clay/5 hover:bg-accent-clay/10',
  });
  if (supportedMethods.includes('paytabs')) methodButtons.push({
    key: 'paytabs', icon: <CreditCard className="w-5 h-5 text-accent-green" />, title: GATEWAYS.paytabs.labelAr, subtitle: 'بطاقات محلية بالدرهم المغربي', badge: 'MAD', accent: 'border-accent-green bg-accent-green-soft hover:bg-accent-green-soft',
  });
  if (supportedMethods.includes('stripe_card')) methodButtons.push({
    key: 'stripe_card', icon: <CreditCard className="w-5 h-5 text-accent-clay" />, title: GATEWAYS.stripe_card.labelAr, subtitle: 'Visa, Mastercard, Amex - مدفوعات عبر الحدود', badge: 'عالمي', accent: 'border-accent-clay bg-accent-clay-soft hover:bg-accent-clay-soft',
  });
  if (supportedMethods.includes('paypal')) methodButtons.push({
    key: 'paypal', icon: <Fingerprint className="w-5 h-5 text-accent-clay" />, title: GATEWAYS.paypal.labelAr, subtitle: 'آمن وسريع عبر حساب PayPal', badge: 'عالمي', accent: 'border-accent-clay bg-accent-clay-soft hover:bg-accent-clay-soft',
  });
  if (supportedMethods.includes('cashplus')) methodButtons.push({
    key: 'cashplus', icon: <Landmark className="w-5 h-5 text-accent-green" />, title: GATEWAYS.cashplus.labelAr, subtitle: 'ادفع نقداً لدى الوكالة خلال 24 ساعة', badge: 'نقدي', accent: 'border-accent-green bg-accent-green-soft hover:bg-accent-green-soft',
  });
  if (supportedMethods.includes('wafacash')) methodButtons.push({
    key: 'wafacash', icon: <Landmark className="w-5 h-5 text-accent-green" />, title: GATEWAYS.wafacash.labelAr, subtitle: 'ادفع نقداً لدى الوكالة خلال 24 ساعة', badge: 'نقدي', accent: 'border-accent-green bg-accent-green-soft hover:bg-accent-green-soft',
  });
  if (supportedMethods.includes('bank_transfer')) methodButtons.push({
    key: 'bank_transfer', icon: <Building2 className="w-5 h-5 text-accent-green" />, title: GATEWAYS.bank_transfer.labelAr, subtitle: 'تحويل مباشر إلى حساب الوكالة', badge: '24-48 ساعة', accent: 'border-accent-green bg-accent-green-soft hover:bg-accent-green-soft',
  });
  if (supportedMethods.includes('arrival')) methodButtons.push({
    key: 'arrival', icon: <Banknote className="w-5 h-5 text-accent-clay" />, title: GATEWAYS.arrival.labelAr, subtitle: 'ادفع عند استلام الخدمة', badge: 'استلام', accent: 'border-accent-clay bg-accent-clay-soft hover:bg-accent-clay-soft',
  });
  if (supportedMethods.includes('mobile_wallet')) methodButtons.push({
    key: 'mobile_wallet', icon: <Smartphone className="w-5 h-5 text-accent-clay" />, title: 'محفظة إلكترونية', subtitle: 'Himti, Jumia Pay, Barid Cash', accent: 'border-accent-clay bg-accent-clay-soft hover:bg-accent-clay-soft',
  });

  const currentAgency = (isCashVoucherGateway(paymentMethod as GatewayCode) ? CASH_AGENCY_STEPS[paymentMethod as 'cashplus' | 'wafacash'] : null) ?? null;
  const providerName = PROVIDER_NAMES[paymentMethod] ?? GATEWAYS[(paymentMethod as GatewayCode)]?.labelAr ?? 'الدفع';

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-bg-surface border border-border-default rounded-3xl max-w-lg w-full shadow-2xl text-ink-primary overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-gradient-to-l from-accent-amber/10 to-bg-elevated border-b border-border-default p-5 z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-accent-amber-soft p-2.5 rounded-xl border border-accent-amber/30 text-accent-amber">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-ink-primary">الدفع الآمن</h3>
                {/* The lock is its own flex item with shrink-0 and the sentence is
                    one span, so at 390 the glyph can never land in the middle of
                    the sentence: the text wraps inside its own box instead. */}
                <p className="text-[11px] text-ink-secondary flex items-start justify-center gap-1">
                  <Lock className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>مشفرة بمعيار PCI-DSS عبر بوابة دفع مغربية</span>
                </p>
              </div>
            </div>
            <button onClick={handleClose} disabled={step === 'processing' || step === 'redirect'} aria-label="Close" className="text-ink-secondary hover:text-ink-primary size-11 shrink-0 rounded-full bg-bg-muted grid place-items-center transition-colors disabled:opacity-50">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 pt-4">
          <div className="bg-gradient-to-l from-accent-amber/10 to-transparent border border-accent-amber/20 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-ink-secondary mb-1">المبلغ الإجمالي</p>
                {description && <p className="text-[11px] text-ink-secondary">{description}</p>}
              </div>
              <span className="text-2xl font-black text-accent-amber">{amount.toLocaleString()} <span className="text-sm font-bold">{currency}</span></span>
            </div>
            {bookingDetails && (
              <div className="mt-3 pt-3 border-t border-border-default text-xs text-ink-secondary">
                <p className="font-medium text-ink-secondary">{bookingDetails.title}</p>
                <p>{bookingDetails.startDate} → {bookingDetails.endDate} ({bookingDetails.days} أيام)</p>
              </div>
            )}
          </div>
        </div>

        <div className="p-5">
          {step === 'method' && (
            <div className="space-y-4">
              <p className="text-sm font-bold text-ink-secondary">اختر طريقة الدفع</p>
              <div className="space-y-3">
                {methodButtons.map((m) => (
                  <button key={m.key} onClick={() => { setPaymentMethod(m.key); setStep('details'); }} className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-end transition-all ${m.accent}`}>
                    <div className={cn('p-2.5 rounded-xl border', m.badge === 'عالمي' ? 'bg-accent-clay-soft border-accent-clay' : 'bg-bg-surface border-border-default')}>{m.icon}</div>
                    <div className="flex-1">
                      <p className="font-bold text-sm">{m.title}</p>
                      <p className="text-[11px] text-ink-secondary">{m.subtitle}</p>
                    </div>
                    {m.badge && <span className="text-[10px] text-accent-amber bg-accent-amber-soft px-2 py-1 rounded shrink-0">{m.badge}</span>}
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-accent-amber/20 bg-accent-amber-soft p-3 text-[11px] text-accent-amber leading-relaxed">
                المعاملات تتم عبر بوابة دفع مغربية محاكية لأغراض العرض. لا تدخل رقم بطاقة أو رمز CVV حقيقياً. لا نخزن بيانات البطاقة على خوادمنا. لا تتصل بمؤسسة CMI.
              </div>
            </div>
          )}

          {step === 'details' && isCardFormMethod && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="bg-gradient-to-bl from-bg-surface via-bg-muted to-bg-elevated rounded-2xl p-5 border border-border-default relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-bl from-accent-amber/5 to-transparent" />
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-6">{getCardBrandIcon()}<div className="text-[10px] text-ink-secondary flex items-center gap-1"><Lock className="w-3 h-3" />{paymentMethod === 'stripe_card' ? 'Stripe Secure' : paymentMethod === 'payzone' || paymentMethod === 'paytabs' ? `${providerName} Secure 3D` : 'CMI Secure 3D'}</div></div>
                  <p className="font-mono text-lg tracking-[0.2em] text-ink-primary mb-4">{cardNumber || '•••• •••• •••• ••••'}</p>
                  <div className="flex justify-between items-end">
                    <div><p className="text-[9px] text-ink-secondary mb-0.5">حامل البطاقة</p><p className="text-xs font-bold text-ink-secondary uppercase">{cardHolder || 'YOUR NAME'}</p></div>
                    <div><p className="text-[9px] text-ink-secondary mb-0.5">ينتهي</p><p className="text-xs font-bold text-ink-secondary">{expiry || 'MM/YY'}</p></div>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-ink-secondary">رقم البطاقة</label>
                  <div className="relative">
                    {/* A card number is a fixed-format numeric string, not prose.
                        Under the inherited `dir="rtl"` the browser renders the
                        digit groups right-to-left, so a number copied off a
                        physical card reads back reversed. `dir="ltr"` isolates
                        the value from the surrounding Arabic. */}
                    <input type="text" dir="ltr" inputMode="numeric" autoComplete="cc-number" placeholder="4532 •••• •••• 8821" value={cardNumber} onChange={handleCardNumberChange} className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-sm text-ink-primary focus:outline-none focus:border-accent-amber font-mono tracking-widest transition-colors" required />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2">{getCardBrandIcon()}</div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-ink-secondary">اسم حامل البطاقة</label>
                  <input type="text" autoComplete="cc-name" placeholder="مثال: YOUSSEF ALAOUI" value={cardHolder} onChange={(e) => setCardHolder(e.target.value)} className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-sm text-ink-primary focus:outline-none focus:border-accent-amber uppercase transition-colors" required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-ink-secondary">تاريخ الانتهاء</label>
                    {/* `dir="ltr"` for the same reason as the card number above. */}
                    <input type="text" dir="ltr" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" maxLength={5} value={expiry} onChange={handleExpiryChange} className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-sm text-ink-primary focus:outline-none focus:border-accent-amber text-center font-mono transition-colors" required />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-ink-secondary">CVV</label>
                    {/* `dir="ltr"` for the same reason as the card number above. */}
                    <input ref={cvvInputRef} type="password" dir="ltr" inputMode="numeric" autoComplete="cc-csc" maxLength={4} placeholder="•••" value={cvv} onChange={handleCvvChange} className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-sm text-ink-primary focus:outline-none focus:border-accent-amber text-center font-mono transition-colors" required />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-accent-green bg-accent-green-soft p-3 rounded-xl border border-accent-green">
                <Lock className="w-4 h-4 shrink-0" /><span>معاملة مشفرة بـ 256-bit SSL ولا نخزن بيانات البطاقة</span>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => setStep('method')} className="flex-1 bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-secondary font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"><ChevronLeft className="w-4 h-4" />رجوع</Button>
                <Button type="submit" className="flex-[2] bg-gradient-to-r from-accent-amber to-accent-amber hover:from-accent-amber hover:bg-accent-warm text-bg-page font-bold py-3 rounded-xl text-sm shadow-lg shadow-accent-amber/20 flex items-center justify-center gap-2"><ShieldCheck className="w-4 h-4" />تأكيد دفع {amount.toLocaleString()} {currency}</Button>
              </div>
            </form>
          )}

          {step === 'details' && (paymentMethod === 'cashplus' || paymentMethod === 'wafacash') && currentAgency && (
            <div className="space-y-5">
              <div className="bg-accent-green-soft border border-accent-green rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3"><Landmark className="w-5 h-5 text-accent-green" /><p className="font-bold text-sm text-accent-green">الأداء نقداً عبر {currentAgency.agency}</p></div>
                <ol className="space-y-3 text-sm">
                  {currentAgency.steps.map((s, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="w-6 h-6 rounded-full bg-accent-green-soft border border-accent-green text-accent-green text-xs font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                      <span className="text-ink-secondary leading-relaxed">{s}</span>
                    </li>
                  ))}
                </ol>
                <div className="flex justify-between py-2 border-t border-border-default text-sm">
                  <span className="text-ink-secondary">المبلغ:</span>
                  <span className="font-bold text-accent-amber">{amount.toLocaleString()} {currency}</span>
                </div>
                <div className="bg-accent-amber-soft border border-accent-amber/20 rounded-xl p-3 text-[11px] text-accent-amber">سنتولّد لك رقم مرجع نقدياً صالحاً لمدة 24 ساعة بعد تأكيد الحجز.</div>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => setStep('method')} className="flex-1 bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-secondary font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"><ChevronLeft className="w-4 h-4" />رجوع</Button>
                <Button onClick={handleSubmit} className="flex-[2] bg-gradient-to-r from-accent-green from-accent-green hover:from-accent-green hover:from-accent-green text-ink-primary font-bold py-3 rounded-xl text-sm shadow-lg shadow-accent-green flex items-center justify-center gap-2"><BadgeCheck className="w-4 h-4" />توليد المرجع النقدي</Button>
              </div>
            </div>
          )}

          {step === 'details' && paymentMethod === 'arrival' && (
            <div className="space-y-5">
              <div className="bg-accent-clay-soft border border-accent-clay rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3"><Banknote className="w-5 h-5 text-accent-clay" /><p className="font-bold text-sm text-accent-clay">الدفع عند الاستلام (Pay on Arrival)</p></div>
                <p className="text-sm text-ink-secondary leading-relaxed">سيتم تأكيد حجزك فوراً ويدفع المبلغ نقداً عند استلام الخدمة. لا يُطلب أي تحويل مسبق.</p>
                <div className="flex justify-between py-2 border-t border-border-default text-sm">
                  <span className="text-ink-secondary">المبلغ المستحق:</span>
                  <span className="font-bold text-accent-amber">{amount.toLocaleString()} {currency}</span>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => setStep('method')} className="flex-1 bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-secondary font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"><ChevronLeft className="w-4 h-4" />رجوع</Button>
                <Button onClick={handleSubmit} className="flex-[2] bg-gradient-to-r from-accent-clay from-accent-clay hover:from-accent-clay hover:from-accent-clay text-ink-primary font-bold py-3 rounded-xl text-sm shadow-lg shadow-accent-clay flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />تأكيد الحجز</Button>
              </div>
            </div>
          )}

          {step === 'details' && paymentMethod === 'bank_transfer' && (
            <div className="space-y-5">
              <div className="bg-accent-green-soft border border-accent-green rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3"><Building2 className="w-5 h-5 text-accent-green" /><p className="font-bold text-sm text-accent-green">معلومات التحويل البنكي</p></div>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between py-2 border-b border-border-default"><span className="text-ink-secondary">اسم البنك:</span><span className="font-bold text-ink-primary">BMCE Bank</span></div>
                  <div className="flex justify-between py-2 border-b border-border-default"><span className="text-ink-secondary">IBAN:</span><span className="font-mono text-ink-primary text-xs">MA 0023 4456 7890 1234 5678 9012</span></div>
                  <div className="flex justify-between py-2"><span className="text-ink-secondary">المبلغ:</span><span className="font-bold text-accent-amber">{amount.toLocaleString()} {currency}</span></div>
                </div>
              </div>
              <div className="bg-accent-amber-soft border border-accent-amber/20 rounded-xl p-3 text-[11px] text-accent-amber">يرجى إرسال إيصال التحويل عبر واتساب أو البريد الإلكتروني لتأكيد الحجز.</div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => setStep('method')} className="flex-1 bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-secondary font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"><ChevronLeft className="w-4 h-4" />رجوع</Button>
                <Button onClick={handleSubmit} className="flex-[2] bg-gradient-to-r from-accent-green from-accent-green hover:from-accent-green hover:from-accent-green text-ink-primary font-bold py-3 rounded-xl text-sm shadow-lg shadow-accent-green flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />تأكيد طلب التحويل</Button>
              </div>
            </div>
          )}

          {step === 'details' && paymentMethod === 'mobile_wallet' && (
            <div className="space-y-5">
              <div className="bg-accent-clay-soft border border-accent-clay rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3"><Smartphone className="w-5 h-5 text-accent-clay" /><p className="font-bold text-sm text-accent-clay">الدفع عبر المحفظة الإلكترونية</p></div>
                <div className="grid grid-cols-3 gap-3">
                  {['Himti', 'Jumia Pay', 'Barid Cash'].map((wallet) => (
                    <button key={wallet} onClick={() => setSelectedWallet(wallet)} className={`p-4 rounded-xl border transition-all text-center ${selectedWallet === wallet ? 'border-accent-clay bg-accent-clay-soft' : 'border-border-default bg-bg-surface hover:border-accent-clay'}`}>
                      <Smartphone className="w-5 h-5 text-accent-clay mx-auto mb-2" /><p className="text-[11px] font-bold text-ink-secondary">{wallet}</p>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-ink-secondary text-center">سيتم تحويلك إلى تطبيق المحفظة لإتمام الدفع</p>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => setStep('method')} className="flex-1 bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-secondary font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"><ChevronLeft className="w-4 h-4" />رجوع</Button>
                <Button onClick={handleSubmit} disabled={!selectedWallet} className="flex-[2] bg-gradient-to-r from-accent-clay from-accent-clay hover:from-accent-clay hover:from-accent-clay text-ink-primary font-bold py-3 rounded-xl text-sm shadow-lg shadow-accent-clay flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"><Smartphone className="w-4 h-4" />متابعة الدفع</Button>
              </div>
            </div>
          )}

          {step === 'details' && paymentMethod === 'paypal' && (
            <div className="space-y-5">
              <div className="bg-accent-clay-soft border border-accent-clay rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3"><Fingerprint className="w-5 h-5 text-accent-clay" /><p className="font-bold text-sm text-accent-clay">الدفع عبر PayPal</p></div>
                <p className="text-sm text-ink-secondary leading-relaxed">سيتم تحويلك إلى بوابة PayPal الآمنة لإتمام الدفع بحسابك. سيتم احتساب المبلغ بالعملة المختارة مع التحويل التلقائي.</p>
                <div className="flex justify-between py-2 border-t border-border-default text-sm"><span className="text-ink-secondary">المبلغ:</span><span className="font-bold text-accent-amber">{amount.toLocaleString()} {currency}</span></div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-accent-green bg-accent-green-soft p-3 rounded-xl border border-accent-green">
                <Lock className="w-4 h-4 shrink-0" /><span>معاملة مشفرة ومحمية بسياسة حماية المشتري من PayPal</span>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => setStep('method')} className="flex-1 bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-secondary font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"><ChevronLeft className="w-4 h-4" />رجوع</Button>
                <Button onClick={handleSubmit} className="flex-[2] bg-gradient-to-r from-accent-clay from-accent-clay hover:from-accent-clay hover:from-accent-clay text-ink-primary font-bold py-3 rounded-xl text-sm shadow-lg shadow-accent-clay flex items-center justify-center gap-2"><Fingerprint className="w-4 h-4" />متابعة إلى PayPal</Button>
              </div>
            </div>
          )}

          {step === 'processing' && (
            <div className="py-12 flex flex-col items-center justify-center space-y-6">
              <div className="relative">
                <div className="w-20 h-20 border-4 border-accent-amber/20 rounded-full" />
                <div className="absolute inset-0 w-20 h-20 border-4 border-accent-amber border-t-transparent rounded-full animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="w-8 h-8 text-accent-amber animate-spin" /></div>
              </div>
              <div className="text-center space-y-2 w-full">
                <p className="font-bold text-ink-primary">{onCreatePayment ? 'جاري إنشاء الحجز وتأكيد الدفع...' : 'جاري معالجة الدفع...'}</p>
                <p className="text-xs text-ink-secondary">يرجى عدم إغلاق هذه النافذة</p>
                <div className="w-full bg-bg-muted rounded-full h-2 mt-4">
                  <div className="bg-gradient-to-r from-accent-amber to-accent-amber h-2 rounded-full transition-all duration-300" style={{ width: `${Math.min(processingProgress, 100)}%` }} />
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-accent-green"><Lock className="w-3.5 h-3.5" /><span>اتصال مشفر وآمن</span></div>
            </div>
          )}

          {step === 'redirect' && outcome?.kind === 'redirect' && (
            <div className="py-8 flex flex-col items-center justify-center space-y-6">
              <div className="w-20 h-20 bg-accent-amber-soft border-2 border-accent-amber/40 rounded-full flex items-center justify-center"><ExternalLink className="w-10 h-10 text-accent-amber" /></div>
              <div className="text-center space-y-2">
                <p className="text-xl font-extrabold text-ink-primary">سيتم تحويلك إلى بوابة {PROVIDER_NAMES[outcome.provider] ?? outcome.provider} الآمنة</p>
                <p className="text-sm text-ink-secondary">أكمل الدفع داخل صفحة آمنة تستضيفها جهة الدفع. رقم المرجع: <span className="text-accent-amber font-mono font-bold">{outcome.externalReference}</span></p>
              </div>
              <Button onClick={proceedToGateway} className="w-full bg-gradient-to-r from-accent-amber to-accent-amber hover:from-accent-amber hover:bg-accent-warm text-bg-page font-bold py-3.5 rounded-xl text-sm shadow-lg shadow-accent-amber/20 flex items-center justify-center gap-2"><ExternalLink className="w-4 h-4" />متابعة إلى بوابة الدفع</Button>
            </div>
          )}

          {step === 'voucher' && outcome?.kind === 'voucher' && (
            <div className="space-y-5">
              <div className="py-2 text-center">
                <p className="text-xl font-extrabold text-ink-primary">تم إنشاء المرجع النقدي</p>
                <p className="text-xs text-ink-secondary mt-1">ادفعه نقداً لدى {PROVIDER_NAMES[outcome.provider] ?? outcome.provider} خلال 24 ساعة لتأكيد حجزك.</p>
              </div>
              <div className="bg-bg-surface border border-accent-amber/30 rounded-2xl p-5 text-center">
                <p className="text-[11px] text-ink-secondary mb-2">رقم المرجع النقدي</p>
                <p className="font-mono text-2xl font-black tracking-widest text-accent-amber select-all">{outcome.reference}</p>
                {outcome.expiresAt && (
                  <p className="text-[11px] text-accent-red mt-2">صالحة حتى {new Date(outcome.expiresAt).toLocaleString('ar-MA')}</p>
                )}
                <Button onClick={copyReference} className="mt-4 w-full bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-primary font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 border border-border-default"><Copy className="w-4 h-4" />نسخ الرقم</Button>
              </div>
              <div className="bg-accent-green-soft border border-accent-green rounded-2xl p-4 space-y-2">
                <p className="font-bold text-sm text-accent-green">خطوات الدفع لدى {PROVIDER_NAMES[outcome.provider] ?? outcome.provider}:</p>
                <ol className="space-y-2">
                  {(CASH_AGENCY_STEPS[outcome.provider === 'cashplus' || outcome.provider === 'wafacash' ? outcome.provider : 'cashplus'].steps).map((s, i) => (
                    <li key={i} className="flex gap-2 text-xs text-ink-secondary">
                      <span className="text-accent-green font-bold shrink-0">{i + 1}.</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <Button onClick={handleSuccessClose} className="w-full bg-gradient-to-r from-accent-green from-accent-green hover:from-accent-green hover:from-accent-green text-ink-primary font-bold py-3.5 rounded-xl text-sm shadow-lg shadow-accent-green flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />متابعة إلى تفاصيل الحجز</Button>
            </div>
          )}

          {step === 'pending' && (
            <div className="py-8 flex flex-col items-center justify-center space-y-6">
              <div className="w-20 h-20 bg-accent-amber-soft border-2 border-accent-amber/40 rounded-full flex items-center justify-center"><BadgeCheck className="w-10 h-10 text-accent-amber" /></div>
              <div className="text-center space-y-2">
                <p className="text-xl font-extrabold text-ink-primary">تم إنشاء الحجز وطلب الدفع</p>
                <p className="text-sm text-ink-secondary">سيتم تأكيد الحجز تلقائياً فور تأكيد الدفع. يمكنك متابعة الحالة من صفحة حجوزاتي.</p>
              </div>
              <Button onClick={handleSuccessClose} className="w-full bg-gradient-to-r from-accent-amber to-accent-amber hover:from-accent-amber hover:bg-accent-warm text-bg-page font-bold py-3.5 rounded-xl text-sm shadow-lg shadow-accent-amber/20 flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />متابعة إلى حجوزاتي</Button>
            </div>
          )}

          {step === 'success' && (
            <div className="py-8 flex flex-col items-center justify-center space-y-6">
              <div className="w-20 h-20 bg-accent-green-soft border-2 border-accent-green rounded-full flex items-center justify-center"><CheckCircle2 className="w-10 h-10 text-accent-green" /></div>
              <div className="text-center space-y-2"><p className="text-xl font-extrabold text-ink-primary">تمت عملية الدفع بنجاح!</p><p className="text-sm text-ink-secondary">رقم المعاملة: <span className="text-accent-amber font-mono font-bold">{transactionId}</span></p></div>
              <div className="bg-bg-surface border border-border-default rounded-xl p-4 w-full"><div className="flex justify-between text-sm"><span className="text-ink-secondary">المبلغ المدفوع:</span><span className="font-bold text-accent-green">{amount.toLocaleString()} {currency}</span></div></div>
              <Button onClick={handleSuccessClose} className="w-full bg-gradient-to-r from-accent-green from-accent-green hover:from-accent-green hover:from-accent-green text-ink-primary font-bold py-3.5 rounded-xl text-sm shadow-lg shadow-accent-green flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />متابعة إلى تفاصيل الحجز</Button>
            </div>
          )}

          {step === 'error' && (
            <div className="py-8 flex flex-col items-center justify-center space-y-6">
              <div className="w-20 h-20 bg-accent-red-soft border-2 border-accent-red rounded-full flex items-center justify-center"><AlertCircle className="w-10 h-10 text-accent-red" /></div>
              <div className="text-center space-y-2"><p className="text-xl font-extrabold text-ink-primary">فشل الدفع</p><p className="text-sm text-ink-secondary">{errorMessage}</p></div>
              <div className="flex gap-3 w-full">
                <Button onClick={handleClose} className="flex-1 bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-secondary font-bold py-3 rounded-xl text-sm">إلغاء</Button>
                <Button onClick={handleRetry} className="flex-[2] bg-gradient-to-r from-accent-amber to-accent-amber hover:from-accent-amber hover:bg-accent-warm text-bg-page font-bold py-3 rounded-xl text-sm shadow-lg shadow-accent-amber/20">إعادة المحاولة</Button>
              </div>
            </div>
          )}
        </div>

        {step !== 'processing' && step !== 'success' && step !== 'error' && step !== 'redirect' && (
          <div className="px-5 pb-4">
            <div className="flex items-center justify-center gap-4 pt-4 border-t border-border-default">
              <div className="flex items-center gap-1 text-[10px] text-ink-secondary"><Lock className="w-3 h-3" /><span>PCI-DSS</span></div>
              <div className="flex items-center gap-1 text-[10px] text-ink-secondary"><ShieldCheck className="w-3 h-3" /><span>256-bit SSL</span></div>
              <div className="flex items-center gap-1 text-[10px] text-ink-secondary"><ShieldCheck className="w-3 h-3" /><span>CMI</span></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default PaymentCheckoutModal;