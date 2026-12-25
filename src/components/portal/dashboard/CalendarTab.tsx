import React from 'react';
import {BellRing, MessageSquare} from 'lucide-react';
import {AlertSettings, Business, TaxCase} from '../../../types/tax';
import {
  GlobalStatutoryDeadline,
  UserStatutoryPreference,
} from '../../../types/statutory';
import {formatDocumentTitle} from '../../../utils/caseChains';
import {resolveCaseEngine} from '../../../utils/caseLifecycle';
import {formatRials, toPersianDigits} from '../../../utils/jalali';
import {JalaliDeadlineCalendar} from '../JalaliDeadlineCalendar';
import {CalendarAlert} from './types';

interface CalendarTabProps {
  cases: TaxCase[];
  alertSettings: AlertSettings;
  handleOpenEditCase: (item: TaxCase, editImmediately?: boolean) => void;
  statutoryDeadlines: GlobalStatutoryDeadline[] | undefined;
  business: Business;
  onUpdateAlertSettings: (next: AlertSettings) => void;
  statutoryPreference: UserStatutoryPreference | undefined;
  onUpdateStatutoryPreference: ((patch: Partial<Pick<UserStatutoryPreference, 'allowStatutorySms' | 'allowStatutoryPush'>>) => void) | undefined;
  upcomingCalendarAlerts: CalendarAlert[];
  onSendDeadlineSms: (taxCase: TaxCase, daysRemaining: number) => void;
}

