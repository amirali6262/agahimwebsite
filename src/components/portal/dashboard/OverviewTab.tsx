import React from 'react';
import {
  BellRing,
  Clock,
  FilePenLine,
  FolderPlus,
  Gavel,
  History,
  ListTodo,
  MessageSquare,
  Plus,
  Wallet,
} from 'lucide-react';
import {AlertSettings, Business, TaxCase, TaxType} from '../../../types/tax';
import {
  canOpenWorkflow,
  formatDocumentTitle,
  getCaseAlertEvaluation,
} from '../../../utils/caseChains';
import {
  DerivedTaxCaseState,
  resolveCaseEngine,
} from '../../../utils/caseLifecycle';
import {formatRials, toPersianDigits} from '../../../utils/jalali';
import {TodayUrgentInbox} from './TodayUrgentInbox';
import {SpecialistReferralButton} from '../SpecialistReferralModal';
import {
  DashboardKpis,
  DashboardTab,
  TaxTypeSummary,
  UpcomingChainAlert,
} from './types';

interface OverviewTabProps {
  kpis: DashboardKpis;
  upcomingAlerts: UpcomingChainAlert[];
  setWorkflowCaseId: React.Dispatch<React.SetStateAction<string | null>>;
  setTimelineChainId: React.Dispatch<React.SetStateAction<string | null>>;
  onChangeTab: (tab: DashboardTab) => void;
  alertSettings: AlertSettings;
  getNextCaseActionLabel: (tc: TaxCase, derivedState: DerivedTaxCaseState | null) => string | null;
  expandedBreakdowns: Record<string, boolean>;
  toggleBreakdown: (caseId: string) => void;
  setReferralCaseId: React.Dispatch<React.SetStateAction<string | null>>;
  onSendDeadlineSms: (taxCase: TaxCase, daysRemaining: number) => void;
  cases: TaxCase[];
  business: Business;
  handleOpenNewCase: (presetTaxType?: TaxType) => void;
  renderYearFilterControls: () => React.JSX.Element;
  taxTypeSummaries: TaxTypeSummary[];
  handleDrillDownTaxType: (taxType: TaxType, activeCount: number, archivedCount: number) => void;
  getTaxTypeIcon: (type: TaxType) => React.JSX.Element;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  kpis,
  upcomingAlerts,
  setWorkflowCaseId,
  setTimelineChainId,
  onChangeTab,
  alertSettings,
  getNextCaseActionLabel,
  expandedBreakdowns,
  toggleBreakdown,
  setReferralCaseId,
  onSendDeadlineSms,
  cases,
  business,
  handleOpenNewCase,
  renderYearFilterControls,
  taxTypeSummaries,
  handleDrillDownTaxType,
  getTaxTypeIcon,
}) => (
  <div className="flex flex-col gap-4">
    {/* 4 Executive KPI Cards */}
    <section
      aria-label="شاخص‌های کلیدی مالیاتی"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
    >
      {/* KPI 1 */}
      <article className="h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">
            پرونده‌های جاری
          </h3>
          <ListTodo
            className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
            aria-hidden="true"
          />
        </div>
        <p className="text-[30px] leading-10 font-extrabold text-[var(--p-text)] tabular-nums">
          {toPersianDigits(kpis.activeCount)}
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
            از مجموع {toPersianDigits(kpis.totalChainsCount)} پرونده
          </span>
          {kpis.urgentCount > 0 && (
            <span className="rounded-lg bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] px-2 py-0.5 text-xs font-semibold tabular-nums whitespace-nowrap">
              {toPersianDigits(kpis.urgentCount)} مورد فوری
            </span>
          )}
        </div>
      </article>

      {/* KPI 2 */}
      <article className="h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">
            کل بدهی مالیاتی جاری
          </h3>
          <Wallet
            className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
            aria-hidden="true"
          />
        </div>
        <p className="text-lg font-extrabold leading-7 text-[var(--p-text)] tabular-nums truncate">
          {formatRials(kpis.totalLiabilityDebt)}
        </p>
        <p className="text-xs font-semibold text-[var(--p-text-muted)]">
          بر اساس آخرین مرحله هر پرونده
        </p>
      </article>

      {/* KPI 3 */}
      <article className="h-full rounded-2xl bg-[var(--p-surface-low)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">
            در حال اعتراض (۲۳۸ / هیأت)
          </h3>
          <Gavel
            className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
            aria-hidden="true"
          />
        </div>
        <p className="text-lg font-extrabold leading-7 text-[var(--p-primary-text)] tabular-nums truncate">
          {formatRials(kpis.disputeDebt)}
        </p>
        <p className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
          {toPersianDigits(kpis.disputeCount)} پرونده در جریان رسیدگی
        </p>
      </article>

      {/* KPI 4 */}
      <article
        className={`h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border p-4 flex flex-col justify-between gap-2 ${
          kpis.nearest
            ? 'border-[var(--p-warning)]'
            : 'border-[var(--p-border)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">
            نزدیک‌ترین سررسید اقدام
          </h3>
          <Clock
            className={`w-[18px] h-[18px] shrink-0 ${
              kpis.nearest
                ? 'text-[var(--p-warning)]'
                : 'text-[var(--p-primary-text)]'
            }`}
            aria-hidden="true"
          />
        </div>
        {kpis.nearest ? (
          <>
            <p className="text-lg font-extrabold leading-7 text-[var(--p-error)] tabular-nums truncate">
              {kpis.nearest.daysLeft < 0
                ? `${toPersianDigits(Math.abs(kpis.nearest.daysLeft))} روز تاخیر`
                : kpis.nearest.daysLeft === 0
                  ? 'امروز آخرین مهلت'
                  : `${toPersianDigits(kpis.nearest.daysLeft)} روز مانده`}
            </p>
            <p className="text-xs font-semibold text-[var(--p-text-muted)] truncate">
              {formatDocumentTitle(kpis.nearest.taxCase)} ·{' '}
              {kpis.nearest.taxCase.taxType}
              {kpis.nearest.taxCase.season
                ? ` (${kpis.nearest.taxCase.season})`
                : ''}
            </p>
          </>
        ) : (
          <>
            <p className="text-lg font-extrabold leading-7 text-[var(--p-primary-text)]">
              بدون سررسید فوری
            </p>
            <p className="text-xs font-semibold text-[var(--p-text-muted)]">
              همه مهلت‌ها در وضعیت عادی هستند
            </p>
          </>
        )}
      </article>
    </section>

    {/* Today Urgent Inbox - NEW */}
    <TodayUrgentInbox
      items={upcomingAlerts.map(({chain, taxCase, daysLeft}) => ({
        chain,
        taxCase,
        daysLeft,
      }))}
      onOpenWorkflow={(caseId) => setWorkflowCaseId(caseId)}
      onOpenTimeline={(chainId) => setTimelineChainId(chainId)}
      onShowAll={() => onChangeTab('cases')}
    />

    {/* Action-First Urgent Queue (Clean 2-Line Scannable Rows) */}
    {upcomingAlerts.length > 0 && (
      <section
        aria-label="کارتابل اقدام فوری"
        className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing
              className="w-5 h-5 text-[var(--p-warning)] shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-[15px] font-bold text-[var(--p-text)]">
              کارتابل اقدام فوری (
              {toPersianDigits(upcomingAlerts.length)} پرونده)
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onChangeTab('calendar')}
            className="text-xs font-semibold text-[var(--p-primary-text)] hover:underline whitespace-nowrap"
          >
            مشاهده تقویم و همه هشدارها ←
          </button>
        </div>

        <div className="divide-y divide-[var(--p-border)] border border-[var(--p-border)] rounded-xl overflow-hidden">
          {upcomingAlerts
            .slice(0, 4)
            .map(({chain, taxCase, daysLeft}) => {
              const isEvents = resolveCaseEngine(taxCase) === 'events';
              const alertEval = isEvents
                ? getCaseAlertEvaluation(taxCase, alertSettings.leadDays)
                : null;
              const displayDue = isEvents
                ? alertEval!.dueDate || taxCase.dueDate
                : taxCase.dueDate;
              const stageLabel =
                getNextCaseActionLabel(
                  taxCase,
                  chain.derivedState ?? null,
                ) ?? 'تعیین وضعیت';
              const isExpanded = Boolean(expandedBreakdowns[taxCase.id]);
              const netPrincipalDebt = Math.max(
                0,
                (taxCase.assessedTaxRials ?? 0) -
                  (taxCase.article105IncentiveRials ?? 0) -
                  (taxCase.paidTaxRials ?? 0),
              );
              const penaltiesTotal = taxCase.taxPenaltiesRials ?? 0;
              const hasBreakdown =
                (taxCase.assessedTaxRials ?? 0) > 0 ||
                penaltiesTotal > 0 ||
                Boolean(isEvents && alertEval?.deadlineNote);

              return (
                <div
                  key={taxCase.id}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--p-surface-card)]"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-bold text-[var(--p-text)]">
                        {formatDocumentTitle(taxCase)} ·{' '}
                        {taxCase.taxType}
                        {taxCase.season ? ` (${taxCase.season})` : ''} ·
                        سال{' '}
                        <span className="font-mono-num">
                          {toPersianDigits(taxCase.fiscalYear)}
                        </span>
                      </span>
                      <span
                        role="status"
                        className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums ${
                          daysLeft <= 0
                            ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                            : 'bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]'
                        }`}
                      >
                        {daysLeft < 0
                          ? `${toPersianDigits(Math.abs(daysLeft))} روز تاخیر`
                          : daysLeft === 0
                            ? 'امروز آخرین مهلت'
                            : `${toPersianDigits(daysLeft)} روز مانده`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--p-text-muted)] tabular-nums">
                      <span>
                        سررسید:{' '}
                        {displayDue ? toPersianDigits(displayDue) : '—'}
                      </span>
                      <span>
                        بدهی قابل پرداخت:{' '}
                        <strong className="text-[var(--p-text)] font-bold">
                          {formatRials(chain.currentDebtRials)}
                        </strong>
                      </span>
                      {hasBreakdown && (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleBreakdown(taxCase.id)}
                          className="text-[var(--p-primary-text)] font-semibold hover:underline"
                        >
                          {isExpanded
                            ? 'بستن جزئیات'
                            : 'جزئیات اصل و جرایم'}
                        </button>
                      )}
                    </div>

                    {isExpanded && (
                      <div className="pt-1 text-xs text-[var(--p-text-muted)] tabular-nums space-y-0.5">
                        <p>
                          اصل مالیات:{' '}
                          {formatRials(taxCase.assessedTaxRials ?? 0)} ·
                          اصل بدهی مالیاتی:{' '}
                          {formatRials(netPrincipalDebt)} · جمع کل
                          جرایم: {formatRials(penaltiesTotal)} · جمع کل
                          بدهی اصل و جرایم:{' '}
                          {formatRials(netPrincipalDebt + penaltiesTotal)}
                        </p>
                        {isEvents && alertEval?.deadlineNote && (
                          <p className="text-[var(--p-warning)] font-medium">
                            {alertEval.deadlineNote}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canOpenWorkflow(taxCase) && (
                      <button
                        type="button"
                        onClick={() => setWorkflowCaseId(taxCase.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3.5 py-2 min-h-[36px] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <FilePenLine
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{stageLabel}</span>
                      </button>
                    )}
                    <SpecialistReferralButton
                      compact
                      count={taxCase.specialistReferrals?.length ?? 0}
                      onClick={() => setReferralCaseId(taxCase.id)}
                    />
                    <button
                      type="button"
                      aria-label="مشاهده خط زمانی"
                      title="مشاهده خط زمانی"
                      onClick={() => setTimelineChainId(chain.id)}
                      className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] w-9 h-9 hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors"
                    >
                      <History className="w-[18px] h-[18px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="ارسال پیامک یادآور"
                      title="ارسال پیامک یادآور"
                      onClick={() =>
                        onSendDeadlineSms(taxCase, daysLeft)
                      }
                      className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] w-9 h-9 hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors"
                    >
                      <MessageSquare
                        className="w-[18px] h-[18px]"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </section>
    )}

    {/* Tax Types Summary Section OR Empty State */}
    {cases.length === 0 ? (
      <div className="rounded-2xl bg-[var(--p-surface-card)] border border-dashed border-[var(--p-border)] py-14 px-6 text-center">
        <FolderPlus className="w-12 h-12 mx-auto text-[var(--p-text-muted)] opacity-60" />
        <h2 className="mt-4 text-lg font-bold text-[var(--p-text)]">
          داشبورد مالیاتی این کسب‌وکار خالی است
        </h2>
        <p className="mt-2 text-sm text-[var(--p-text-muted)] max-w-md mx-auto leading-relaxed">
          اولین پرونده یا برگ مالیاتی ({business.name}) را ثبت کنید تا
          وضعیت بدهی، مهلت‌ها و کارپوشه‌های مالیاتی به‌صورت خودکار
          نمایش داده شوند.
        </p>
        <button
          type="button"
          onClick={() => handleOpenNewCase()}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-5 py-3 text-sm font-bold min-h-[44px] transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت اولین پرونده مالیاتی</span>
        </button>
      </div>
    ) : (
      <section
        aria-label="خلاصه وضعیت به تفکیک نوع مالیات"
        className="flex flex-col gap-4"
      >
        <div className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-bold text-[var(--p-text)]">
              خلاصه وضعیت به تفکیک نوع مالیات
            </h2>
            <p className="text-xs text-[var(--p-text-muted)] mt-0.5">
              برای مشاهده لیست ردیف‌های هر بخش، روی کارت مربوطه کلیک کنید
            </p>
          </div>
          {renderYearFilterControls()}
        </div>

        {/* 6 Tax Type Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {taxTypeSummaries.map((item) => {
            const hasItems = item.totalCount > 0;
            const displayedAmount =
              item.totalDebt > 0
                ? formatRials(item.totalDebt)
                : item.refundTotal > 0
                  ? formatRials(item.refundTotal)
                  : '۰ ریال';

            return (
              <article
                key={item.taxType}
                role="button"
                tabIndex={0}
                onClick={() =>
                  handleDrillDownTaxType(
                    item.taxType,
                    item.activeCount,
                    item.archivedCount,
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleDrillDownTaxType(
                      item.taxType,
                      item.activeCount,
                      item.archivedCount,
                    );
                  }
                }}
                className="h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-4 hover:border-[var(--p-primary)] transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl bg-[var(--p-surface-low)] flex items-center justify-center shrink-0 ${
                        hasItems
                          ? 'text-[var(--p-primary-text)]'
                          : 'text-[var(--p-text-muted)]'
                      }`}
                    >
                      {getTaxTypeIcon(item.taxType)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold leading-6 text-[var(--p-text)] truncate">
                        {item.taxType}
                      </h3>
                      <p className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
                        {hasItems ? (
                          <>
                            {toPersianDigits(item.activeCount)} جاری ·{' '}
                            {toPersianDigits(item.archivedCount)}{' '}
                            قطعی/بایگانی
                            {item.urgentCount > 0 && (
                              <>
                                {' · '}
                                <span className="text-[var(--p-warning)] font-bold">
                                  {toPersianDigits(item.urgentCount)}{' '}
                                  فوری
                                </span>
                              </>
                            )}
                          </>
                        ) : (
                          'بدون پرونده ثبت‌شده'
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenNewCase(item.taxType);
                    }}
                    className="rounded-lg border border-[var(--p-border)] px-2.5 py-1 text-xs font-semibold text-[var(--p-primary-text)] hover:bg-[var(--p-surface-low)] transition-colors shrink-0 whitespace-nowrap"
                  >
                    + ثبت
                  </button>
                </div>

                <div className="pt-3 border-t border-[var(--p-border)] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--p-text-muted)]">
                      {item.taxType === 'مالیات بر ارزش افزوده' &&
                      item.refundTotal > 0 &&
                      item.totalDebt === 0
                        ? 'جمع مطالبات استرداد'
                        : 'جمع بدهی فعلی'}
                    </span>
                    <span
                      className={`text-[13px] font-bold tabular-nums truncate block ${
                        hasItems
                          ? 'text-[var(--p-text)]'
                          : 'text-[var(--p-text-muted)]'
                      }`}
                    >
                      {displayedAmount}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[var(--p-primary-text)] whitespace-nowrap shrink-0">
                    {hasItems ? 'مشاهده داده‌ها ←' : 'شروع ثبت ←'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    )}
  </div>
);
