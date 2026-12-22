import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Building2,
  FileText,
  Search,
  X,
} from 'lucide-react';
import {Business, TaxCase} from '../../types/tax';
import {
  formatDocumentTitle,
  getEffectiveWorkflowStatus,
} from '../../utils/caseChains';
import {
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';

interface GlobalQuickSearchProps {
  isOpen: boolean;
  onClose: () => void;
  businesses: Business[];
  taxCases: TaxCase[];
  onSelectBusiness: (businessId: string) => void;
  onSelectCase: (taxCase: TaxCase) => void;
}

function normalizeQuery(text: string): string {
  return toEnglishDigits(text).trim().toLowerCase();
}

export const GlobalQuickSearch: React.FC<GlobalQuickSearchProps> = ({
  isOpen,
  onClose,
  businesses,
  taxCases,
  onSelectBusiness,
  onSelectCase,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const businessMap = useMemo(() => {
    const map = new Map<string, Business>();
    for (const b of businesses) map.set(b.id, b);
    return map;
  }, [businesses]);

  const myTaxCases = useMemo(
    () => taxCases.filter((c) => businessMap.has(c.businessId)),
    [taxCases, businessMap],
  );

  const normalized = normalizeQuery(query);

  const matchedBusinesses = useMemo(() => {
    if (!normalized) return businesses.slice(0, 5);
    return businesses
      .filter((b) =>
        normalizeQuery(
          `${b.name} ${b.nationalId} ${b.economicCode} ${b.city}`,
        ).includes(normalized),
      )
      .slice(0, 6);
  }, [businesses, normalized]);

  const matchedCases = useMemo(() => {
    if (!normalized) return myTaxCases.slice(0, 6);
    return myTaxCases
      .filter((c) => {
        const bizName = businessMap.get(c.businessId)?.name ?? '';
        const haystack = normalizeQuery(
          `${bizName} ${formatDocumentTitle(c)} ${c.documentNumber} ${c.taxType} ${c.fiscalYear} ${c.season ?? ''} ${getEffectiveWorkflowStatus(c)} ${c.dueDate}`,
        );
        return haystack.includes(normalized);
      })
      .slice(0, 8);
  }, [myTaxCases, businessMap, normalized]);

  if (!isOpen) return null;

  const hasResults = matchedBusinesses.length > 0 || matchedCases.length > 0;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="جستجوی سریع پرونده‌ها و کسب‌وکارها"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[85] bg-slate-950/55 backdrop-blur-xs p-4 sm:pt-20 flex items-start justify-center"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
        {/* Search Input Header */}
        <div className="h-14 px-4 border-b border-[var(--p-border)] flex items-center gap-3 shrink-0">
          <Search
            className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی شماره برگ، نام کسب‌وکار، سال مالی یا نوع مالیات..."
            className="flex-1 min-w-0 bg-transparent text-sm text-[var(--p-text)] placeholder:text-[var(--p-text-muted)] focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2 py-0.5 text-[10px] font-mono-num text-[var(--p-text-muted)]">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جستجو"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {!hasResults ? (
            <div className="py-10 text-center text-xs text-[var(--p-text-muted)]">
              نتیجه‌ای برای «{query}» پیدا نشد.
            </div>
          ) : (
            <>
              {matchedBusinesses.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-bold text-[var(--p-text-muted)]">
                    کسب‌وکارها ({toPersianDigits(matchedBusinesses.length)})
                  </p>
                  {matchedBusinesses.map((biz) => (
                    <button
                      key={biz.id}
                      type="button"
                      onClick={() => {
                        onSelectBusiness(biz.id);
                        onClose();
                      }}
                      className="w-full rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 text-right hover:bg-[var(--p-surface-low)] transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-[var(--p-surface-container)] text-[var(--p-primary-text)] flex items-center justify-center shrink-0">
                          <Building2 className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-[var(--p-text)] truncate">
                            {biz.name}
                          </span>
                          <span className="block text-[11px] text-[var(--p-text-muted)] font-mono-num tabular-nums truncate">
                            شخص {biz.entityType} · {toPersianDigits(biz.nationalId)}
                          </span>
                        </span>
                      </span>
                      <ArrowLeft className="w-4 h-4 text-[var(--p-text-muted)] shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {matchedCases.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-bold text-[var(--p-text-muted)]">
                    پرونده‌ها و اوراق مالیاتی ({toPersianDigits(matchedCases.length)})
                  </p>
                  {matchedCases.map((tc) => {
                    const bizName = businessMap.get(tc.businessId)?.name ?? '';
                    const debt = tc.taxDebtRials ?? tc.amountRials;
                    return (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() => {
                          onSelectCase(tc);
                          onClose();
                        }}
                        className="w-full rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 text-right hover:bg-[var(--p-surface-low)] transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-[var(--p-surface-low)] border border-[var(--p-border)] text-[var(--p-text-muted)] flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-bold text-[var(--p-text)] truncate">
                              {formatDocumentTitle(tc)} · {tc.taxType}
                              {tc.season ? ` (${tc.season})` : ''} · سال{' '}
                              <span className="font-mono-num tabular-nums">
                                {toPersianDigits(tc.fiscalYear)}
                              </span>
                            </span>
                            <span className="block text-[11px] text-[var(--p-text-muted)] truncate">
                              {bizName}
                              {tc.documentNumber
                                ? ` · شماره ${toPersianDigits(tc.documentNumber)}`
                                : ''}
                              {' · '}
                              {getEffectiveWorkflowStatus(tc)}
                            </span>
                          </span>
                        </span>
                        <span className="text-[11px] font-bold text-[var(--p-primary-text)] tabular-nums shrink-0 whitespace-nowrap">
                          {formatRials(debt)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
