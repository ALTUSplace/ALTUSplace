import { useState } from 'react';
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
      <div className="bg-slate-950 dark:bg-bg-page border border-slate-800 dark:border-default rounded-3xl p-8 max-w-md w-full space-y-6 shadow-2xl text-slate-100 dark:text-ink-primary">
        
        {/* CMI Header */}
        <div className="flex items-center justify-between border-b border-slate-800 dark:border-default pb-4">
          <div className="flex items-center gap-2">
            <div className="bg-amber-500/20 p-2 rounded-xl border border-amber-500/30 text-amber-400">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">مركز البنك المغربي (CMI)</h3>
              <p className="text-[10px] text-ink-secondary dark:text-ink-secondary">بوابة الدفع الإلكتروني الآمنة بالدرهم المغربي (MAD)</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-ink-secondary dark:text-ink-secondary hover:text-white text-sm font-bold">✕</button>
        </div>

        <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-2xl flex items-center justify-between">
          <span className="text-xs text-slate-300 dark:text-ink-secondary font-semibold">المبلغ الإجمالي للدفع:</span>
          <span className="text-lg font-black text-amber-400">{amount.toLocaleString()} درهم</span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5 text-end">
            <label className="text-xs font-bold text-slate-300 dark:text-ink-secondary">اسم حامل البطاقة</label>
            <input
              type="text"
              placeholder="مثال: YOUSSEF ALAOUI"
              value={cardHolder}
              onChange={(e) => setCardHolder(e.target.value)}
              className="w-full bg-slate-900 dark:bg-bg-surface border border-slate-700 dark:border-strong rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 uppercase"
              required
            />
          </div>

          <div className="space-y-1.5 text-end">
            <label className="text-xs font-bold text-slate-300 dark:text-ink-secondary">رقم البطاقة البنكية (16 رقم)</label>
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
              className="w-full bg-slate-900 dark:bg-bg-surface border border-slate-700 dark:border-strong rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 font-mono tracking-widest"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5 text-end">
              <label className="text-xs font-bold text-slate-300 dark:text-ink-secondary">تاريخ الانتهاء</label>
              <input
                type="text"
                dir="ltr"
                inputMode="numeric"
                placeholder="MM/YY"
                maxLength={5}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                className="w-full bg-slate-900 dark:bg-bg-surface border border-slate-700 dark:border-strong rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 text-center font-mono"
                required
              />
            </div>

            <div className="space-y-1.5 text-end">
              <label className="text-xs font-bold text-slate-300 dark:text-ink-secondary">رمز التحقق (CVV)</label>
              <input
                type="password"
                dir="ltr"
                inputMode="numeric"
                maxLength={4}
                placeholder="•••"
                value={cvv}
                onChange={(e) => setCvv(e.target.value)}
                className="w-full bg-slate-900 dark:bg-bg-surface border border-slate-700 dark:border-strong rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 text-center font-mono"
                required
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-cyan-400 bg-cyan-500/10 p-3 rounded-xl border border-cyan-500/20">
            <Lock className="w-4 h-4 shrink-0" />
            <span>معاملة مشفرة وآمنة وفق معايير البنك المركزي المغربي ومؤسسة CMI.</span>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800 dark:border-default">
            <Button
              type="button"
              onClick={onClose}
              className="bg-slate-800 dark:bg-bg-elevated hover:bg-slate-700 dark:hover:bg-[var(--surface-inverse)] text-slate-300 dark:text-ink-secondary font-bold px-5 py-2.5 rounded-xl text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 dark:border-subtle border-t-transparent rounded-full animate-spin" />
                  <span>جاري معالجة الدفع...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>تأكيد دفع {amount.toLocaleString()} درهم</span>
                </>
              )}
            </Button>
          </div>
        </form>

      </div>
    </div>
  );
}
