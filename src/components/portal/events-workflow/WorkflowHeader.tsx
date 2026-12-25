import React from 'react';
import {History, MoreHorizontal, RotateCcw, Trash2, X} from 'lucide-react';
import {TaxCase, TaxCaseEvent} from '../../../types/tax';
import {formatDocumentTitle} from '../../../utils/caseChains';
import {DerivedTaxCaseState} from '../../../utils/caseLifecycle';
import {toPersianDigits} from '../../../utils/jalali';
import {SpecialistReferralButton} from '../SpecialistReferralModal';

interface WorkflowHeaderProps {
  businessName: string;
  taxCase: TaxCase;
  stageChipText: string;
  timingChipText: string;
  setMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  menuOpen: boolean;
  lastActiveEvent: TaxCaseEvent | null;
  onVoidLastEvent: ((taxCaseId: string, reason: string) => void) | undefined;
  setVoidError: React.Dispatch<React.SetStateAction<string>>;
  setVoidPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  tipDerived: DerivedTaxCaseState;
  setHistoryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  historyOpen: boolean;
  onRequestDeleteCase: ((taxCase: TaxCase) => void) | undefined;
  onClose: () => void;
  onOpenSpecialistReferral: ((taxCase: TaxCase) => void) | undefined;
}

export const WorkflowHeader: React.FC<WorkflowHeaderProps> = ({
  businessName,
  taxCase,
  stageChipText,
  timingChipText,
  setMenuOpen,
  menuOpen,
  lastActiveEvent,
  onVoidLastEvent,
  setVoidError,
  setVoidPanelOpen,
  tipDerived,
  setHistoryOpen,
  historyOpen,
  onRequestDeleteCase,
  onClose,
  onOpenSpecialistReferral,
}) => (
  <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-8 py-3">
    <div className="w-full flex flex-wrap items-center justify-between gap-3">
      {/* Right: Case Identity */}
      <div className="min-w-0">
        <p className="text-[11px] sm:text-xs text-[var(--p-text-muted)] truncate">
          {businessName} · {taxCase.taxType}
          {taxCase.season ? ` (${taxCase.season})` : ''} ·{' '}
          <span className="font-mono-num">
            {toPersianDigits(taxCase.fiscalYear)}
          </span>
        </p>
        <h2 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
          {formatDocumentTitle(taxCase)} شماره{' '}
          <span className="font-mono-num">
            {taxCase.documentNumber
              ? toPersianDigits(taxCase.documentNumber)
              : '—'}
          </span>
        </h2>
      </div>

      {/* Center/Left: 3 Status Chips + "..." Overflow Menu + Close */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <span className="inline-flex items-center rounded-lg bg-[var(--p-surface-container)] border border-[var(--p-primary)]/25 px-3 py-1 text-[11px] font-bold text-[var(--p-primary-text)]">
          {stageChipText}
        </span>
        <span className="inline-flex items-center rounded-lg bg-[var(--p-surface-low)] border border-[var(--p-border)] px-3 py-1 text-[11px] font-mono-num text-[var(--p-text-muted)]">
          {timingChipText}
        </span>

        {/* "..." Overflow Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="گزینه‌های بیشتر پرونده"
            className="w-9 h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] flex items-center justify-center text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute left-0 mt-1.5 w-52 z-20 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] shadow-lg py-1.5 text-xs">
                {lastActiveEvent && onVoidLastEvent && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setVoidError('');
                      setVoidPanelOpen((v) => !v);
                    }}
                    className="w-full text-right px-3.5 py-2 flex items-center gap-2 font-semibold text-[var(--p-warning-text)] hover:bg-[var(--p-warning-bg)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>برگشت آخرین اقدام</span>
                  </button>
                )}
                {tipDerived.allEventsNewestFirst.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setHistoryOpen((v) => !v);
                    }}
                    className="w-full text-right px-3.5 py-2 flex items-center gap-2 font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)]"
                  >
                    <History className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {historyOpen
                        ? 'بستن سوابق رویدادها'
                        : `مشاهده رویدادها (${toPersianDigits(tipDerived.allEventsNewestFirst.length)})`}
                    </span>
                  </button>
                )}
                {onRequestDeleteCase && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestDeleteCase(taxCase);
                    }}
                    className="w-full text-right px-3.5 py-2 flex items-center gap-2 font-semibold text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>حذف پرونده</span>
                  </button>
                )}
                <div className="my-1 border-t border-[var(--p-border)]" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onClose();
                  }}
                  className="w-full text-right px-3.5 py-2 flex items-center gap-2 font-semibold text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)]"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span>بستن پنجره</span>
                </button>
              </div>
            </>
          )}
        </div>

        {onOpenSpecialistReferral && (
          <SpecialistReferralButton
            compact
            count={taxCase.specialistReferrals?.length ?? 0}
            onClick={() => onOpenSpecialistReferral(taxCase)}
          />
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="بستن"
          className="h-8 px-2.5 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] inline-flex items-center gap-1 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">بستن</span>
        </button>
      </div>
    </div>
  </header>
);
