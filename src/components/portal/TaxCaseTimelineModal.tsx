import React, {useState} from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Edit3,
  Eye,
  FileText,
  History,
  Lock,
  Paperclip,
  Trash2,
  X,
} from 'lucide-react';
import {AttachmentMeta, CaseEventType, TaxCase} from '../../types/tax';
import {
  canOpenWorkflow,
  formatDocumentTitle,
  getDueBadgeText,
  getWorkflowBadgeInfo,
  TaxCaseChain,
} from '../../utils/caseChains';
import {resolveCaseEngine} from '../../utils/caseLifecycle';
import {formatRials, toPersianDigits} from '../../utils/jalali';
import {getTaxCaseDeletionGuard} from '../../utils/storage';
import {EventsCaseTimelineView} from './EventsCaseTimelineView';

interface TaxCaseTimelineModalProps {
  businessName: string;
  chain: TaxCaseChain;
  allCases: TaxCase[];
  leadDays: number;
  onClose: () => void;
  onOpenWorkflow: (taxCase: TaxCase, preselectedEventType?: CaseEventType) => void;
  onEditCase: (taxCase: TaxCase) => void;
  onDeleteCase: (caseId: string) => void;
  onRequestDeleteChain?: (chain: TaxCaseChain) => void;
  onDeleteWorkflowEvent?: (taxCaseId: string, eventId: string) => void;
  onVoidLastEvent?: (taxCaseId: string, reason: string) => void;
  onPreviewAttachment: (attachment: AttachmentMeta) => void;
}

