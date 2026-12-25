import React, {useMemo, useState} from 'react';
import {Check, Copy, History, ListOrdered, X} from 'lucide-react';
import {EVENT_ACTION_CATALOG} from '../../config/stageFlowConfig';
import {EntityType, TaxCase, TaxCaseEvent} from '../../types/tax';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {
  formatDocumentTitle,
  formatTaxTypeLabel,
  getEffectiveWorkflowStatus,
} from '../../utils/caseChains';
import {deriveTaxCaseState, resolveCaseEngine} from '../../utils/caseLifecycle';
import {getTodayJalaliString, toPersianDigits} from '../../utils/jalali';

interface CaseHistoryEntry {
  id: string;
  index: number;
  date: string;
  actionTitle: string;
  outcomeLabel?: string;
  resultingStatus: string;
}

function getEventOutcomeLabel(evt: TaxCaseEvent): string | undefined {
  switch (evt.type) {
    case 'art238_result':
      if (evt.art238Outcome === 'agreement') return 'توافق';
      if (evt.art238Outcome === 'agreement_referral')
        return 'توافق و ارجاع به هیأت';
      if (evt.art238Outcome === 'compliance') return 'تمکین';
      if (evt.art238Outcome === 'disagreement') return 'عدم توافق';
      return undefined;
    case 'board_verdict':
    case 'art251_verdict':
      if (evt.verdictOutcome === 'confirm_as_is') return 'تأیید عین';
      if (evt.verdictOutcome === 'adjust') return 'تعدیل مالیات';
      return undefined;
    case 'board_primary_post_verdict':
      if (evt.primaryPostVerdictChoice === 'objection') {
        const party = evt.objector ? ` · ${evt.objector}` : '';
        return `اعتراض (تجدیدنظر)${party}`;
      }
      if (evt.primaryPostVerdictChoice === 'no_objection') return 'عدم اعتراض';
      return undefined;
    case 'board_invite':
      if (evt.reinviteReasonKind === 'session_not_held')
        return 'تجدید دعوت (تشکیل نشدن جلسه)';
      if (evt.reinviteReasonKind === 'taxpayer_request')
        return 'تجدید دعوت (درخواست مودی)';
      return undefined;
    case 'supreme_verdict':
      if (evt.supremeOutcome === 'remand') return 'نقض و ارجاع به هم‌عرض';
      if (evt.supremeOutcome === 'affirm') return 'تأیید / عدم نقض';
      return undefined;
    case 'divan_verdict':
      if (evt.divanOutcome === 'remand') return 'نقض و ارجاع به هم‌عرض';
      if (evt.divanOutcome === 'reject') return 'رد شکایت';
      return undefined;
    case 'divan_direct_decision':
      return evt.directVerdictAccepted
        ? 'پذیرش رأی مستقیم'
        : 'عدم پذیرش / ارجاع به کارشناس';
    case 'divan_final_verdict':
      if (evt.divanOutcome === 'remand') return 'تعدیل / نقض';
      if (evt.divanOutcome === 'reject') return 'رد شکایت';
      return undefined;
    case 'executive_verdict_216':
      if (evt.executiveObjectionOutcome === 'confirm') return 'تأیید';
      if (evt.executiveObjectionOutcome === 'cancel_adjust')
        return 'ابطال / تعدیل';
      return undefined;
    case 'case_closed':
      return evt.closingReason || undefined;
    default:
      return undefined;
  }
}

interface CaseHistoryModalProps {
  taxCase: TaxCase;
  businessName: string;
  entityType?: EntityType;
  onClose: () => void;
}

