import React from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  Edit3,
  FileSpreadsheet,
  FileText,
  FileWarning,
  History,
  ListOrdered,
  Loader2,
  MoreVertical,
  Percent,
  Scale,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  AlertSettings,
  Business,
  CaseEventType,
  TaxCase,
} from '../../../types/tax';
import {
  canOpenWorkflow,
  formatDocumentTitle,
  getEffectiveWorkflowStage,
  getWorkflowBadgeInfo,
  TaxCaseChain,
} from '../../../utils/caseChains';
import {
  DerivedTaxCaseState,
  deriveTaxCaseState,
  resolveCaseEngine,
} from '../../../utils/caseLifecycle';
import {
  daysUntilJalaliDate,
  formatRials,
  toPersianDigits,
} from '../../../utils/jalali';
import {exportCasesToExcelCsv} from '../../../utils/storage';
import {exportCasesSummaryPdf} from '../../../utils/caseExports';
import {getCasePaymentSummary} from '../../../utils/casePayments';
import {DashboardTab, FinancialSeed} from './types';

interface ChainsTableProps {
  items: TaxCaseChain[];
  exportingListPdf: boolean;
  setExportingListPdf: React.Dispatch<React.SetStateAction<boolean>>;
  business: Business;
  exportingListExcel: boolean;
  setExportingListExcel: React.Dispatch<React.SetStateAction<boolean>>;
  getNextCaseActionLabel: (tc: TaxCase, derivedState: DerivedTaxCaseState | null) => string | null;
  openRowMenuId: string | null;
  setOpenRowMenuId: React.Dispatch<React.SetStateAction<string | null>>;
  setPreselectedEventType: React.Dispatch<React.SetStateAction<CaseEventType | undefined>>;
  setWorkflowStepCursor: React.Dispatch<React.SetStateAction<number | undefined>>;
  setWorkflowInsertBeforeEventId: React.Dispatch<React.SetStateAction<string | undefined>>;
  setWorkflowCaseId: React.Dispatch<React.SetStateAction<string | null>>;
  setTimelineChainId: React.Dispatch<React.SetStateAction<string | null>>;
  alertSettings: AlertSettings;
  setReferralCaseId: React.Dispatch<React.SetStateAction<string | null>>;
  setPaymentsCaseId: React.Dispatch<React.SetStateAction<string | null>>;
  setFinancialSeed: React.Dispatch<React.SetStateAction<FinancialSeed | null>>;
  onChangeTab: (tab: DashboardTab) => void;
  setHistoryCaseId: React.Dispatch<React.SetStateAction<string | null>>;
  handleOpenEditCase: (item: TaxCase, editImmediately?: boolean) => void;
  setDeleteConfirmChain: React.Dispatch<React.SetStateAction<TaxCaseChain | null>>;
}

