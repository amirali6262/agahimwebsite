import React, {useMemo} from 'react';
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
      <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 py-14 px-6 text-center">
        <p className="text-sm font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
          هنوز داده‌ای برای ترسیم نمودارهای تحلیلی وجود ندارد
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
          با ثبت اولین پرونده مالیاتی، نمودار تعهدات بر اساس سال مالی و نوع مالیات به صورت خودکار ترسیم می‌شود.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Chart 1: Amount by Tax Type */}
      <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-6">
        <h3 className="text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
          توزیع تعهدات بر اساس نوع مالیات
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5">
          مقایسه مبالغ و تعداد پرونده‌ها در ۶ پایه مالیاتی
        </p>

        <div className="mt-5 space-y-4">
          {byTaxType.counts.map((row, idx) => {
            const pct = Math.round((row.total / byTaxType.maxAmount) * 100);
            const isWarm = idx % 2 === 1;
            const isPrimaryFocus = idx === 0;
            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200 aizome:text-[#DCDFE0]">
                    {row.label}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                    {toPersianDigits(row.count)} پرونده ·{' '}
                    <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                      {formatRials(row.total)}
                    </strong>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#EDE0C6] dark:bg-[#090A10] aizome:bg-[#151E3A] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isWarm
                        ? 'bg-[#355E4C] dark:bg-[#5E8DFF] aizome:bg-[#DCDFE0]/55'
                        : isPrimaryFocus
                          ? 'bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14]'
                          : 'bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0]/85'
                    }`}
                    style={{width: `${row.total > 0 ? Math.max(4, pct) : 0}%`}}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart 2: Fiscal Year Trend + Document Breakdown */}
      <div className="space-y-6">
        <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-6">
          <h3 className="text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
            روند سالانه پرونده‌های مالیاتی
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5">
            جمع مبالغ ثبت‌شده به تفکیک سال مالی
          </p>

          <div className="mt-6 flex items-end gap-3 h-44 pt-4 border-b border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/25 overflow-x-auto pb-2 bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] rounded-xl px-3">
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
                  className="flex-1 min-w-[56px] h-full flex flex-col items-center justify-end gap-2"
                >
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                    {toPersianDigits(item.count)} مورد
                  </span>
                  <div
                    className={`w-full max-w-[40px] rounded-t-xl transition-all ${
                      isLatest
                        ? 'bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14]'
                        : isMax
                          ? 'bg-[#2C5242] dark:bg-[#5E8DFF] aizome:bg-[#DCDFE0]'
                          : 'bg-[#487561] dark:bg-[#1E44A8] aizome:bg-[#DCDFE0]/45'
                    }`}
                    style={{height: `${heightPct}%`}}
                    title={formatRials(item.total)}
                  />
                  <span className="text-xs font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] font-mono-num">
                    {toPersianDigits(item.year)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Document Type Breakdown */}
        <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-6">
          <h3 className="text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
            تفکیک بر اساس نوع اوراق مالیاتی
          </h3>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 aizome:divide-[#DCDFE0]/15">
            {byDocType.map((doc) => (
              <div
                key={doc.label}
                className="py-2.5 flex items-center justify-between text-xs"
              >
                <span className="font-medium text-slate-800 dark:text-slate-200 aizome:text-[#DCDFE0]">
                  {doc.label}
                </span>
                <div className="flex items-center gap-3 tabular-nums text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                  <span>کل: {toPersianDigits(doc.count)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                    {formatRials(doc.totalAmount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
