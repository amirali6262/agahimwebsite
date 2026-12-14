import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Check, ChevronDown, Search} from 'lucide-react';
import {FISCAL_YEARS} from '../../types/tax';
import {toEnglishDigits, toPersianDigits} from '../../utils/jalali';

interface FiscalYearComboboxProps {
  value: number | null;
  onChange: (year: number) => void;
  includeAllOption?: boolean;
  allLabel?: string;
  onSelectAll?: () => void;
  placeholder?: string;
  compact?: boolean;
}

export const FiscalYearCombobox: React.FC<FiscalYearComboboxProps> = ({
  value,
  onChange,
  includeAllOption = false,
  allLabel = 'همه سال‌های مالی',
  onSelectAll,
  placeholder = 'انتخاب سال مالی',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      setSearch('');
    }
  }, [open]);

  const filteredYears = useMemo(() => {
    const q = toEnglishDigits(search).trim();
    if (!q) return FISCAL_YEARS;
    return FISCAL_YEARS.filter((y) => String(y).includes(q));
  }, [search]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs sm:text-sm text-slate-900 dark:text-white hover:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
          compact ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[42px]'
        }`}
      >
        <span className="truncate font-medium">
          {value !== null
            ? `سال مالی ${toPersianDigits(value)}`
            : includeAllOption
              ? allLabel
              : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجوی سال (مثلاً ۱۴۰۳ یا 1403)..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pr-9 pl-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
              />
            </div>
          </div>

          <ul
            role="listbox"
            className="max-h-56 overflow-y-auto p-1.5 space-y-0.5"
          >
            {includeAllOption && onSelectAll && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onSelectAll();
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    value === null
                      ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{allLabel}</span>
                  {value === null && <Check className="w-3.5 h-3.5" />}
                </button>
              </li>
            )}

            {filteredYears.length === 0 ? (
              <li className="py-6 text-center text-xs text-slate-500">
                سالی در بازه ۱۳۸۰ تا ۱۵۰۰ یافت نشد
              </li>
            ) : (
              filteredYears.map((year) => {
                const selected = value === year;
                return (
                  <li key={year}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onChange(year);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
                        selected
                          ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="font-mono-num">
                        سال مالی {toPersianDigits(year)}
                      </span>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
