import React, {useMemo, useState} from 'react';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  Lock,
  Paperclip,
  Trash2,
  X,
} from 'lucide-react';
import {AttachmentMeta, CaseEventType, EntityType, TaxCase} from '../../types/tax';
import {
  canOpenWorkflow,
  formatDocumentTitle,
  getDueBadgeText,
  getEffectiveWorkflowStage,
  getWorkflowBadgeInfo,
  TaxCaseChain,
} from '../../utils/caseChains';
import {
  CaseEventUpdateResult,
  resolveCaseEngine,
} from '../../utils/caseLifecycle';
import {formatRials, toPersianDigits} from '../../utils/jalali';
import {
  exportCaseTimelineExcel,
  exportCaseTimelinePdf,
} from '../../utils/caseExports';
import {getTaxCaseDeletionGuard} from '../../utils/storage';
import {EventsCaseTimelineView} from './EventsCaseTimelineView';
import {
  DotTone,
  NextPendingDotNode,
  SerpentineDottedTimeline,
  TimelineDotNode,
  TimelineSectionHeader,
} from './SerpentineDottedTimeline';
import {SpecialistReferralButton} from './SpecialistReferralModal';

export type WorkflowOpenTarget =
  | CaseEventType
  | {
      preselectedEventType?: CaseEventType;
      initialStepCursor?: number;
      insertBeforeEventId?: string;
    };

interface TaxCaseTimelineModalProps {
  businessName: string;
  entityType?: EntityType;
  chain: TaxCaseChain;
  allCases: TaxCase[];
  leadDays: number;
  onClose: () => void;
  onOpenWorkflow: (taxCase: TaxCase, target?: WorkflowOpenTarget) => void;
  onEditCase: (taxCase: TaxCase) => void;
  onDeleteCase: (caseId: string) => void;
  onRequestDeleteChain?: (chain: TaxCaseChain) => void;
  onDeleteWorkflowEvent?: (taxCaseId: string, eventId: string) => void;
  onVoidLastEvent?: (taxCaseId: string, reason: string) => void;
  onDeleteCaseEventWithHierarchy?: (
    taxCaseId: string,
    eventId: string,
    reason: string,
    options?: { cascadeDependent?: boolean },
  ) => CaseEventUpdateResult;
  onPreviewAttachment: (attachment: AttachmentMeta) => void;
  onOpenSpecialistReferral?: (taxCase: TaxCase) => void;
}

function formatLegacyWorkflowDisplayLabel(label: string): string {
  switch (label) {
    case 'ابلاغ دعوت مجدد هیات بدوی (پس از قرار)':
      return 'جلسه استماع هیات حل اختلاف مالیاتی بدوی';
    case 'ابلاغ دعوت مجدد هیات تجدیدنظر (پس از قرار)':
      return 'جلسه استماع هیات حل اختلاف مالیاتی تجدیدنظر';
    case 'ابلاغ دعوت مجدد هیات همعرض (پس از قرار)':
      return 'جلسه استماع هیات همعرض حل اختلاف مالیاتی';
    case 'ابلاغ دعوت به هیات همعرض':
      return 'ابلاغ دعوت به هیات همعرض حل اختلاف مالیاتی';
    case 'قرار کارشناسی هیات همعرض':
      return 'قرار کارشناسی هیات همعرض حل اختلاف مالیاتی';
    case 'رای هیات همعرض - تایید عینی':
      return 'رای هیات همعرض حل اختلاف مالیاتی - تایید عینی';
    case 'رای هیات همعرض - تعدیل ارقام':
      return 'رای هیات همعرض حل اختلاف مالیاتی - تعدیل ارقام';
    default:
      return label;
  }
}

