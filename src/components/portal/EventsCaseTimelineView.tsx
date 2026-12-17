import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BellRing,
  CheckCircle2,
  Edit3,
  Eye,
  FileText,
  History,
  Info,
  Lock,
  Paperclip,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  BOARD_LEVEL_LABELS,
  EVENT_ACTION_CATALOG,
  HORIZONTAL_STAGE_STEPS,
} from '../../config/stageFlowConfig';
import {AttachmentMeta, CaseEventType, TaxCase, TaxCaseEvent, TaxCaseNumbersSnapshot} from '../../types/tax';
import {formatDocumentTitle, getDueBadgeText} from '../../utils/caseChains';
import {deriveTaxCaseState} from '../../utils/caseLifecycle';
import {formatRials, getTodayJalaliString, toPersianDigits} from '../../utils/jalali';
import {getTaxCaseDeletionGuard} from '../../utils/storage';

interface EventsCaseTimelineViewProps {
  businessName: string;
  taxCase: TaxCase;
  allCases: TaxCase[];
  leadDays: number;
  onClose: () => void;
  onOpenWorkflow: (taxCase: TaxCase, preselectedEventType?: CaseEventType) => void;
  onEditCase: (taxCase: TaxCase) => void;
  onDeleteCase: (caseId: string) => void;
  onRequestDeleteChain?: () => void;
  onVoidLastEvent?: (taxCaseId: string, reason: string) => void;
  onPreviewAttachment: (attachment: AttachmentMeta) => void;
}

function getEventBadgeAndDetails(evt: TaxCaseEvent): {
  subtitle: string;
  tags: string[];
} {
  const tags: string[] = [];
  let subtitle = EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type;

  if (evt.boardLevel) {
    tags.push(BOARD_LEVEL_LABELS[evt.boardLevel]);
  }
  if (evt.art238Outcome) {
    const map = {
      agreement: 'توافق با ارقام جدید',
      compliance: 'تمکین',
      disagreement: 'عدم توافق و ارجاع به هیأت بدوی',
    };
    tags.push(map[evt.art238Outcome]);
  }
  if (evt.verdictOutcome) {
    tags.push(
      evt.verdictOutcome === 'confirm_as_is' ? 'تأیید عین برگ' : 'تعدیل ارقام',
    );
  }
  if (evt.primaryPostVerdictChoice) {
    if (evt.primaryPostVerdictChoice === 'no_objection') {
      tags.push('عدم اعتراض (منتظر برگ قطعی)');
    } else {
      tags.push(
        `اعتراض به تجدیدنظر (${evt.objector ? `معترض: ${evt.objector}` : 'ثبت‌شده'})`,
      );
    }
  }
  if (evt.residency) {
    tags.push(evt.residency === 'outside' ? 'مقیم خارج کشور (۶ ماه)' : 'مقیم داخل کشور (۳ ماه)');
  }
  if (evt.supremeOutcome) {
    tags.push(
      evt.supremeOutcome === 'remand' ? 'نقض و ارجاع به هم‌عرض' : 'عدم نقض (مختومه)',
    );
  }
  if (evt.divanOutcome) {
    tags.push(
      evt.divanOutcome === 'remand' ? 'نقض و ارجاع به هم‌عرض' : 'رد شکایت (مختومه)',
    );
  }
  if (evt.directVerdictRequested !== undefined) {
    tags.push(evt.directVerdictRequested ? 'با درخواست رأی مستقیم' : 'بدون درخواست رأی مستقیم');
  }
  if (evt.directVerdictAccepted !== undefined) {
    tags.push(evt.directVerdictAccepted ? 'پذیرش رأی مستقیم' : 'رد درخواست رأی مستقیم');
  }
  if (evt.closingReason) {
    tags.push(
      evt.closingReasonNote
        ? `دلیل ختم: ${evt.closingReason} (${evt.closingReasonNote})`
        : `دلیل ختم: ${evt.closingReason}`,
    );
  }

  return {subtitle, tags};
}

