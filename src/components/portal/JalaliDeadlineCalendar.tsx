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
    <div className="ag-calendar rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--p-border)]">
        <div>
          <h3 className="text-lg leading-7 font-bold text-[var(--p-text)]">
            تقویم سررسیدهای شمسی
          </h3>
          <p className="text-xs leading-5 text-[var(--p-text-muted)] mt-0.5">
            جابجایی بین ماه و سال (۱۳۸۰ تا ۱۵۰۰) و مشاهده پرونده‌های هر روز
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setViewYear(today.jy);
              setViewMonth(today.jm);
              setSelectedDay(today.jd);
            }}
            className="px-3.5 py-1.5 min-h-[40px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
          >
            امروز
          </button>

          <button
            type="button"
            onClick={goPrevMonth}
            className="w-10 h-10 inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
            aria-label="ماه قبل"
          >
            <ChevronRight className="w-[18px] h-[18px]" />
          </button>

          <select
            aria-label="ماه تقویم"
            value={viewMonth}
            onChange={(e) => {
              setViewMonth(Number(e.target.value));
              setSelectedDay(null);
            }}
            className="min-h-[40px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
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
            className="min-h-[40px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)] font-mono-num tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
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
            className="w-10 h-10 inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
            aria-label="ماه بعد"
          >
            <ChevronLeft className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold">
        {PERSIAN_WEEKDAYS_SHORT.map((d, idx) => (
          <div
            key={d}
            className={`py-1.5 ${
              idx === 6 ? 'text-[var(--p-error)]' : 'text-[var(--p-text-muted)]'
            }`}
          >
            {d}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({length: firstWeekday}).map((_, idx) => (
          <div key={`empty-${idx}`} className="h-14" />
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
          const isFriday = (firstWeekday + day - 1) % 7 === 6;

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`h-14 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-mono-num tabular-nums transition-colors relative border ${
                isSelected
                  ? 'bg-[var(--p-primary)] border-[var(--p-primary)] text-[var(--p-on-primary)] font-bold shadow-sm'
                  : dayCases.length > 0 && hasUrgent
                    ? 'bg-[var(--p-warning-bg)] border-[var(--p-warning)] text-[var(--p-warning-text)] font-bold hover:opacity-90'
                    : dayCases.length > 0
                      ? 'bg-[var(--p-surface-container)] border-[var(--p-primary)]/40 text-[var(--p-primary-text)] font-bold hover:opacity-90'
                      : isToday
                        ? 'bg-[var(--p-surface-low)] border-[var(--p-primary)]/50 text-[var(--p-text)] font-bold'
                        : `border-transparent hover:bg-[var(--p-surface-low)] ${
                            isFriday
                              ? 'text-[var(--p-error)]'
                              : 'text-[var(--p-text)]'
                          }`
              }`}
            >
              <span>{toPersianDigits(day)}</span>
              {dayCases.length > 0 ? (
                <span
                  className={`text-[11px] leading-none font-semibold ${
                    isSelected
                      ? 'text-[var(--p-on-primary)]'
                      : hasUrgent
                        ? 'text-[var(--p-warning-text)]'
                        : 'text-[var(--p-primary-text)]'
                  }`}
                >
                  {isToday ? `امروز · ${toPersianDigits(dayCases.length)}` : `${toPersianDigits(dayCases.length)} مورد`}
                </span>
              ) : isToday ? (
                <span
                  className={`text-[10px] leading-none font-semibold ${
                    isSelected ? 'text-[var(--p-on-primary)]' : 'text-[var(--p-primary-text)]'
                  }`}
                >
                  امروز
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Selected Day Details */}
      {selectedDateKey && (
        <div className="pt-4 border-t border-[var(--p-border)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-bold text-[var(--p-text)] font-mono-num tabular-nums">
              سررسیدهای تاریخ {toPersianDigits(selectedDateKey)}
            </p>
            {selectedDateKey === formatJalaliDate(today.jy, today.jm, today.jd) && (
              <span className="px-2 py-0.5 rounded-md bg-[var(--p-error-bg)] text-[var(--p-error-text)] text-xs font-semibold">
                امروز
              </span>
            )}
          </div>
          {selectedDayCases.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--p-text-muted)]">
              پرونده‌ای با سررسید در این روز ثبت نشده است.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {selectedDayCases.map(({taxCase: c, evalInfo}) => {
                const isEvents = resolveCaseEngine(c) === 'events';
                const displayDebt = evalInfo?.debtRials ?? c.taxDebtRials ?? c.amountRials;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCase(c)}
                    className="w-full text-right rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] p-3.5 hover:border-[var(--p-primary)] transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[var(--p-text)] truncate">
                        {formatDocumentTitle(c)} · {c.taxType}
                        {c.season ? ` (فصل ${c.season})` : ''}
                      </p>
                      <p className="text-xs text-[var(--p-text-muted)] font-mono-num tabular-nums mt-0.5">
                        سال مالی {toPersianDigits(c.fiscalYear)} · ابلاغ{' '}
                        {toPersianDigits(c.notificationDate || c.issueDate)}
                        {isEvents && evalInfo?.statusLabel
                          ? ` · ${evalInfo.statusLabel}`
                          : ''}
                      </p>
                      {isEvents && evalInfo?.deadlineNote && (
                        <p className="text-[11px] text-[var(--p-warning)] mt-0.5">
                          {evalInfo.deadlineNote}
                        </p>
                      )}
                    </div>
                    <span className="text-[13px] font-bold text-[var(--p-text)] tabular-nums shrink-0">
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