function getLegacyDotTone(node: TaxCase, index: number): DotTone {
  // برگ تشخیص / مطالبه پایه -> سبز
  if (index === 0) return 'green';
  if (
    node.workflowStage === 'closed_no_remand' ||
    node.workflowStage === 'art238_objected' ||
    node.workflowStage === 'board_primary_objected' ||
    node.workflowStage === 'board_appeal_objected' ||
    node.workflowStage === 'supreme_council_objected' ||
    node.workflowStage === 'board_parallel_objected' ||
    node.workflowStage === 'divan_objected' ||
    node.workflowStage === 'divan_direct_requested' ||
    node.workflowStage === 'art251_objected'
  ) {
    return 'red';
  }
  if (
    node.documentType === 'برگ قطعی' ||
    node.workflowStage === 'finalized'
  ) {
    return 'green';
  }
  if (
    node.boardVerdictNumber ||
    node.workflowStage === 'board_primary_verdict' ||
    node.workflowStage === 'board_parallel_verdict'
  ) {
    return 'blue';
  }
  if (
    node.expertOrderNumber ||
    node.boardInviteNumber ||
    node.workflowStage === 'art238_expert_order' ||
    node.workflowStage === 'board_primary_invited' ||
    node.workflowStage === 'board_primary_expert_order' ||
    node.workflowStage === 'board_primary_expert_reinvited' ||
    node.workflowStage === 'board_appeal_invited' ||
    node.workflowStage === 'board_appeal_expert_order' ||
    node.workflowStage === 'board_appeal_expert_reinvited' ||
    node.workflowStage === 'board_parallel_invited' ||
    node.workflowStage === 'board_parallel_expert_order' ||
    node.workflowStage === 'board_parallel_expert_reinvited' ||
    node.workflowStage === 'divan_direct_expert_order'
  ) {
    return 'yellow';
  }
  return 'red';
}

