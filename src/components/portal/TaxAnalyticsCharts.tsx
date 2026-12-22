import React, {useMemo} from 'react';
import {AlertTriangle, CheckCircle2, FileStack, Wallet} from 'lucide-react';
import {TAX_DOCUMENT_TYPES, TAX_TYPES, TaxCase} from '../../types/tax';
import {buildTaxCaseChains} from '../../utils/caseChains';
import {formatRials, toPersianDigits} from '../../utils/jalali';

interface TaxAnalyticsChartsProps {
  cases: TaxCase[];
}

/**
 * Charts use one row per case chain (latest node + currentDebtRials) so that
 * superseded documents (parent assessment, final sheet, ...) are not counted twice
 * and charts match the dashboard KPIs.
 */
function useChainRows(cases: TaxCase[]) {
  return useMemo(
    () =>
      buildTaxCaseChains(cases, 0).map((chain) => ({
        latest: chain.latestCase,
        nodes: chain.nodes,
        amount: chain.currentDebtRials,
      })),
    [cases],
  );
}

export const TaxAnalyticsCharts: React.FC<TaxAnalyticsChartsProps> = ({
  cases,
}) => {
  const chainRows = useChainRows(cases);

  const executiveSummary = useMemo(() => {
    const monthlyChains = buildTaxCaseChains(cases, 30);
    const totalEffectiveDebt = monthlyChains.reduce(
      (sum, ch) => sum + (ch.currentDebtRials || 0),
      0,
    );
    const activeCount = monthlyChains.filter((ch) => !ch.isFinalized).length;
    const dueThisMonthChains = monthlyChains.filter(
      (ch) =>
        !ch.isFinalized &&
        ch.minDaysLeft !== null &&
        ch.minDaysLeft <= 30,
    );
    const dueThisMonthDebt = dueThisMonthChains.reduce(
      (sum, ch) => sum + (ch.currentDebtRials || 0),
      0,
    );
    const totalSavings = monthlyChains.reduce((sum, ch) => {
      const c = ch.latestCase;
      return (
        sum +
        (c.taxExemptionRials ?? 0) +
        (c.article105IncentiveRials ?? 0) +
        (c.goodComplianceRewardRials ?? 0)
      );
    }, 0);
    return {
      totalEffectiveDebt,
      activeCount,
      totalCount: monthlyChains.length,
      dueThisMonthCount: dueThisMonthChains.length,
      dueThisMonthDebt,
      totalSavings,
    };
  }, [cases]);

  const byTaxType = useMemo(() => {
    const counts = TAX_TYPES.map((type) => {
      const items = chainRows.filter((c) => c.latest.taxType === type);
      const total = items.reduce((sum, item) => sum + item.amount, 0);
      return {label: type, count: items.length, total};
    });
    const maxAmount = Math.max(1, ...counts.map((c) => c.total));
    return {counts, maxAmount};
  }, [chainRows]);

  const byFiscalYear = useMemo(() => {
    const map = new Map<number, {count: number; total: number}>();
    for (const row of chainRows) {
      const year = row.latest.fiscalYear;
      const prev = map.get(year) || {count: 0, total: 0};
      map.set(year, {
        count: prev.count + 1,
        total: prev.total + row.amount,
      });
    }
    const sorted = Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([year, val]) => ({year, ...val}));
    const maxTotal = Math.max(1, ...sorted.map((s) => s.total));
    return {sorted, maxTotal};
  }, [chainRows]);

  const byDocType = useMemo(() => {
    return TAX_DOCUMENT_TYPES.map((doc) => {
      const items = chainRows.filter((c) => c.nodes.some((n) => n.documentType === doc));
      const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
      return {
        label: doc,
        count: items.length,
        totalAmount,
      };
    });
  }, [chainRows]);

  if (cases.length === 0) {
    return (
      <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] py-14 px-6 text-center">
        <p className="text-sm font-bold text-[var(--p-text)]">
          هنوز داده‌ای برای ترسیم نمودارهای تحلیلی وجود ندارد
        </p>
        <p className="mt-1 text-xs text-[var(--p-text-muted)]">
          با ثبت اولین پرونده مالیاتی، نمودار تعهدات بر اساس سال مالی و نوع مالیات به صورت خودکار ترسیم می‌شود.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Executive Summary Strip */}
      <section
        aria-label="خلاصه مدیریتی گزارش‌ها"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-stretch"
      >
        <article className="min-w-0 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3.5 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--p-text-muted)]">
              کل بدهی قطعی و مؤثر
            </span>
            <Wallet className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-base font-extrabold text-[var(--p-text)] tabular-nums truncate">
            {formatRials(executiveSummary.totalEffectiveDebt)}
          </p>
        </article>

        <article className="min-w-0 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3.5 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--p-text-muted)]">
              پرونده‌های در جریان
            </span>
            <FileStack className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl font-extrabold text-[var(--p-text)] tabular-nums">
              {toPersianDigits(executiveSummary.activeCount)}
            </p>
            <span className="text-[11px] font-semibold text-[var(--p-text-muted)] tabular-nums">
              از {toPersianDigits(executiveSummary.totalCount)} پرونده
            </span>
          </div>
        </article>

        <article
          className={`min-w-0 rounded-2xl bg-[var(--p-surface-card)] border p-3.5 flex flex-col justify-between gap-1.5 ${
            executiveSummary.dueThisMonthCount > 0
              ? 'border-[var(--p-warning)]'
              : 'border-[var(--p-border)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--p-text-muted)]">
              ریسک سررسید این ماه
            </span>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                executiveSummary.dueThisMonthCount > 0
                  ? 'text-[var(--p-warning)]'
                  : 'text-[var(--p-tertiary)]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <span className="text-sm font-extrabold text-[var(--p-warning-text)] tabular-nums whitespace-nowrap">
              {toPersianDigits(executiveSummary.dueThisMonthCount)} پرونده
            </span>
            <span className="text-[11px] font-semibold text-[var(--p-text-muted)] tabular-nums truncate">
              {formatRials(executiveSummary.dueThisMonthDebt)}
            </span>
          </div>
        </article>

        <article className="min-w-0 rounded-2xl bg-[var(--p-tertiary-bg)]/55 border border-[var(--p-tertiary)]/30 p-3.5 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--p-tertiary-text)]">
              بخشودگی و صرفه‌جویی کسب‌شده
            </span>
            <CheckCircle2 className="w-4 h-4 text-[var(--p-tertiary)] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-base font-extrabold text-[var(--p-tertiary-text)] tabular-nums truncate">
            {formatRials(executiveSummary.totalSavings)}
          </p>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Chart 1: Amount by Tax Type */}
        <section className="min-w-0 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col gap-3">
        <div>
          <h3 className="text-lg leading-7 font-bold text-[var(--p-text)]">
            توزیع تعهدات بر اساس نوع مالیات
          </h3>
          <p className="text-xs leading-5 text-[var(--p-text-muted)] mt-0.5">
            مقایسه مبالغ و تعداد پرونده‌ها در ۶ پایه مالیاتی
          </p>
        </div>

        <div className="flex flex-col gap-4 pt-2">
          {byTaxType.counts.map((row, idx) => {
            const pct = Math.round((row.total / byTaxType.maxAmount) * 100);
            const barColorClass =
              row.total === 0
                ? 'bg-[var(--p-border)]'
                : idx % 3 === 0
                  ? 'bg-[var(--p-primary)]'
                  : idx % 3 === 1
                    ? 'bg-[var(--p-primary-container)]'
                    : 'bg-[var(--p-secondary)]';
            return (
              <div key={row.label} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--p-text)]">
                    {row.label}
                  </span>
                  <span className="text-[var(--p-text-muted)] font-semibold tabular-nums">
                    {toPersianDigits(row.count)} پرونده ·{' '}
                    <strong className="text-[var(--p-text)]">
                      {formatRials(row.total)}
                    </strong>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--p-surface-low)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                    style={{width: `${row.total > 0 ? Math.max(4, pct) : 0}%`}}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Chart 2: Fiscal Year Trend + Document Breakdown */}
      <div className="min-w-0 flex flex-col gap-4">
        <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col gap-3">
          <div>
            <h3 className="text-lg leading-7 font-bold text-[var(--p-text)]">
              روند سالانه پرونده‌های مالیاتی
            </h3>
            <p className="text-xs leading-5 text-[var(--p-text-muted)] mt-0.5">
              جمع مبالغ ثبت‌شده به تفکیک سال مالی
            </p>
          </div>

          <div className="flex items-end gap-4 h-40 pt-3 px-4 pb-2.5 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] overflow-x-auto">
            {byFiscalYear.sorted.map((item, idx) => {
              const heightPct = Math.max(
                10,
                Math.round((item.total / byFiscalYear.maxTotal) * 100),
              );
              const isLatest = idx === byFiscalYear.sorted.length - 1;
              const isMax = item.total === byFiscalYear.maxTotal && !isLatest;
              return (
                <div
                  key={item.year}
                  className="flex-1 min-w-[56px] h-full flex flex-col items-center justify-end gap-1.5"
                >
                  <span className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums whitespace-nowrap">
                    {toPersianDigits(item.count)} مورد
                  </span>
                  <div
                    className={`w-full max-w-[44px] rounded-t-xl transition-all ${
                      isLatest
                        ? 'bg-[var(--p-primary)]'
                        : isMax
                          ? 'bg-[var(--p-primary-container)]'
                          : 'bg-[var(--p-secondary)]'
                    }`}
                    style={{height: `${heightPct}%`}}
                    title={formatRials(item.total)}
                  />
                  <span
                    className={`text-xs font-bold font-mono-num tabular-nums ${
                      isLatest ? 'text-[var(--p-primary-text)]' : 'text-[var(--p-text)]'
                    }`}
                  >
                    {toPersianDigits(item.year)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Document Type Breakdown */}
        <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col gap-2">
          <h3 className="text-lg leading-7 font-bold text-[var(--p-text)]">
            تفکیک بر اساس نوع اوراق مالیاتی
          </h3>
          <div className="divide-y divide-[var(--p-border)]">
            {byDocType.map((doc) => (
              <div
                key={doc.label}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-[14px] text-[var(--p-text)]">
                  {doc.label}
                </span>
                <span className="font-semibold text-[var(--p-text-muted)] tabular-nums whitespace-nowrap">
                  کل: {toPersianDigits(doc.count)} ·{' '}
                  <strong className="text-[var(--p-text)]">
                    {formatRials(doc.totalAmount)}
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
      </div>
    </div>
  );
};
