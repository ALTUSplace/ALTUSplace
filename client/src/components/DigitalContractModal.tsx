import React, { useState } from 'react';
import { formatAmount } from "@/lib/format";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ShieldCheck, FileText, Download, CheckCircle, PenTool, Printer } from 'lucide-react';
import { toast } from 'sonner';

interface ContractProps {
  bookingId?: string;
  customerName: string;
  vendorName: string;
  itemName: string;
  itemType: 'car' | 'property';
  startDate: string;
  endDate: string;
  totalPrice: number;
  commission: number;
}

export const DigitalContractModal: React.FC<ContractProps> = ({
  bookingId = 'ALT-' + Math.floor(100000 + Math.random() * 900000),
  customerName,
  vendorName,
  itemName,
  itemType,
  startDate,
  endDate,
  totalPrice,
  commission
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSigned, setIsSigned] = useState(false);
  const [signatureName, setSignatureName] = useState('');

  const handleSign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!signatureName.trim()) {
      toast.error('الرجاء إدخال الاسم الكامل للتوقيع الإلكتروني');
      return;
    }
    setIsSigned(true);
    toast.success('تم توقيع العقد الرقمي بنجاح وتوثيقه عبر الوسيط المعتمد ALTUSplace');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 bg-accent-amber-soft border-accent-amber/30 text-accent-amber hover:bg-accent-amber-soft">
          <FileText className="w-4 h-4" />
          عقد الوساطة الرقمي (PDF)
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-bg-surface text-ink-primary border-border-default">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold text-accent-amber print:text-accent-amber">
            <ShieldCheck className="w-6 h-6 text-accent-amber" />
            عقد وساطة رقمي معتمد - منصة ALTUSplace
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4 print:bg-bg-surface print:text-ink-primary">
          {/* Header */}
          <div className="flex justify-between items-start border-b border-border-default pb-4">
            <div>
              <h3 className="text-lg font-bold text-ink-primary print:text-ink-primary">عقد إيجار ووساطة إلكترونية</h3>
              <p className="text-sm text-ink-secondary print:text-ink-secondary">رقم العقد: {bookingId}</p>
              <p className="text-xs text-accent-amber/80">تاريخ الإصدار: {new Date().toLocaleDateString('ar-MA')}</p>
            </div>
            <div className="text-start">
              <span className="px-3 py-1 bg-accent-amber-soft text-accent-amber text-xs font-semibold rounded-full border border-accent-amber/30">
                مصدق من الوسيط ALTUSplace
              </span>
            </div>
          </div>

          {/* Parties */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-bg-surface p-4 rounded-xl border border-border-default print:bg-bg-muted">
            <div>
              <h4 className="font-semibold text-accent-amber print:text-accent-amber text-sm mb-1">الطرف الأول (المؤجر / الوكالة):</h4>
              <p className="text-ink-secondary print:text-ink-primary text-sm">{vendorName}</p>
              <p className="text-xs text-ink-secondary">المملكة المغربية</p>
            </div>
            <div>
              <h4 className="font-semibold text-accent-amber print:text-accent-amber text-sm mb-1">الطرف الثاني (المستأجر / الزبون):</h4>
              <p className="text-ink-secondary print:text-ink-primary text-sm">{customerName}</p>
              <p className="text-xs text-ink-secondary">مسجل بمنصة ALTUSplace</p>
            </div>
          </div>

          {/* Item details */}
          <div className="space-y-2">
            <h4 className="font-semibold text-ink-primary print:text-ink-primary text-sm">تفاصيل موضوع العقد:</h4>
            <div className="bg-bg-surface p-4 rounded-xl border border-border-default text-sm space-y-2 print:bg-bg-muted">
              <div className="flex justify-between">
                <span className="text-ink-secondary">نوع الخدمة:</span>
                <span className="font-medium text-ink-primary print:text-ink-primary">{itemType === 'car' ? 'تأجير سيارة' : 'إيجار عقار'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">العنوان / الموديل:</span>
                <span className="font-medium text-ink-primary print:text-ink-primary">{itemName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">فترة الإيجار:</span>
                <span className="font-medium text-ink-primary print:text-ink-primary">من {startDate} إلى {endDate}</span>
              </div>
              <div className="flex justify-between border-t border-border-default pt-2">
                <span className="text-ink-secondary">المبلغ الإجمالي:</span>
                <span className="font-bold text-accent-amber print:text-accent-amber">{formatAmount(totalPrice)} درهم مغربي</span>
              </div>
              <div className="flex justify-between text-xs text-ink-secondary">
                <span>عمولة المنصة:</span>
                <span>{commission > 0 ? `${formatAmount(commission)} درهم` : 'لا عمولة'}</span>
              </div>
            </div>
          </div>

          {/* Terms */}
          <div className="text-xs text-ink-secondary space-y-1.5 leading-relaxed bg-bg-surface p-4 rounded-xl border border-border-default print:bg-bg-muted">
            <p className="font-semibold text-ink-secondary print:text-ink-primary">الشروط والأحكام القانونية للوساطة:</p>
            <p>1. تقر منصة ALTUSplace بأنها وسيط إلكتروني بين الطرفين، وتضمن إتمام المعاملة وحجز العربون وفق نظام الضمان (Escrow).</p>
            <p>2. يتحمل الطرف الأول (المؤجر) كامل المسؤولية عن سلامة وحالة الموضوع المؤجر وجاهزيته للاستخدام.</p>
            <p>3. يلتزم الطرف الثاني (المستأجر) بإعادة الموضوع المؤجر في التاريخ المحدد وبنفس الحالة التي استلمه بها.</p>
          </div>

          {/* Signature Section */}
          <div className="border-t border-border-default pt-4">
            {isSigned ? (
              <div className="bg-accent-clay-soft border border-accent-clay p-4 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-6 h-6 text-accent-clay" />
                  <div>
                    <p className="text-sm font-bold text-accent-green">تم التوقيع الرقمي بنجاح</p>
                    <p className="text-xs text-ink-secondary">الموقع: {signatureName} | التوقيت: {new Date().toLocaleString('ar-MA')}</p>
                  </div>
                </div>
                <Button onClick={handlePrint} variant="outline" size="sm" className="gap-2 bg-bg-muted text-ink-primary border-border-default">
                  <Printer className="w-4 h-4" />
                  طباعة / تحميل PDF
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSign} className="bg-bg-surface p-4 rounded-xl border border-border-default space-y-3">
                <h4 className="text-sm font-semibold text-accent-amber flex items-center gap-2">
                  <PenTool className="w-4 h-4" />
                  التوقيع الرقمي الإلكتروني (Mock Digital Signature)
                </h4>
                <p className="text-xs text-ink-secondary">الرجاء كتابة اسمك الثلاثي لتأكيد الاعتماد القانوني لهذا العقد:</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="الاسم الكامل (مثال: محمد العلوي)"
                    value={signatureName}
                    onChange={(e) => setSignatureName(e.target.value)}
                    className="flex-1 bg-bg-surface border border-border-default rounded-lg px-3 py-2 text-sm text-ink-primary focus:outline-none focus:border-accent-amber"
                  />
                  <Button type="submit" className="bg-ink-primary hover:bg-accent-warm text-bg-surface">
                    توقيع العقد اعتماداً
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
