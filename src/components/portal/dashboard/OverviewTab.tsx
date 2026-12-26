import React, {useMemo} from 'react';
import {
  BellRing,
  CheckCircle2,
  FilePenLine,
  FolderPlus,
  Gavel,
  History,
  Landmark,
  ListTodo,
  MessageSquare,
  Plus,
  Wallet,
  Clock,
} from 'lucide-react';
import {AlertSettings, Business, TaxCase, TaxType} from '../../../types/tax';
import {
  getStatutoryAudienceLabel,
  GlobalStatutoryDeadline,
} from '../../../types/statutory';
import {
  canOpenWorkflow,
  formatDocumentTitle,
  getCaseAlertEvaluation,
} from '../../../utils/caseChains';
import {
  DerivedTaxCaseState,
  resolveCaseEngine,
} from '../../../utils/caseLifecycle';
import {
  formatRials,
  JALALI_MONTH_NAMES,
  parseJalaliString,
  toPersianDigits,
} from '../../../utils/jalali';
import {getUpcomingReadOnlyStatutoryDeadlines} from '../../../utils/statutoryEngine';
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
  statutoryDeadlines?: GlobalStatutoryDeadline[];
}

const MAX_BUSINESS_ACTIONS = 5;
const MAX_STATUTORY_ACTIONS = 5;

function getCountdownText(daysLeft: number): string {
  if (daysLeft < 0) return `${toPersianDigits(Math.abs(daysLeft))} روز تأخیر`;
  if (daysLeft === 0) return 'امروز آخرین مهلت';
  return `${toPersianDigits(daysLeft)} روز مانده`;
}

function getCountdownTextClass(daysLeft: number): string {
  if (daysLeft <= 0) return 'text-[var(--p-error)]';
  if (daysLeft <= 7) return 'text-[var(--p-warning)]';
  return 'text-[var(--p-primary-text)]';
}

