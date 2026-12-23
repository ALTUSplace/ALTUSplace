import { useState } from 'react';
import { formatAmount } from "@/lib/format";
import { Button } from '@/components/ui/button';
import { ShieldCheck, CreditCard, Lock, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

interface CMIPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (transactionId: string) => void;
  amount: number;
}

export function CMIPaymentModal({ isOpen, onClose, onSuccess, amount }: CMIPaymentModalProps) {
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardNumber || !cardHolder || !expiry || !cvv) {
      toast.error('الرجاء إدخال كافة بيانات البطاقة البنكية المطلوبة.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      // No gateway call is made here; report a request, not a settled charge.
      const reference = 'PENDING-' + Math.floor(100000 + Math.random() * 900000);
      toast.info('تم إرسال طلب الدفع — سيتم تأكيد الحجز بعد تحقق CMI.');
      onSuccess(reference);
    }, 1500);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-bg-surface border border-border-default rounded-3xl p-8 max-w-md w-full space-y-6 shadow-2xl text-ink-primary">
        
        {/* CMI Header */}
        <div className="flex items-center justify-between border-b border-border-default pb-4">
          <div className="flex items-center gap-2">
            <div className="bg-accent-amber-soft p-2 rounded-xl border border-accent-amber/30 text-accent-amber">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink-primary">مركز البنك المغربي (CMI)</h3>
              <p className="text-[10px] text-ink-secondary">بوابة الدفع الإلكتروني الآمنة بالدرهم المغربي (MAD)</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-ink-secondary hover:text-ink-primary text-sm font-bold">✕</button>
        </div>

        <div className="bg-accent-amber-soft border border-accent-amber/30 p-4 rounded-2xl flex items-center justify-between">
          <span className="text-xs text-ink-secondary font-semibold">المبلغ الإجمالي للدفع:</span>
          <span className="text-lg font-black text-accent-amber">{formatAmount(amount)} درهم</span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5 text-end">
            <label className="text-xs font-bold text-ink-secondary">اسم حامل البطاقة</label>
            <input
              type="text"
              placeholder="مثال: YOUSSEF ALAOUI"
              value={cardHolder}
              onChange={(e) => setCardHolder(e.target.value)}
              className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-2.5 text-xs text-ink-primary focus:outline-none focus:border-accent-amber uppercase"
              required
            />
          </div>

          <div className="space-y-1.5 text-end">
            <label className="text-xs font-bold text-ink-secondary">رقم البطاقة البنكية (16 رقم)</label>
            <input
              type="text"
              /* Fixed-format numeric string: `dir="ltr"` keeps the digit groups
                 in reading order under the inherited `dir="rtl"`. The wrapper's
                 `text-end` still right-aligns the field, which is the Arabic
                 convention for labels. */
              dir="ltr"
              inputMode="numeric"
              maxLength={16}
              placeholder="4532 •••• •••• 8821"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-2.5 text-xs text-ink-primary focus:outline-none focus:border-accent-amber font-mono tracking-widest"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5 text-end">
              <label className="text-xs font-bold text-ink-secondary">تاريخ الانتهاء</label>
              <input
                type="text"
                dir="ltr"
                inputMode="numeric"
                placeholder="MM/YY"
                maxLength={5}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-2.5 text-xs text-ink-primary focus:outline-none focus:border-accent-amber text-center font-mono"
                required
              />
            </div>

            <div className="space-y-1.5 text-end">
              <label className="text-xs font-bold text-ink-secondary">رمز التحقق (CVV)</label>
              <input
                type="password"
                dir="ltr"
                inputMode="numeric"
                maxLength={4}
                placeholder="•••"
                value={cvv}
                onChange={(e) => setCvv(e.target.value)}
                className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-2.5 text-xs text-ink-primary focus:outline-none focus:border-accent-amber text-center font-mono"
                required
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-accent-clay bg-accent-clay-soft p-3 rounded-xl border border-accent-clay">
            <Lock className="w-4 h-4 shrink-0" />
            <span>معاملة مشفرة وآمنة وفق معايير البنك المركزي المغربي ومؤسسة CMI.</span>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border-default">
            <Button
              type="button"
              onClick={onClose}
              className="bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-secondary font-bold px-5 py-2.5 rounded-xl text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-gradient-to-r from-accent-amber to-accent-amber hover:from-accent-amber hover:bg-accent-warm text-bg-page font-bold px-6 py-2.5 rounded-xl text-xs shadow-lg shadow-accent-amber/20 flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-border-strong border-t-transparent rounded-full animate-spin" />
                  <span>جاري معالجة الدفع...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>تأكيد دفع {formatAmount(amount)} درهم</span>
                </>
              )}
            </Button>
          </div>
        </form>

      </div>
    </div>
  );
}
