import {TaxType} from '../types/tax';

export type TaxPeriodType = 'annual' | 'seasonal';

export type FinancialFieldKey =
  | 'taxableIncomeRials'
  | 'article105IncentiveRials'
  | 'assessedTaxRials'
  | 'taxPenaltiesRials'
  | 'taxExemptionRials'
  | 'paidTaxRials'
  | 'goodComplianceRewardRials';

export type FinancialFieldGroup = 'primary' | 'deductions';

export interface TaxFieldConfig {
  key: FinancialFieldKey;
  label: string;
  group: FinancialFieldGroup;
  required: boolean;
  defaultValue: number;
  debtRole: 'info' | 'add' | 'subtract';
}

export interface DebtCalculationResult {
  grossLiability: number;
  totalDeductions: number;
  rawDebt: number;
  finalDebt: number;
  deductionsExceedDebt: boolean;
}

export interface TaxTypeFormConfig {
  taxType: TaxType;
  periodType: TaxPeriodType;
  defaultDocumentType: 'برگ تشخیص' | 'برگ مطالبه';
  documentTypeLocked: boolean;
  objectionDeadlineDays: number;
  formulaDescription: string;
  fields: readonly TaxFieldConfig[];
  calculateDebt: (
    values: Partial<Record<FinancialFieldKey, number>>,
  ) => DebtCalculationResult;
}

const STANDARD_ASSESSMENT_FIELDS: readonly TaxFieldConfig[] = [
  {
    key: 'taxableIncomeRials',
    label: 'درآمد مشمول مالیات',
    group: 'primary',
    required: true,
    defaultValue: 0,
    debtRole: 'info',
  },
  {
    key: 'article105IncentiveRials',
    label: 'مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم',
    group: 'primary',
    required: true,
    defaultValue: 0,
    debtRole: 'subtract',
  },
  {
    key: 'assessedTaxRials',
    label: 'مالیات متعلق',
    group: 'primary',
    required: true,
    defaultValue: 0,
    debtRole: 'add',
  },
  {
    key: 'taxPenaltiesRials',
    label: 'اضافه می‌شود: جرائم مالیاتی تا تاریخ صدور برگه',
    group: 'primary',
    required: true,
    defaultValue: 0,
    debtRole: 'add',
  },
  {
    key: 'taxExemptionRials',
    label: 'بخشودگی مالیاتی',
    group: 'deductions',
    required: false,
    defaultValue: 0,
    debtRole: 'subtract',
  },
  {
    key: 'paidTaxRials',
    label: 'مالیات پرداختی',
    group: 'deductions',
    required: false,
    defaultValue: 0,
    debtRole: 'subtract',
  },
  {
    key: 'goodComplianceRewardRials',
    label: 'جوائز خوش حسابی',
    group: 'deductions',
    required: false,
    defaultValue: 0,
    debtRole: 'subtract',
  },
];

export const DEFAULT_OBJECTION_DEADLINE_DAYS = 30;

function calculateStandardDebt(
  values: Partial<Record<FinancialFieldKey, number>>,
): DebtCalculationResult {
  const grossLiability =
    (values.assessedTaxRials ?? 0) + (values.taxPenaltiesRials ?? 0);
  const totalDeductions =
    (values.article105IncentiveRials ?? 0) +
    (values.taxExemptionRials ?? 0) +
    (values.paidTaxRials ?? 0) +
    (values.goodComplianceRewardRials ?? 0);
  const rawDebt = grossLiability - totalDeductions;
  return {
    grossLiability,
    totalDeductions,
    rawDebt,
    finalDebt: Math.max(0, rawDebt),
    deductionsExceedDebt: totalDeductions > grossLiability,
  };
}

function createStandardConfig(
  taxType: TaxType,
  periodType: TaxPeriodType,
  defaultDocumentType: 'برگ تشخیص' | 'برگ مطالبه',
): TaxTypeFormConfig {
  return {
    taxType,
    periodType,
    defaultDocumentType,
    documentTypeLocked: true,
    objectionDeadlineDays: DEFAULT_OBJECTION_DEADLINE_DAYS,
    formulaDescription: 'مالیات متعلق + جرائم − (مشوق ۱۰۵ + بخشودگی + پرداختی + جوائز)',
    fields: STANDARD_ASSESSMENT_FIELDS,
    calculateDebt: calculateStandardDebt,
  };
}

export const TAX_CASE_FORM_CONFIG: Record<TaxType, TaxTypeFormConfig> = {
  'مالیات بر عملکرد': createStandardConfig(
    'مالیات بر عملکرد',
    'annual',
    'برگ تشخیص',
  ),
  'مالیات بر حقوق': createStandardConfig(
    'مالیات بر حقوق',
    'annual',
    'برگ تشخیص',
  ),
  'مالیات تکلیفی': createStandardConfig(
    'مالیات تکلیفی',
    'annual',
    'برگ تشخیص',
  ),
  'مالیات بر ارزش افزوده': createStandardConfig(
    'مالیات بر ارزش افزوده',
    'seasonal',
    'برگ مطالبه',
  ),
  'ماده ۱۶۹ مکرر': createStandardConfig(
    'ماده ۱۶۹ مکرر',
    'annual',
    'برگ مطالبه',
  ),
  'قانون پایانه‌های فروشگاهی': createStandardConfig(
    'قانون پایانه‌های فروشگاهی',
    'seasonal',
    'برگ مطالبه',
  ),
};

export function getTaxTypeFormConfig(
  taxType: TaxType | '' | undefined,
): TaxTypeFormConfig | null {
  if (!taxType) return null;
  return TAX_CASE_FORM_CONFIG[taxType] ?? null;
}
