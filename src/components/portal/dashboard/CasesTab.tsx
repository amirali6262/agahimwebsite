import React from 'react';
import {FilterX, FolderPlus, Plus, Search} from 'lucide-react';
import {
  TAX_DOCUMENT_TYPES,
  TAX_TYPES,
  TaxCase,
  TaxDocumentType,
  TaxType,
} from '../../../types/tax';
import {TaxCaseChain} from '../../../utils/caseChains';
import {toPersianDigits} from '../../../utils/jalali';
import {
  QuickCaseFilterCounts,
  QuickCaseFilterId,
  QuickCaseFilters,
} from '../QuickCaseFilters';
import {CaseBucket} from './types';

interface CasesTabProps {
  cases: TaxCase[];
  handleOpenNewCase: (presetTaxType?: TaxType) => void;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  filterYear: number | null;
  setFilterYear: React.Dispatch<React.SetStateAction<number | null>>;
  populatedYears: number[];
  filterTaxType: TaxType | 'all';
  setFilterTaxType: React.Dispatch<React.SetStateAction<TaxType | 'all'>>;
  filterDocType: TaxDocumentType | 'all';
  setFilterDocType: React.Dispatch<React.SetStateAction<TaxDocumentType | 'all'>>;
  setCaseBucket: React.Dispatch<React.SetStateAction<CaseBucket>>;
  caseBucket: CaseBucket;
  bucketCounts: Record<CaseBucket, number>;
  resetFilters: () => void;
  quickFilter: QuickCaseFilterId;
  quickFilterCounts: QuickCaseFilterCounts;
  setQuickFilter: React.Dispatch<React.SetStateAction<QuickCaseFilterId>>;
  visibleChains: TaxCaseChain[];
  renderChainsTable: (items: TaxCaseChain[]) => React.JSX.Element;
}

