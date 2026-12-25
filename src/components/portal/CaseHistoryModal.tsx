import React, {useMemo, useState} from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  History,
  ListOrdered,
  Loader2,
  X,
} from 'lucide-react';
import {EntityType, TaxCase} from '../../types/tax';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {
  buildCaseHistoryData,
  exportCaseHistoryExcel,
  exportCaseHistoryPdf,
} from '../../utils/caseExports';
import {
  formatDocumentTitle,
  formatTaxTypeLabel,
} from '../../utils/caseChains';
import {getTodayJalaliString, toPersianDigits} from '../../utils/jalali';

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
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const todayStr = getTodayJalaliString();

  const {entries, currentStatus, isClosed} = useMemo(
    () => buildCaseHistoryData(taxCase, todayStr, entityType),
    [taxCase, todayStr, entityType],
  );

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

  const handleExportExcel = async () => {
    if (exportingExcel || entries.length === 0) return;
    setExportingExcel(true);
    try {
      await exportCaseHistoryExcel({taxCase, businessName, entityType});
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    if (exportingPdf || entries.length === 0) return;
    setExportingPdf(true);
    try {
      await exportCaseHistoryPdf({taxCase, businessName, entityType});
    } finally {
      setExportingPdf(false);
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
          className="no-print p-1.5 rounded-lg text-[var(--p-sidebar-muted)] hover:text-[var(--p-sidebar-text)] hover:bg-white/10 transition-colors shrink-0"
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
      <div className="case-history-scroll flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-[var(--p-bg)]">
        <section className="w-full rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--p-border)]/70">
                <h3 className="text-sm font-extrabold text-[var(--p-text)]">
                  تاریخچه
                </h3>
                {entries.length > 0 && (
                  <div className="no-print flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      disabled={exportingPdf}
                      title="دانلود PDF"
                      aria-label="دانلود PDF"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-error-bg)] disabled:opacity-60 disabled:cursor-wait text-[var(--p-error-text)] transition-colors"
                    >
                      {exportingPdf ? (
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileText className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportExcel}
                      disabled={exportingExcel}
                      title="دانلود اکسل (.xlsx)"
                      aria-label="دانلود اکسل"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-tertiary-bg)] disabled:opacity-60 disabled:cursor-wait text-[var(--p-tertiary-text)] transition-colors"
                    >
                      {exportingExcel ? (
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)] px-3 h-8 text-[11px] font-bold text-[var(--p-text)] transition-colors"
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
                  </div>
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
      <div className="no-print shrink-0 px-4 sm:px-6 py-3 border-t border-[var(--p-border)] bg-[var(--p-surface-card)] flex items-center justify-between gap-3">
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
