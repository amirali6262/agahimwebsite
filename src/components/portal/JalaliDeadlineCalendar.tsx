import React, {useMemo, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {FISCAL_YEARS, TaxCase} from '../../types/tax';
import {
  formatDocumentTitle,
  getCaseAlertEvaluation,
} from '../../utils/caseChains';
import {resolveCaseEngine} from '../../utils/caseLifecycle';
import {
  formatJalaliDate,
  formatRials,
  getJalaliMonthDays,
  getJalaliWeekdayIndex,
  getTodayJalali,
  JALALI_MONTH_NAMES,
  parseJalaliString,
  PERSIAN_WEEKDAYS_SHORT,
  toPersianDigits,
} from '../../utils/jalali';

interface JalaliDeadlineCalendarProps {
  cases: TaxCase[];
  onSelectCase: (taxCase: TaxCase) => void;
}

export const JalaliDeadlineCalendar: React.FC<JalaliDeadlineCalendarProps> = ({
  cases,
  onSelectCase,
}) => {
  const today = getTodayJalali();
  const [viewYear, setViewYear] = useState(today.jy);
  const [viewMonth, setViewMonth] = useState(today.jm);
  const [selectedDay, setSelectedDay] = useState<number | null>(today.jd);

  const daysInMonth = getJalaliMonthDays(viewYear, viewMonth);
  const firstWeekday = getJalaliWeekdayIndex(viewYear, viewMonth, 1);

  const alertById = useMemo(() => {
    const map = new Map<
      string,
      ReturnType<typeof getCaseAlertEvaluation>
    >();
    for (const c of cases) {
      map.set(c.id, getCaseAlertEvaluation(c, 14));
    }
    return map;
  }, [cases]);

  const casesByDate = useMemo(() => {
    const map = new Map<string, TaxCase[]>();
    for (const c of cases) {
      const targetDue =
        resolveCaseEngine(c) === 'events'
          ? (alertById.get(c.id)?.dueDate ?? '')
          : c.dueDate;
      const parsed = parseJalaliString(targetDue);
      if (!parsed) continue;
      const key = formatJalaliDate(parsed.jy, parsed.jm, parsed.jd);
      const list = map.get(key) || [];
      list.push(c);
      map.set(key, list);
    }
    return map;
  }, [cases, alertById]);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      if (viewYear > 1380) {
        setViewMonth(12);
        setViewYear((y) => y - 1);
      }
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDay(null);
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      if (viewYear < 1500) {
        setViewMonth(1);
        setViewYear((y) => y + 1);
      }
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDay(null);
  };

  const selectedDateKey =
    selectedDay !== null
      ? formatJalaliDate(viewYear, viewMonth, selectedDay)
      : null;
  const selectedDayCases = selectedDateKey
    ? casesByDate.get(selectedDateKey) || []
    : [];

  return (
    <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-[#2F6BFF]/25">
        <div>
          <h3 className="text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE]">
            تقویم سررسیدهای شمسی
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            امکان جابجایی بین ماه و سال (۱۳۸۰ تا ۱۵۰۰) و مشاهده پرونده‌های هر روز.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setViewYear(today.jy);
              setViewMonth(today.jm);
              setSelectedDay(today.jd);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            امروز
          </button>

          <button
            type="button"
            onClick={goPrevMonth}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="ماه قبل"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <select
            aria-label="ماه تقویم"
            value={viewMonth}
            onChange={(e) => {
              setViewMonth(Number(e.target.value));
              setSelectedDay(null);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white"
          >
            {JALALI_MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>

          <select
            aria-label="سال تقویم"
            value={viewYear}
            onChange={(e) => {
              setViewYear(Number(e.target.value));
              setSelectedDay(null);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white font-mono-num"
          >
            {FISCAL_YEARS.map((y) => (
              <option key={y} value={y}>
                {toPersianDigits(y)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={goNextMonth}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="ماه بعد"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
        {PERSIAN_WEEKDAYS_SHORT.map((d) => (
          <div key={d} className="py-1.5">
            {d}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({length: firstWeekday}).map((_, idx) => (
          <div key={`empty-${idx}`} className="h-12" />
        ))}

        {Array.from({length: daysInMonth}, (_, i) => i + 1).map((day) => {
          const dateKey = formatJalaliDate(viewYear, viewMonth, day);
          const dayCases = casesByDate.get(dateKey) || [];
          const hasUrgent = dayCases.some((c) => {
            return Boolean(alertById.get(c.id)?.isUrgent);
          });
          const isToday =
            viewYear === today.jy &&
            viewMonth === today.jm &&
            day === today.jd;
          const isSelected = selectedDay === day;

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`h-12 rounded-xl flex flex-col items-center justify-center text-xs font-mono-num transition-colors relative ${
                isSelected
                  ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] font-bold shadow-sm'
                  : dayCases.length > 0
                    ? 'bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 border border-[#1E3B2F] dark:border-[#2F6BFF] text-[#F4EAD5] dark:text-white font-bold hover:opacity-90'
                    : isToday
                      ? 'bg-[#EDE0C6] dark:bg-[#111B3D] text-[#1E3B2F] dark:text-[#90AEFF] font-bold border border-[#1E3B2F]/50 dark:border-[#2F6BFF]/60'
                      : 'hover:bg-[#EDE0C6]/70 dark:hover:bg-[#111B3D] text-[#1E3B2F] dark:text-[#F6F4EE]'
              }`}
            >
              <span>{toPersianDigits(day)}</span>
              {dayCases.length > 0 && (
                <span
                  className={`mt-0.5 text-[10px] leading-none font-semibold ${
                    isSelected
                      ? 'text-[#090A10]'
                      : hasUrgent
                        ? 'text-[#FAF4E6] dark:text-[#FF9240]'
                        : 'text-[#F4EAD5]/85 dark:text-[#90AEFF]'
                  }`}
                >
                  {toPersianDigits(dayCases.length)} مورد
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Details */}
      {selectedDateKey && (
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono-num">
            سررسیدهای تاریخ {toPersianDigits(selectedDateKey)}:
          </p>
          {selectedDayCases.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              پرونده‌ای با سررسید در این روز ثبت نشده است.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {selectedDayCases.map((c) => {
                const isEvents = resolveCaseEngine(c) === 'events';
                const evalInfo = alertById.get(c.id);
                const displayDebt = isEvents
                  ? (evalInfo?.debtRials ?? c.amountRials)
                  : c.amountRials;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCase(c)}
                    className="w-full text-right rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-teal-500 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {formatDocumentTitle(c)} · {c.taxType}
                        {c.season ? ` (فصل ${c.season})` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                        سال مالی {toPersianDigits(c.fiscalYear)} · ابلاغ{' '}
                        {toPersianDigits(c.notificationDate || c.issueDate)}
                        {isEvents && evalInfo?.statusLabel
                          ? ` · ${evalInfo.statusLabel}`
                          : ''}
                      </p>
                      {isEvents && evalInfo?.deadlineNote && (
                        <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5">
                          {evalInfo.deadlineNote}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                      {formatRials(displayDebt)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