export const TaxCaseTimelineModal: React.FC<TaxCaseTimelineModalProps> = ({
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
  onVoidLastEvent,
  onPreviewAttachment,
}) => {
  const {latestCase, nodes} = chain;
  if (resolveCaseEngine(latestCase) === 'events') {
    return (
      <EventsCaseTimelineView
        businessName={businessName}
        taxCase={latestCase}
        allCases={allCases}
        leadDays={leadDays}
        onClose={onClose}
        onOpenWorkflow={onOpenWorkflow}
        onEditCase={onEditCase}
        onDeleteCase={onDeleteCase}
        onRequestDeleteChain={
          onRequestDeleteChain ? () => onRequestDeleteChain(chain) : undefined
        }
        onVoidLastEvent={onVoidLastEvent}
        onPreviewAttachment={onPreviewAttachment}
      />
    );
  }
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteEventKey, setConfirmDeleteEventKey] = useState<
    string | null
  >(null);
  const latestDue = getDueBadgeText(latestCase.dueDate, leadDays);
  const canStartWorkflow = canOpenWorkflow(latestCase);

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-dvh bg-[#F4EAD5] dark:bg-[#090A10] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="خط زمانی و جزئیات پرونده مالیاتی"
    >
      {/* Top Bar */}
      <header className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] border-b border-slate-200 dark:border-[#2F6BFF]/35 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 border border-[#1E3B2F] dark:border-[#2F6BFF]/45 flex items-center justify-center shrink-0">
            <History className="w-4 h-4 text-[#F4EAD5] dark:text-[#90AEFF]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              <span className="truncate">{businessName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1E3B2F] dark:text-[#90AEFF]">
                سال مالی {toPersianDigits(latestCase.fiscalYear)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {latestCase.taxType}
                {latestCase.season ? ` (فصل ${latestCase.season})` : ''}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] truncate">
              خط زمانی و سوابق پرونده ({toPersianDigits(nodes.length)} مرحله)
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onRequestDeleteChain && (
            <button
              type="button"
              onClick={() => onRequestDeleteChain(chain)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap min-h-[38px]"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap min-h-[38px] shadow-sm"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>تعیین وضعیت / اقدام مرحله بعد</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[38px]"
          >
            <X className="w-4 h-4" />
            <span>بستن</span>
          </button>
        </div>
      </header>

      {/* Scrollable Timeline Workspace */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="max-w-6xl mx-auto space-y-5">
          {/* Executive Summary Row */}
          <section className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 p-4 grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                مرحله فعلی پرونده
              </p>
              <p className="mt-1 text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE]">
                {formatDocumentTitle(latestCase)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                وضعیت قانونی
              </p>
              <p className="mt-1 text-sm font-bold text-[#1E3B2F] dark:text-[#90AEFF]">
                {getWorkflowBadgeInfo(latestCase).label}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                بدهی / مبلغ نهایی فعلی
              </p>
              <p className="mt-1 text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] tabular-nums">
                {formatRials(chain.currentDebtRials)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                آخرین مهلت اقدام
              </p>
              <p className="mt-1 text-sm font-bold font-mono-num text-[#1E3B2F] dark:text-[#F6F4EE]">
                {toPersianDigits(latestCase.dueDate)}{' '}
                <span className={`text-[11px] mr-1 ${latestDue.className}`}>
                  ({latestDue.label})
                </span>
              </p>
            </div>
          </section>

          {/* Horizontal Progression Stepper */}
          <section className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 p-4">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-3">
              سلسله‌مراتب مراحل ثبت‌شده
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {nodes.map((node, index) => {
                const isLatest = index === nodes.length - 1;
                const badge = getWorkflowBadgeInfo(node);
                return (
                  <React.Fragment key={node.id}>
                    <div
                      className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${
                        isLatest
                          ? 'border-[#1E3B2F] bg-[#EDE0C6] dark:border-[#2F6BFF] dark:bg-[#111B3D]'
                          : 'border-slate-200 dark:border-slate-800 bg-[#F4EAD5]/60 dark:bg-[#090A10]/60'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isLatest
                            ? 'text-[#1E3B2F] dark:text-[#90AEFF]'
                            : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                          مرحله {toPersianDigits(index + 1)}:{' '}
                          {formatDocumentTitle(node)}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {badge.label}
                        </p>
                      </div>
                    </div>
                    {index < nodes.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="text-slate-400 dark:text-slate-600 text-sm font-bold"
                      >
                        ←
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </section>

          {/* Detailed Stage Cards */}
          <div className="space-y-4">
            {nodes.map((node, index) => {
              const isLatest = index === nodes.length - 1;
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
                <article
                  key={node.id}
                  className={`rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border p-5 space-y-4 ${
                    isLatest
                      ? 'border-[#1E3B2F]/45 dark:border-[#2F6BFF]/70'
                      : 'border-slate-200 dark:border-[#2F6BFF]/35 opacity-95'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-[#2F6BFF]/25">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-xs font-extrabold ${
                          isLatest
                            ? 'bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white'
                            : 'bg-[#EDE0C6] dark:bg-[#111B3D] text-[#1E3B2F] dark:text-[#F6F4EE]'
                        }`}
                      >
                        {toPersianDigits(index + 1)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                            {formatDocumentTitle(node)}
                          </h3>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono-num text-slate-600 dark:text-slate-300">
                            شماره:{' '}
                            {node.documentNumber
                              ? toPersianDigits(node.documentNumber)
                              : '—'}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                          >
                            {statusInfo.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                          صدور: {toPersianDigits(node.issueDate)} · ابلاغ:{' '}
                          {toPersianDigits(
                            node.notificationDate || node.issueDate,
                          )}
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
                          className="inline-flex items-center gap-1 rounded-lg border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 bg-[#EDE0C6] dark:bg-[#111B3D] px-2.5 py-1.5 text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] hover:opacity-90"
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
                        onClick={() => {
                          onClose();
                          onEditCase(node);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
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
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          aria-label="حذف این مرحله"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span
                          title={guard.reason}
                          className="p-1.5 rounded-lg text-slate-400 cursor-not-allowed inline-flex items-center"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>

                  {confirmDeleteId === node.id && (
                    <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-start gap-2 text-rose-900 dark:text-rose-200">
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
                            setConfirmDeleteId(null);
                            if (nodes.length <= 1) onClose();
                          }}
                          className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-semibold"
                        >
                          بله، حذف شود
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  )}

                  {(node.boardInviteNumber ||
                    node.expertOrderNumber ||
                    node.boardVerdictNumber) && (
                    <div className="rounded-xl bg-[#EDE0C6]/70 dark:bg-[#090A10]/70 border border-slate-200 dark:border-[#2F6BFF]/30 px-3 py-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                      {node.boardInviteNumber && (
                        <div className="font-mono-num">
                          <span className="font-bold text-[#1E3B2F] dark:text-[#90AEFF]">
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
                          <span className="font-bold text-[#1E3B2F] dark:text-[#90AEFF]">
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
                          <span className="font-bold text-[#1E3B2F] dark:text-[#90AEFF]">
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
                      <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 px-2.5 py-2">
                        <p className="text-[10px] text-slate-500">درآمد مشمول</p>
                        <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white">
                          {node.taxableIncomeRials !== undefined
                            ? formatRials(node.taxableIncomeRials)
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 px-2.5 py-2">
                        <p className="text-[10px] text-slate-500">مشوق م ۱۰۵</p>
                        <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white">
                          {node.article105IncentiveRials !== undefined
                            ? formatRials(node.article105IncentiveRials)
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 px-2.5 py-2">
                        <p className="text-[10px] text-slate-500">مالیات متعلق</p>
                        <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white">
                          {node.assessedTaxRials !== undefined
                            ? formatRials(node.assessedTaxRials)
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 px-2.5 py-2">
                        <p className="text-[10px] text-slate-500">جرائم</p>
                        <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white">
                          {node.taxPenaltiesRials !== undefined
                            ? formatRials(node.taxPenaltiesRials)
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 px-2.5 py-2">
                        <p className="text-[10px] text-slate-500">بخشودگی</p>
                        <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white">
                          {node.taxExemptionRials !== undefined
                            ? formatRials(node.taxExemptionRials)
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 px-2.5 py-2">
                        <p className="text-[10px] text-slate-500">پرداختی</p>
                        <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white">
                          {node.paidTaxRials !== undefined
                            ? formatRials(node.paidTaxRials)
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 px-2.5 py-2">
                        <p className="text-[10px] text-slate-500">جوائز</p>
                        <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white">
                          {node.goodComplianceRewardRials !== undefined
                            ? formatRials(node.goodComplianceRewardRials)
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 border border-[#1E3B2F] dark:border-[#2F6BFF]/60 px-2.5 py-2">
                        <p className="text-[10px] font-semibold text-[#F4EAD5]/85 dark:text-[#90AEFF]">
                          بدهی مالیاتی
                        </p>
                        <p className="mt-0.5 font-extrabold tabular-nums text-[#FAF4E6] dark:text-white">
                          {formatRials(debtValue)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        مبلغ ثبت‌شده:
                      </span>
                      <span className="font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {formatRials(debtValue)}
                      </span>
                    </div>
                  )}

                  {node.workflowEvents && node.workflowEvents.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-2">
                      <p className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                        <span>تاریخچه دقیق اقدامات ثبت‌شده ({toPersianDigits(node.workflowEvents.length)} رویداد)</span>
                      </p>
                      <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                        {node.workflowEvents.map((evt, evtIdx) => (
                          <div
                            key={evt.id}
                            className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                              <span className="font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                                {toPersianDigits(evtIdx + 1)}.
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white">
                                {evt.title}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-600 dark:text-slate-300">
                                {evt.authorityLabel}
                              </span>
                              {evt.date && (
                                <span className="font-mono-num text-slate-500 dark:text-slate-400">
                                  · {toPersianDigits(evt.date)}
                                </span>
                              )}
                              {evt.referenceNumber && (
                                <span className="font-mono-num text-slate-600 dark:text-slate-300">
                                  · شماره {toPersianDigits(evt.referenceNumber)}
                                </span>
                              )}
                              {evt.hearingDate && (
                                <span className="font-mono-num text-amber-700 dark:text-amber-400">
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
                                <span className="text-amber-700 dark:text-amber-400">
                                  · کارشناس: {evt.expertName}
                                </span>
                              )}
                              {evt.notes && (
                                <span className="text-slate-500 dark:text-slate-400">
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
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:text-teal-400 hover:border-teal-600 shrink-0"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>مشاهده سند</span>
                                </button>
                              )}
                              {onDeleteWorkflowEvent &&
                                (confirmDeleteEventKey ===
                                `${node.id}:${evt.id}` ? (
                                  <div className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-2 py-0.5">
                                    <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">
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
                                      className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px]"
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
                                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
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
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                      {node.notes && (
                        <div className="flex items-start gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{node.notes}</span>
                        </div>
                      )}
                      {nodeAttachments.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                            <Paperclip className="w-3 h-3" />
                            <span>اسناد مراحل:</span>
                          </span>
                          {nodeAttachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => onPreviewAttachment(att)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-teal-500 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 transition-colors"
                            >
                              <Eye className="w-3 h-3 text-teal-700 dark:text-teal-400 shrink-0" />
                              {att.stageLabel && (
                                <span className="font-bold text-teal-800 dark:text-teal-300">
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
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
