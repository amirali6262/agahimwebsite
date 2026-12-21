import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Scale,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import {toPersianDigits} from '../../utils/jalali';

export type QuickCaseFilterId =
  | 'all'
  | 'urgent_or_overdue'
  | 'divan'
  | 'art251'
  | 'unpaid_balance'
  | 'pending_installments'
  | 'settled_or_closed';

export interface QuickCaseFilterCounts {
  all: number;
  urgent_or_overdue: number;
  divan: number;
  art251: number;
  unpaid_balance: number;
  pending_installments: number;
  settled_or_closed: number;
}

interface QuickCaseFiltersProps {
  activeFilter: QuickCaseFilterId;
  counts: QuickCaseFilterCounts;
  onChange: (filter: QuickCaseFilterId) => void;
}

export const QuickCaseFilters: React.FC<QuickCaseFiltersProps> = ({
  activeFilter,
  counts,
  onChange,
}) => {
  const items: Array<{
    id: QuickCaseFilterId;
    label: string;
    icon?: React.ReactNode;
    accentClass?: string;
  }> = [
    {id: 'all', label: 'همه پرونده‌ها'},
    {
      id: 'urgent_or_overdue',
      label: 'سررسید نزدیک / معوق',
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-error)]',
    },
    {
      id: 'divan',
      label: 'دیوان عدالت اداری',
      icon: <Scale className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-primary-text)]',
    },
    {
      id: 'art251',
      label: 'ماده ۲۵۱ مکرر',
      icon: <ShieldAlert className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-warning)]',
    },
    {
      id: 'unpaid_balance',
      label: 'دارای مانده پرداخت',
      icon: <Wallet className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-primary-text)]',
    },
    {
      id: 'pending_installments',
      label: 'اقساط در انتظار',
      icon: <CalendarClock className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-warning)]',
    },
    {
      id: 'settled_or_closed',
      label: 'تسویه‌شده / مختومه',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-tertiary)]',
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--p-border)]">
      <span className="text-[11px] font-semibold text-[var(--p-text-muted)] ml-1">
        فیلترهای سریع:
      </span>
      {items.map((item) => {
        const isActive = activeFilter === item.id;
        const count = counts[item.id];
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-[var(--p-primary)] border-[var(--p-primary)] text-[var(--p-on-primary)]'
                : 'bg-[var(--p-surface-low)] border-[var(--p-border)] text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-container)]'
            }`}
          >
            {item.icon && (
              <span className={isActive ? '' : item.accentClass}>
                {item.icon}
              </span>
            )}
            <span>{item.label}</span>
            <span
              className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                isActive
                  ? 'bg-white/20 text-[var(--p-on-primary)]'
                  : 'bg-[var(--p-surface-card)] text-[var(--p-text-muted)] border border-[var(--p-border)]/60'
              }`}
            >
              {toPersianDigits(count)}
            </span>
          </button>
        );
      })}
    </div>
  );
};
