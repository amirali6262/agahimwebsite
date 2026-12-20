import React, {useMemo, useState} from 'react';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileText,
  History,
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
      className="fixed inset-0 z-50 w-screen h-dvh bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#1C2747] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="خط زمانی و جزئیات پرونده مالیاتی"
    >
      {/* Top Bar */}
      <header className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border-b border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 aizome:bg-[#16203B] border border-[#1E3B2F] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 flex items-center justify-center shrink-0">
            <History className="w-4 h-4 text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#FF7A40]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 truncate">
              <span className="truncate">{businessName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                سال مالی {toPersianDigits(latestCase.fiscalYear)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {latestCase.taxType}
                {latestCase.season ? ` (فصل ${latestCase.season})` : ''}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
              خط زمانی و سوابق پرونده ({toPersianDigits(nodes.length)} مرحله)
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 aizome:border-rose-700/60 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 aizome:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap min-h-[38px]"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#2F6BFF] dark:hover:bg-[#1F56E0] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap min-h-[38px] shadow-sm"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>تعیین وضعیت / اقدام مرحله بعد</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/30 aizome:bg-[#16203B] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] min-h-[38px]"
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
          <section className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              مرحله فعلی:{' '}
              <strong className="text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                {formatDocumentTitle(latestCase)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              وضعیت:{' '}
              <strong className="text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                {formatLegacyWorkflowDisplayLabel(
                  getWorkflowBadgeInfo(latestCase).label,
                )}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
              بدهی فعلی:{' '}
              <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                {formatRials(chain.currentDebtRials)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
              اصل مالیات:{' '}
              <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                {formatRials(latestCase.assessedTaxRials ?? 0)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
              اصل بدهی مالیاتی:{' '}
              <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                {formatRials(Math.max(0, (latestCase.assessedTaxRials ?? 0) - (latestCase.article105IncentiveRials ?? 0) - (latestCase.paidTaxRials ?? 0)))}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
              جمع کل جرایم:{' '}
              <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                {formatRials(latestCase.taxPenaltiesRials ?? 0)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
              جمع کل بدهی اصل و جرایم:{' '}
              <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                {formatRials(Math.max(0, (latestCase.assessedTaxRials ?? 0) - (latestCase.paidTaxRials ?? 0)) + (latestCase.taxPenaltiesRials ?? 0))}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
              مهلت:{' '}
              <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                {toPersianDigits(latestCase.dueDate)}
              </strong>{' '}
              <span className={latestDue.className}>({latestDue.label})</span>
            </span>
          </section>

          {/* Interactive Serpentine Dotted Timeline */}
          <section className="rounded-2xl bg-[#FAF4E6]/80 dark:bg-[#0E1630]/80 aizome:bg-[#222F55]/90 border border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 p-4 sm:p-5 space-y-4">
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
                className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F]/35 dark:border-[#2F6BFF]/55 aizome:border-[#DCDFE0]/30 p-5 space-y-4 shadow-sm"
              >
                {/* Detail Panel Navigation Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/20">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] tabular-nums shrink-0">
                      مرحله {toPersianDigits(selectedIndex + 1)} از{' '}
                      {toPersianDigits(nodes.length)}:
                    </span>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0] truncate">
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] disabled:opacity-40"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] disabled:opacity-40"
                    >
                      <span>بعدی</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectNodeAndReset(null)}
                      aria-label="بستن جزئیات این مرحله"
                      className="p-1.5 rounded-lg text-slate-500 aizome:text-[#DCDFE0]/70 hover:text-slate-900 dark:hover:text-white aizome:hover:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#273661]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Metadata + Stage Actions */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-num text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                        شماره:{' '}
                        {node.documentNumber
                          ? toPersianDigits(node.documentNumber)
                          : '—'}
                      </span>
                      <span className="text-slate-400 aizome:text-[#DCDFE0]/40" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                        {formatLegacyWorkflowDisplayLabel(statusInfo.label)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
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
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#16203B] px-2.5 py-1.5 text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] hover:opacity-90"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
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
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/70 aizome:border-rose-700/60 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 aizome:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        aria-label="حذف این مرحله"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    ) : (
                      <span
                        title={guard.reason}
                        className="p-1.5 rounded-lg text-slate-400 aizome:text-[#DCDFE0]/45 cursor-not-allowed inline-flex items-center"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>

                {confirmDeleteId === node.id && (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-800 aizome:border-rose-700/60 bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/45 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2 text-rose-900 dark:text-rose-200 aizome:text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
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
                        className="rounded-lg border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 bg-white dark:bg-slate-900 aizome:bg-[#16203B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {(node.boardInviteNumber ||
                  node.expertOrderNumber ||
                  node.boardVerdictNumber) && (
                  <div className="rounded-xl bg-[#EDE0C6]/70 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] border border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 px-3 py-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                    {node.boardInviteNumber && (
                      <div className="font-mono-num">
                        <span className="font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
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
                        <span className="font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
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
                        <span className="font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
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
                    <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] px-2.5 py-2">
                      <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65">درآمد مشمول</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                        {node.taxableIncomeRials !== undefined
                          ? formatRials(node.taxableIncomeRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] px-2.5 py-2">
                      <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65">مشوق م ۱۰۵</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                        {node.article105IncentiveRials !== undefined
                          ? formatRials(node.article105IncentiveRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] px-2.5 py-2">
                      <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65">مالیات متعلق</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                        {node.assessedTaxRials !== undefined
                          ? formatRials(node.assessedTaxRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] px-2.5 py-2">
                      <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65">جرائم</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                        {node.taxPenaltiesRials !== undefined
                          ? formatRials(node.taxPenaltiesRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] px-2.5 py-2">
                      <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65">بخشودگی</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                        {node.taxExemptionRials !== undefined
                          ? formatRials(node.taxExemptionRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] px-2.5 py-2">
                      <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65">پرداختی</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                        {node.paidTaxRials !== undefined
                          ? formatRials(node.paidTaxRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] px-2.5 py-2">
                      <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65">جوائز</p>
                      <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                        {node.goodComplianceRewardRials !== undefined
                          ? formatRials(node.goodComplianceRewardRials)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 aizome:bg-[#273661] border border-[#1E3B2F] dark:border-[#2F6BFF]/60 aizome:border-[#FF5B14]/65 px-2.5 py-2">
                      <p className="text-[10px] font-semibold text-[#F4EAD5]/85 dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                        بدهی مالیاتی
                      </p>
                      <p className="mt-0.5 font-extrabold tabular-nums text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0]">
                        {formatRials(debtValue)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                      مبلغ ثبت‌شده:
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0] tabular-nums">
                      {formatRials(debtValue)}
                    </span>
                  </div>
                )}

                {node.workflowEvents && node.workflowEvents.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 bg-slate-50/70 dark:bg-slate-950/50 aizome:bg-[#151E3A] p-3 space-y-2">
                    <p className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40]" />
                      <span>
                        تاریخچه دقیق اقدامات ثبت‌شده (
                        {toPersianDigits(node.workflowEvents.length)} رویداد)
                      </span>
                    </p>
                    <div className="divide-y divide-slate-200/70 dark:divide-slate-800 aizome:divide-[#DCDFE0]/15">
                      {node.workflowEvents.map((evt, evtIdx) => (
                        <div
                          key={evt.id}
                          className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                            <span className="font-bold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] tabular-nums">
                              {toPersianDigits(evtIdx + 1)}.
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                              {evt.title}
                            </span>
                            <span className="text-slate-400 aizome:text-[#DCDFE0]/45">·</span>
                            <span className="text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                              {evt.authorityLabel}
                            </span>
                            {evt.date && (
                              <span className="font-mono-num text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                                · {toPersianDigits(evt.date)}
                              </span>
                            )}
                            {evt.referenceNumber && (
                              <span className="font-mono-num text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                                · شماره {toPersianDigits(evt.referenceNumber)}
                              </span>
                            )}
                            {evt.hearingDate && (
                              <span className="font-mono-num text-amber-700 dark:text-amber-400 aizome:text-[#FF7A40]">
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
                              <span className="text-amber-700 dark:text-amber-400 aizome:text-[#FF7A40]">
                                · کارشناس: {evt.expertName}
                              </span>
                            )}
                            {evt.notes && (
                              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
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
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-900 aizome:bg-[#16203B] px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] hover:border-teal-600 aizome:hover:border-[#FF5B14] shrink-0"
                              >
                                <Eye className="w-3 h-3" />
                                <span>مشاهده سند</span>
                              </button>
                            )}
                            {onDeleteWorkflowEvent &&
                              (confirmDeleteEventKey ===
                              `${node.id}:${evt.id}` ? (
                                <div className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/45 border border-rose-200 dark:border-rose-800 aizome:border-rose-700/60 px-2 py-0.5">
                                  <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300 aizome:text-rose-200">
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
                                    className="rounded border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 bg-white dark:bg-slate-900 aizome:bg-[#16203B] aizome:text-[#DCDFE0] px-1.5 py-0.5 text-[10px]"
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
                                  className="p-1 rounded text-slate-400 aizome:text-[#DCDFE0]/60 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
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
                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800 aizome:border-[#DCDFE0]/15 space-y-2 text-xs text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                    {node.notes && (
                      <div className="flex items-start gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-slate-400 aizome:text-[#DCDFE0]/55 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{node.notes}</span>
                      </div>
                    )}
                    {nodeAttachments.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 inline-flex items-center gap-1">
                          <Paperclip className="w-3 h-3" />
                          <span>اسناد مراحل:</span>
                        </span>
                        {nodeAttachments.map((att) => (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => onPreviewAttachment(att)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-slate-50 dark:bg-slate-950/60 aizome:bg-[#16203B] hover:border-teal-500 aizome:hover:border-[#FF5B14] px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] transition-colors"
                          >
                            <Eye className="w-3 h-3 text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] shrink-0" />
                            {att.stageLabel && (
                              <span className="font-bold text-teal-800 dark:text-teal-300 aizome:text-[#FF7A40]">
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