export const CaseHistoryModal: React.FC<CaseHistoryModalProps> = ({
  taxCase,
  businessName,
  entityType,
  onClose,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, onClose);
  const [copied, setCopied] = useState(false);

  const todayStr = getTodayJalaliString();
  const isEvents = resolveCaseEngine(taxCase) === 'events';

  const currentStatus = useMemo(
    () =>
      isEvents
        ? deriveTaxCaseState(taxCase, todayStr, entityType).statusLabel
        : getEffectiveWorkflowStatus(taxCase),
    [taxCase, todayStr, entityType, isEvents],
  );

  const isClosed = useMemo(
    () =>
      isEvents
        ? deriveTaxCaseState(taxCase, todayStr, entityType).isClosed
        : false,
    [taxCase, todayStr, entityType, isEvents],
  );

  const entries = useMemo<CaseHistoryEntry[]>(() => {
    if (isEvents) {
      const activeEvents = (taxCase.events ?? []).filter((e) => !e.voided);
      return activeEvents.map((evt, idx) => {
        const prefix = activeEvents.slice(0, idx + 1);
        const derivedAfter = deriveTaxCaseState(
          {...taxCase, events: prefix},
          todayStr,
          entityType,
        );
        const date =
          evt.eventDate ||
          evt.notificationDate ||
          evt.issueDate ||
          taxCase.notificationDate ||
          '—';
        return {
          id: evt.id,
          index: idx + 1,
          date,
          actionTitle: EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type,
          outcomeLabel: getEventOutcomeLabel(evt),
          resultingStatus: derivedAfter.statusLabel,
        };
      });
    }

    const legacyEvents = taxCase.workflowEvents ?? [];
    if (legacyEvents.length === 0) {
      return [
        {
          id: 'initial',
          index: 1,
          date: taxCase.notificationDate || taxCase.issueDate || '—',
          actionTitle: `ثبت ${formatDocumentTitle(taxCase)}`,
          resultingStatus: getEffectiveWorkflowStatus(taxCase),
        },
      ];
    }

    return legacyEvents.map((evt, idx) => ({
      id: evt.id,
      index: idx + 1,
      date: evt.date || taxCase.notificationDate || '—',
      actionTitle: evt.title,
      outcomeLabel: evt.outcomeSummary || undefined,
      resultingStatus: evt.authorityLabel || getEffectiveWorkflowStatus(taxCase),
    }));
  }, [taxCase, todayStr, entityType, isEvents]);

  const handleCopy = async () => {
    const lines = entries.map((entry) => {
      const outcomePart = entry.outcomeLabel ? ` ← ${entry.outcomeLabel}` : '';
      return `${toPersianDigits(entry.index)}. ${toPersianDigits(entry.date)} — ${entry.actionTitle}${outcomePart} → ${entry.resultingStatus}`;
    });
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="تاریخچه پرونده"
      className="fixed inset-0 z-[75] w-screen h-dvh flex flex-col overflow-hidden focus:outline-none bg-[var(--p-bg)] text-[var(--p-text)]"
    >
      {/* Header */}
      <div className="shrink-0 px-4 sm:px-6 h-16 border-b border-[var(--p-sidebar-border)] flex items-center justify-between gap-3 bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] flex items-center justify-center shrink-0">
            <ListOrdered className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold truncate">
              تاریخچه پرونده
            </h2>
            <p className="text-[11px] text-[var(--p-sidebar-muted)] truncate">
              {businessName} ·{' '}
              {formatTaxTypeLabel(taxCase.taxType, taxCase.season)} · سال
              مالی {toPersianDigits(taxCase.fiscalYear)} ·{' '}
              {formatDocumentTitle(taxCase)}
              {taxCase.documentNumber
                ? ` شماره ${toPersianDigits(taxCase.documentNumber)}`
                : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن"
          className="p-1.5 rounded-lg text-[var(--p-sidebar-muted)] hover:text-[var(--p-sidebar-text)] hover:bg-white/10 transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Current Status Strip */}
      <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-[var(--p-border)] bg-[var(--p-surface-low)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[var(--p-text-muted)]">
          <History className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
          <span>
            وضعیت فعلی پرونده ({toPersianDigits(entries.length)} ثبت)
          </span>
        </div>
        <span
          className={`inline-flex items-center rounded-xl px-4 py-1.5 text-xs font-extrabold ${
            isClosed
              ? 'bg-[var(--p-tertiary)] text-white'
              : 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
          }`}
        >
          {currentStatus}
        </span>
      </div>

      {/* History List Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-[var(--p-bg)]">
        <section className="w-full rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--p-border)]/70">
                <h3 className="text-sm font-extrabold text-[var(--p-text)]">
                  تاریخچه
                </h3>
                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)] px-3 py-1.5 text-[11px] font-bold text-[var(--p-text)] transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--p-tertiary-text)]" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[var(--p-primary-text)]" />
                        <span>کپی تاریخچه</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {entries.length === 0 ? (
                <div className="py-10 text-center text-xs sm:text-sm text-[var(--p-text-muted)]">
                  هنوز اقدامی برای این پرونده ثبت نشده است.
                </div>
              ) : (
                <ol className="divide-y divide-[var(--p-border)]/60">
                  {entries.map((entry) => (
                    <li
                      key={entry.id}
                      className="py-2.5 px-2 rounded-lg hover:bg-[var(--p-surface-low)]/70 transition-colors flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xs sm:text-[13px] leading-relaxed"
                    >
                      <span className="font-mono-num font-bold text-[var(--p-primary-text)] tabular-nums shrink-0">
                        {toPersianDigits(entry.index)}.
                      </span>
                      <span className="font-mono-num text-[var(--p-text-muted)] tabular-nums shrink-0">
                        {toPersianDigits(entry.date)}
                      </span>
                      <span
                        className="text-[var(--p-text-muted)] shrink-0"
                        aria-hidden="true"
                      >
                        —
                      </span>
                      <span className="font-bold text-[var(--p-text)]">
                        {entry.actionTitle}
                      </span>
                      {entry.outcomeLabel && (
                        <>
                          <span
                            className="text-[var(--p-text-muted)] shrink-0"
                            aria-hidden="true"
                          >
                            ←
                          </span>
                          <span className="font-semibold text-[var(--p-primary-text)]">
                            {entry.outcomeLabel}
                          </span>
                        </>
                      )}
                      <span
                        className="text-[var(--p-text-muted)] shrink-0"
                        aria-hidden="true"
                      >
                        →
                      </span>
                      <span className="text-[var(--p-text-muted)] font-medium">
                        {entry.resultingStatus}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
        </section>
      </div>

      {/* Footer */}
      <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-[var(--p-border)] bg-[var(--p-surface-card)] flex items-center justify-between gap-3">
        <span className="text-[11px] text-[var(--p-text-muted)] font-mono-num">
          مجموع مراحل ثبت‌شده: {toPersianDigits(entries.length)}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-5 h-9 text-xs font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
        >
          بستن
        </button>
      </div>
    </div>
  );
};
