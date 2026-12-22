import React, {useState} from 'react';
import {BellRing, CalendarDays, ChevronLeft, Clock} from 'lucide-react';
import {TaxCase} from '../../../types/tax';
import {formatDocumentTitle, TaxCaseChain} from '../../../utils/caseChains';
import {toPersianDigits} from '../../../utils/jalali';

export interface TodayUrgentItem {
  chain: TaxCaseChain;
  taxCase: TaxCase;
  daysLeft: number;
}

export interface TodayUrgentInboxProps {
  items: TodayUrgentItem[];
  onOpenWorkflow: (caseId: string) => void;
  onOpenTimeline: (chainId: string) => void;
  onShowAll: () => void;
}

const MAX_VISIBLE = 5;

function countdownLabel(daysLeft: number): string {
  if (daysLeft < 0) return `${toPersianDigits(Math.abs(daysLeft))} روز تأخیر`;
  if (daysLeft === 0) return 'امروز آخرین مهلت';
  return `${toPersianDigits(daysLeft)} روز مانده`;
}

function countdownColor(daysLeft: number): string {
  if (daysLeft <= 1) {
    return 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]';
  }
  if (daysLeft <= 2) {
    return 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]';
  }
  if (daysLeft <= 7) {
    return 'bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]';
  }
  return 'bg-[var(--p-surface-container)] text-[var(--p-text-muted)]';
}

export const TodayUrgentInbox: React.FC<TodayUrgentInboxProps> = ({
  items,
  onOpenWorkflow,
  onOpenTimeline,
  onShowAll,
}) => {
  const sorted = [...items].sort((a, b) => a.daysLeft - b.daysLeft);
  const visible = sorted.slice(0, MAX_VISIBLE);
  const hasMore = sorted.length > MAX_VISIBLE;

  if (sorted.length === 0) {
    return (
      <section
        aria-label="کارتابل اقدامات فوری امروز"
        className="no-print rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-4 py-3 flex items-center gap-2"
      >
        <BellRing
          className="w-4 h-4 text-[var(--p-text-muted)] shrink-0"
          aria-hidden="true"
        />
        <span className="text-xs text-[var(--p-text-muted)]">
          همه پرونده‌ها در وضعیت عادی هستند و مورد فوری برای امروز وجود ندارد
        </span>
      </section>
    );
  }

  return (
    <section
      aria-label="کارتابل اقدامات فوری امروز"
      className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing
            className="w-5 h-5 text-[var(--p-warning)] shrink-0"
            aria-hidden="true"
          />
          <h2 className="text-[15px] font-bold text-[var(--p-text)]">
            کارتابل اقدامات فوری امروز ({toPersianDigits(sorted.length)} پرونده)
          </h2>
        </div>
        {hasMore && (
          <button
            type="button"
            onClick={onShowAll}
            className="text-xs font-semibold text-[var(--p-primary-text)] hover:underline whitespace-nowrap"
          >
            نمایش همه موارد فوری ←
          </button>
        )}
      </div>

      <div className="divide-y divide-[var(--p-border)] border border-[var(--p-border)] rounded-xl overflow-hidden">
        {visible.map(({chain, taxCase, daysLeft}) => (
          <div
            key={taxCase.id}
            className="p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[var(--p-surface-card)]"
          >
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-bold text-[var(--p-text)]">
                  {formatDocumentTitle(taxCase)} · {taxCase.taxType}
                  {taxCase.season ? ` (${taxCase.season})` : ''} · سال{' '}
                  <span className="font-mono-num">
                    {toPersianDigits(taxCase.fiscalYear)}
                  </span>
                </span>
                <span
                  role="status"
                  className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums ${countdownColor(daysLeft)}`}
                >
                  {countdownLabel(daysLeft)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[var(--p-text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {taxCase.dueDate
                    ? toPersianDigits(taxCase.dueDate)
                    : '—'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenWorkflow(taxCase.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-primary)] text-[var(--p-primary-contrast)] px-3 py-1.5 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                اقدام / ثبت رویداد
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onOpenTimeline(chain.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
              >
                <CalendarDays className="w-3 h-3" />
                مشاهده خط زمانی
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};