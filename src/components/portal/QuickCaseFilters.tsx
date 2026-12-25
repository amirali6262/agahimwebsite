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
  compact?: boolean;
}

export const QuickCaseFilters: React.FC<QuickCaseFiltersProps> = ({
  activeFilter,
  counts,
  onChange,
  compact = false,
}) => {
  const items: Array<{
    id: QuickCaseFilterId;
    label: string;
    compactLabel: string;
    icon?: React.ReactNode;
    compactIcon?: React.ReactNode;
    accentClass?: string;
    compactTextClass?: string;
    compactBadgeClass?: string;
  }> = [
    {id: 'all', label: 'همه پرونده‌ها', compactLabel: 'همه'},
    {
      id: 'urgent_or_overdue',
      label: 'سررسید نزدیک / معوق',
      compactLabel: 'سررسید نزدیک',
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      compactIcon: <AlertTriangle className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-error)]',
      compactTextClass: 'text-[var(--p-error-text)]',
      compactBadgeClass:
        'bg-[var(--p-error-bg)] text-[var(--p-error-text)] border-transparent',
    },
    {
      id: 'divan',
      label: 'دیوان عدالت اداری',
      compactLabel: 'دیوان عدالت',
      icon: <Scale className="w-3.5 h-3.5" />,
      compactIcon: <Scale className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-primary-text)]',
      compactBadgeClass:
        'bg-[var(--p-surface-container)] text-[var(--p-primary-text)] border-transparent',
    },
    {
      id: 'art251',
      label: 'ماده ۲۵۱ مکرر',
      compactLabel: 'ماده ۲۵۱ مکرر',
      icon: <ShieldAlert className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-warning)]',
      compactBadgeClass:
        'bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-transparent',
    },
    {
      id: 'unpaid_balance',
      label: 'دارای مانده پرداخت',
      compactLabel: 'مانده پرداخت',
      icon: <Wallet className="w-3.5 h-3.5" />,
      compactIcon: <Wallet className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-primary-text)]',
      compactBadgeClass:
        'bg-[var(--p-surface-container)] text-[var(--p-primary-text)] border-transparent',
    },
    {
      id: 'pending_installments',
      label: 'اقساط در انتظار',
      compactLabel: 'اقساط',
      icon: <CalendarClock className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-warning)]',
      compactBadgeClass:
        'bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-transparent',
    },
    {
      id: 'settled_or_closed',
      label: 'تسویه‌شده / مختومه',
      compactLabel: 'تسویه‌شده',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      compactIcon: <CheckCircle2 className="w-3.5 h-3.5" />,
      accentClass: 'text-[var(--p-tertiary)]',
      compactTextClass: 'text-[var(--p-tertiary-text)]',
      compactBadgeClass:
        'bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] border-transparent',
    },
  ];

  return (
    <div
      className={
        compact
          ? 'flex flex-wrap items-center gap-1.5'
          : 'flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--p-border)]'
      }
    >
      <span className="text-[11px] font-semibold text-[var(--p-text-muted)] ml-1 whitespace-nowrap">
        {compact ? 'فیلتر سریع:' : 'فیلترهای سریع:'}
      </span>
      {items.map((item) => {
        const isActive = activeFilter === item.id;
        const count = counts[item.id];
        const displayIcon = compact ? item.compactIcon : item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 border font-semibold transition-colors whitespace-nowrap ${
              compact
                ? 'rounded-lg px-2.5 py-1 text-[11px] h-7'
                : 'rounded-xl px-3 py-1.5 text-[11px]'
            } ${
              isActive
                ? 'bg-[var(--p-primary)] border-[var(--p-primary)] text-[var(--p-on-primary)]'
                : compact
                  ? `bg-[var(--p-surface-card)] border-[var(--p-border)] hover:bg-[var(--p-surface-low)] ${
                      item.compactTextClass ?? 'text-[var(--p-text)]'
                    }`
                  : 'bg-[var(--p-surface-low)] border-[var(--p-border)] text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-container)]'
            }`}
          >
            {displayIcon && (
              <span className={isActive ? '' : item.accentClass}>
                {displayIcon}
              </span>
            )}
            <span>{compact ? item.compactLabel : item.label}</span>
            <span
              className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-full leading-none tabular-nums border ${
                isActive
                  ? 'bg-white/20 text-[var(--p-on-primary)] border-transparent'
                  : compact
                    ? (item.compactBadgeClass ??
                      'bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-transparent')
                    : 'bg-[var(--p-surface-card)] text-[var(--p-text-muted)] border-[var(--p-border)]/60'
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
