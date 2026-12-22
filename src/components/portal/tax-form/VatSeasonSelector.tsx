import React from 'react';
import {TaxSeason, TAX_SEASONS} from '../../../types/tax';

export interface VatSeasonTab {
  season: TaxSeason;
  isActive: boolean;
  hasError: boolean;
  onClick: () => void;
}

export interface VatSeasonSelectorProps {
  activeSeasonTab: TaxSeason;
  onTabChange: (season: TaxSeason) => void;
  tabs: VatSeasonTab[];
}

export const VatSeasonSelector: React.FC<VatSeasonSelectorProps> = ({tabs}) => {
  return (
    <div
      role="tablist"
      aria-label="فصل‌ها"
      className="grid grid-cols-4 gap-1.5 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-1.5"
    >
      {tabs.map((tab) => (
        <button
          key={tab.season}
          type="button"
          role="tab"
          aria-selected={tab.isActive}
          onClick={tab.onClick}
          className={`relative rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
            tab.isActive
              ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] shadow-sm'
              : 'bg-[var(--p-surface-card)] text-[var(--p-text-muted)] border border-[var(--p-border)] hover:text-[var(--p-text)]'
          }`}
        >
          {tab.season}
          {tab.hasError && (
            <span className="absolute top-0.5 left-0.5 w-1.5 h-1.5 rounded-full bg-[var(--p-error)]" />
          )}
        </button>
      ))}
    </div>
  );
};