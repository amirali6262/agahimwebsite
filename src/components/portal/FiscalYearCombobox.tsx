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
        data-portal-field
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 text-xs sm:text-sm text-[var(--p-text)] hover:border-[var(--p-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] transition-colors ${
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
          className={`w-4 h-4 text-[var(--p-text-muted)] shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full min-w-[210px] rounded-2xl border border-[var(--p-border)] bg-[var(--p-surface-card)] shadow-xl overflow-hidden">
          <div className="p-2 border-b border-[var(--p-border)]">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--p-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجوی سال (مثلاً ۱۴۰۳ یا 1403)..."
                className="w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] pr-9 pl-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] font-mono-num"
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
                      ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                      : 'text-[var(--p-text)] hover:bg-[var(--p-surface-low)]'
                  }`}
                >
                  <span>{allLabel}</span>
                  {value === null && <Check className="w-3.5 h-3.5" />}
                </button>
              </li>
            )}

            {filteredYears.length === 0 ? (
              <li className="py-6 text-center text-xs text-[var(--p-text-muted)]">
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
                          ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] font-semibold'
                          : isCurrentYear
                            ? 'bg-[var(--p-surface-container)] text-[var(--p-primary-text)] font-semibold hover:opacity-90'
                            : 'text-[var(--p-text)] hover:bg-[var(--p-surface-low)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 font-mono-num">
                        <span>سال مالی {toPersianDigits(year)}</span>
                        {isCurrentYear && (
                          <span
                            className={`text-[10px] font-sans font-bold ${
                              selected
                                ? 'text-[var(--p-on-primary)]/90'
                                : 'text-[var(--p-primary-text)]'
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
                                ? 'text-[var(--p-on-primary)]/85'
                                : 'text-[var(--p-text-muted)]'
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
