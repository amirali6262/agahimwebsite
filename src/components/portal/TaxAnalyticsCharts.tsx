import React, {useMemo} from 'react';
import {TAX_DOCUMENT_TYPES, TAX_TYPES, TaxCase} from '../../types/tax';
import {formatRials, toPersianDigits} from '../../utils/jalali';

interface TaxAnalyticsChartsProps {
  cases: TaxCase[];
}

export const TaxAnalyticsCharts: React.FC<TaxAnalyticsChartsProps> = ({
  cases,
}) => {
  const byTaxType = useMemo(() => {
    const counts = TAX_TYPES.map((type) => {
      const items = cases.filter((c) => c.taxType === type);
      const total = items.reduce((sum, item) => sum + (item.amountRials || 0), 0);
      return {label: type, count: items.length, total};
    });
    const maxAmount = Math.max(1, ...counts.map((c) => c.total));
    return {counts, maxAmount};
  }, [cases]);

  const byFiscalYear = useMemo(() => {
    const map = new Map<number, {count: number; total: number}>();
    for (const c of cases) {
      const prev = map.get(c.fiscalYear) || {count: 0, total: 0};
      map.set(c.fiscalYear, {
        count: prev.count + 1,
        total: prev.total + (c.amountRials || 0),
      });
    }
    const sorted = Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([year, val]) => ({year, ...val}));
    const maxTotal = Math.max(1, ...sorted.map((s) => s.total));
    return {sorted, maxTotal};
  }, [cases]);

  const byDocType = useMemo(() => {
    return TAX_DOCUMENT_TYPES.map((doc) => {
      const items = cases.filter((c) => c.documentType === doc);
      const totalAmount = items.reduce(
        (sum, item) => sum + (item.amountRials || 0),
        0,
      );
      return {
        label: doc,
        count: items.length,
        totalAmount,
      };
    });
  }, [cases]);

  if (cases.length === 0) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-14 px-6 text-center">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
          هنوز داده‌ای برای ترسیم نمودارهای تحلیلی وجود ندارد
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          با ثبت اولین پرونده مالیاتی، نمودار تعهدات بر اساس سال مالی و نوع مالیات به صورت خودکار ترسیم می‌شود.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Chart 1: Amount by Tax Type */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          توزیع تعهدات بر اساس نوع مالیات
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          مقایسه مبالغ و تعداد پرونده‌ها در ۶ پایه مالیاتی
        </p>

        <div className="mt-5 space-y-4">
          {byTaxType.counts.map((row) => {
            const pct = Math.round((row.total / byTaxType.maxAmount) * 100);
            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {row.label}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {toPersianDigits(row.count)} پرونده ·{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {formatRials(row.total)}
                    </strong>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-teal-600 dark:bg-teal-500 transition-all duration-300"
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
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            روند سالانه پرونده‌های مالیاتی
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            جمع مبالغ ثبت‌شده به تفکیک سال مالی
          </p>

          <div className="mt-6 flex items-end gap-3 h-44 pt-4 border-b border-slate-100 dark:border-slate-800 overflow-x-auto pb-2">
            {byFiscalYear.sorted.map((item) => {
              const heightPct = Math.max(
                10,
                Math.round((item.total / byFiscalYear.maxTotal) * 100),
              );
              return (
                <div
                  key={item.year}
                  className="flex-1 min-w-[56px] h-full flex flex-col items-center justify-end gap-2"
                >
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {toPersianDigits(item.count)} مورد
                  </span>
                  <div
                    className="w-full max-w-[40px] rounded-t-xl bg-slate-800 dark:bg-teal-600 transition-all"
                    style={{height: `${heightPct}%`}}
                    title={formatRials(item.total)}
                  />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 font-mono-num">
                    {toPersianDigits(item.year)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Document Type Breakdown */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            تفکیک بر اساس نوع اوراق مالیاتی
          </h3>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {byDocType.map((doc) => (
              <div
                key={doc.label}
                className="py-2.5 flex items-center justify-between text-xs"
              >
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {doc.label}
                </span>
                <div className="flex items-center gap-3 tabular-nums text-slate-500 dark:text-slate-400">
                  <span>کل: {toPersianDigits(doc.count)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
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
