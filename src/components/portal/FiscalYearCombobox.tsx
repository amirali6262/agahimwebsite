import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Check, ChevronDown, Search} from 'lucide-react';
import {FISCAL_YEARS} from '../../types/tax';
import {
  getTodayJalali,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';

interface FiscalYearComboboxProps {
  value: number | null;
  onChange: (year: number) => void;
  years?: number[];
  yearCounts?: Record<number, number>;
  includeAllOption?: boolean;
  allLabel?: string;
  onSelectAll?: () => void;
  placeholder?: string;
  compact?: boolean;
}

export const FiscalYearCombobox: React.FC<FiscalYearComboboxProps> = ({
  value,
  onChange,
  years,
  yearCounts,
  includeAllOption = false,
  allLabel = 'همه سال‌های مالی',
  onSelectAll,
  placeholder = 'انتخاب سال مالی',
  compact = false,
}) => {
  const currentJalaliYear = useMemo(() => getTodayJalali().jy, []);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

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
      setTimeout(() => {
        searchInputRef.current?.focus();
        if (listRef.current) {
          listRef.current.scrollTop = 0;
        }
      }, 30);
    } else {
      setSearch('');
    }
  }, [open]);

  const orderedYears = useMemo(() => {
    if (years && years.length > 0) {
      return [...years].sort((a, b) => b - a);
    }
    const pastAndCurrent = FISCAL_YEARS.filter(
      (y) => y <= currentJalaliYear,
    ).sort((a, b) => b - a);
    const future = FISCAL_YEARS.filter((y) => y > currentJalaliYear).sort(
      (a, b) => a - b,
    );
    return [...pastAndCurrent, ...future];
  }, [currentJalaliYear, years]);

  const filteredYears = useMemo(() => {
    const q = toEnglishDigits(search).trim();
    if (!q) return orderedYears;
    return orderedYears.filter((y) => String(y).includes(q));
  }, [search, orderedYears]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border border-slate-300 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25 bg-[#FAF4E6] dark:bg-[#090A10] aizome:bg-[#151E3A] px-2.5 text-xs sm:text-sm text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] hover:border-[#1E3B2F] dark:hover:border-[#2F6BFF] aizome:hover:border-[#DCDFE0]/55 focus:outline-none focus:ring-2 focus:ring-[#1E3B2F] dark:focus:ring-[#2F6BFF] aizome:focus:ring-[#FF5B14] ${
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
          className={`w-4 h-4 text-slate-400 aizome:text-[#DCDFE0]/60 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full min-w-[210px] rounded-2xl border border-slate-200 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-200/80 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/20">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 aizome:text-[#DCDFE0]/55 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجوی سال (مثلاً ۱۴۰۳ یا 1403)..."
                className="w-full rounded-lg border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/25 bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#151E3A] pr-9 pl-3 py-2 text-xs text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-[#1E3B2F] dark:focus:ring-[#2F6BFF] aizome:focus:ring-[#FF5B14] font-mono-num"
              />
            </div>
          </div>

          <ul
            ref={listRef}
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
                      ? 'bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                      : 'text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] hover:bg-[#EDE0C6] dark:hover:bg-[#111B3D] aizome:hover:bg-[#273661]'
                  }`}
                >
                  <span>{allLabel}</span>
                  {value === null && <Check className="w-3.5 h-3.5" />}
                </button>
              </li>
            )}

            {filteredYears.length === 0 ? (
              <li className="py-6 text-center text-xs text-slate-500 aizome:text-[#DCDFE0]/65">
                سالی یافت نشد
              </li>
            ) : (
              filteredYears.map((year) => {
                const selected = value === year;
                const isCurrentYear = year === currentJalaliYear;
                const count = yearCounts?.[year];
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
                      className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs sm:text-sm transition-colors ${
                        selected
                          ? 'bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#FF5B14] aizome:text-[#12192E] font-semibold'
                          : isCurrentYear
                            ? 'bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#273661] text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0] font-semibold hover:bg-[#E2D2B2] dark:hover:bg-[#182654] aizome:hover:bg-[#2E3F70]'
                            : 'text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] hover:bg-[#EDE0C6]/70 dark:hover:bg-[#111B3D] aizome:hover:bg-[#273661]'
                      }`}
                    >
                      <span className="flex items-center gap-2 font-mono-num">
                        <span>سال مالی {toPersianDigits(year)}</span>
                        {isCurrentYear && (
                          <span
                            className={`text-[10px] font-sans font-bold ${
                              selected
                                ? 'text-[#F4EAD5]/90 dark:text-white/90 aizome:text-[#12192E]/85'
                                : 'text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]'
                            }`}
                          >
                            (سال جاری)
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {count !== undefined && (
                          <span
                            className={`text-[11px] font-sans tabular-nums ${
                              selected
                                ? 'text-slate-500 dark:text-slate-200 aizome:text-[#12192E]/80'
                                : 'text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65'
                            }`}
                          >
                            {toPersianDigits(count)} پرونده
                          </span>
                        )}
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </span>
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
