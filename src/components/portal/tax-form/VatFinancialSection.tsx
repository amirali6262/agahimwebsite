import React from 'react';
import {Lock} from 'lucide-react';
import {FormattedNumberInput} from '../../common/FormattedNumberInput';
import {formatRials} from '../../../utils/jalali';
import {
  buildVatInputs,
  CaseRowDraft,
  computeVatTotals,
  FieldErrorMap,
  VatFieldKey,
} from './formDrafts';

interface VatFinancialSectionProps {
  row: CaseRowDraft;
  isEditing: boolean;
  fieldErrors: FieldErrorMap;
  rowErrKey: (rowId: string, field: string) => string;
  renderFieldError: (key: string) => React.ReactNode;
  onChangeVatField: (rowId: string, field: VatFieldKey, value: string) => void;
}

export const VatFinancialSection: React.FC<VatFinancialSectionProps> = ({
  row,
  isEditing,
  fieldErrors,
  rowErrKey,
  renderFieldError,
  onChangeVatField,
}) => {
  const rowVatInputs = row.vatInputs ?? buildVatInputs(null);
  const rowVatTotals = computeVatTotals(rowVatInputs);
  const purchaseErrKey = rowErrKey(row.rowId, 'paidTaxRials');
  const readOnlyBoxClass =
    'w-full min-h-[42px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2';
  const creditBadge = (
    <span className="px-1.5 py-0.5 rounded-md bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] text-[10px] font-bold shrink-0">
      اعتبار
    </span>
  );

  const renderVatInput = (
    field: VatFieldKey,
    label: string,
    required = false,
    errKey?: string,
    placeholder?: string,
  ) => (
    <div className="min-w-0">
      <label className="block text-xs font-semibold text-[var(--p-text)] mb-1 leading-snug">
        {label} {required && <span className="text-[var(--p-error)]">*</span>}
      </label>
      <FormattedNumberInput
        compact
        unitLabel=""
        value={rowVatInputs[field]}
        disabled={!isEditing}
        onChange={(val) => onChangeVatField(row.rowId, field, val)}
        ariaLabel={label}
        placeholder={placeholder}
        className={
          errKey && fieldErrors[errKey] ? 'border-[var(--p-error)]' : ''
        }
      />
      {errKey && renderFieldError(errKey)}
    </div>
  );

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 items-start">
        {renderVatInput('taxBase', 'مأخذ مشمول مالیات و عوارض / فروش', true)}
        {renderVatInput('salesTax', 'جمع مالیات و عوارض فروش', true)}
        {renderVatInput(
          'purchaseTax',
          'جمع مالیات و عوارض پرداختی قابل کسر خرید',
          true,
          purchaseErrKey,
          'در صورت نداشتن، ۰ وارد کنید',
        )}
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1 leading-snug">
            مانده اصل مالیات
          </label>
          <div className={readOnlyBoxClass}>
            <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
              {formatRials(Math.abs(rowVatTotals.difference))}
            </span>
            {rowVatTotals.difference < 0 ? (
              creditBadge
            ) : (
              <Lock
                className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
                aria-hidden="true"
              />
            )}
          </div>
        </div>
        {renderVatInput('penalty2636', 'اضافه می‌شود جریمه موضوع ماده ۲۶ و ۳۶')}
        {renderVatInput('penalty37', 'اضافه می‌شود جرایم موضوع ماده ۳۷')}
      </div>
      <div className="min-w-0">
        <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
          جمع کل بدهی/اعتبار
        </label>
        <div className="w-full min-h-[46px] rounded-xl border border-[var(--p-primary)]/35 bg-[var(--p-surface-container)] px-3 flex items-center justify-between gap-2">
          <span className="font-mono-num text-sm font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
            {formatRials(Math.abs(rowVatTotals.total))}
          </span>
          {rowVatTotals.total < 0 ? (
            creditBadge
          ) : (
            <span className="px-1.5 py-0.5 rounded-md bg-[var(--p-surface-low)] text-[var(--p-text-muted)] text-[10px] font-bold shrink-0">
              بدهی
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
