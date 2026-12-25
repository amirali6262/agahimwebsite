import React from 'react';
import {Lock} from 'lucide-react';
import {computeRemainingTaxPrincipalRials} from '../../../config/taxCaseFormConfig';
import {FormattedNumberInput} from '../../common/FormattedNumberInput';
import {
  formatRials,
  formatRialsInWords,
  parseGroupedNumber,
} from '../../../utils/jalali';
import {
  CaseRowDraft,
  FieldErrorMap,
  WITHHOLDING_CATEGORIES,
  WithholdingCategoryKey,
  WithholdingFieldKey,
  WithholdingInputsState,
} from './formDrafts';

interface WithholdingFinancialSectionProps {
  row: CaseRowDraft;
  withholdingInputs: WithholdingInputsState;
  withholdingTotals: {
    payments: number;
    tax: number;
    penalties: number;
    total: number;
  };
  isEditing: boolean;
  isNewCaseDetailsStep: boolean;
  fieldErrors: FieldErrorMap;
  rowErrKey: (rowId: string, field: string) => string;
  renderFieldError: (key: string) => React.ReactNode;
  onChangeWithholdingField: (
    category: WithholdingCategoryKey,
    field: WithholdingFieldKey,
    value: string,
  ) => void;
  onChangePaidTax: (rowId: string, paidKey: string, value: string) => void;
  onChangeNotes: (rowId: string, notes: string) => void;
}

export const WithholdingFinancialSection: React.FC<
  WithholdingFinancialSectionProps
> = ({
  row,
  withholdingInputs,
  withholdingTotals,
  isEditing,
  isNewCaseDetailsStep,
  fieldErrors,
  rowErrKey,
  renderFieldError,
  onChangeWithholdingField,
  onChangePaidTax,
  onChangeNotes,
}) => {
  const paidKey = rowErrKey(row.rowId, 'paidTaxRials');
  const paidTax = parseGroupedNumber(row.fieldInputs.paidTaxRials) ?? 0;
  const remainingPrincipal = computeRemainingTaxPrincipalRials(
    withholdingTotals.tax,
    paidTax,
  );
  const total = remainingPrincipal + withholdingTotals.penalties;
  const readOnlyBoxClass =
    'w-full min-h-[42px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2';

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-2.5">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
        {WITHHOLDING_CATEGORIES.map((cat) => (
          <div
            key={cat.key}
            className="rounded-xl border border-[var(--p-border)] overflow-hidden"
          >
            <div className="bg-[var(--p-surface-low)] px-3 py-1.5 border-b border-[var(--p-border)] text-xs font-bold text-[var(--p-text)]">
              {cat.title}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-2.5 items-start">
              {(
                [
                  {field: 'payments', label: 'پرداخت های مشمول'},
                  {field: 'tax', label: 'مالیات تکلیفی'},
                  {field: 'penalties', label: 'جمع جرائم متعلقه'},
                ] as const
              ).map((col) => (
                <div key={col.field} className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1 truncate">
                    {col.label}
                  </label>
                  <FormattedNumberInput
                    compact
                    unitLabel=""
                    value={withholdingInputs[cat.key][col.field]}
                    disabled={!isEditing}
                    onChange={(val) =>
                      onChangeWithholdingField(cat.key, col.field, val)
                    }
                    ariaLabel={`${col.label} - ${cat.title}`}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start pt-2 border-t border-[var(--p-border)]/60">
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            مالیات پرداختی <span className="text-[var(--p-error)]">*</span>
          </label>
          <FormattedNumberInput
            compact
            unitLabel=""
            value={row.fieldInputs.paidTaxRials}
            disabled={!isEditing}
            onChange={(val) => onChangePaidTax(row.rowId, paidKey, val)}
            ariaLabel="مالیات پرداختی"
            className={fieldErrors[paidKey] ? 'border-[var(--p-error)]' : ''}
          />
          {renderFieldError(paidKey)}
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            مانده اصل مالیات
          </label>
          <div className={readOnlyBoxClass}>
            <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
              {formatRials(remainingPrincipal)}
            </span>
            <Lock
              className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start pt-1">
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            مالیات کل
          </label>
          <div className={readOnlyBoxClass}>
            <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
              {formatRials(total)}
            </span>
            <Lock
              className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
              aria-hidden="true"
            />
          </div>
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            مالیات کل (بحروف)
          </label>
          <div className={readOnlyBoxClass}>
            <span className="text-xs font-bold text-[var(--p-primary-text)] leading-snug">
              {formatRialsInWords(total)}
            </span>
          </div>
        </div>
      </div>

      {isNewCaseDetailsStep && (
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            توضیحات:
          </label>
          <textarea
            rows={2}
            disabled={!isEditing}
            value={row.notes}
            onChange={(e) => onChangeNotes(row.rowId, e.target.value)}
            placeholder="توضیحات تکمیلی..."
            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 disabled:opacity-60 resize-none"
          />
        </div>
      )}
    </div>
  );
};
