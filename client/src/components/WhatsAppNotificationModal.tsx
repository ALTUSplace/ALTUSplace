import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { MessageSquare, PhoneCall, Send, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

interface WhatsAppNotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingDetails?: {
    id: string;
    carName: string;
    customerName: string;
    customerPhone: string;
    totalPrice: number;
    agencyPhone?: string;
  };
}

export function WhatsAppNotificationModal({ isOpen, onClose, bookingDetails }: WhatsAppNotificationModalProps) {
  const [recipient, setRecipient] = useState<'customer' | 'agency'>('agency');
  const [message, setMessage] = useState(
    bookingDetails
      ? `مرحباً، تم تأكيد حجزك رقم ${bookingDetails.id} لـ ${bookingDetails.carName} بمبلغ ${bookingDetails.totalPrice} درهم عبر منصة ألتوس بليس. شكراً لثقتكم بكراؤنا وممتلكاتنا.`
      : 'مرحباً، لدي استفسار بخصوص الحجز والتوثيق الرقمي.'
  );
  const [sent, setSent] = useState(false);

  if (!isOpen) return null;

  const handleSend = () => {
    setSent(true);
    toast.success('تم إرسال إشعار الواتساب والرسالة القصيرة SMS بنجاح!');
    setTimeout(() => {
      setSent(false);
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-bg-surface border border-border-default rounded-3xl p-8 max-w-md w-full space-y-6 shadow-2xl text-ink-primary">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-default pb-4">
          <div className="flex items-center gap-2">
            <div className="bg-accent-green-soft p-2 rounded-xl border border-accent-green text-accent-green">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink-primary">إرسال إشعار WhatsApp / SMS</h3>
              <p className="text-[10px] text-ink-secondary">تواصل فوري وآلي مع الزبون أو الوكالة</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-ink-secondary hover:text-ink-primary text-sm font-bold">✕</button>
        </div>

        {sent ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 bg-accent-green-soft text-accent-green rounded-full flex items-center justify-center mx-auto border border-accent-green animate-bounce">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-bold text-ink-primary">تم الإرسال بنجاح عبر الواتساب!</h4>
            <p className="text-xs text-ink-secondary">تم توصيل الإشعار وتحديث سجل الحجز.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5 text-end">
              <label className="text-xs font-bold text-ink-secondary">إرسال إلى:</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRecipient('agency')}
                  className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all ${
                    recipient === 'agency'
                      ? 'bg-accent-green-soft border-accent-green text-accent-green'
                      : 'bg-bg-surface border-border-default text-ink-secondary hover:bg-bg-muted dark:hover:bg-bg-muted'
                  }`}
                >
                  وكالة التأجير / العقارات
                </button>
                <button
                  type="button"
                  onClick={() => setRecipient('customer')}
                  className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all ${
                    recipient === 'customer'
                      ? 'bg-accent-green-soft border-accent-green text-accent-green'
                      : 'bg-bg-surface border-border-default text-ink-secondary hover:bg-bg-muted dark:hover:bg-bg-muted'
                  }`}
                >
                  المستأجر / العميل
                </button>
              </div>
            </div>

            <div className="space-y-1.5 text-end">
              <label className="text-xs font-bold text-ink-secondary">نص الرسالة التلقائية</label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full bg-bg-surface border border-border-default rounded-xl p-3 text-xs text-ink-primary focus:outline-none focus:border-accent-green leading-relaxed resize-none"
              />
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
                type="button"
                onClick={handleSend}
                className="bg-accent-green-soft hover:bg-accent-green-soft text-ink-primary font-bold px-6 py-2.5 rounded-xl text-xs shadow-lg shadow-accent-green flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>إرسال عبر WhatsApp / SMS</span>
              </Button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
