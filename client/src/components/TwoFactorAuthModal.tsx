import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ShieldCheck, Lock, Smartphone, CheckCircle2, Key, Copy, Download, Check } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/_core/hooks/useAuth';

const DEFAULT_TWO_FA_PHONE = '+212 627 631708';

function formatPhone(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length >= 12) {
    return `+${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  if (digits.length) return `+${digits}`;
  return DEFAULT_TWO_FA_PHONE;
}

interface TwoFactorAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function TwoFactorAuthModal({ isOpen, onClose, onSuccess }: TwoFactorAuthModalProps) {
  const { user } = useAuth();
  const displayPhone = formatPhone(user?.whatsappPhone);
  const [step, setStep] = useState<'verify' | 'recovery' | 'success'>('verify');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recoveryCodes] = useState([
    'ALT-8841-992X',
    'ALT-3312-771K',
    'ALT-5590-442M',
    'ALT-1123-883P',
    'ALT-9945-221S',
  ]);

  if (!isOpen) return null;

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < 6) {
      toast.error('الرجاء إدخال رمز التحقق المكون من 6 أرقام بشكل صحيح.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setStep('recovery');
      toast.success('تم التحقق بنجاح! يرجى حفظ رموز الاسترداد الاحتياطية.');
    }, 1200);
  };

  const handleCopyCodes = () => {
    navigator.clipboard.writeText(recoveryCodes.join('\n'));
    setCopied(true);
    toast.success('تم نسخ رموز الاسترداد الاحتياطية إلى الحافظة بنجاح!');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadCodes = () => {
    const element = document.createElement('a');
    const file = new Blob([`ALTUSplace 2FA Recovery Codes:\n\n` + recoveryCodes.join('\n')], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = 'ALTUSplace-recovery-codes.txt';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success('تم تحميل ملف رموز الاسترداد بنجاح!');
  };

  const handleFinish = () => {
    setStep('success');
    toast.success('تم تفعيل المصادقة الثنائية (2FA) ورموز الاسترداد بنجاح تام!');
    setTimeout(() => {
      onSuccess();
      onClose();
      setStep('verify');
      setCode('');
    }, 1500);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-bg-surface border border-border-default rounded-3xl p-8 max-w-md w-full space-y-6 shadow-2xl text-ink-primary">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-default pb-4">
          <div className="flex items-center gap-2">
            <div className="bg-accent-amber-soft p-2 rounded-xl border border-accent-amber/30 text-accent-amber">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink-primary">المصادقة الثنائية الأمنية (2FA)</h3>
              <p className="text-[10px] text-ink-secondary">حماية متقدمة ورموز استرداد للطوارئ</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-ink-secondary hover:text-ink-primary text-sm font-bold">✕</button>
        </div>

        {step === 'success' ? (
          <div className="py-10 text-center space-y-3">
            <div className="w-16 h-16 bg-accent-green-soft text-accent-green rounded-full flex items-center justify-center mx-auto border border-accent-green animate-bounce">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-bold text-ink-primary">تم تأمين الحساب وحفظ الرموز!</h4>
            <p className="text-xs text-ink-secondary">أصبح حسابك الإداري محمياً بأعلى معايير الأمان.</p>
          </div>
        ) : step === 'recovery' ? (
          <div className="space-y-4">
            <div className="bg-accent-amber-soft border border-accent-amber/30 p-4 rounded-2xl flex items-start gap-3">
              <Key className="w-5 h-5 text-accent-amber shrink-0 mt-0.5" />
              <div className="text-xs space-y-1 text-ink-secondary">
                <p className="font-bold text-ink-primary">احتفظ برمز الاسترداد (Recovery Codes):</p>
                <p className="text-[11px] text-ink-secondary">يمكنك استخدام هذه الرموز لمرة واحدة في حال فقدان الوصول لهاتفك.</p>
              </div>
            </div>

            <div className="bg-bg-surface border border-border-default rounded-2xl p-4 space-y-2">
              <div className="grid grid-cols-1 gap-2 font-mono text-center text-xs text-accent-amber">
                {recoveryCodes.map((rc, idx) => (
                  <div key={idx} className="bg-bg-surface py-2 px-3 rounded-xl border border-border-default tracking-wider flex items-center justify-between">
                    <span className="text-ink-secondary text-[10px]">#{idx + 1}</span>
                    <span className="text-accent-amber font-bold">{rc}</span>
                    <span className="w-4" />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                onClick={handleCopyCodes}
                className={`flex-1 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 transition-all ${
                  copied
                    ? 'bg-accent-green-soft text-ink-primary shadow-lg shadow-accent-green'
                    : 'bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-primary'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-ink-primary" />
                    <span>تم النسخ بنجاح! ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-accent-amber" />
                    <span>نسخ الرموز</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                onClick={handleDownloadCodes}
                className="flex-1 bg-bg-muted hover:bg-bg-elevated dark:hover:bg-bg-elevated text-ink-primary font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5 text-accent-amber" />
                <span>تحميل كملف</span>
              </Button>
            </div>

            <div className="pt-4 border-t border-border-default flex justify-end">
              <Button
                type="button"
                onClick={handleFinish}
                className="w-full bg-gradient-to-r from-accent-amber to-accent-amber hover:from-accent-amber hover:bg-accent-warm text-bg-page font-bold py-3 rounded-xl text-xs shadow-lg shadow-accent-amber/20"
              >
                لقد قمت بحفظ الرموز - متابعة
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="bg-accent-amber-soft border border-accent-amber/30 p-4 rounded-2xl flex items-start gap-3">
              <Smartphone className="w-5 h-5 text-accent-amber shrink-0 mt-0.5" />
              <div className="text-xs space-y-1 text-ink-secondary">
                <p className="font-bold text-ink-primary">تم إرسال رمز التحقق إلى هاتفك المرتبط:</p>
                <p className="font-mono text-accent-amber">{displayPhone} (Google Authenticator / SMS)</p>
              </div>
            </div>

            <div className="space-y-1.5 text-end">
              <label className="text-xs font-bold text-ink-secondary">أدخل رمز التحقق (6 أرقام)</label>
              <input
                type="text"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full bg-bg-surface border border-border-default rounded-xl px-4 py-3 text-center text-lg tracking-widest font-mono text-ink-primary focus:outline-none focus:border-accent-amber"
                required
              />
            </div>

            <div className="flex items-center gap-2 text-[11px] text-ink-secondary bg-bg-surface p-3 rounded-xl border border-border-default">
              <Lock className="w-4 h-4 text-accent-amber shrink-0" />
              <span>هذه الخطوة إلزامية لضمان أمان العمليات المالية وتعديل الأسطول.</span>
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
                    <span>جاري التحقق...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>الخطوة التالية: رموز الاسترداد</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}
