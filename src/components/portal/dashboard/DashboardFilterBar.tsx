import React from 'react';
import {Search} from 'lucide-react';
import {TaxType, TaxDocumentType, TAX_TYPES, TAX_DOCUMENT_TYPES} from '../../../types/tax';

export interface DashboardFilterBarProps {
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  filterYear: number | null;
  onFilterYearChange: (y: number | null) => void;
  filterTaxType: TaxType | 'all';
  onFilterTaxTypeChange: (t: TaxType | 'all') => void;
  filterDocType: TaxDocumentType | 'all';
  onFilterDocTypeChange: (d: TaxDocumentType | 'all') => void;
  quickFilter: string;
  onQuickFilterChange: (f: string) => void;
  showReset: boolean;
  onReset: () => void;
}

export const DashboardFilterBar: React.FC<DashboardFilterBarProps> = ({
  searchQuery,
  onSearchQueryChange,
  filterTaxType,
  onFilterTaxTypeChange,
  filterDocType,
  onFilterDocTypeChange,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[var(--p-border)]">
      <div className="relative">
        <Search className="w-[18px] h-[18px] text-[var(--p-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder="جستجو در شماره برگه، کارشناس یا توضیحات..."
          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] pr-10 pl-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[40px]"
        />
      </div>

      <select
        value={filterTaxType}
        onChange={(e) => onFilterTaxTypeChange(e.target.value as TaxType | 'all')}
        className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[40px]"
      >
        <option value="all">همه انواع مالیات</option>
        {TAX_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>

      <div className="flex items-center gap-2">
        <select
          value={filterDocType}
          onChange={(e) =>
            onFilterDocTypeChange(e.target.value as TaxDocumentType | 'all')
          }
          className="flex-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[40px]"
        >
          <option value="all">همه انواع اوراق</option>
          {TAX_DOCUMENT_TYPES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};