export const ChainsTable: React.FC<ChainsTableProps> = ({
  items,
  exportingListPdf,
  setExportingListPdf,
  business,
  exportingListExcel,
  setExportingListExcel,
  getNextCaseActionLabel,
  openRowMenuId,
  setOpenRowMenuId,
  setPreselectedEventType,
  setWorkflowStepCursor,
  setWorkflowInsertBeforeEventId,
  setWorkflowCaseId,
  setTimelineChainId,
  alertSettings,
  setReferralCaseId,
  setPaymentsCaseId,
  setFinancialSeed,
  onChangeTab,
  setHistoryCaseId,
  handleOpenEditCase,
  setDeleteConfirmChain,
}) => (
  <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-visible">
    <div className="overflow-x-auto lg:overflow-visible">
      <table className="w-full min-w-[780px] lg:min-w-0 table-auto text-right border-collapse">
        <thead>
          <tr className="bg-[var(--p-surface-low)] border-b border-[var(--p-border)]">
            <th className="px-4 py-3.5 text-xs font-semibold text-[var(--p-text-muted)] whitespace-nowrap rounded-tr-2xl">
              پرونده و دوره
            </th>
            <th className="px-4 py-3.5 text-xs font-semibold text-[var(--p-text-muted)] whitespace-nowrap">
              وضعیت و مستند
            </th>
            <th className="px-4 py-3.5 text-xs font-semibold text-[var(--p-text-muted)] whitespace-nowrap">
              مهلت اقدام
            </th>
            <th className="px-4 py-3.5 text-xs font-semibold text-[var(--p-text-muted)] whitespace-nowrap">
              وضعیت بدهی
            </th>
            <th className="no-print relative px-4 py-3.5 text-xs font-semibold text-[var(--p-text-muted)] text-center whitespace-nowrap rounded-tl-2xl">
              <div className="relative flex items-center justify-center min-h-[28px] px-16">
                <span>اقدامات</span>
                <div className="absolute left-0 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={async () => {
                      if (exportingListPdf || items.length === 0) return;
                      setExportingListPdf(true);
                      try {
                        await exportCasesSummaryPdf({
                          business,
                          cases: items.map((ch) => ch.latestCase),
                          entityType: business.entityType,
                        });
                      } finally {
                        setExportingListPdf(false);
                      }
                    }}
                    disabled={exportingListPdf || items.length === 0}
                    title="دانلود PDF لیست پرونده‌ها"
                    aria-label="دانلود PDF لیست پرونده‌ها"
                    className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-error-bg)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--p-error-text)] transition-colors shrink-0"
                  >
                    {exportingListPdf ? (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (exportingListExcel || items.length === 0) return;
                      setExportingListExcel(true);
                      try {
                        exportCasesToExcelCsv(
                          business,
                          items.map((ch) => ch.latestCase),
                        );
                      } finally {
                        window.setTimeout(
                          () => setExportingListExcel(false),
                          400,
                        );
                      }
                    }}
                    disabled={exportingListExcel || items.length === 0}
                    title="دانلود اکسل لیست پرونده‌ها (.xlsx)"
                    aria-label="دانلود اکسل لیست پرونده‌ها"
                    className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-tertiary-bg)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--p-tertiary-text)] transition-colors shrink-0"
                  >
                    {exportingListExcel ? (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <FileSpreadsheet
                        className="w-3.5 h-3.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </div>
              </div>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--p-border)]">
          {items.map((chain) => {
            const latest = chain.latestCase;
            const isEvents = resolveCaseEngine(latest) === 'events';
            const derived = isEvents
              ? (chain.derivedState ?? deriveTaxCaseState(latest))
              : null;
            const effectiveDueDate = isEvents
              ? (derived!.nextDeadline.date ??
                  derived!.informationalDeadline?.date ??
                  '')
              : latest.dueDate;
            const statusInfo = getWorkflowBadgeInfo(latest);
            const finalIssued = isEvents
              ? (derived?.isFinalized ?? false)
              : latest.documentType === 'برگ قطعی' ||
                latest.documentType === 'برگ اجرایی' ||
                (latest.workflowStatus ?? '').includes('برگ قطعی');
            const effectiveDueDateForStatus = isEvents
              ? (derived?.nextDeadline.date ||
                  derived?.informationalDeadline?.date ||
                  '')
              : latest.dueDate || '';
            const daysLeftForStatus = effectiveDueDateForStatus
              ? daysUntilJalaliDate(effectiveDueDateForStatus)
              : null;
            const isOverdueForStatus =
              daysLeftForStatus !== null && daysLeftForStatus <= 0;
            const statusLabel = !finalIssued
              ? isEvents &&
                derived?.stageId === 'awaiting_amended_assessment'
                ? derived.statusLabel
                : isOverdueForStatus
                  ? 'ناقص'
                  : 'پرونده جاری'
              : statusInfo.label;
            const statusBadgeClass = !finalIssued
              ? isOverdueForStatus
                ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)] border-[var(--p-error)]/35'
                : 'bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] border-[var(--p-tertiary)]/35'
              : statusInfo.badgeClass;
            const nextActionLabel = getNextCaseActionLabel(latest, derived);
            const totalAttachments = chain.nodes.reduce(
              (sum, node) =>
                sum +
                (node.attachment ? 1 : 0) +
                (node.stageAttachments?.length ?? 0) +
                (node.events?.reduce(
                  (eSum, ev) => eSum + (ev.attachment ? 1 : 0),
                  0,
                ) ?? 0),
              0,
            );
            const paymentSummary = getCasePaymentSummary(
              latest,
              chain.currentDebtRials,
            );
            const lastEffectiveFiguresEvent =
              isEvents && derived
                ? [...derived.activeEvents]
                    .reverse()
                    .find(
                      (e) =>
                        Boolean(e.figures) ||
                        (e.type === 'final_sheet_issued' &&
                          e.finalAmountRials !== undefined),
                    )
                : undefined;
            const isDebtNetOfExistingPayments =
              lastEffectiveFiguresEvent?.type === 'final_sheet_issued';
            const effectiveRemainingDebtRials = (() => {
              const debt = Math.max(0, Number(chain.currentDebtRials) || 0);
              if (!isDebtNetOfExistingPayments || !lastEffectiveFiguresEvent) {
                return paymentSummary.remainingDebtRials;
              }
              const cutoff = lastEffectiveFiguresEvent.createdAt;
              const postFinalSheetPaid = (latest.payments ?? []).reduce(
                (sum, p) => {
                  if (p.status !== 'paid') return sum;
                  if (cutoff && p.createdAt && p.createdAt <= cutoff) {
                    return sum;
                  }
                  return sum + Math.max(0, Number(p.amountRials) || 0);
                },
                0,
              );
              return Math.max(0, debt - postFinalSheetPaid);
            })();
            const isDebtSettled =
              chain.currentDebtRials > 0 && effectiveRemainingDebtRials === 0;
            const isClosedOrSettled =
              isDebtSettled ||
              (isEvents && derived?.stageId === 'closed');
            const referralCount = latest.specialistReferrals?.length ?? 0;
            const isMenuOpen = openRowMenuId === chain.id;

            const isEligibleForExecMenu = Boolean(
              isEvents &&
                derived &&
                ((derived.stageId === 'final_sheet_issued' &&
                  !derived.hasFinalSheetAfterArt251Adjust) ||
                  derived.stageId === 'executive_order_active' ||
                  derived.stageId === 'executive_216_pending'),
            );
            const canShowIssueExecutiveOrder = Boolean(
              isEvents &&
                derived?.stageId === 'final_sheet_issued' &&
                !derived.hasFinalSheetAfterArt251Adjust,
            );
            const canShowForgiveness191 = Boolean(
              isEvents &&
                derived &&
                ((derived.stageId === 'final_sheet_issued' &&
                  !derived.hasFinalSheetAfterArt251Adjust) ||
                  derived.stageId === 'executive_order_active'),
            );

            const openExecutiveShortcut = (eventType: CaseEventType) => {
              setOpenRowMenuId(null);
              setPreselectedEventType(eventType);
              setWorkflowStepCursor(undefined);
              setWorkflowInsertBeforeEventId(undefined);
              setWorkflowCaseId(latest.id);
            };

            const secondaryMetaText = (() => {
              if (isEvents && derived) {
                const lastWithHearing = [...derived.activeEvents]
                  .reverse()
                  .find((e) => e.type === 'board_invite' && e.hearingDate);
                if (
                  derived.stageId.endsWith('_invited') &&
                  lastWithHearing?.hearingDate
                ) {
                  return `رسیدگی: ${toPersianDigits(lastWithHearing.hearingDate)}${
                    lastWithHearing.hearingTime
                      ? ` · ${toPersianDigits(lastWithHearing.hearingTime)}`
                      : ''
                  }${
                    lastWithHearing.hearingLocation
                      ? ` · ${lastWithHearing.hearingLocation}`
                      : ''
                  }`;
                }
                const lastExpert = [...derived.activeEvents]
                  .reverse()
                  .find(
                    (e) =>
                      (e.type === 'board_expert_order' ||
                        e.type === 'art238_expert_order' ||
                        e.type === 'divan_official_expert') &&
                      (e.expertName || e.documentNumber),
                  );
                if (lastExpert) {
                  return `کارشناس: ${
                    lastExpert.expertName ||
                    toPersianDigits(lastExpert.documentNumber || '')
                  }`;
                }
                const lastVerdict = [...derived.activeEvents]
                  .reverse()
                  .find(
                    (e) =>
                      (e.type === 'board_verdict' ||
                        e.type === 'supreme_verdict' ||
                        e.type === 'divan_verdict' ||
                        e.type === 'divan_final_verdict' ||
                        e.type === 'art251_verdict') &&
                      e.documentNumber,
                  );
                if (lastVerdict?.documentNumber) {
                  return `رأی: ${toPersianDigits(lastVerdict.documentNumber)}${
                    lastVerdict.eventDate
                      ? ` (${toPersianDigits(lastVerdict.eventDate)})`
                      : ''
                  }`;
                }
                const lastObj = [...derived.activeEvents]
                  .reverse()
                  .find((e) => e.type === 'objection_238');
                if (lastObj) {
                  return `اعتراض ۲۳۸: ${toPersianDigits(lastObj.eventDate)}`;
                }
                return chain.nodes.length > 1
                  ? `زنجیره ${toPersianDigits(chain.nodes.length)} برگی`
                  : 'پرونده جاری';
              }

              const stage = getEffectiveWorkflowStage(latest);
              if (
                (stage.endsWith('_invited') ||
                  stage.endsWith('_expert_reinvited')) &&
                latest.boardHearingDate
              ) {
                return `رسیدگی: ${toPersianDigits(latest.boardHearingDate)}${
                  latest.boardHearingTime
                    ? ` · ${toPersianDigits(latest.boardHearingTime)}`
                    : ''
                }${
                  latest.boardHearingLocation
                    ? ` · ${latest.boardHearingLocation}`
                    : ''
                }`;
              }
              if (
                (stage.endsWith('_expert_order') ||
                  stage === 'divan_direct_expert_order') &&
                latest.expertName
              ) {
                return `کارشناس: ${latest.expertName}`;
              }
              if (latest.boardVerdictNumber) {
                return `رأی: ${toPersianDigits(latest.boardVerdictNumber)}${
                  latest.boardVerdictDate
                    ? ` (${toPersianDigits(latest.boardVerdictDate)})`
                    : ''
                }`;
              }
              if (
                latest.article238ObjectionDate ||
                latest.boardObjectionDate
              ) {
                return latest.boardObjectionDate
                  ? `ثبت هیأت: ${toPersianDigits(latest.boardObjectionDate)}`
                  : `اعتراض ۲۳۸: ${toPersianDigits(latest.article238ObjectionDate!)}`;
              }
              return chain.nodes.length > 1
                ? `زنجیره ${toPersianDigits(chain.nodes.length)} برگی`
                : 'پرونده جاری';
            })();

            return (
              <tr
                key={chain.id}
                role="button"
                tabIndex={0}
                aria-label={`باز کردن خط زمانی ${formatDocumentTitle(latest)}`}
                onClick={() => setTimelineChainId(chain.id)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setTimelineChainId(chain.id);
                  }
                }}
                className="hover:bg-[var(--p-surface-low)]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-primary)] transition-colors cursor-pointer"
              >
                {/* Col 1: پرونده و دوره */}
                <td className="px-4 py-3.5 align-middle">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[14px] font-bold text-[var(--p-text)] whitespace-nowrap">
                      {latest.taxType}
                      {latest.season ? ` · ${latest.season}` : ''}
                      {' · '}
                      {toPersianDigits(latest.fiscalYear)}
                    </span>
                    <span className="text-xs font-mono-num text-[var(--p-text-muted)] tabular-nums whitespace-nowrap">
                      {latest.documentType}
                      {latest.documentNumber
                        ? ` · شماره ${toPersianDigits(latest.documentNumber)}`
                        : ''}
                      {totalAttachments > 0
                        ? ` · ${toPersianDigits(totalAttachments)} سند`
                        : ''}
                    </span>
                  </div>
                </td>

                {/* Col 2: وضعیت و مستند */}
                <td className="px-4 py-3.5 align-middle">
                  <div className="flex flex-col items-start gap-1">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-semibold leading-none ${statusBadgeClass}`}
                    >
                      {statusLabel}
                    </span>
                    <span className="text-xs text-[var(--p-text-muted)] font-mono-num">
                      {secondaryMetaText}
                    </span>
                  </div>
                </td>

                {/* Col 3: مهلت اقدام */}
                <td className="px-4 py-3.5 align-middle">
                  <div className="flex flex-col items-start gap-1">
                    <span className="text-xs font-mono-num text-[var(--p-text)] tabular-nums">
                      {effectiveDueDate ? toPersianDigits(effectiveDueDate) : '—'}
                    </span>
                    {isClosedOrSettled ? (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] text-[11px] font-semibold leading-none">
                        {isDebtSettled ? 'تسویه‌شده' : 'مختومه'}
                      </span>
                    ) : daysLeftForStatus !== null ? (
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums leading-none ${
                          daysLeftForStatus < 0
                            ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                            : daysLeftForStatus === 0
                              ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                              : daysLeftForStatus <= alertSettings.leadDays ||
                                  daysLeftForStatus <= 7
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                                : 'bg-[var(--p-surface-low)] text-[var(--p-text-muted)]'
                        }`}
                      >
                        {daysLeftForStatus < 0
                          ? `${toPersianDigits(Math.abs(daysLeftForStatus))} روز تأخیر`
                          : daysLeftForStatus === 0
                            ? 'امروز مهلت'
                            : `${toPersianDigits(daysLeftForStatus)} روز مانده`}
                      </span>
                    ) : null}
                  </div>
                </td>

                {/* Col 4: وضعیت بدهی */}
                <td className="px-4 py-3.5 align-middle">
                  <div className="flex flex-col whitespace-nowrap">
                    <span
                      className={`text-[15px] font-bold tabular-nums ${
                        isDebtSettled
                          ? 'text-[var(--p-tertiary-text)]'
                          : effectiveRemainingDebtRials > 0 &&
                              daysLeftForStatus !== null &&
                              daysLeftForStatus <= 7
                            ? 'text-[var(--p-error-text)]'
                            : 'text-[var(--p-text)]'
                      }`}
                    >
                      {formatRials(effectiveRemainingDebtRials)}
                    </span>
                    {isDebtSettled ? (
                      <span className="text-xs text-[var(--p-tertiary-text)]">
                        تسویه کامل
                      </span>
                    ) : chain.currentDebtRials <= 0 ? (
                      <span className="text-xs text-[var(--p-text-muted)]">
                        بدون بدهی
                      </span>
                    ) : null}
                  </div>
                </td>

                {/* Col 5: اقدامات */}
                <td
                  data-row-menu-cell
                  className="no-print px-4 py-3.5 align-middle text-left"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative inline-flex items-center justify-end gap-1.5">
                    {nextActionLabel && canOpenWorkflow(latest) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenRowMenuId(null);
                          setPreselectedEventType(undefined);
                          setWorkflowStepCursor(undefined);
                          setWorkflowInsertBeforeEventId(undefined);
                          setWorkflowCaseId(latest.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-2.5 h-8 text-xs font-bold whitespace-nowrap transition-colors"
                      >
                        <span>{nextActionLabel}</span>
                        <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setTimelineChainId(chain.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] px-2.5 h-8 text-xs font-semibold hover:bg-[var(--p-surface-low)] whitespace-nowrap transition-colors"
                      >
                        <span>جزئیات</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setOpenRowMenuId(null);
                        setReferralCaseId(latest.id);
                      }}
                      title={
                        referralCount > 0
                          ? 'اصلاح یا حذف ارجاع'
                          : 'ارجاع این پرونده به متخصص مالیاتی'
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 h-8 text-xs font-semibold whitespace-nowrap transition-colors ${
                        referralCount > 0
                          ? 'border-[#2bc720]/60 bg-[#49f23d]/15 text-[var(--p-text)] hover:bg-[#49f23d]/25'
                          : 'border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] hover:bg-[var(--p-surface-low)]'
                      }`}
                    >
                      {referralCount > 0 ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[#2bc720] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <UserCheck
                          className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {referralCount > 0 ? 'ارجاع شده' : 'ارجاع به متخصص'}
                      </span>
                      {referralCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#49f23d] text-[#0B1C30] text-[10px] font-bold tabular-nums leading-none">
                          {toPersianDigits(referralCount)}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenRowMenuId(null);
                        setTimelineChainId(chain.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 h-8 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] whitespace-nowrap transition-colors"
                    >
                      <History
                        className="w-3.5 h-3.5 text-[var(--p-text-muted)] shrink-0"
                        aria-hidden="true"
                      />
                      <span>روند پرونده</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenRowMenuId((prev) =>
                          prev === chain.id ? null : chain.id,
                        )
                      }
                      aria-label="سایر ابزارها"
                      aria-expanded={isMenuOpen}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors relative"
                    >
                      <MoreVertical className="w-4 h-4" aria-hidden="true" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute left-0 top-9 z-30 w-56 rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] shadow-lg py-1 text-right">

                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            setPaymentsCaseId(latest.id);
                          }}
                          className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                        >
                          <Wallet
                            className="w-4 h-4 text-[var(--p-tertiary-text)] shrink-0"
                            aria-hidden="true"
                          />
                          <span>پرداخت‌ها و اقساط</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            setFinancialSeed({
                              fiscalYear: latest.fiscalYear,
                              taxType: latest.taxType,
                              season: latest.season,
                              key: Date.now(),
                            });
                            onChangeTab('financial-status');
                          }}
                          className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                        >
                          <Scale
                            className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                            aria-hidden="true"
                          />
                          <span>وضعیت مالی پرونده</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            setHistoryCaseId(latest.id);
                          }}
                          className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                        >
                          <ListOrdered
                            className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                            aria-hidden="true"
                          />
                          <span>تاریخچه پرونده</span>
                        </button>

                        {isEligibleForExecMenu && (
                          <>
                            <div className="my-1 border-t border-[var(--p-border)]" />
                            {canShowIssueExecutiveOrder && (
                              <button
                                type="button"
                                onClick={() =>
                                  openExecutiveShortcut(
                                    'executive_order_issued',
                                  )
                                }
                                className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                              >
                                <FileWarning
                                  className="w-4 h-4 text-amber-600 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>صدور برگ اجرایی</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                openExecutiveShortcut('installment_agreement')
                              }
                              className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                            >
                              <CalendarClock
                                className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                                aria-hidden="true"
                              />
                              <span>تقسیط رسمی (ماده ۱۶۷)</span>
                            </button>
                            {canShowForgiveness191 && (
                              <button
                                type="button"
                                onClick={() =>
                                  openExecutiveShortcut(
                                    'penalty_forgiveness_191',
                                  )
                                }
                                className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                              >
                                <Percent
                                  className="w-4 h-4 text-[var(--p-tertiary-text)] shrink-0"
                                  aria-hidden="true"
                                />
                                <span>بخشودگی جرائم (ماده ۱۹۱)</span>
                              </button>
                            )}
                          </>
                        )}

                        <div className="my-1 border-t border-[var(--p-border)]" />
                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            handleOpenEditCase(latest, true);
                          }}
                          className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                        >
                          <Edit3
                            className="w-4 h-4 text-[var(--p-text-muted)] shrink-0"
                            aria-hidden="true"
                          />
                          <span>ویرایش</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            setDeleteConfirmChain(chain);
                          }}
                          className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] transition-colors"
                        >
                          <Trash2
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>حذف</span>
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    <div className="px-3.5 py-2 bg-[var(--p-surface-low)]/50 border-t border-[var(--p-border)] rounded-b-2xl text-xs text-[var(--p-text-muted)]">
      برای مشاهده خط زمانی و جزئیات کامل هر پرونده، روی ردیف کلیک کنید یا از منوی ⋮ استفاده نمایید.
    </div>
  </section>
);