export const CalendarTab: React.FC<CalendarTabProps> = ({
  cases,
  alertSettings,
  handleOpenEditCase,
  statutoryDeadlines,
  business,
  onUpdateAlertSettings,
  statutoryPreference,
  onUpdateStatutoryPreference,
  upcomingCalendarAlerts,
  onSendDeadlineSms,
}) => (
  <div className="space-y-6">
    {/* Section Header Strip matching Stitch PortalCalendar */}
    <section className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[22px] leading-8 font-extrabold text-[var(--p-text)]">
          تقویم سررسید و هشدارهای مالیاتی
        </h1>
        <p className="text-xs leading-5 text-[var(--p-text-muted)] mt-0.5">
          پایش مهلت‌های قانونی اعتراض، تاریخ جلسات هیئت‌های حل اختلاف و مدیریت زمان‌بندی هشدارهای پیامکی
        </p>
      </div>
      <div className="inline-flex items-center gap-2 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-4 py-2 shrink-0">
        <BellRing
          className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
          aria-hidden="true"
        />
        <span className="text-xs font-semibold text-[var(--p-text)] tabular-nums whitespace-nowrap">
          {alertSettings.leadDays === 0
            ? 'هشدار خودکار: روز سررسید'
            : `هشدار خودکار: ${toPersianDigits(alertSettings.leadDays)} روز قبل از سررسید`}
        </span>
      </div>
    </section>

    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 min-w-0">
        <JalaliDeadlineCalendar
          cases={cases}
          leadDays={alertSettings.leadDays}
          onSelectCase={handleOpenEditCase}
          statutoryDeadlines={statutoryDeadlines}
          businessEntityType={business.entityType}
        />
      </div>

      <aside className="xl:col-span-4 min-w-0 flex flex-col gap-6">
        {/* Alert Settings Card */}
        <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--p-border)]">
            <h3 className="text-[15px] font-bold text-[var(--p-text)]">
              تنظیمات هشدار پیامکی
            </h3>
            <BellRing className="w-5 h-5 text-[var(--p-primary-text)] shrink-0" aria-hidden="true" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1.5">
              آستانه هشدار پیش از موعد سررسید
            </label>
            <select
              value={alertSettings.leadDays}
              onChange={(e) =>
                onUpdateAlertSettings({
                  ...alertSettings,
                  leadDays: Number(e.target.value),
                })
              }
              className="w-full min-h-[40px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2 text-sm text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
            >
              <option value={14}>۱۴ روز قبل از سررسید</option>
              <option value={7}>۷ روز قبل از سررسید</option>
              <option value={3}>۳ روز قبل از سررسید</option>
              <option value={0}>روز آخر (روز سررسید)</option>
            </select>
          </div>
        </section>

        {statutoryPreference && onUpdateStatutoryPreference && (
          <section className="rounded-2xl bg-[var(--p-surface-card)] border border-dashed border-[var(--p-primary)]/40 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-bold text-[var(--p-text)]">
                  هشدارهای سررسیدهای عمومی قانونی
                </h3>
                <p className="text-[11px] text-[var(--p-text-muted)] mt-0.5">
                  مستقل از تنظیمات هشدار پرونده‌های اختصاصی شما
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2.5 cursor-pointer">
                <span className="text-xs font-semibold text-[var(--p-text)]">
                  پیامک سررسیدهای عمومی
                </span>
                <input
                  type="checkbox"
                  checked={statutoryPreference.allowStatutorySms}
                  onChange={(e) =>
                    onUpdateStatutoryPreference({
                      allowStatutorySms: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded accent-[var(--p-primary)]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2.5 cursor-pointer">
                <span className="text-xs font-semibold text-[var(--p-text)]">
                  اعلان سررسیدهای عمومی
                </span>
                <input
                  type="checkbox"
                  checked={statutoryPreference.allowStatutoryPush}
                  onChange={(e) =>
                    onUpdateStatutoryPreference({
                      allowStatutoryPush: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded accent-[var(--p-primary)]"
                />
              </label>
            </div>
          </section>
        )}

        {/* Approaching Deadlines List */}
        <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--p-border)]">
            <h3 className="text-[15px] font-bold text-[var(--p-text)]">
              هشدارهای پیش‌رو
            </h3>
            <span className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
              {toPersianDigits(upcomingCalendarAlerts.length)} مورد
            </span>
          </div>
          <p className="text-xs text-[var(--p-text-muted)]">
            {alertSettings.leadDays === 0
              ? 'پرونده‌های دارای سررسید امروز (روز آخر) یا معوق'
              : `پرونده‌های ثبت‌شده در بازه ${toPersianDigits(alertSettings.leadDays)} روز آینده`}
          </p>

          {upcomingCalendarAlerts.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--p-text-muted)]">
              در حال حاضر پرونده نزدیک به موعد یا معوقی برای این کسب‌وکار ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingCalendarAlerts.map(({taxCase, daysLeft, evalInfo}) => {
                const isEvents = resolveCaseEngine(taxCase) === 'events';
                const displayDue = isEvents
                  ? (evalInfo.dueDate || taxCase.dueDate)
                  : taxCase.dueDate;
                const displayAmount = isEvents
                  ? evalInfo.debtRials
                  : taxCase.amountRials;
                const isUrgentAlert = daysLeft <= 7;
                return (
                  <div
                    key={taxCase.id}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      daysLeft <= 0
                        ? 'border-[var(--p-error)]/60 bg-[var(--p-error-bg)]/35'
                        : isUrgentAlert
                          ? 'border-[var(--p-warning)] bg-[var(--p-warning-bg)]/40'
                          : 'border-[var(--p-border)] bg-[var(--p-surface-low)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-[var(--p-text)] truncate">
                          {formatDocumentTitle(taxCase)} · {taxCase.taxType}
                          {taxCase.season ? ` (فصل ${taxCase.season})` : ''}
                        </p>
                        <p className="text-xs text-[var(--p-text-muted)] font-mono-num tabular-nums mt-0.5">
                          سال {toPersianDigits(taxCase.fiscalYear)} · سررسید{' '}
                          {toPersianDigits(displayDue)}
                        </p>
                        {isEvents && evalInfo.deadlineNote && (
                          <p className="text-[11px] text-[var(--p-warning)] mt-0.5">
                            {evalInfo.deadlineNote}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums shrink-0 whitespace-nowrap ${
                          daysLeft <= 0
                            ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                            : 'bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]'
                        }`}
                      >
                        {daysLeft < 0
                          ? `${toPersianDigits(Math.abs(daysLeft))} روز تاخیر`
                          : daysLeft === 0
                            ? 'امروز'
                            : `${toPersianDigits(daysLeft)} روز مانده`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--p-border)]/70">
                      <span className="text-xs font-semibold text-[var(--p-text)] tabular-nums">
                        {formatRials(displayAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSendDeadlineSms(taxCase, daysLeft)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3 py-1.5 min-h-[36px] text-xs font-bold transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ارسال پیامک هشدار</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </aside>
    </div>
  </div>
);
