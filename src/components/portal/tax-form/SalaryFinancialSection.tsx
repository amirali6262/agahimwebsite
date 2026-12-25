import React from 'react';
import {Lock} from 'lucide-react';
import {
  computeRemainingTaxPrincipalRials,
  FinancialFieldKey,
} from '../../../config/taxCaseFormConfig';
import {FormattedNumberInput} from '../../common/FormattedNumberInput';
import {formatRials, parseGroupedNumber} from '../../../utils/jalali';
import {CaseRowDraft, FieldErrorMap} from './formDrafts';

interface SalaryFinancialSectionProps {
  row: CaseRowDraft;
  pen197Input: string;
  pen199Input: string;
  isEditing: boolean;
  fieldErrors: FieldErrorMap;
  rowErrKey: (rowId: string, field: string) => string;
  renderFieldError: (key: string) => React.ReactNode;
  onChangeRowField: (
    rowId: string,
    field: FinancialFieldKey,
    errKey: string,
    value: string,
  ) => void;
  onChangePen197: (rowId: string, next197: string) => void;
  onChangePen199: (rowId: string, next199: string) => void;
}

export const SalaryFinancialSection: React.FC<SalaryFinancialSectionProps> = ({
  row,
  pen197Input,
  pen199Input,
  isEditing,
  fieldErrors,
  rowErrKey,
  renderFieldError,
  onChangeRowField,
  onChangePen197,
  onChangePen199,
}) => {
  const baseKey = rowErrKey(row.rowId, 'taxableIncomeRials');
  const taxKey = rowErrKey(row.rowId, 'assessedTaxRials');
  const paidKey = rowErrKey(row.rowId, 'paidTaxRials');
  const assessedTax = parseGroupedNumber(row.fieldInputs.assessedTaxRials) ?? 0;
  const paidTax = parseGroupedNumber(row.fieldInputs.paidTaxRials) ?? 0;
  const remainingPrincipal = computeRemainingTaxPrincipalRials(
    assessedTax,
    paidTax,
  );
  const pen197 = parseGroupedNumber(pen197Input) ?? 0;
  const pen199 = parseGroupedNumber(pen199Input) ?? 0;
  const totalDebt = remainingPrincipal + pen197 + pen199;
  const readOnlyBoxClass =
    'w-full min-h-[42px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2';

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            ماخذ محاسبه مالیات{' '}
            <span className="text-[var(--p-error)]">*</span>
          </label>
          <FormattedNumberInput
            compact
            unitLabel=""
            value={row.fieldInputs.taxableIncomeRials}
            disabled={!isEditing}
            onChange={(val) =>
              onChangeRowField(row.rowId, 'taxableIncomeRials', baseKey, val)
            }
            ariaLabel="ماخذ محاسبه مالیات"
            className={fieldErrors[baseKey] ? 'border-[var(--p-error)]' : ''}
          />
          {renderFieldError(baseKey)}
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            مالیات متعلق <span className="text-[var(--p-error)]">*</span>
          </label>
          <FormattedNumberInput
            compact
            unitLabel=""
            value={row.fieldInputs.assessedTaxRials}
            disabled={!isEditing}
            onChange={(val) =>
              onChangeRowField(row.rowId, 'assessedTaxRials', taxKey, val)
            }
            ariaLabel="مالیات متعلق"
            className={fieldErrors[taxKey] ? 'border-[var(--p-error)]' : ''}
          />
          {renderFieldError(taxKey)}
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--p-border)]/60">
        <p className="text-xs font-bold text-[var(--p-text-muted)] mb-2">
          کسر می‌شود:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              مالیات پرداخت شده{' '}
              <span className="text-[var(--p-error)]">*</span>
            </label>
            <FormattedNumberInput
              compact
              unitLabel=""
              value={row.fieldInputs.paidTaxRials}
              disabled={!isEditing}
              onChange={(val) =>
                onChangeRowField(row.rowId, 'paidTaxRials', paidKey, val)
              }
              ariaLabel="مالیات پرداخت شده"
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
      </div>

      <div className="pt-2 border-t border-[var(--p-border)]/60 grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            جریمه موضوع ماده ۱۹۷
          </label>
          <FormattedNumberInput
            compact
            unitLabel=""
            value={pen197Input}
            disabled={!isEditing}
            onChange={(val) => onChangePen197(row.rowId, val)}
            ariaLabel="جریمه موضوع ماده ۱۹۷"
          />
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            جریمه موضوع ماده ۱۹۹
          </label>
          <FormattedNumberInput
            compact
            unitLabel=""
            value={pen199Input}
            disabled={!isEditing}
            onChange={(val) => onChangePen199(row.rowId, val)}
            ariaLabel="جریمه موضوع ماده ۱۹۹"
          />
        </div>
      </div>

      <div className="rounded-xl bg-[var(--p-surface-container)] border border-[var(--p-primary)]/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[var(--p-text)]">
          مجموع بدهی
        </span>
        <span className="font-mono-num text-lg font-extrabold text-[var(--p-primary-text)] tabular-nums">
          {formatRials(totalDebt)}
        </span>
      </div>
    </div>
  );
};
