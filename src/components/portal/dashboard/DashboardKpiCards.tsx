import React from 'react';
import {ListTodo, Wallet, Gavel, Clock} from 'lucide-react';
import {formatRials} from '../../../utils/jalali';
import {toPersianDigits} from '../../../utils/jalali';

export interface KpiData {
  activeCount: number;
  totalChainsCount: number;
  urgentCount: number;
  totalLiabilityDebt: number;
  disputeDebt: number;
  disputeCount: number;
  nearest: {
    daysLeft: number;
    taxCase: {taxType: string; season?: string; documentType: string; fiscalYear: number};
  } | null;
}

export interface DashboardKpiCardsProps {
  kpis: KpiData;
}

export const DashboardKpiCards: React.FC<DashboardKpiCardsProps> = ({kpis}) => {
  return (
    <section
      aria-label="شاخص‌های کلیدی مالیاتی"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
    >
      {/* KPI 1: Active cases */}
      <article className="h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">پرونده‌های جاری</h3>
          <ListTodo className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0" aria-hidden="true" />
        </div>
        <p className="text-[30px] leading-10 font-extrabold text-[var(--p-text)] tabular-nums">
          {toPersianDigits(kpis.activeCount)}
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
            از مجموع {toPersianDigits(kpis.totalChainsCount)} پرونده
          </span>
          {kpis.urgentCount > 0 && (
            <span className="rounded-lg bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] px-2 py-0.5 text-xs font-semibold tabular-nums whitespace-nowrap">
              {toPersianDigits(kpis.urgentCount)} مورد فوری
            </span>
          )}
        </div>
      </article>

      {/* KPI 2: Total debt */}
      <article className="h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">کل بدهی مالیاتی جاری</h3>
          <Wallet className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0" aria-hidden="true" />
        </div>
        <p className="text-lg font-extrabold leading-7 text-[var(--p-text)] tabular-nums truncate">
          {formatRials(kpis.totalLiabilityDebt)}
        </p>
        <p className="text-xs font-semibold text-[var(--p-text-muted)]">
          بر اساس آخرین مرحله هر پرونده
        </p>
      </article>

      {/* KPI 3: Dispute debt */}
      <article className="h-full rounded-2xl bg-[var(--p-surface-low)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">در حال اعتراض (۲۳۸ / هیأت)</h3>
          <Gavel className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0" aria-hidden="true" />
        </div>
        <p className="text-lg font-extrabold leading-7 text-[var(--p-primary-text)] tabular-nums truncate">
          {formatRials(kpis.disputeDebt)}
        </p>
        <p className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
          {toPersianDigits(kpis.disputeCount)} پرونده در جریان رسیدگی
        </p>
      </article>

      {/* KPI 4: Nearest deadline */}
      <article
        className={`h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border p-4 flex flex-col justify-between gap-2 ${
          kpis.nearest ? 'border-[var(--p-warning)]' : 'border-[var(--p-border)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">نزدیک‌ترین سررسید اقدام</h3>
          <Clock
            className={`w-[18px] h-[18px] shrink-0 ${kpis.nearest ? 'text-[var(--p-warning)]' : 'text-[var(--p-primary-text)]'}`}
            aria-hidden="true"
          />
        </div>
        {kpis.nearest ? (
          <>
            <p className="text-lg font-extrabold leading-7 text-[var(--p-error)] tabular-nums truncate">
              {kpis.nearest.daysLeft < 0
                ? `${toPersianDigits(Math.abs(kpis.nearest.daysLeft))} روز تاخیر`
                : kpis.nearest.daysLeft === 0
                  ? 'امروز آخرین مهلت'
                  : `${toPersianDigits(kpis.nearest.daysLeft)} روز مانده`}
            </p>
            <p className="text-xs font-semibold text-[var(--p-text-muted)] truncate">
              {kpis.nearest.taxCase.taxType}
              {kpis.nearest.taxCase.season ? ` (${kpis.nearest.taxCase.season})` : ''}
            </p>
          </>
        ) : (
          <>
            <p className="text-lg font-extrabold leading-7 text-[var(--p-primary-text)]">
              بدون سررسید فوری
            </p>
            <p className="text-xs font-semibold text-[var(--p-text-muted)]">
              همه مهلت‌ها در وضعیت عادی هستند
            </p>
          </>
        )}
      </article>
    </section>
  );
};