export const CasesTab: React.FC<CasesTabProps> = ({
  cases,
  handleOpenNewCase,
  searchQuery,
  setSearchQuery,
  filterYear,
  setFilterYear,
  populatedYears,
  filterTaxType,
  setFilterTaxType,
  filterDocType,
  setFilterDocType,
  setCaseBucket,
  caseBucket,
  bucketCounts,
  resetFilters,
  quickFilter,
  quickFilterCounts,
  setQuickFilter,
  visibleChains,
  renderChainsTable,
}) => (
  <div className="space-y-4">
    {cases.length === 0 ? (
      <div className="rounded-2xl bg-[var(--p-surface-card)] border border-dashed border-[var(--p-border)] py-16 px-6 text-center">
        <FolderPlus className="w-12 h-12 mx-auto text-[var(--p-text-muted)] opacity-60" />
        <h2 className="mt-4 text-lg font-bold text-[var(--p-text)]">
          هنوز پرونده یا برگه مالیاتی ثبت نشده است
        </h2>
        <p className="mt-2 text-sm text-[var(--p-text-muted)] max-w-md mx-auto leading-relaxed">
          برای مشاهده فهرست داده‌ها و پیگیری مراحل قانونی، اولین پرونده
          مالیاتی خود را ثبت کنید.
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
      <>
        {/* Compact Two-Row Data Filter Toolbar */}
        <div className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3.5 py-3 space-y-2.5">
          {/* Row 1: Search + Selects + Bucket Segmented Control + Clear */}
          <div className="flex flex-wrap xl:flex-nowrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[var(--p-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در شماره برگ، کارشناس یا توضیحات..."
                className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] pr-9 pl-3 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
              />
            </div>

            <select
              value={filterYear === null ? 'all' : String(filterYear)}
              onChange={(e) =>
                setFilterYear(
                  e.target.value === 'all'
                    ? null
                    : Number(e.target.value),
                )
              }
              aria-label="فیلتر سال مالی"
              className="shrink-0 h-9 min-w-[116px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
            >
              <option value="all">همه سال‌ها</option>
              {populatedYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {toPersianDigits(yr)}
                </option>
              ))}
            </select>

            <select
              value={filterTaxType}
              onChange={(e) =>
                setFilterTaxType(e.target.value as TaxType | 'all')
              }
              aria-label="فیلتر نوع مالیات"
              className="shrink-0 h-9 min-w-[138px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
            >
              <option value="all">همه انواع مالیات</option>
              {TAX_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={filterDocType}
              onChange={(e) =>
                setFilterDocType(
                  e.target.value as TaxDocumentType | 'all',
                )
              }
              aria-label="فیلتر نوع اوراق"
              className="shrink-0 h-9 min-w-[118px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
            >
              <option value="all">همه اوراق</option>
              {TAX_DOCUMENT_TYPES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {/* Bucket Segmented Control: همه / جاری / بایگانی */}
            <div className="shrink-0 inline-flex items-center gap-0.5 p-0.5 h-9 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)]">
              <button
                type="button"
                onClick={() => setCaseBucket('all')}
                className={`px-2.5 h-full rounded-lg text-xs transition-all whitespace-nowrap tabular-nums ${
                  caseBucket === 'all'
                    ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] font-bold shadow-sm'
                    : 'text-[var(--p-text-muted)] font-semibold hover:text-[var(--p-text)]'
                }`}
              >
                همه ({toPersianDigits(bucketCounts.all)})
              </button>
              <button
                type="button"
                onClick={() => setCaseBucket('active')}
                className={`px-2.5 h-full rounded-lg text-xs transition-all whitespace-nowrap tabular-nums ${
                  caseBucket === 'active'
                    ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] font-bold shadow-sm'
                    : 'text-[var(--p-text-muted)] font-semibold hover:text-[var(--p-text)]'
                }`}
              >
                جاری ({toPersianDigits(bucketCounts.active)})
              </button>
              <button
                type="button"
                onClick={() => setCaseBucket('archived')}
                className={`px-2.5 h-full rounded-lg text-xs transition-all whitespace-nowrap tabular-nums ${
                  caseBucket === 'archived'
                    ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] font-bold shadow-sm'
                    : 'text-[var(--p-text-muted)] font-semibold hover:text-[var(--p-text)]'
                }`}
              >
                بایگانی ({toPersianDigits(bucketCounts.archived)})
              </button>
            </div>

            <button
              type="button"
              onClick={resetFilters}
              disabled={
                !searchQuery &&
                filterYear === null &&
                filterDocType === 'all' &&
                filterTaxType === 'all' &&
                quickFilter === 'all' &&
                caseBucket === 'all'
              }
              className="shrink-0 inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
            >
              <FilterX
                className="w-3.5 h-3.5 text-[var(--p-text-muted)] shrink-0"
                aria-hidden="true"
              />
              <span>پاک کردن</span>
            </button>
          </div>

          {/* Row 2: Compact Quick Filters + Inline Count Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--p-border)]/70">
            <QuickCaseFilters
              compact
              activeFilter={quickFilter}
              counts={quickFilterCounts}
              onChange={(next) => {
                setQuickFilter(next);
                if (next !== 'all') {
                  setCaseBucket('all');
                }
              }}
            />
            <p className="text-xs font-medium text-[var(--p-text-muted)] tabular-nums whitespace-nowrap">
              نمایش {toPersianDigits(visibleChains.length)} پرونده از
              مجموع {toPersianDigits(cases.length)} برگ
            </p>
          </div>
        </div>

        {/* Chains Table or Empty State */}
        {visibleChains.length === 0 ? (
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] py-12 px-6 text-center space-y-3">
            <p className="text-sm font-bold text-[var(--p-text)]">
              {caseBucket === 'active' && bucketCounts.archived > 0
                ? 'پرونده جاری در این بخش وجود ندارد؛ موارد قطعی‌شده در بخش «قطعی و بایگانی» قرار دارند.'
                : 'پرونده‌ای مطابق با این فیلترها یافت نشد.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {caseBucket === 'active' &&
                bucketCounts.archived > 0 && (
                  <button
                    type="button"
                    onClick={() => setCaseBucket('archived')}
                    className="rounded-xl border border-[var(--p-primary)]/40 bg-[var(--p-surface-container)] px-4 py-2 text-xs font-semibold text-[var(--p-primary-text)] hover:opacity-90 transition-opacity"
                  >
                    مشاهده قطعی و بایگانی (
                    {toPersianDigits(bucketCounts.archived)})
                  </button>
                )}
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:underline px-3 py-2"
              >
                بازنشانی فیلترها
              </button>
            </div>
          </div>
        ) : (
          renderChainsTable(visibleChains)
        )}
      </>
    )}
  </div>
);