const LegacyCaseTimelineView: React.FC<TaxCaseTimelineModalProps> = ({
  businessName,
  chain,
  allCases,
  leadDays,
  onClose,
  onOpenWorkflow,
  onEditCase,
  onDeleteCase,
  onRequestDeleteChain,
  onDeleteWorkflowEvent,
  onPreviewAttachment,
  onOpenSpecialistReferral,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, onClose);
  const {latestCase, nodes} = chain;
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteEventKey, setConfirmDeleteEventKey] = useState<
    string | null
  >(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportCaseTimelinePdf({taxCase: latestCase, chain, businessName});
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    try {
      await exportCaseTimelineExcel({taxCase: latestCase, chain, businessName});
    } finally {
      setExportingExcel(false);
    }
  };

  const latestDue = getDueBadgeText(latestCase.dueDate, leadDays);
  const latestLegacyStage = getEffectiveWorkflowStage(latestCase);
  const hasVisitedArt251Legacy = Boolean(
    latestCase.workflowEvents?.some((e) => e.stageId === 'art251_objected'),
  );
  const canStartWorkflow =
    canOpenWorkflow(latestCase) &&
    !(latestLegacyStage === 'closed_no_remand' && hasVisitedArt251Legacy);

  const dotNodes = useMemo<TimelineDotNode[]>(
    () =>
      nodes.map((node, index) => {
        const statusInfo = getWorkflowBadgeInfo(node);
        const displayStatus = formatLegacyWorkflowDisplayLabel(statusInfo.label);
        const debtValue = node.taxDebtRials ?? node.amountRials;
        const summaryLines: string[] = [
          `وضعیت: ${displayStatus}`,
          `شماره: ${node.documentNumber ? toPersianDigits(node.documentNumber) : '—'} · مهلت: ${toPersianDigits(node.dueDate)}`,
        ];
        if (node.boardVerdictNumber) {
          summaryLines.push(
            `رأی هیأت: ${toPersianDigits(node.boardVerdictNumber)}`,
          );
        } else if (node.expertOrderNumber) {
          summaryLines.push(
            `قرار کارشناسی: ${toPersianDigits(node.expertOrderNumber)}`,
          );
        } else if (node.workflowEvents && node.workflowEvents.length > 0) {
          summaryLines.push(
            `${toPersianDigits(node.workflowEvents.length)} رویداد ثبت‌شده`,
          );
        }

        return {
          id: node.id,
          stepNumber: index + 1,
          title: formatDocumentTitle(node),
          shortDate: node.notificationDate || node.issueDate,
          tone: getLegacyDotTone(node, index),
          isLatest: index === nodes.length - 1,
          summaryLines,
          summaryAmount: `بدهی / مبلغ: ${formatRials(debtValue)}`,
          onOpenForm: () => onEditCase(node),
        };
      }),
    [nodes, onEditCase],
  );

  const nextActionDot = useMemo<NextPendingDotNode | null>(() => {
    if (!canStartWorkflow) return null;
    return {
      label: 'اقدام مرحله بعد',
      summary: 'ثبت وضعیت جدید یا ارجاع پرونده به مرحلهٔ بعدی',
      onClick: () => {
        onClose();
        onOpenWorkflow(latestCase);
      },
    };
  }, [canStartWorkflow, onClose, onOpenWorkflow, latestCase]);

  const selectedIndex = useMemo(
    () => nodes.findIndex((n) => n.id === selectedNodeId),
    [nodes, selectedNodeId],
  );
  const selectedNode = selectedIndex >= 0 ? nodes[selectedIndex] : null;

  const selectNodeAndReset = (id: string | null) => {
    setSelectedNodeId(id);
    setConfirmDeleteId(null);
    setConfirmDeleteEventKey(null);
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 w-screen h-dvh bg-[var(--p-bg)] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="خط زمانی و جزئیات پرونده مالیاتی"
    >
      {/* Top Bar */}
      <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--p-primary)] flex items-center justify-center shrink-0">
            <History className="w-4 h-4 text-[var(--p-on-primary)]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--p-text-muted)] truncate">
              <span className="truncate">{businessName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[var(--p-primary-text)]">
                سال مالی {toPersianDigits(latestCase.fiscalYear)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {latestCase.taxType}
                {latestCase.season ? ` (فصل ${latestCase.season})` : ''}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
              خط زمانی و سوابق پرونده ({toPersianDigits(nodes.length)} مرحله)
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            title="دانلود PDF روند پرونده"
            aria-label="دانلود PDF روند پرونده"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-error-bg)] disabled:opacity-60 disabled:cursor-wait text-[var(--p-error-text)] transition-colors"
          >
            {exportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exportingExcel}
            title="دانلود اکسل روند پرونده (.xlsx)"
            aria-label="دانلود اکسل روند پرونده"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-tertiary-bg)] disabled:opacity-60 disabled:cursor-wait text-[var(--p-tertiary-text)] transition-colors"
          >
            {exportingExcel ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          {onOpenSpecialistReferral && (
            <SpecialistReferralButton
              count={latestCase.specialistReferrals?.length ?? 0}
              onClick={() => onOpenSpecialistReferral(latestCase)}
            />
          )}
          {onRequestDeleteChain && (
            <button
              type="button"
              onClick={() => onRequestDeleteChain(chain)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-error)]/40 bg-[var(--p-error-bg)] px-3 py-2 text-xs font-semibold text-[var(--p-error-text)] hover:opacity-90 transition-opacity whitespace-nowrap min-h-[38px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">حذف کل پرونده</span>
            </button>
          )}
          {canStartWorkflow && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWorkflow(latestCase);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap min-h-[38px] shadow-sm"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>تعیین وضعیت / اقدام مرحله بعد</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] min-h-[38px] transition-colors"
          >
            <X className="w-4 h-4" />
            <span>بستن</span>
          </button>
        </div>
      </header>

      {/* Scrollable Timeline Workspace */}
      <div className="flex-1 overflow-y-auto [scrollbar-gutter:stable] px-3 sm:px-5 lg:px-6 py-4">
        <div className="w-full space-y-4">
          {/* Compact Single-Row Summary Bar */}
          <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="text-[var(--p-text-muted)]">
              مرحله فعلی:{' '}
              <strong className="text-[var(--p-text)]">
                {formatDocumentTitle(latestCase)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[var(--p-border)]">
              ·
            </span>
            <span className="text-[var(--p-text-muted)]">
              وضعیت:{' '}
              <strong className="text-[var(--p-primary-text)]">
                {formatLegacyWorkflowDisplayLabel(
                  getWorkflowBadgeInfo(latestCase).label,
                )}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[var(--p-border)]">
              ·
            </span>
            <span className="text-[var(--p-text-muted)] tabular-nums">
              بدهی فعلی:{' '}
              <strong className="text-[var(--p-text)]">
                {formatRials(chain.currentDebtRials)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[var(--p-border)]">
              ·
            </span>
            <span className="text-[var(--p-text-muted)] font-mono-num">
              اصل مالیات:{' '}
              <strong className="text-[var(--p-text)]">
                {formatRials(latestCase.assessedTaxRials ?? 0)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[var(--p-border)]">
              ·
            </span>
            <span className="text-[var(--p-text-muted)] font-mono-num">
              اصل بدهی مالیاتی:{' '}
              <strong className="text-[var(--p-text)]">
                {formatRials(Math.max(0, (latestCase.assessedTaxRials ?? 0) - (latestCase.article105IncentiveRials ?? 0) - (latestCase.paidTaxRials ?? 0)))}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[var(--p-border)]">
              ·
            </span>
            <span className="text-[var(--p-text-muted)] font-mono-num">
              جمع کل جرایم:{' '}
              <strong className="text-[var(--p-text)]">
                {formatRials(latestCase.taxPenaltiesRials ?? 0)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[var(--p-border)]">
              ·
            </span>
            <span className="text-[var(--p-text-muted)] font-mono-num">
              جمع کل بدهی اصل و جرایم:{' '}
              <strong className="text-[var(--p-text)]">
                {formatRials(Math.max(0, (latestCase.assessedTaxRials ?? 0) - (latestCase.paidTaxRials ?? 0)) + (latestCase.taxPenaltiesRials ?? 0))}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[var(--p-border)]">
              ·
            </span>
            <span className="text-[var(--p-text-muted)] font-mono-num">
              مهلت:{' '}
              <strong className="text-[var(--p-text)]">
                {toPersianDigits(latestCase.dueDate)}
              </strong>{' '}
              <span className={latestDue.className}>({latestDue.label})</span>
            </span>
          </section>

          {/* Interactive Serpentine Dotted Timeline */}
          <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 space-y-4">
            <TimelineSectionHeader stepCount={dotNodes.length} />

            <SerpentineDottedTimeline
              nodes={dotNodes}
              selectedId={selectedNodeId}
              onSelect={selectNodeAndReset}
              nextActionNode={nextActionDot}
            />
          </section>

          {/* Click-to-Open Full Stage Inspector */}
          {selectedNode && (() => {
            const node = selectedNode;
            const statusInfo = getWorkflowBadgeInfo(node);
            const guard = getTaxCaseDeletionGuard(node, allCases);
            const debtValue = node.taxDebtRials ?? node.amountRials;
            const nodeAttachments: AttachmentMeta[] = [
              ...(node.attachment ? [node.attachment] : []),
              ...(node.stageAttachments ?? []),
            ];
            const hasAssessmentBreakdown =
              node.taxableIncomeRials !== undefined ||
              node.assessedTaxRials !== undefined ||
              node.taxPenaltiesRials !== undefined;

            return (
              <section
                aria-live="polite"
                className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-primary)]/40 p-5 space-y-4 shadow-sm"
              >
                {/* Detail Panel Navigation Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--p-border)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums shrink-0">
                      مرحله {toPersianDigits(selectedIndex + 1)} از{' '}
                      {toPersianDigits(nodes.length)}:
                    </span>
                    <h3 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
                      {formatDocumentTitle(node)}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={selectedIndex <= 0}
                      onClick={() => {
                        const prev = nodes[selectedIndex - 1];
                        if (prev) selectNodeAndReset(prev.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1 text-[11px] font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] disabled:opacity-40 transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                      <span>قبلی</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        selectedIndex === -1 ||
                        selectedIndex >= nodes.length - 1
                      }
                      onClick={() => {
                        const next = nodes[selectedIndex + 1];
                        if (next) selectNodeAndReset(next.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1 text-[11px] font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] disabled:opacity-40 transition-colors"
                    >
                      <span>بعدی</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectNodeAndReset(null)}
                      aria-label="بستن جزئیات این مرحله"
                      className="p-1.5 rounded-lg text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Metadata + Stage Actions */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-num text-[var(--p-text-muted)]">
                        شماره:{' '}
                        {node.documentNumber
                          ? toPersianDigits(node.documentNumber)
                          : '—'}
                      </span>
                      <span className="text-[var(--p-border)]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-semibold text-[var(--p-primary-text)]">
                        {formatLegacyWorkflowDisplayLabel(statusInfo.label)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--p-text-muted)] font-mono-num">
                      صدور: {toPersianDigits(node.issueDate)} · ابلاغ:{' '}
                      {toPersianDigits(node.notificationDate || node.issueDate)}
                      {node.notificationType
                        ? ` (${node.notificationType})`
                        : ''}{' '}
                      · مهلت اقدام: {toPersianDigits(node.dueDate)}
                      {node.article238ObjectionDate
                        ? ` · اعتراض ماده ۲۳۸: ${toPersianDigits(node.article238ObjectionDate)}`
                        : ''}
                      {node.boardObjectionDate
                        ? ` · ثبت اعتراض هیأت: ${toPersianDigits(node.boardObjectionDate)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {nodeAttachments.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewAttachment(
                            nodeAttachments[nodeAttachments.length - 1],
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-primary)]/35 bg-[var(--p-surface-container)] px-2.5 py-1.5 text-xs font-semibold text-[var(--p-primary-text)] hover:opacity-90 transition-opacity"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>
                          {nodeAttachments.length === 1
                            ? 'پیوست'
                            : `پیوست‌ها (${toPersianDigits(nodeAttachments.length)})`}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditCase(node)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>مشاهده / ویرایش</span>
                    </button>

                    {guard.allowed ? (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId((prev) =>
                            prev === node.id ? null : node.id,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-error)]/40 bg-[var(--p-error-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--p-error-text)] hover:opacity-90 transition-opacity"
                        aria-label="حذف این مرحله"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    ) : (
                      <span
                        title={guard.reason}
                        className="p-1.5 rounded-lg text-[var(--p-text-muted)] cursor-not-allowed inline-flex items-center opacity-60"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>

                {confirmDeleteId === node.id && (
                  <div className="rounded-xl border border-[var(--p-error)]/40 bg-[var(--p-error-bg)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2 text-[var(--p-error-text)]">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        آیا مطمئن هستید که این مرحله حذف شود؟ با حذف آن، کلیه
                        روندها، ابلاغ‌ها و اسناد پیوست این مرحله پاک می‌شوند
                        {nodes.length > 1
                          ? ' و وضعیت پرونده به مرحلهٔ قبلی بازمی‌گردد.'
                          : '.'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCase(node.id);
                          selectNodeAndReset(null);
                          if (nodes.length <= 1) onClose();
                        }}
                        className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-semibold"
                      >
                        بله، حذف شود
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)]"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {(node.boardInviteNumber ||
                  node.expertOrderNumber ||
                  node.boardVerdictNumber) && (
                  <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-3 py-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-[var(--p-text-muted)]">
                    {node.boardInviteNumber && (
                      <div className="font-mono-num">
                        <span className="font-bold text-[var(--p-primary-text)]">
                          دعوت به هیأت:
                        </span>{' '}
                        شماره {toPersianDigits(node.boardInviteNumber)}
                        {node.boardInviteNotificationDate
                          ? ` · ابلاغ ${toPersianDigits(node.boardInviteNotificationDate)}`
                          : ''}
                        {node.boardHearingDate
                          ? ` · رسیدگی ${toPersianDigits(node.boardHearingDate)}`
                          : ''}
                        {node.boardHearingTime
                          ? ` ساعت ${toPersianDigits(node.boardHearingTime)}`
                          : ''}
                        {node.boardHearingLocation
                          ? ` · مکان: ${node.boardHearingLocation}`
                          : ''}
                      </div>
                    )}
                    {node.expertOrderNumber && (
                      <div className="font-mono-num">
                        <span className="font-bold text-[var(--p-primary-text)]">
                          قرار کارشناسی:
                        </span>{' '}
                        شماره {toPersianDigits(node.expertOrderNumber)}
                        {node.expertOrderDate
                          ? ` · ابلاغ ${toPersianDigits(node.expertOrderDate)}`
                          : ''}
                        {node.expertName
                          ? ` · کارشناس: ${node.expertName}`
                          : ''}
                      </div>
                    )}
                    {node.boardVerdictNumber && (
                      <div className="font-mono-num">
                        <span className="font-bold text-[var(--p-primary-text)]">
                          شماره رای:
                        </span>{' '}
                        {toPersianDigits(node.boardVerdictNumber)}
                        {node.boardVerdictDate
                          ? ` · ابلاغ ${toPersianDigits(node.boardVerdictDate)}`
                          : ''}
                      </div>
                    )}
                  </div>
                )}

                {/* Financial Breakdown */}
                {hasAssessmentBreakdown ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs">
                    <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-2">
                      <p className="text-[10px] text-[var(--p-text-muted)]">درآمد مشمول</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[var(--p-text)]">
                        {node.taxableIncomeRials !== undefined
                          ? formatRials(node.taxableIncomeRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-2">
                      <p className="text-[10px] text-[var(--p-text-muted)]">مشوق م ۱۰۵</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[var(--p-text)]">
                        {node.article105IncentiveRials !== undefined
                          ? formatRials(node.article105IncentiveRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-2">
                      <p className="text-[10px] text-[var(--p-text-muted)]">مالیات متعلق</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[var(--p-text)]">
                        {node.assessedTaxRials !== undefined
                          ? formatRials(node.assessedTaxRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-2">
                      <p className="text-[10px] text-[var(--p-text-muted)]">جرائم</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[var(--p-text)]">
                        {node.taxPenaltiesRials !== undefined
                          ? formatRials(node.taxPenaltiesRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-2">
                      <p className="text-[10px] text-[var(--p-text-muted)]">بخشودگی</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[var(--p-text)]">
                        {node.taxExemptionRials !== undefined
                          ? formatRials(node.taxExemptionRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-2">
                      <p className="text-[10px] text-[var(--p-text-muted)]">پرداختی</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[var(--p-text)]">
                        {node.paidTaxRials !== undefined
                          ? formatRials(node.paidTaxRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-2">
                      <p className="text-[10px] text-[var(--p-text-muted)]">جوائز</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[var(--p-text)]">
                        {node.goodComplianceRewardRials !== undefined
                          ? formatRials(node.goodComplianceRewardRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--p-sidebar-bg)] border border-[var(--p-sidebar-border)] px-2.5 py-2">
                      <p className="text-[10px] font-semibold text-[var(--p-sidebar-muted)]">
                        بدهی مالیاتی
                      </p>
                      <p className="mt-0.5 font-extrabold tabular-nums text-[var(--p-sidebar-text)]">
                        {formatRials(debtValue)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="text-[var(--p-text-muted)]">
                      مبلغ ثبت‌شده:
                    </span>
                    <span className="font-extrabold text-[var(--p-text)] tabular-nums">
                      {formatRials(debtValue)}
                    </span>
                  </div>
                )}

                {node.workflowEvents && node.workflowEvents.length > 0 && (
                  <div className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] p-3 space-y-2">
                    <p className="text-[11px] font-extrabold text-[var(--p-text)] flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-[var(--p-primary-text)]" />
                      <span>
                        تاریخچه دقیق اقدامات ثبت‌شده (
                        {toPersianDigits(node.workflowEvents.length)} رویداد)
                      </span>
                    </p>
                    <div className="divide-y divide-[var(--p-border)]">
                      {node.workflowEvents.map((evt, evtIdx) => (
                        <div
                          key={evt.id}
                          className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                            <span className="font-bold text-[var(--p-primary-text)] tabular-nums">
                              {toPersianDigits(evtIdx + 1)}.
                            </span>
                            <span className="font-bold text-[var(--p-text)]">
                              {evt.title}
                            </span>
                            <span className="text-[var(--p-border)]">·</span>
                            <span className="text-[var(--p-text-muted)]">
                              {evt.authorityLabel}
                            </span>
                            {evt.date && (
                              <span className="font-mono-num text-[var(--p-text-muted)]">
                                · {toPersianDigits(evt.date)}
                              </span>
                            )}
                            {evt.referenceNumber && (
                              <span className="font-mono-num text-[var(--p-text-muted)]">
                                · شماره {toPersianDigits(evt.referenceNumber)}
                              </span>
                            )}
                            {evt.hearingDate && (
                              <span className="font-mono-num text-[var(--p-warning-text)]">
                                · رسیدگی {toPersianDigits(evt.hearingDate)}
                                {evt.hearingTime
                                  ? ` ساعت ${toPersianDigits(evt.hearingTime)}`
                                  : ''}
                                {evt.hearingLocation
                                  ? ` (${evt.hearingLocation})`
                                  : ''}
                              </span>
                            )}
                            {evt.expertName && (
                              <span className="text-[var(--p-warning-text)]">
                                · کارشناس: {evt.expertName}
                              </span>
                            )}
                            {evt.notes && (
                              <span className="text-[var(--p-text-muted)]">
                                — {evt.notes}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {evt.attachment && (
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewAttachment(evt.attachment!)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2 py-0.5 text-[10px] font-semibold text-[var(--p-primary-text)] hover:border-[var(--p-primary)] shrink-0 transition-colors"
                              >
                                <Eye className="w-3 h-3" />
                                <span>مشاهده سند</span>
                              </button>
                            )}
                            {onDeleteWorkflowEvent &&
                              (confirmDeleteEventKey ===
                              `${node.id}:${evt.id}` ? (
                                <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-error-bg)] border border-[var(--p-error)]/40 px-2 py-0.5">
                                  <span className="text-[10px] font-semibold text-[var(--p-error-text)]">
                                    حذف این رویداد؟
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteWorkflowEvent(node.id, evt.id);
                                      setConfirmDeleteEventKey(null);
                                    }}
                                    className="rounded bg-rose-600 text-white px-1.5 py-0.5 text-[10px] font-bold"
                                  >
                                    حذف
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteEventKey(null)
                                    }
                                    className="rounded border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] px-1.5 py-0.5 text-[10px]"
                                  >
                                    لغو
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteEventKey(
                                      `${node.id}:${evt.id}`,
                                    )
                                  }
                                  className="p-1 rounded text-[var(--p-text-muted)] hover:text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] transition-colors"
                                  aria-label="حذف این رویداد"
                                  title="حذف این رویداد و بازگشت وضعیت"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(node.notes || nodeAttachments.length > 0) && (
                  <div className="pt-2.5 border-t border-[var(--p-border)] space-y-2 text-xs text-[var(--p-text-muted)]">
                    {node.notes && (
                      <div className="flex items-start gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-[var(--p-text-muted)] shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{node.notes}</span>
                      </div>
                    )}
                    {nodeAttachments.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-[var(--p-text-muted)] inline-flex items-center gap-1">
                          <Paperclip className="w-3 h-3" />
                          <span>اسناد مراحل:</span>
                        </span>
                        {nodeAttachments.map((att) => (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => onPreviewAttachment(att)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:border-[var(--p-primary)] px-2.5 py-1 text-[11px] text-[var(--p-text)] transition-colors"
                          >
                            <Eye className="w-3 h-3 text-[var(--p-primary-text)] shrink-0" />
                            {att.stageLabel && (
                              <span className="font-bold text-[var(--p-primary-text)]">
                                {att.stageLabel}:
                              </span>
                            )}
                            <span className="truncate max-w-[180px]">
                              {att.fileName}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export const TaxCaseTimelineModal: React.FC<TaxCaseTimelineModalProps> = (
  props,
) => {
  const {chain} = props;
  if (resolveCaseEngine(chain.latestCase) === 'events') {
    return (
      <EventsCaseTimelineView
        businessName={props.businessName}
        entityType={props.entityType}
        taxCase={chain.latestCase}
        allCases={props.allCases}
        leadDays={props.leadDays}
        onClose={props.onClose}
        onOpenWorkflow={props.onOpenWorkflow}
        onEditCase={props.onEditCase}
        onDeleteCase={props.onDeleteCase}
        onRequestDeleteChain={
          props.onRequestDeleteChain
            ? () => props.onRequestDeleteChain!(chain)
            : undefined
        }
        onVoidLastEvent={props.onVoidLastEvent}
        onDeleteCaseEventWithHierarchy={props.onDeleteCaseEventWithHierarchy}
        onPreviewAttachment={props.onPreviewAttachment}
        onOpenSpecialistReferral={props.onOpenSpecialistReferral}
      />
    );
  }
  return <LegacyCaseTimelineView {...props} />;
};
