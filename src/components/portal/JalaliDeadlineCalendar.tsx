import React, {useMemo, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {FISCAL_YEARS, TaxCase} from '../../types/tax';
import {
  buildTaxCaseChains,
  formatDocumentTitle,
  getCaseAlertEvaluation,
} from '../../utils/caseChains';
import {resolveCaseEngine} from '../../utils/caseLifecycle';
import {
  formatJalaliDate,
  JALALI_YEAR_MAX,
  JALALI_YEAR_MIN,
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
  leadDays: number;
  onSelectCase: (taxCase: TaxCase) => void;
}

export const JalaliDeadlineCalendar: React.FC<JalaliDeadlineCalendarProps> = ({
  cases,
  leadDays,
  onSelectCase,
}) => {
  const today = getTodayJalali();
  const [viewYear, setViewYear] = useState(today.jy);
  const [viewMonth, setViewMonth] = useState(today.jm);
  const [selectedDay, setSelectedDay] = useState<number | null>(today.jd);

  const daysInMonth = getJalaliMonthDays(viewYear, viewMonth);
  const firstWeekday = getJalaliWeekdayIndex(viewYear, viewMonth, 1);

  // One entry per case chain: superseded parent documents are not shown.
  const calendarRows = useMemo(() => {
    return buildTaxCaseChains(cases, leadDays).map((chain) => ({
      chain,
      taxCase: chain.latestCase,
      evalInfo: getCaseAlertEvaluation(chain.latestCase, leadDays),
    }));
  }, [cases, leadDays]);

  const casesByDate = useMemo(() => {
    const map = new Map<
      string,
      {taxCase: TaxCase; evalInfo: ReturnType<typeof getCaseAlertEvaluation>}[]
    >();
    for (const row of calendarRows) {
      const targetDue = row.evalInfo.dueDate || row.taxCase.dueDate;
      const parsed = parseJalaliString(targetDue);
      if (!parsed) continue;
      const key = formatJalaliDate(parsed.jy, parsed.jm, parsed.jd);
      const list = map.get(key) || [];
      list.push({taxCase: row.taxCase, evalInfo: row.evalInfo});
      map.set(key, list);
    }
    return map;
  }, [calendarRows]);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      if (viewYear > JALALI_YEAR_MIN) {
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
      if (viewYear < JALALI_YEAR_MAX) {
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
    <div className="ag-calendar rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/20">
        <div>
          <h3 className="text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
            تقویم سررسیدهای شمسی
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5">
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
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#151E3A] text-xs font-medium text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#273661]"
          >
            امروز
          </button>

          <button
            type="button"
            onClick={goPrevMonth}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#151E3A] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#273661]"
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
            className="rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-slate-50 dark:bg-slate-950 aizome:bg-[#151E3A] px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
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
            className="rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-slate-50 dark:bg-slate-950 aizome:bg-[#151E3A] px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num"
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
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#151E3A] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#273661]"
            aria-label="ماه بعد"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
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
          const hasUrgent = dayCases.some((row) => row.evalInfo.isUrgent);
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
                  ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] font-bold shadow-sm'
                  : dayCases.length > 0
                    ? 'bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 aizome:bg-[#273661] border border-[#1E3B2F] dark:border-[#2F6BFF] aizome:border-[#DCDFE0]/45 text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] font-bold hover:opacity-90 aizome:hover:bg-[#2E3F70]'
                    : isToday
                      ? 'bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#151E3A] text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#DCDFE0] font-bold border border-[#1E3B2F]/50 dark:border-[#2F6BFF]/60 aizome:border-[#DCDFE0]/55'
                      : 'hover:bg-[#EDE0C6]/70 dark:hover:bg-[#111B3D] aizome:hover:bg-[#273661] text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]'
              }`}
            >
              <span>{toPersianDigits(day)}</span>
              {dayCases.length > 0 && (
                <span
                  className={`mt-0.5 text-[10px] leading-none font-semibold ${
                    isSelected
                      ? 'text-[#090A10] aizome:text-[#12192E]'
                      : hasUrgent
                        ? 'text-[#FAF4E6] dark:text-[#FF9240] aizome:text-[#FF7A40]'
                        : 'text-[#F4EAD5]/85 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/80'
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
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
            سررسیدهای تاریخ {toPersianDigits(selectedDateKey)}:
          </p>
          {selectedDayCases.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
              پرونده‌ای با سررسید در این روز ثبت نشده است.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {selectedDayCases.map(({taxCase: c, evalInfo}) => {
                const isEvents = resolveCaseEngine(c) === 'events';
                const displayDebt = evalInfo?.debtRials ?? c.taxDebtRials ?? c.amountRials;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCase(c)}
                    className="w-full text-right rounded-xl border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 aizome:bg-[#16203B] p-3 hover:border-teal-500 aizome:hover:border-[#FF5B14] transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0] truncate">
                        {formatDocumentTitle(c)} · {c.taxType}
                        {c.season ? ` (فصل ${c.season})` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num mt-0.5">
                        سال مالی {toPersianDigits(c.fiscalYear)} · ابلاغ{' '}
                        {toPersianDigits(c.notificationDate || c.issueDate)}
                        {isEvents && evalInfo?.statusLabel
                          ? ` · ${evalInfo.statusLabel}`
                          : ''}
                      </p>
                      {isEvents && evalInfo?.deadlineNote && (
                        <p className="text-[10px] text-amber-700 dark:text-amber-400 aizome:text-[#FF7A40] mt-0.5">
                          {evalInfo.deadlineNote}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0] tabular-nums shrink-0">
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