function getNearestDeadlineReason(
  taxCase: TaxCase,
  derivedState: DerivedTaxCaseState | null,
): {shortLabel: string; fullLabel: string} {
  const rawLabel = derivedState?.nextDeadline?.label?.trim() ?? '';
  const cleanedFullLabel = rawLabel.replace('یادآر', 'یادآور');
  const isPeriodicReminder =
    cleanedFullLabel.includes('یادآور پیگیری دوره‌ای');

  if (cleanedFullLabel && !isPeriodicReminder) {
    const compact = cleanedFullLabel.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    if (compact) {
      return {shortLabel: compact, fullLabel: cleanedFullLabel};
    }
  }

  let stageReason: string | null = null;
  switch (derivedState?.stageId) {
    case 'assessment_notified':
      stageReason = 'مهلت اعتراض به برگ';
      break;
    case 'art238_pending':
      stageReason = 'پیگیری رسیدگی ماده ۲۳۸';
      break;
    case 'awaiting_final_sheet':
      stageReason = 'پیگیری صدور برگ قطعی';
      break;
    case 'awaiting_amended_assessment':
      stageReason = 'پیگیری برگ تشخیص اصلاحی';
      break;
    case 'board_primary_waiting_invite':
      stageReason = 'پیگیری دعوت‌نامه هیأت بدوی';
      break;
    case 'board_primary_invited':
      stageReason = 'جلسه هیأت بدوی';
      break;
    case 'board_primary_verdict_issued':
      stageReason = 'مهلت اعتراض به رأی بدوی';
      break;
    case 'board_appeal_waiting_invite':
      stageReason = 'پیگیری دعوت‌نامه هیأت تجدیدنظر';
      break;
    case 'board_appeal_invited':
      stageReason = 'جلسه هیأت تجدیدنظر';
      break;
    case 'board_appeal_verdict_issued':
      stageReason = 'مهلت شکایت به شورای عالی';
      break;
    case 'board_parallel_waiting_invite':
      stageReason = 'پیگیری دعوت‌نامه هیأت هم‌عرض';
      break;
    case 'board_parallel_invited':
      stageReason = 'جلسه هیأت هم‌عرض';
      break;
    case 'board_parallel_verdict_issued':
      stageReason = 'مهلت اعتراض به رأی هم‌عرض';
      break;
    case 'board_parallel_divan_confirmed':
      stageReason = 'مهلت شکایت به دیوان عدالت';
      break;
    case 'final_sheet_issued':
      stageReason = 'مهلت شکایت از برگ قطعی';
      break;
    case 'supreme_council_pending':
      stageReason = 'پیگیری رأی شورای عالی';
      break;
    case 'divan_pending':
    case 'divan_recomplaint_pending':
    case 'divan_official_expert_pending':
      stageReason = 'پیگیری رأی دیوان عدالت';
      break;
    case 'art251_pending':
      stageReason = 'پیگیری هیأت ۲۵۱ مکرر';
      break;
    case 'executive_order_active':
    case 'executive_216_pending':
      stageReason = 'اقدام اجرایی / ماده ۲۱۶';
      break;
    default:
      break;
  }

  if (stageReason) {
    return {
      shortLabel: stageReason,
      fullLabel: cleanedFullLabel
        ? `${stageReason} — ${cleanedFullLabel}`
        : stageReason,
    };
  }

  const fallback = `سررسید ${formatDocumentTitle(taxCase)}`;
  return {shortLabel: fallback, fullLabel: cleanedFullLabel || fallback};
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
  statutoryDeadlines = [],
}) => {
  const sortedBusinessActions = useMemo(
    () => [...upcomingAlerts].sort((a, b) => a.daysLeft - b.daysLeft),
    [upcomingAlerts],
  );
  const visibleBusinessActions = sortedBusinessActions.slice(
    0,
    MAX_BUSINESS_ACTIONS,
  );

  const upcomingStatutoryItems = useMemo(
    () =>
      getUpcomingReadOnlyStatutoryDeadlines({
        deadlines: statutoryDeadlines,
        entityType: business.entityType,
        limit: MAX_STATUTORY_ACTIONS,
      }),
    [statutoryDeadlines, business.entityType],
  );

  const nearestInfo = useMemo(() => {
    const nearest = kpis.nearest;
    if (!nearest) return null;
    const evaluation = getCaseAlertEvaluation(
      nearest.taxCase,
      alertSettings.leadDays,
    );
    const derivedState =
      evaluation.derivedState ?? nearest.chain.derivedState ?? null;
    const {shortLabel, fullLabel} = getNearestDeadlineReason(
      nearest.taxCase,
      derivedState,
    );
    const dueDate = evaluation.dueDate || nearest.taxCase.dueDate || '';
    const actionLabel =
      getNextCaseActionLabel(nearest.taxCase, derivedState) ?? 'تعیین تکلیف';
    return {
      ...nearest,
      reason: shortLabel,
      fullReason: fullLabel,
      dueDate,
      actionLabel,
      canAct: canOpenWorkflow(nearest.taxCase),
    };
  }, [kpis.nearest, alertSettings.leadDays, getNextCaseActionLabel]);

  return (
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
          nearestInfo
            ? nearestInfo.daysLeft <= 0
              ? 'border-[var(--p-error)]'
              : 'border-[var(--p-warning)]'
            : 'border-[var(--p-border)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs text-[var(--p-text-muted)]">
            نزدیک‌ترین سررسید اقدام
          </h3>
          <Clock
            className={`w-[18px] h-[18px] shrink-0 ${
              nearestInfo
                ? nearestInfo.daysLeft <= 0
                  ? 'text-[var(--p-error)]'
                  : 'text-[var(--p-warning)]'
                : 'text-[var(--p-primary-text)]'
            }`}
            aria-hidden="true"
          />
        </div>
        {nearestInfo ? (
          <>
            <div className="min-w-0 flex flex-col gap-0.5">
              <p
                className={`text-lg font-extrabold leading-6 tabular-nums truncate ${getCountdownTextClass(nearestInfo.daysLeft)}`}
              >
                {getCountdownText(nearestInfo.daysLeft)}
              </p>
              <p
                className="text-xs font-bold text-[var(--p-text)] leading-5 truncate"
                title={`${nearestInfo.fullReason}${nearestInfo.dueDate ? ` · سررسید: ${toPersianDigits(nearestInfo.dueDate)}` : ''}`}
              >
                {nearestInfo.daysLeft > 0
                  ? `تا ${nearestInfo.reason}`
                  : nearestInfo.reason}
                {nearestInfo.dueDate && (
                  <span className="font-mono-num text-[var(--p-text-muted)] font-semibold tabular-nums">
                    {' '}
                    · {toPersianDigits(nearestInfo.dueDate)}
                  </span>
                )}
              </p>
              <p className="text-[11px] font-medium text-[var(--p-text-muted)] truncate tabular-nums">
                {formatDocumentTitle(nearestInfo.taxCase)} ·{' '}
                {nearestInfo.taxCase.taxType}
                {nearestInfo.taxCase.season
                  ? ` (${nearestInfo.taxCase.season})`
                  : ''}{' '}
                · {toPersianDigits(nearestInfo.taxCase.fiscalYear)}
              </p>
            </div>
            {nearestInfo.canAct ? (
              <button
                type="button"
                onClick={() => setWorkflowCaseId(nearestInfo.taxCase.id)}
                className="mt-0.5 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3 py-1.5 min-h-[34px] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <FilePenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{nearestInfo.actionLabel}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTimelineChainId(nearestInfo.chain.id)}
                className="mt-0.5 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:border-[var(--p-primary)] text-[var(--p-primary-text)] px-3 py-1.5 min-h-[34px] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">مشاهده پرونده</span>
              </button>
            )}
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

    {/* Side-by-Side Split: Business Upcoming Actions (Right / 7 cols) + Global Statutory Deadlines (Left / 5 cols) */}
    <section
      aria-label="اقدامات پیش روی کسب‌وکار و سررسیدهای عمومی قانونی"
      className="no-print grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
    >
      {/* RIGHT BOX (first in RTL): Business Upcoming Actions */}
      <article className="lg:col-span-7 min-w-0 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--p-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing
              className="w-[18px] h-[18px] text-[var(--p-warning)] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold text-[var(--p-text)] truncate">
                اقدامات پیش روی کسب‌وکار
                {sortedBusinessActions.length > 0 && (
                  <span className="font-semibold text-[var(--p-text-muted)] text-xs mr-1.5 tabular-nums">
                    · {toPersianDigits(sortedBusinessActions.length)} مورد
                  </span>
                )}
              </h2>
              <p className="text-xs text-[var(--p-text-muted)] truncate">
                اولویت‌بندی‌شده از نزدیک‌ترین مهلت و تأخیرها
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {sortedBusinessActions.length > MAX_BUSINESS_ACTIONS && (
              <button
                type="button"
                onClick={() => onChangeTab('cases')}
                className="text-xs font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:underline whitespace-nowrap shrink-0 transition-colors"
              >
                همه پرونده‌ها
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeTab('calendar')}
              className="text-xs font-semibold text-[var(--p-primary-text)] hover:underline whitespace-nowrap shrink-0 transition-colors"
            >
              تقویم ←
            </button>
          </div>
        </div>

        {visibleBusinessActions.length === 0 ? (
          <div className="flex-1 px-6 py-10 flex flex-col items-center justify-center text-center gap-2">
            <CheckCircle2
              className="w-9 h-9 text-[var(--p-tertiary)] opacity-80"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-[var(--p-text)]">
              اقدام فوری برای این کسب‌وکار در صف نیست
            </p>
            <p className="text-xs text-[var(--p-text-muted)] max-w-sm leading-5">
              تمام پرونده‌های فعال در وضعیت عادی هستند یا هنوز پرونده‌ای نزدیک موعد ثبت نشده است.
            </p>
            <button
              type="button"
              onClick={() =>
                cases.length === 0 ? handleOpenNewCase() : onChangeTab('cases')
              }
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:border-[var(--p-primary)] px-4 py-2 text-xs font-semibold text-[var(--p-primary-text)] transition-colors whitespace-nowrap"
            >
              {cases.length === 0 ? (
                <>
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>ثبت اولین پرونده</span>
                </>
              ) : (
                <span>مشاهده فهرست پرونده‌ها</span>
              )}
            </button>
          </div>
        ) : (
          <div className="flex-1 divide-y divide-[var(--p-border)]">
            {visibleBusinessActions.map(({chain, taxCase, daysLeft}) => {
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
                ) ?? 'اقدام / ثبت رویداد';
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
                  className="px-5 py-3.5 hover:bg-[var(--p-surface-low)]/50 transition-colors flex flex-col gap-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-[13px] font-bold text-[var(--p-text)] leading-5">
                          {formatDocumentTitle(taxCase)} · {taxCase.taxType}
                          {taxCase.season ? ` (${taxCase.season})` : ''} · سال{' '}
                          <span className="font-mono-num">
                            {toPersianDigits(taxCase.fiscalYear)}
                          </span>
                        </span>
                        <span
                          role="status"
                          className={`text-xs font-bold tabular-nums whitespace-nowrap ${getCountdownTextClass(daysLeft)}`}
                        >
                          · {getCountdownText(daysLeft)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--p-text-muted)] tabular-nums">
                        <span>
                          سررسید:{' '}
                          {displayDue ? toPersianDigits(displayDue) : '—'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          بدهی:{' '}
                          <strong className="text-[var(--p-text)] font-bold">
                            {formatRials(chain.currentDebtRials)}
                          </strong>
                        </span>
                        {hasBreakdown && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => toggleBreakdown(taxCase.id)}
                              className="text-[var(--p-primary-text)] font-semibold hover:underline whitespace-nowrap"
                            >
                              {isExpanded
                                ? 'بستن جزئیات'
                                : 'جزئیات اصل و جرایم'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canOpenWorkflow(taxCase) && (
                        <button
                          type="button"
                          onClick={() => setWorkflowCaseId(taxCase.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3.5 py-2 min-h-[36px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        >
                          <FilePenLine
                            className="w-3.5 h-3.5 shrink-0"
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
                        className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] w-9 h-9 hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors shrink-0"
                      >
                        <History
                          className="w-[17px] h-[17px]"
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        aria-label="ارسال پیامک یادآور"
                        title="ارسال پیامک یادآور"
                        onClick={() => onSendDeadlineSms(taxCase, daysLeft)}
                        className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] w-9 h-9 hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors shrink-0"
                      >
                        <MessageSquare
                          className="w-[17px] h-[17px]"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="rounded-lg bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text-muted)] tabular-nums space-y-0.5">
                      <p>
                        اصل مالیات: {formatRials(taxCase.assessedTaxRials ?? 0)}{' '}
                        · اصل بدهی: {formatRials(netPrincipalDebt)} · جرایم:{' '}
                        {formatRials(penaltiesTotal)} · جمع کل:{' '}
                        <strong className="text-[var(--p-text)] font-bold">
                          {formatRials(netPrincipalDebt + penaltiesTotal)}
                        </strong>
                      </p>
                      {isEvents && alertEval?.deadlineNote && (
                        <p className="text-[var(--p-warning)] font-medium">
                          {alertEval.deadlineNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {sortedBusinessActions.length > 0 && (
          <div className="mt-auto px-5 py-2.5 border-t border-[var(--p-border)] bg-[var(--p-surface-low)]/30 flex items-center justify-between text-[11px] text-[var(--p-text-muted)] tabular-nums">
            <span>
              نمایش {toPersianDigits(visibleBusinessActions.length)} از{' '}
              {toPersianDigits(sortedBusinessActions.length)} مورد نیازمند اقدام
            </span>
            <span>همگام با آخرین مرحله هر پرونده</span>
          </div>
        )}
      </article>

      {/* LEFT BOX (second in RTL): Top 5 Read-Only Global Statutory Deadlines */}
      <article className="lg:col-span-5 min-w-0 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)]/45 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Landmark
              className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold text-[var(--p-text)] truncate">
                اقدامات عمومی قانونی
              </h2>
              <p className="text-xs text-[var(--p-text-muted)] truncate">
                نزدیک‌ترین ۵ سررسید پیش رو · مرجع خواندنی
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChangeTab('calendar')}
            className="text-xs font-semibold text-[var(--p-primary-text)] hover:underline whitespace-nowrap shrink-0 transition-colors"
          >
            تقویم قانونی ←
          </button>
        </div>

        {upcomingStatutoryItems.length === 0 ? (
          <div className="flex-1 px-6 py-10 flex flex-col items-center justify-center text-center gap-2">
            <Landmark
              className="w-9 h-9 text-[var(--p-text-muted)] opacity-50"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-[var(--p-text)]">
              سررسید عمومی پیش رویی ثبت نشده است
            </p>
            <p className="text-xs text-[var(--p-text-muted)] max-w-xs leading-5">
              تکالیف عمومی منطبق با اشخاص {business.entityType} پس از ثبت در بخش ادمین سررسیدها به‌صورت خودکار اینجا نمایش داده می‌شوند.
            </p>
          </div>
        ) : (
          <div className="flex-1 divide-y divide-[var(--p-border)]">
            {upcomingStatutoryItems.map(({deadline, daysLeft}) => {
              const parsed = parseJalaliString(deadline.currentDueDate);
              const monthName = parsed
                ? JALALI_MONTH_NAMES[parsed.jm - 1]
                : '';

              return (
                <div
                  key={deadline.id}
                  className="px-5 py-3.5 flex items-start gap-3.5 hover:bg-[var(--p-surface-low)]/40 transition-colors"
                >
                  <div
                    className="w-14 shrink-0 rounded-xl bg-[var(--p-surface-low)] py-2 px-1 text-center"
                    aria-label={`تاریخ سررسید ${toPersianDigits(deadline.currentDueDate)}`}
                  >
                    <span className="block text-base font-extrabold leading-5 text-[var(--p-text)] font-mono-num tabular-nums">
                      {parsed ? toPersianDigits(parsed.jd) : '—'}
                    </span>
                    <span className="block text-[11px] font-semibold text-[var(--p-text-muted)] leading-4 mt-0.5 truncate">
                      {monthName || '—'}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[13px] font-bold text-[var(--p-text)] leading-5 line-clamp-2">
                      {deadline.title}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--p-text-muted)] tabular-nums">
                      <span>{deadline.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{getStatutoryAudienceLabel(deadline.audience)}</span>
                      {deadline.circularRef && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[180px]">
                            {deadline.circularRef}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold tabular-nums">
                      <span className={getCountdownTextClass(daysLeft)}>
                        {getCountdownText(daysLeft)}
                      </span>
                      <span className="text-[var(--p-text-muted)]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[var(--p-text-muted)] font-mono-num">
                        {toPersianDigits(deadline.currentDueDate)}
                      </span>
                      {deadline.priority === 'critical' && (
                        <>
                          <span className="text-[var(--p-text-muted)]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[var(--p-error)]">
                            اولویت بحرانی
                          </span>
                        </>
                      )}
                      {deadline.revisionNumber > 1 &&
                        deadline.originalDueDate !== deadline.currentDueDate && (
                          <>
                            <span className="text-[var(--p-text-muted)]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[var(--p-warning-text)]">
                              تمدیدشده از {toPersianDigits(deadline.originalDueDate)}
                            </span>
                          </>
                        )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-auto px-5 py-2.5 border-t border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)]/30 flex items-center justify-between text-[11px] text-[var(--p-text-muted)] tabular-nums">
          <span>منبع: ادمین سررسیدهای قانونی</span>
          <span>
            {toPersianDigits(upcomingStatutoryItems.length)} از حداکثر ۵ مورد
          </span>
        </div>
      </article>
    </section>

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
};
