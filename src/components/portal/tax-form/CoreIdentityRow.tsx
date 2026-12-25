import React from 'react';
import {TAX_TYPES, TaxCase, TaxDocumentType, TaxType} from '../../../types/tax';
import {FiscalYearCombobox} from '../FiscalYearCombobox';
import {FieldErrorMap, CaseRowDraft} from './formDrafts';

interface CoreIdentityRowProps {
  isNewCaseDetailsStep: boolean;
  isEditing: boolean;
  taxType: TaxType | '';
  handleTaxTypeSelect: (rawVal: string) => void;
  fieldErrors: FieldErrorMap;
  renderFieldError: (key: string) => React.JSX.Element | null;
  fiscalYear: number | null;
  setFiscalYear: React.Dispatch<React.SetStateAction<number | null>>;
  clearFieldError: (key: string) => void;
  isSeasonalTax: boolean;
  isLegacySimpleDoc: boolean;
  rows: CaseRowDraft[];
  documentType: TaxDocumentType | '';
  initialCase: TaxCase | null | undefined;
  updateRow: (rowId: string, updater: (row: CaseRowDraft) => CaseRowDraft) => void;
  rowErrKey: (rowId: string, field: string) => string;
  isLegacyNonRegistrationDoc: boolean;
}

export const CoreIdentityRow: React.FC<CoreIdentityRowProps> = ({
  isNewCaseDetailsStep,
  isEditing,
  taxType,
  handleTaxTypeSelect,
  fieldErrors,
  renderFieldError,
  fiscalYear,
  setFiscalYear,
  clearFieldError,
  isSeasonalTax,
  isLegacySimpleDoc,
  rows,
  documentType,
  initialCase,
  updateRow,
  rowErrKey,
  isLegacyNonRegistrationDoc,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-start">
    {!isNewCaseDetailsStep && (
      <>
    {/* 1) Tax Type */}
    <div className="min-w-0">
      <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
        نوع مالیات <span className="text-[var(--p-error)]">*</span>
      </label>
      <select
        disabled={!isEditing}
        value={taxType}
        onChange={(e) => handleTaxTypeSelect(e.target.value)}
        className={`w-full h-9 rounded-xl border bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] disabled:opacity-60 ${
          fieldErrors.taxType
            ? 'border-[var(--p-error)]'
            : 'border-[var(--p-border)]'
        }`}
      >
        <option value="">انتخاب نوع مالیات...</option>
        {TAX_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      {renderFieldError('taxType')}
    </div>

    {/* 2) Fiscal Year */}
    <div
      className={`min-w-0 ${!isEditing ? 'pointer-events-none opacity-80' : ''}`}
    >
      <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
        سال مالی <span className="text-[var(--p-error)]">*</span>
      </label>
      <FiscalYearCombobox
        compact
        value={fiscalYear}
        placeholder="انتخاب سال مالی..."
        onChange={(yr) => {
          setFiscalYear(yr);
          clearFieldError('fiscalYear');
        }}
      />
      {renderFieldError('fiscalYear')}
    </div>
      </>
    )}

    {/* 3) Document Type (read-only derived from tax type) */}
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2 mb-1">
        <label className="block text-xs font-semibold text-[var(--p-text)] truncate">
          نوع برگ مالیاتی{' '}
          <span className="text-[var(--p-error)]">*</span>
        </label>
        {!isSeasonalTax &&
          !isLegacySimpleDoc &&
          rows[0] &&
          documentType &&
          !initialCase?.parentCaseId && (
            <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--p-text-muted)] cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                disabled={!isEditing}
                checked={rows[0].isSupplementary}
                onChange={(e) => {
                  const checked = e.target.checked;
                  updateRow(rows[0].rowId, (r) => ({
                    ...r,
                    isSupplementary: checked,
                  }));
                  clearFieldError(
                    rowErrKey(rows[0].rowId, 'uniqueness'),
                  );
                }}
                className="rounded border-[var(--p-border)] bg-[var(--p-surface-card)] accent-[var(--p-primary)]"
              />
              <span>متمم</span>
            </label>
          )}
      </div>
      <input
        type="text"
        readOnly
        value={
          documentType
            ? !isSeasonalTax && rows[0]?.isSupplementary
              ? `${documentType} متمم`
              : isSeasonalTax &&
                  rows.length > 0 &&
                  rows.every((r) => r.isSupplementary)
                ? `${documentType} متمم`
                : documentType
            : 'بر اساس نوع مالیات'
        }
        className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-container)] px-2.5 text-xs font-semibold text-[var(--p-text-muted)] focus:outline-none"
      />
      {isLegacyNonRegistrationDoc && (
        <p className="mt-0.5 text-[10px] text-[var(--p-text-muted)]">
          نوع برگهٔ پروندهٔ قدیمی حفظ شده است.
        </p>
      )}
    </div>
  </div>
);