const FiguresSnapshotGrid: React.FC<{
  figures: TaxCaseNumbersSnapshot;
  compact?: boolean;
}> = ({figures, compact = false}) => {
  const hasBreakdown =
    figures.taxableIncomeRials !== undefined ||
    figures.assessedTaxRials !== undefined ||
    figures.taxPenaltiesRials !== undefined;

  if (!hasBreakdown) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="text-slate-500 dark:text-slate-400">مبلغ / بدهی مؤثر:</span>
        <span className="font-extrabold text-[#1E3B2F] dark:text-white tabular-nums">
          {formatRials(figures.taxDebtRials)}
        </span>
      </div>
    );
  }

  const cells = [
    {label: 'درآمد مشمول', val: figures.taxableIncomeRials},
    {label: 'مشوق م ۱۰۵', val: figures.article105IncentiveRials},
    {label: 'مالیات متعلق', val: figures.assessedTaxRials},
    {label: 'جرائم', val: figures.taxPenaltiesRials},
    {label: 'بخشودگی', val: figures.taxExemptionRials},
    {label: 'پرداختی', val: figures.paidTaxRials},
    {label: 'جوائز', val: figures.goodComplianceRewardRials},
  ];

  return (
    <div className={`grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs ${compact ? 'mt-2' : ''}`}>
      {cells.map((cell) => (
        <div
          key={cell.label}
          className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 px-2.5 py-2"
        >
          <p className="text-[10px] text-slate-500 dark:text-slate-400">{cell.label}</p>
          <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white">
            {cell.val !== undefined ? formatRials(cell.val) : '—'}
          </p>
        </div>
      ))}
      <div className="rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 border border-[#1E3B2F] dark:border-[#2F6BFF]/60 px-2.5 py-2">
        <p className="text-[10px] font-semibold text-[#F4EAD5]/85 dark:text-[#90AEFF]">
          بدهی مالیاتی
        </p>
        <p className="mt-0.5 font-extrabold tabular-nums text-[#FAF4E6] dark:text-white">
          {formatRials(figures.taxDebtRials)}
        </p>
      </div>
    </div>
  );
};

