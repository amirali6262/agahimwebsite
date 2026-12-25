import React from 'react';
import {FormattedNumberInput} from '../../common/FormattedNumberInput';
import {formatRials} from '../../../utils/jalali';
import {
  buildTerminalInputs,
  CaseRowDraft,
  computeTerminalTotals,
  TERMINAL_ROWS,
  TerminalRowFieldKey,
  TerminalRowKey,
} from './formDrafts';

interface TerminalFinancialSectionProps {
  row: CaseRowDraft;
  isEditing: boolean;
  onChangeTerminalField: (
    rowId: string,
    rowKey: TerminalRowKey,
    field: TerminalRowFieldKey,
    value: string,
  ) => void;
}

export const TerminalFinancialSection: React.FC<
  TerminalFinancialSectionProps
> = ({row, isEditing, onChangeTerminalField}) => {
  const rowInputs = row.terminalInputs ?? buildTerminalInputs(null);
  const totals = computeTerminalTotals(rowInputs);
  const readOnlyCellClass =
    'min-h-[32px] rounded-lg border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2 flex items-center justify-between gap-1';

  const renderCellInput = (
    rowKey: TerminalRowKey,
    field: TerminalRowFieldKey,
    ariaLabel: string,
  ) => (
    <FormattedNumberInput
      compact
      unitLabel=""
      value={rowInputs[rowKey][field]}
      disabled={!isEditing}
      onChange={(val) => onChangeTerminalField(row.rowId, rowKey, field, val)}
      ariaLabel={ariaLabel}
    />
  );

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-2">
      <div className="overflow-x-auto rounded-xl border border-[var(--p-border)]">
        <table className="w-full text-right border-collapse min-w-[860px]">
          <thead>
            <tr className="bg-[var(--p-surface-low)] border-b border-[var(--p-border)] text-[11px] font-bold text-[var(--p-text)]">
              <th className="py-2 px-2 whitespace-nowrap w-[1%]">
                موضوع جریمه
              </th>
              <th className="py-2 px-2 leading-snug min-w-[150px]">
                مأخذ مشمول جریمه (مجموع فروش/ صورتحساب) - سیستمی
              </th>
              <th className="py-2 px-2 leading-snug min-w-[150px]">
                مأخذ مشمول جریمه (مجموع فروش/ صورتحساب) - دستی
              </th>
              <th className="py-2 px-2 whitespace-nowrap min-w-[120px]">
                جریمه
              </th>
              <th className="py-2 px-2 whitespace-nowrap min-w-[110px]">
                میزان بخشودگی
              </th>
              <th className="py-2 px-2 whitespace-nowrap min-w-[140px] text-[var(--p-primary-text)]">
                جریمه قابل پرداخت
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--p-border)]/60 text-xs">
            {TERMINAL_ROWS.map((def) => {
              const calc = totals.rows[def.key];
              return (
                <tr key={def.key} className="align-middle">
                  <td className="py-1 px-2 text-[11px] font-bold text-[var(--p-text)] whitespace-nowrap">
                    {def.label}
                  </td>
                  <td className="py-1 px-1.5">
                    {renderCellInput(
                      def.key,
                      'systemBase',
                      `مأخذ سیستمی - ${def.label}`,
                    )}
                  </td>
                  <td className="py-1 px-1.5">
                    {renderCellInput(
                      def.key,
                      'manualBase',
                      `مأخذ دستی - ${def.label}`,
                    )}
                  </td>
                  <td className="py-1 px-1.5">
                    {renderCellInput(
                      def.key,
                      'penalty',
                      `جریمه - ${def.label}`,
                    )}
                  </td>
                  <td className="py-1 px-1.5">
                    {renderCellInput(
                      def.key,
                      'discount',
                      `میزان بخشودگی - ${def.label}`,
                    )}
                  </td>
                  <td className="py-1 px-2">
                    <div className={readOnlyCellClass}>
                      <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                        {formatRials(calc.payable)}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
            <tr className="bg-[var(--p-surface-low)]/70">
              <td
                colSpan={3}
                className="py-1.5 px-2 text-xs font-extrabold text-[var(--p-text)]"
              >
                مجموع
              </td>
              <td className="py-1.5 px-2">
                <div className={readOnlyCellClass}>
                  <span className="font-mono-num text-xs font-extrabold text-[var(--p-text)] tabular-nums truncate">
                    {formatRials(totals.totalPenalty)}
                  </span>
                </div>
              </td>
              <td className="py-1.5 px-2">
                <div className={readOnlyCellClass}>
                  <span className="font-mono-num text-xs font-extrabold text-[var(--p-text)] tabular-nums truncate">
                    {formatRials(totals.totalDiscount)}
                  </span>
                </div>
              </td>
              <td className="py-1.5 px-2">
                <div className={readOnlyCellClass}>
                  <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                    {formatRials(totals.totalPayable)}
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
