import { CircleDollarSign, Landmark, RotateCcw, Wallet } from "lucide-react";

const money = (value: number) => new Intl.NumberFormat("fr-MA").format(Math.round(value));

export type FinancialOverview = {
  grossBookingValue: number;
  netPlatformRevenue: number;
  activeEscrowBalance: number;
  totalRefundedVolume: number;
  confirmedBookings: number;
  activeEscrowEntries: number;
  propertyGbv: number;
  carGbv: number;
  propertyNet: number;
  carNet: number;
};

export default function MetricCards({ data }: { data: FinancialOverview }) {
  const cards = [
    {
      label: "إجمالي قيمة الحجوزات",
      en: "Gross Booking Value",
      value: `${money(data.grossBookingValue)} MAD`,
      sub: `${data.confirmedBookings} حجز مؤكّد`,
      icon: Wallet,
      accent: "text-accent-clay",
      ring: "ring-accent-clay",
    },
    {
      label: "صافي إيرادات المنصة",
      en: "Net Platform Revenue",
      value: `${money(data.netPlatformRevenue)} MAD`,
      sub: `عقارات ${money(data.propertyNet)} · سيارات ${money(data.carNet)}`,
      icon: CircleDollarSign,
      accent: "text-accent-green",
      ring: "ring-accent-green",
    },
    {
      label: "رصيد الإسكرو النشط",
      en: "Active Escrow Balance",
      value: `${money(data.activeEscrowBalance)} MAD`,
      sub: `${data.activeEscrowEntries} عملية قيد الحجز`,
      icon: Landmark,
      accent: "text-accent-clay",
      ring: "ring-accent-clay",
    },
    {
      label: "حجم الاستردادات",
      en: "Total Refunded Volume",
      value: `${money(data.totalRefundedVolume)} MAD`,
      sub: "طلبات موافق عليها / مدفوعة",
      icon: RotateCcw,
      accent: "text-accent-red",
      ring: "ring-accent-red",
    },
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div key={card.en} className="rounded-2xl border border-border-default bg-bg-surface p-5 shadow-lg shadow-black/20 ring-1 ring-inset ring-transparent transition hover:border-border-strong">
          <div className="mb-4 flex items-center justify-between">
            <span className={`grid h-10 w-10 place-items-center rounded-xl bg-bg-muted ring-1 ${card.ring}`}>
              <card.icon className={`h-5 w-5 ${card.accent}`} />
            </span>
            <span className="rounded-full bg-bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">{card.en}</span>
          </div>
          <p className="text-sm text-ink-secondary">{card.label}</p>
          <p className="mt-1 text-2xl font-black tracking-tight text-ink-primary">{card.value}</p>
          <p className="mt-2 text-[11px] text-ink-secondary">{card.sub}</p>
        </div>
      ))}
    </div>
  );
}