export const EventsCaseTimelineView: React.FC<EventsCaseTimelineViewProps> = ({
  businessName,
  taxCase,
  allCases,
  leadDays,
  onClose,
  onOpenWorkflow,
  onEditCase,
  onDeleteCase,
  onRequestDeleteChain,
  onVoidLastEvent,
  onPreviewAttachment,
}) => {
  const todayStr = getTodayJalaliString();
  const derived = useMemo(
    () => deriveTaxCaseState(taxCase, todayStr),
    [taxCase, todayStr],
  );

  const [confirmDeleteRoot, setConfirmDeleteRoot] = useState(false);
  const [voidPanelOpen, setVoidPanelOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');

  const dueBadge = useMemo(
    () =>
      derived.nextDeadline.date
        ? getDueBadgeText(derived.nextDeadline.date, leadDays)
        : null,
    [derived.nextDeadline.date, leadDays],
  );

  const guard = getTaxCaseDeletionGuard(taxCase, allCases);
  const rootAttachments: AttachmentMeta[] = [
    ...(taxCase.attachment ? [taxCase.attachment] : []),
    ...(taxCase.stageAttachments ?? []),
  ];

  const voidedCount = derived.allEventsNewestFirst.length - derived.activeEvents.length;
  const lastActiveEvent =
    derived.activeEvents.length > 0
      ? derived.activeEvents[derived.activeEvents.length - 1]
      : null;

  const handleConfirmVoid = () => {
    const clean = voidReason.trim();
    if (!clean) {
      setVoidError('لطفاً دلیل برگشت آخرین اقدام را وارد کنید.');
      return;
    }
    if (onVoidLastEvent) {
      onVoidLastEvent(taxCase.id, clean);
    }
    setVoidReason('');
    setVoidError('');
    setVoidPanelOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-dvh bg-[#F4EAD5] dark:bg-[#090A10] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="خط زمانی و جزئیات پرونده مالیاتی"
    >
      {/* Top Bar */}
      <header className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] border-b border-slate-200 dark:border-[#2F6BFF]/35 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 border border-[#1E3B2F] dark:border-[#2F6BFF]/45 flex items-center justify-center shrink-0">
            <History className="w-4 h-4 text-[#F4EAD5] dark:text-[#90AEFF]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              <span className="truncate">{businessName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1E3B2F] dark:text-[#90AEFF]">
                سال مالی {toPersianDigits(taxCase.fiscalYear)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {taxCase.taxType}
                {taxCase.season ? ` (فصل ${taxCase.season})` : ''}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] truncate">
              خط زمانی پرونده: {formatDocumentTitle(taxCase)} شماره{' '}
              {taxCase.documentNumber ? toPersianDigits(taxCase.documentNumber) : '—'}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onRequestDeleteChain && (
            <button
              type="button"
              onClick={onRequestDeleteChain}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap min-h-[38px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">حذف پرونده</span>
            </button>
          )}
          {lastActiveEvent && onVoidLastEvent && (
            <button
              type="button"
              onClick={() => {
                setVoidError('');
                setVoidPanelOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors whitespace-nowrap min-h-[38px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">برگشت آخرین اقدام</span>
            </button>
          )}
          {derived.allowedActions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWorkflow(taxCase);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap min-h-[38px] shadow-sm"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>تعیین وضعیت / ثبت رویداد</span>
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

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="max-w-6xl mx-auto space-y-5">
          {/* Soft-Void Rollback Drawer */}
          {voidPanelOpen && lastActiveEvent && (
            <section className="rounded-2xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/35 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-100">
                  <RotateCcw className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold">
                      برگشت آخرین اقدام: {EVENT_ACTION_CATALOG[lastActiveEvent.type]?.title ?? lastActiveEvent.type}{' '}
                      ({toPersianDigits(lastActiveEvent.eventDate)})
                    </p>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                      رویداد به‌صورت فیزیکی حذف نمی‌شود؛ با برچسب «برگشت‌خورده» در تاریخچه باقی می‌ماند و وضعیت، ارقام مؤثر و مهلت پرونده به مرحلهٔ قبل بازمی‌گردد.
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={voidReason}
                  onChange={(e) => {
                    setVoidReason(e.target.value);
                    setVoidError('');
                  }}
                  placeholder="دلیل برگشت آخرین اقدام (مثلاً اشتباه در تاریخ ابلاغ یا ارقام)..."
                  className="flex-1 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#090A10] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleConfirmVoid}
                    className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 text-xs font-bold"
                  >
                    تأیید برگشت اقدام
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVoidPanelOpen(false);
                      setVoidReason('');
                      setVoidError('');
                    }}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    انصراف
                  </button>
                </div>
              </div>
              {voidError && (
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  {voidError}
                </p>
              )}
            </section>
          )}

          {/* System Proposal Banner for expired initial assessment */}
          {derived.pendingNoActionProposal && (
            <section className="rounded-2xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-100">
                <BellRing className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    پیشنهاد سیستم: مهلت قانونی اعتراض به برگ ({toPersianDigits(derived.nextDueDate)}) سپری شده است.
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                    تغییر وضعیت خودکار انجام نشده است؛ در صورت عدم اقدام مودی می‌توانید رویداد «پایان مهلت بدون اقدام» را ثبت کنید.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWorkflow(taxCase, 'deadline_expired_no_action');
                }}
                className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-bold shrink-0"
              >
                ثبت «پایان مهلت بدون اقدام»
              </button>
            </section>
          )}

          {/* Executive Summary Row */}
          <section className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                وضعیت فعلی پرونده
              </p>
              <p className="mt-1 text-sm font-extrabold text-[#1E3B2F] dark:text-[#90AEFF]">
                {derived.statusLabel}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {derived.isClosed
                  ? 'پرونده مختومه'
                  : derived.isFinalized
                    ? 'برگ قطعی صادرشده'
                    : derived.isInDispute
                      ? 'در جریان رسیدگی / اعتراض'
                      : 'در انتظار اقدام'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                بدهی مالیاتی مؤثر فعلی
              </p>
              <p className="mt-1 text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] tabular-nums">
                {formatRials(derived.effectiveDebtRials)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                مبنا: آخرین نسخهٔ مؤثر ارقام
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                مهلت / سررسید بعدی
              </p>
              {derived.nextDeadline.date ? (
                <>
                  <p className="mt-1 text-sm font-bold font-mono-num text-[#1E3B2F] dark:text-[#F6F4EE]">
                    {toPersianDigits(derived.nextDeadline.date)}
                    {dueBadge && (
                      <span className={`text-[11px] mr-1.5 ${dueBadge.className}`}>
                        ({dueBadge.label})
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {derived.nextDeadline.label}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs font-bold text-slate-600 dark:text-slate-300">
                  {derived.nextDeadline.label}
                </p>
              )}
              {derived.nextDeadline.reminderDate && (
                <p className="mt-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 font-mono-num">
                  یادآور سیستم: {toPersianDigits(derived.nextDeadline.reminderDate)}
                </p>
              )}
              {derived.nextDeadline.note && (
                <p className="mt-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                  * {derived.nextDeadline.note}
                </p>
              )}
              {derived.informationalDeadline?.date && (
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 font-mono-num">
                  اطلاع‌رسانی: {toPersianDigits(derived.informationalDeadline.date)} ({derived.informationalDeadline.label})
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                تعداد رویدادهای ثبت‌شده
              </p>
              <p className="mt-1 text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] tabular-nums">
                {toPersianDigits(derived.activeEvents.length)} رویداد فعال
              </p>
              {voidedCount > 0 && (
                <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                  {toPersianDigits(voidedCount)} رویداد برگشت‌خورده
                </p>
              )}
            </div>
          </section>

          {/* Legal Notes Banner */}
          {derived.notes.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-[#2F6BFF]/35 bg-[#EDE0C6]/65 dark:bg-[#111B3D]/60 px-4 py-3 space-y-1.5">
              {derived.notes.map((note) => (
                <div
                  key={note}
                  className="flex items-start gap-2 text-xs text-[#1E3B2F] dark:text-[#F6F4EE]"
                >
                  <Info className="w-4 h-4 text-[#1E3B2F] dark:text-[#90AEFF] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{note}</span>
                </div>
              ))}
            </section>
          )}

          {/* 5-Step Horizontal Legal Stepper */}
          <section className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 p-4">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-3">
              مسیر پیشرفت پرونده
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {HORIZONTAL_STAGE_STEPS.map((stepLabel, idx) => {
                const done = idx < derived.stepIndex;
                const current = idx === derived.stepIndex;
                return (
                  <div
                    key={stepLabel}
                    className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${
                      current
                        ? 'border-[#1E3B2F] bg-[#EDE0C6] dark:border-[#2F6BFF] dark:bg-[#111B3D]'
                        : done
                          ? 'border-slate-200 dark:border-[#2F6BFF]/35 bg-[#F4EAD5]/70 dark:bg-[#090A10]/60'
                          : 'border-slate-200/70 dark:border-slate-800 bg-[#F4EAD5]/35 dark:bg-[#090A10]/30 opacity-75'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                        current
                          ? 'bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white'
                          : done
                            ? 'bg-[#1E3B2F]/15 text-[#1E3B2F] dark:bg-[#2F6BFF]/25 dark:text-[#90AEFF]'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {done ? '✓' : toPersianDigits(idx + 1)}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {stepLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Effective Figures Version */}
          <section className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE]">
                ارقام مؤثر فعلی پرونده
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                آخرین نسخهٔ معتبر مالیاتی (بدون بازنویسی سوابق قبلی)
              </span>
            </div>
            <FiguresSnapshotGrid figures={derived.effectiveFigures} />
          </section>

          {/* Chronological Events (Newest First) */}
          {derived.allEventsNewestFirst.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE]">
                  رویدادهای ثبت‌شده پس از ابلاغ برگ (به ترتیب از جدیدترین)
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  مجموع {toPersianDigits(derived.allEventsNewestFirst.length)} رویداد
                </span>
              </div>

              {derived.allEventsNewestFirst.map((evt, idx) => {
                const {subtitle, tags} = getEventBadgeAndDetails(evt);
                const isVoided = Boolean(evt.voided);
                return (
                  <article
                    key={evt.id}
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      isVoided
                        ? 'bg-slate-100/70 dark:bg-slate-900/50 border-slate-300 dark:border-slate-800 opacity-75'
                        : 'bg-[#FAF4E6] dark:bg-[#0E1630] border-slate-200 dark:border-[#2F6BFF]/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                            #{toPersianDigits(derived.allEventsNewestFirst.length - idx)}
                          </span>
                          <h4
                            className={`text-sm font-extrabold ${
                              isVoided
                                ? 'line-through text-slate-500 dark:text-slate-400'
                                : 'text-[#1E3B2F] dark:text-white'
                            }`}
                          >
                            {subtitle}
                          </h4>
                          {isVoided && (
                            <span className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                              برگشت‌خورده (Voided)
                            </span>
                          )}
                          {evt.outOfDeadline && (
                            <span className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                              خارج از مهلت قانونی
                            </span>
                          )}
                          {tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-lg border border-slate-200 dark:border-[#2F6BFF]/40 bg-[#F4EAD5]/70 dark:bg-[#111B3D] px-2 py-0.5 text-[10px] font-semibold text-[#1E3B2F] dark:text-[#90AEFF]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300 font-mono-num">
                          <span>تاریخ رویداد: {toPersianDigits(evt.eventDate)}</span>
                          {evt.issueDate && (
                            <span>تاریخ صدور: {toPersianDigits(evt.issueDate)}</span>
                          )}
                          {evt.notificationDate && (
                            <span>تاریخ ابلاغ: {toPersianDigits(evt.notificationDate)}</span>
                          )}
                          {evt.documentNumber && (
                            <span>شماره: {toPersianDigits(evt.documentNumber)}</span>
                          )}
                          {evt.hearingDate && (
                            <span className="text-amber-700 dark:text-amber-300">
                              جلسه: {toPersianDigits(evt.hearingDate)}
                              {evt.hearingTime ? ` ساعت ${toPersianDigits(evt.hearingTime)}` : ''}
                              {evt.hearingLocation ? ` (${evt.hearingLocation})` : ''}
                            </span>
                          )}
                          {evt.expertName && (
                            <span>
                              کارشناس: {evt.expertName}
                              {evt.expertExecutionDate
                                ? ` · اجرا ${toPersianDigits(evt.expertExecutionDate)}`
                                : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      {evt.attachment && (
                        <button
                          type="button"
                          onClick={() => onPreviewAttachment(evt.attachment!)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 bg-[#EDE0C6] dark:bg-[#111B3D] px-2.5 py-1.5 text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] hover:opacity-90 shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>مشاهده پیوست</span>
                        </button>
                      )}
                    </div>

                    {evt.expertResult && (
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        <span className="font-bold">نتیجه قرار:</span> {evt.expertResult}
                      </p>
                    )}

                    {evt.outOfDeadlineNote && (
                      <p className="text-[11px] text-rose-700 dark:text-rose-300">
                        <span className="font-bold">توضیح تأخیر:</span> {evt.outOfDeadlineNote}
                      </p>
                    )}

                    {evt.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {evt.description}
                      </p>
                    )}

                    {isVoided && (
                      <p className="text-[11px] text-amber-800 dark:text-amber-300">
                        <span className="font-bold">علت برگشت:</span> {evt.voidReason || '—'}
                      </p>
                    )}

                    {evt.figures && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-[#2F6BFF]/25">
                        <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          نسخهٔ ارقام ثبت‌شده در این رویداد:
                        </p>
                        <FiguresSnapshotGrid figures={evt.figures} compact />
                      </div>
                    )}
                    {!evt.figures && evt.finalAmountRials !== undefined && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-[#2F6BFF]/25 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">مبلغ قطعی ثبت‌شده: </span>
                        <span className="font-extrabold tabular-nums text-[#1E3B2F] dark:text-white">
                          {formatRials(evt.finalAmountRials)}
                        </span>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          )}

          {/* Root Assessment Card (Base Registered Document) */}
          <article className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] border border-slate-200 dark:border-[#2F6BFF]/40 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-[#2F6BFF]/25">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      ثبت پایه: {formatDocumentTitle(taxCase)}
                    </h3>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="font-mono-num text-slate-600 dark:text-slate-300">
                      شماره:{' '}
                      {taxCase.documentNumber
                        ? toPersianDigits(taxCase.documentNumber)
                        : '—'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                    صدور: {toPersianDigits(taxCase.issueDate)} · ابلاغ:{' '}
                    {toPersianDigits(taxCase.notificationDate || taxCase.issueDate)}
                    {taxCase.notificationType ? ` (${taxCase.notificationType})` : ''} · مهلت اولیه ثبت‌شده:{' '}
                    {toPersianDigits(taxCase.dueDate)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {rootAttachments.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewAttachment(rootAttachments[rootAttachments.length - 1])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 bg-[#EDE0C6] dark:bg-[#111B3D] px-2.5 py-1.5 text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] hover:opacity-90"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>پیوست برگ اولیه</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditCase(taxCase);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>مشاهده / ویرایش برگ</span>
                </button>
                {guard.allowed ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteRoot((prev) => !prev)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    aria-label="حذف پرونده"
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

            {confirmDeleteRoot && (
              <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2 text-rose-900 dark:text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>آیا مطمئن هستید که این پرونده و تمام رویدادهای آن حذف شود؟</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteCase(taxCase.id);
                      setConfirmDeleteRoot(false);
                      onClose();
                    }}
                    className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    بله، حذف شود
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteRoot(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    انصراف
                  </button>
                </div>
              </div>
            )}

            <FiguresSnapshotGrid
              figures={{
                taxableIncomeRials: taxCase.taxableIncomeRials,
                article105IncentiveRials: taxCase.article105IncentiveRials,
                assessedTaxRials: taxCase.assessedTaxRials,
                taxPenaltiesRials: taxCase.taxPenaltiesRials,
                taxExemptionRials: taxCase.taxExemptionRials,
                paidTaxRials: taxCase.paidTaxRials,
                goodComplianceRewardRials: taxCase.goodComplianceRewardRials,
                taxDebtRials: taxCase.taxDebtRials ?? taxCase.amountRials ?? 0,
              }}
            />

            {(taxCase.notes || rootAttachments.length > 0) && (
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {taxCase.notes && (
                  <div className="flex items-start gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{taxCase.notes}</span>
                  </div>
                )}
                {rootAttachments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Paperclip className="w-3 h-3" />
                      <span>اسناد برگ اولیه:</span>
                    </span>
                    {rootAttachments.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => onPreviewAttachment(att)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-teal-500 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        <Eye className="w-3 h-3 text-teal-700 dark:text-teal-400 shrink-0" />
                        <span className="truncate max-w-[180px]">{att.fileName}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
};
