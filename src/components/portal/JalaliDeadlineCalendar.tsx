import React, {useMemo, useState} from 'react';
import {ChevronLeft, ChevronRight, Landmark} from 'lucide-react';
import {EntityType, FISCAL_YEARS, TaxCase} from '../../types/tax';
import {
  getStatutoryAudienceLabel,
  getStatutoryPriorityLabel,
  GlobalStatutoryDeadline,
} from '../../types/statutory';
import {
  buildTaxCaseChains,
  formatDocumentTitle,
  getCaseAlertEvaluation,
} from '../../utils/caseChains';
import {resolveCaseEngine} from '../../utils/caseLifecycle';
import {getReadOnlyStatutoryDeadlinesForMonth} from '../../utils/statutoryEngine';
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
  statutoryDeadlines?: GlobalStatutoryDeadline[];
  businessEntityType?: EntityType;
}

export const JalaliDeadlineCalendar: React.FC<JalaliDeadlineCalendarProps> = ({
  cases,
  leadDays,
  onSelectCase,
  statutoryDeadlines,
  businessEntityType,
}) => {
  const today = getTodayJalali();
  const [viewYear, setViewYear] = useState(today.jy);
  const [viewMonth, setViewMonth] = useState(today.jm);
  const [selectedDay, setSelectedDay] = useState<number | null>(today.jd);
  const [showStatutory, setShowStatutory] = useState(true);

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

  // Read-only reference overlay of global statutory deadlines; never merged into user casesByDate.
  const statutoryByDate = useMemo(() => {
    const map = new Map<string, GlobalStatutoryDeadline[]>();
    if (!showStatutory || !statutoryDeadlines || !businessEntityType) {
      return map;
    }
    const items = getReadOnlyStatutoryDeadlinesForMonth({
      deadlines: statutoryDeadlines,
      entityType: businessEntityType,
      year: viewYear,
      month: viewMonth,
    });
    for (const item of items) {
      const parsed = parseJalaliString(item.currentDueDate);
      if (!parsed) continue;
      const key = formatJalaliDate(parsed.jy, parsed.jm, parsed.jd);
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }, [showStatutory, statutoryDeadlines, businessEntityType, viewYear, viewMonth]);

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
  const selectedDayStatutory = selectedDateKey
    ? statutoryByDate.get(selectedDateKey) || []
    : [];

  return (
    <div className="ag-calendar rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--p-border)]">
        <div>
          <h2 className="text-lg leading-7 font-bold text-[var(--p-text)]">
            تقویم سررسیدهای شمسی
          </h2>
          <p className="text-xs leading-5 text-[var(--p-text-muted)] mt-0.5">
            جابجایی بین ماه و سال و مشاهده پرونده‌های هر روز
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
            className="px-4 min-h-[40px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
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
            className="min-h-[40px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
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
            className="min-h-[40px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs font-semibold text-[var(--p-text)] font-mono-num tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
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

        {statutoryDeadlines && businessEntityType && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-[var(--p-border)]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--p-text)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showStatutory}
                onChange={(e) => setShowStatutory(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--p-primary)]"
              />
              <span>نمایش سررسیدهای عمومی قانونی</span>
            </label>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--p-text-muted)]">
              <span
                aria-hidden="true"
                className="inline-block w-3 h-0 border-t-2 border-dashed border-[var(--p-primary)]"
              />
              <span>خط‌چین: مرجع عمومی (خواندنی)</span>
            </span>
          </div>
        )}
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
          <div key={`empty-${idx}`} className="h-12" />
        ))}

        {Array.from({length: daysInMonth}, (_, i) => i + 1).map((day) => {
          const dateKey = formatJalaliDate(viewYear, viewMonth, day);
          const dayCases = casesByDate.get(dateKey) || [];
          const dayStatutory = statutoryByDate.get(dateKey) || [];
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
                      : dayStatutory.length > 0
                        ? 'bg-[var(--p-surface-low)] border-dashed border-[var(--p-primary)]/60 text-[var(--p-text)] font-semibold hover:bg-[var(--p-surface-container)]'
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
              {dayStatutory.length > 0 && (
                <span
                  title={`${toPersianDigits(dayStatutory.length)} سررسید عمومی قانونی`}
                  className={`text-[10px] leading-none font-medium px-1 rounded border border-dashed ${
                    isSelected
                      ? 'border-[var(--p-on-primary)]/70 text-[var(--p-on-primary)]'
                      : 'border-[var(--p-primary)]/60 text-[var(--p-primary-text)]'
                  }`}
                >
                  {toPersianDigits(dayStatutory.length)} قانونی
                </span>
              )}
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

          {showStatutory && selectedDayStatutory.length > 0 && (
            <div className="mt-4 pt-4 border-t border-dashed border-[var(--p-border)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--p-text)]">
                  <Landmark
                    className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>سررسیدهای عمومی قانونی (مرجع · خواندنی)</span>
                </p>
                <span className="text-[11px] font-semibold text-[var(--p-text-muted)] tabular-nums">
                  {toPersianDigits(selectedDayStatutory.length)} مورد
                </span>
              </div>

              <div className="space-y-2">
                {selectedDayStatutory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-dashed border-[var(--p-primary)]/50 bg-[var(--p-surface-low)] p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-[13px] font-bold text-[var(--p-text)]">
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            item.priority === 'critical'
                              ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                              : item.priority === 'important'
                                ? 'bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]'
                                : 'bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                          }`}
                        >
                          {getStatutoryPriorityLabel(item.priority)}
                        </span>
                        {item.revisionNumber > 1 && (
                          <span className="px-2 py-0.5 rounded-md bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-[11px] font-semibold font-mono-num">
                            نسخه {toPersianDigits(item.revisionNumber)} · تمدیدشده
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-[var(--p-text-muted)] font-mono-num tabular-nums">
                      {item.category} · مخاطب: {getStatutoryAudienceLabel(item.audience)}
                      {item.circularRef ? ` · مرجع: ${item.circularRef}` : ''}
                    </p>

                    {item.revisionNumber > 1 &&
                      item.originalDueDate !== item.currentDueDate && (
                        <p className="text-[11px] text-[var(--p-warning-text)] font-mono-num tabular-nums">
                          تاریخ اولیه: {toPersianDigits(item.originalDueDate)} ← تاریخ جدید:{' '}
                          {toPersianDigits(item.currentDueDate)}
                        </p>
                      )}

                    {item.notes && (
                      <p className="text-xs text-[var(--p-text-muted)] leading-5">
                        {item.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
