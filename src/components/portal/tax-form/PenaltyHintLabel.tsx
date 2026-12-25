import React from 'react';

// Short label for each statutory penalty item with hover hint.
export const PenaltyHintLabel: React.FC<{label: string; hint: string}> = ({
  label,
  hint,
}) => (
  <span className="relative inline-flex max-w-full align-top">
    <label
      className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1 truncate cursor-help"
      title={hint}
    >
      {label}
    </label>
    <span
      role="tooltip"
      className="pointer-events-none absolute bottom-full right-0 z-50 mb-0.5 hidden group-hover:block whitespace-nowrap rounded-lg bg-[var(--p-sidebar-bg)] border border-[var(--p-sidebar-border)] px-2 py-1 text-[10px] font-medium text-[var(--p-sidebar-text)] shadow-lg"
    >
      {hint}
    </span>
  </span>
);
