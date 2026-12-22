import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Calendar, ChevronLeft, ChevronRight} from 'lucide-react';
import {FISCAL_YEARS} from '../../types/tax';
import {
  formatJalaliDate,
  JALALI_YEAR_MAX,
  JALALI_YEAR_MIN,
  getJalaliMonthDays,
  getJalaliWeekdayIndex,
  getTodayJalali,
  JALALI_MONTH_NAMES,
  parseJalaliString,
  PERSIAN_WEEKDAYS_SHORT,
  toPersianDigits,
} from '../../utils/jalali';

interface JalaliDatePickerProps {
  value: string; // YYYY/MM/DD Jalali
  onChange: (dateStr: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  compact?: boolean;
  popoverAlign?: 'right' | 'left';
}

export const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
  value,
  onChange,
  placeholder = 'انتخاب تاریخ شمسی',
  ariaLabel,
  compact = false,
  popoverAlign = 'right',
}) => {
  const today = getTodayJalali();
  const parsedValue = useMemo(() => parseJalaliString(value), [value]);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(
    parsedValue?.jy ?? today.jy,
  );
  const [viewMonth, setViewMonth] = useState<number>(
    parsedValue?.jm ?? today.jm,
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && parsedValue) {
      setViewYear(parsedValue.jy);
      setViewMonth(parsedValue.jm);
    }
  }, [open, parsedValue]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const daysInMonth = getJalaliMonthDays(viewYear, viewMonth);
  const firstWeekday = getJalaliWeekdayIndex(viewYear, viewMonth, 1);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      if (viewYear > JALALI_YEAR_MIN) {
        setViewMonth(12);
        setViewYear((y) => y - 1);
      }
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      if (viewYear < JALALI_YEAR_MAX) {
        setViewMonth(1);
        setViewYear((y) => y + 1);
      }
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    onChange(formatJalaliDate(viewYear, viewMonth, day));
    setOpen(false);
  };

  const handleSelectToday = () => {
    setViewYear(today.jy);
    setViewMonth(today.jm);
    onChange(formatJalaliDate(today.jy, today.jm, today.jd));
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-portal-field
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-2.5 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] hover:border-teal-600 aizome:hover:border-[#DCDFE0]/55 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] ${
          compact ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[42px]'
        }`}
      >
        <span className="font-mono-num font-medium truncate">
          {parsedValue
            ? toPersianDigits(
                formatJalaliDate(
                  parsedValue.jy,
                  parsedValue.jm,
                  parsedValue.jd,
                ),
              )
            : placeholder}
        </span>
        <Calendar className="w-4 h-4 text-slate-400 aizome:text-[#DCDFE0]/65 shrink-0" />
      </button>

      {open && (
        <div
          className={`ag-calendar absolute z-50 mt-1.5 ${
            popoverAlign === 'left' ? 'left-0' : 'right-0'
          } w-[290px] sm:w-[310px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-900 aizome:bg-[#222F55] shadow-2xl p-3.5 space-y-3`}
        >
          {/* Header Controls: Prev/Next + Month Dropdown + Year Dropdown */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={goPrevMonth}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] shrink-0"
              aria-label="ماه قبل"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 flex-1">
              <select
                aria-label="انتخاب ماه شمسی"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-slate-50 dark:bg-slate-950 aizome:bg-[#151E3A] px-2 py-1.5 text-xs font-semibold text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-1 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
              >
                {JALALI_MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="انتخاب سال شمسی"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="w-[78px] rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-slate-50 dark:bg-slate-950 aizome:bg-[#151E3A] px-2 py-1.5 text-xs font-semibold text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num focus:outline-none focus:ring-1 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
              >
                {FISCAL_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {toPersianDigits(y)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={goNextMonth}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] shrink-0"
              aria-label="ماه بعد"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Weekdays */}
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
            {PERSIAN_WEEKDAYS_SHORT.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({length: firstWeekday}).map((_, idx) => (
              <div key={`pad-${idx}`} className="h-9" />
            ))}
            {Array.from({length: daysInMonth}, (_, i) => i + 1).map((day) => {
              const isSelected =
                parsedValue?.jy === viewYear &&
                parsedValue?.jm === viewMonth &&
                parsedValue?.jd === day;
              const isToday =
                today.jy === viewYear &&
                today.jm === viewMonth &&
                today.jd === day;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`h-9 rounded-lg text-xs font-mono-num flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14] text-[#090A10] aizome:text-[#12192E] font-bold'
                      : isToday
                        ? 'bg-[#F4EAD5] dark:bg-[#2F6BFF]/25 aizome:bg-[#1C2747] text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#DCDFE0] border border-[#1E3B2F] dark:border-[#2F6BFF] aizome:border-[#DCDFE0]/70 font-bold'
                        : 'text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]'
                  }`}
                >
                  {toPersianDigits(day)}
                </button>
              );
            })}
          </div>

          {/* Footer Quick Actions */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleSelectToday}
              className="font-semibold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] hover:underline"
            >
              انتخاب امروز ({toPersianDigits(formatJalaliDate(today.jy, today.jm, today.jd))})
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-500 aizome:text-[#DCDFE0]/75 hover:text-slate-800 dark:hover:text-slate-200 aizome:hover:text-[#DCDFE0]"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
