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
      accentClass: 'text-rose-600 dark:text-rose-400 aizome:text-rose-300',
    },
    {
      id: 'divan',
      label: 'دیوان عدالت اداری',
      icon: <Scale className="w-3.5 h-3.5" />,
      accentClass: 'text-sky-700 dark:text-sky-400 aizome:text-sky-300',
    },
    {
      id: 'art251',
      label: 'ماده ۲۵۱ مکرر',
      icon: <ShieldAlert className="w-3.5 h-3.5" />,
      accentClass: 'text-amber-700 dark:text-amber-400 aizome:text-amber-300',
    },
    {
      id: 'unpaid_balance',
      label: 'دارای مانده پرداخت',
      icon: <Wallet className="w-3.5 h-3.5" />,
      accentClass: 'text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]',
    },
    {
      id: 'pending_installments',
      label: 'اقساط در انتظار',
      icon: <CalendarClock className="w-3.5 h-3.5" />,
      accentClass: 'text-orange-700 dark:text-orange-400 aizome:text-orange-300',
    },
    {
      id: 'settled_or_closed',
      label: 'تسویه‌شده / مختومه',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      accentClass: 'text-emerald-700 dark:text-emerald-400 aizome:text-emerald-300',
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15">
      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 ml-1">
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
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-[#1E3B2F] border-[#1E3B2F] text-[#FAF4E6] dark:bg-[#2F6BFF] dark:border-[#2F6BFF] dark:text-white aizome:bg-[#FF5B14] aizome:border-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                : 'bg-[#F4EAD5]/75 border-slate-200 text-[#1E3B2F]/85 hover:bg-[#EDE0C6] dark:bg-[#090A10]/70 dark:border-[#2F6BFF]/30 dark:text-slate-200 dark:hover:bg-[#111B3D] aizome:bg-[#151E3A] aizome:border-[#DCDFE0]/20 aizome:text-[#DCDFE0]/85 aizome:hover:bg-[#273661]'
            }`}
          >
            {item.icon && (
              <span className={isActive ? '' : item.accentClass}>
                {item.icon}
              </span>
            )}
            <span>{item.label}</span>
            <span
              className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-md ${
                isActive
                  ? 'bg-white/20 text-white aizome:bg-[#12192E]/20 aizome:text-[#12192E]'
                  : 'bg-slate-900/5 dark:bg-white/10 aizome:bg-white/10 text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80'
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
