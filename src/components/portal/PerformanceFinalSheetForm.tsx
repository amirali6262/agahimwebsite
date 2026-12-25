import React from 'react';
import {Award, Calculator, Percent, Plus, Trash2, Wallet} from 'lucide-react';
import {
  PerformanceFinalSheetBreakdown,
  TaxCase,
  TaxCaseNumbersSnapshot,
} from '../../types/tax';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {
  formatGroupedDigits,
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';

export interface PerformanceFinalRewardRowDraft {
  id: string;
  title: string;
  amount: string;
}

export interface PerformanceFinalFormState {
  // جدول ۱: محاسبه مأخذ / درآمد مشمول مالیات
  profit: string;
  adjPrior: string;
  adjPeriod: string;
  exemptIncome: string;
  aidPaid: string;
  aidExcess: string;
  currentLoss: string;
  art101: string;
  lossCarry: string;
  art165: string;
  chamber: string;

  // جدول ۲: محاسبه مالیات متعلقه
  taxGross: string;
  taxDiscount: string;
  taxPaid: string;
  penaltiesTotal: string;
  penaltyWaiver: string;

  // جدول ۳: محاسبه جوایز خوش‌حسابی
  rewardRows: PerformanceFinalRewardRowDraft[];
}

export interface PerformanceFinalComputed {
  adjTotal: number;
  preExempt: number;
  grossTaxable: number;
  netTaxable: number;
  taxGross: number;
  taxDiscount: number;
  taxPaid: number;
  taxBalance: number;
  penaltiesTotal: number;
  penaltyWaiver: number;
  autoPaidPrincipal: number;
  autoPaidPenalty: number;
  autoPaidTotal: number;
  rewardSum: number;
  totalDebt: number;
}

const DEFAULT_REWARD_TITLE =
  'جریمه دیرکرد مالیات بر درآمد شرکت‌ها - ماده ۱۹۰';

export function parseSignedRial(raw: string | undefined): number {
  if (!raw) return 0;
  const eng = toEnglishDigits(raw).trim();
  const isNeg = eng.startsWith('-');
  const digits = eng.replace(/\D/g, '');
  if (!digits) return 0;
  const n = Number(digits);
  if (!Number.isFinite(n)) return 0;
  return isNeg ? -n : n;
}

function numToInput(v: number | undefined): string {
  if (v === undefined || v === 0 || !Number.isFinite(v)) return '';
  return String(Math.round(v));
}

export function buildPerformanceFinalFormState(
  breakdown?: PerformanceFinalSheetBreakdown,
  fallbackFigures?: TaxCaseNumbersSnapshot,
  fallbackCase?: TaxCase,
): PerformanceFinalFormState {
  if (breakdown) {
    const legacyPenalties =
      (breakdown.article190PenaltyRials ?? 0) +
      (breakdown.concealedIncomePenaltyRials ?? 0);
    const penaltiesVal =
      breakdown.penaltiesUntilIssueRials !== undefined
        ? breakdown.penaltiesUntilIssueRials
        : legacyPenalties;
    const assessedVal =
      breakdown.assessedTaxRials !== undefined
        ? breakdown.assessedTaxRials
        : breakdown.regionalTaxRials;
    const rewardRows: PerformanceFinalRewardRowDraft[] =
      breakdown.rewardRows && breakdown.rewardRows.length > 0
        ? breakdown.rewardRows.map((r, idx) => ({
            id: r.id || `rw_${idx + 1}`,
            title: r.title,
            amount: numToInput(r.amountRials),
          }))
        : [
            {
              id: 'rw_1',
              title: DEFAULT_REWARD_TITLE,
              amount: numToInput(breakdown.goodComplianceRewardRials),
            },
          ];

    return {
      profit: numToInput(
        breakdown.specialProfitLossRials ?? fallbackFigures?.taxableIncomeRials,
      ),
      adjPrior: numToInput(breakdown.priorYearsAdjustmentsRials),
      adjPeriod: numToInput(breakdown.periodProfitAdjustmentRials),
      exemptIncome: numToInput(breakdown.exemptOrFixedIncomeRials),
      aidPaid: numToInput(breakdown.paidDonationsRials),
      aidExcess: numToInput(breakdown.excessPaidDonationsRials),
      currentLoss: numToInput(breakdown.currentYearLossRials),
      art101: numToInput(breakdown.article101ExemptionRials),
      lossCarry: numToInput(breakdown.priorLossAmortizationRials),
      art165: numToInput(breakdown.article165LossRials),
      chamber: numToInput(breakdown.chamberOfCommerceShareRials),
      taxGross: numToInput(assessedVal),
      taxDiscount: numToInput(breakdown.exemptionsRials),
      taxPaid: numToInput(breakdown.returnPaymentsRials),
      penaltiesTotal: numToInput(penaltiesVal),
      penaltyWaiver: numToInput(breakdown.penaltyWaiverRials),
      rewardRows,
    };
  }

  const pb = fallbackCase?.penaltyBreakdown;
  const fallbackPenalties =
    fallbackFigures?.taxPenaltiesRials ??
    (pb?.article190Rials ?? 0) + (pb?.article192Rials ?? 0);

  return {
    profit: numToInput(fallbackFigures?.taxableIncomeRials),
    adjPrior: '',
    adjPeriod: '',
    exemptIncome: '',
    aidPaid: '',
    aidExcess: '',
    currentLoss: '',
    art101: '',
    lossCarry: '',
    art165: '',
    chamber: '',
    taxGross: numToInput(fallbackFigures?.assessedTaxRials),
    taxDiscount: numToInput(
      (fallbackFigures?.taxExemptionRials ?? 0) +
        (fallbackFigures?.article105IncentiveRials ?? 0),
    ),
    taxPaid: numToInput(fallbackFigures?.paidTaxRials),
    penaltiesTotal: numToInput(fallbackPenalties),
    penaltyWaiver: '',
    rewardRows: [
      {
        id: 'rw_1',
        title: DEFAULT_REWARD_TITLE,
        amount: numToInput(fallbackFigures?.goodComplianceRewardRials),
      },
    ],
  };
}

export function computePerformanceFinalForm(
  state: PerformanceFinalFormState,
  autoPayments?: {paidPrincipalRials?: number; paidPenaltyRials?: number},
): PerformanceFinalComputed {
  const profit = parseSignedRial(state.profit);
  const adjPrior = parseSignedRial(state.adjPrior);
  const adjPeriod = parseSignedRial(state.adjPeriod);
  const exemptIncome = parseSignedRial(state.exemptIncome);
  const aidPaid = parseSignedRial(state.aidPaid);
  const aidExcess = parseSignedRial(state.aidExcess);
  const currentLoss = parseSignedRial(state.currentLoss);
  const art101 = parseSignedRial(state.art101);
  const lossCarry = parseSignedRial(state.lossCarry);
  const art165 = parseSignedRial(state.art165);
  const chamber = parseSignedRial(state.chamber);

  const adjTotal = adjPrior + adjPeriod - exemptIncome - aidPaid + aidExcess;
  const preExempt = profit + adjTotal - currentLoss;
  const grossTaxable = preExempt - art101 - lossCarry - art165;
  const netTaxable = grossTaxable - chamber;

  const taxGross = parseSignedRial(state.taxGross);
  const taxDiscount = parseSignedRial(state.taxDiscount);
  const taxPaid = parseSignedRial(state.taxPaid);
  const taxBalance = taxGross - taxDiscount - taxPaid;
  const penaltiesTotal = parseSignedRial(state.penaltiesTotal);
  const penaltyWaiver = parseSignedRial(state.penaltyWaiver);
  const autoPaidPrincipal = Math.max(
    0,
    Math.round(autoPayments?.paidPrincipalRials ?? 0),
  );
  const autoPaidPenalty = Math.max(
    0,
    Math.round(autoPayments?.paidPenaltyRials ?? 0),
  );
  const autoPaidTotal = autoPaidPrincipal + autoPaidPenalty;

  const rewardSum = state.rewardRows.reduce(
    (acc, row) => acc + parseSignedRial(row.amount),
    0,
  );
  const totalDebt = Math.max(
    0,
    taxBalance + penaltiesTotal - penaltyWaiver - rewardSum - autoPaidTotal,
  );

  return {
    adjTotal,
    preExempt,
    grossTaxable,
    netTaxable,
    taxGross,
    taxDiscount,
    taxPaid,
    taxBalance,
    penaltiesTotal,
    penaltyWaiver,
    autoPaidPrincipal,
    autoPaidPenalty,
    autoPaidTotal,
    rewardSum,
    totalDebt,
  };
}

export function performanceFinalFormToBreakdown(
  state: PerformanceFinalFormState,
): PerformanceFinalSheetBreakdown {
  const calc = computePerformanceFinalForm(state);
  return {
    // Keep legacy fields synced for backwards compatibility
    regionalTaxRials: calc.taxGross,
    exemptionsRials: calc.taxDiscount,
    regionalRateDiscountRials: 0,
    returnPaymentsRials: calc.taxPaid,
    article190PenaltyRials: calc.penaltiesTotal,
    concealedIncomePenaltyRials: 0,
    goodComplianceRewardRials: calc.rewardSum,

    // Table 1
    specialProfitLossRials: parseSignedRial(state.profit),
    priorYearsAdjustmentsRials: parseSignedRial(state.adjPrior),
    periodProfitAdjustmentRials: parseSignedRial(state.adjPeriod),
    exemptOrFixedIncomeRials: parseSignedRial(state.exemptIncome),
    paidDonationsRials: parseSignedRial(state.aidPaid),
    excessPaidDonationsRials: parseSignedRial(state.aidExcess),
    currentYearLossRials: parseSignedRial(state.currentLoss),
    article101ExemptionRials: parseSignedRial(state.art101),
    priorLossAmortizationRials: parseSignedRial(state.lossCarry),
    article165LossRials: parseSignedRial(state.art165),
    chamberOfCommerceShareRials: parseSignedRial(state.chamber),

    // Table 2
    assessedTaxRials: calc.taxGross,
    penaltiesUntilIssueRials: calc.penaltiesTotal,
    penaltyWaiverRials: calc.penaltyWaiver,

    // Table 3
    rewardRows: state.rewardRows.map((r) => ({
      id: r.id,
      title: r.title.trim() || DEFAULT_REWARD_TITLE,
      amountRials: parseSignedRial(r.amount),
    })),
  };
}

interface PerformanceFinalSheetFormProps {
  value: PerformanceFinalFormState;
  onChange: (next: PerformanceFinalFormState) => void;
  disabled?: boolean;
  /** Optional top-strip right content (شماره برگ قطعی، تاریخ صدور، تاریخ ابلاغ). When provided, renders the full 8/4 header strip with the KPI card. */
  topFields?: React.ReactNode;
  /** Whether to show the dark total-debt KPI card inside this component (default true when topFields is provided). */
  showKpiBanner?: boolean;
  /** Mark paid tax (پرداختی اظهارنامه) as required (accepting 0). */
  taxPaidRequired?: boolean;
  /** Inline validation error for taxPaid. */
  taxPaidError?: string;
  /** Auto-pulled paid principal from the case payments table (read-only). */
  autoPaidPrincipalRials?: number;
  /** Auto-pulled paid penalties from the case payments table (read-only). */
  autoPaidPenaltyRials?: number;
  /** Explicitly show read-only auto-pulled payment boxes even when 0. */
  showAutoPayments?: boolean;
}

export const PerformanceFinalSheetForm: React.FC<
  PerformanceFinalSheetFormProps
> = ({
  value,
  onChange,
  disabled = false,
  topFields,
  showKpiBanner = true,
  taxPaidRequired = false,
  taxPaidError,
  autoPaidPrincipalRials = 0,
  autoPaidPenaltyRials = 0,
  showAutoPayments = false,
}) => {
  const calc = computePerformanceFinalForm(value, {
    paidPrincipalRials: autoPaidPrincipalRials,
    paidPenaltyRials: autoPaidPenaltyRials,
  });
  const shouldShowAutoPayments =
    showAutoPayments ||
    calc.autoPaidPrincipal > 0 ||
    calc.autoPaidPenalty > 0;

  const setField = (
    key: Exclude<keyof PerformanceFinalFormState, 'rewardRows'>,
    val: string,
  ) => {
    onChange({...value, [key]: val});
  };

  const handleCalc25Percent = () => {
    const computed = Math.max(0, Math.round(calc.netTaxable * 0.25));
    setField('taxGross', computed === 0 ? '' : String(computed));
  };

  const handleAddRewardRow = () => {
    const nextIdx = value.rewardRows.length + 1;
    onChange({
      ...value,
      rewardRows: [
        ...value.rewardRows,
        {id: `rw_${Date.now()}_${nextIdx}`, title: '', amount: ''},
      ],
    });
  };

  const handleUpdateRewardRow = (
    id: string,
    patch: Partial<Pick<PerformanceFinalRewardRowDraft, 'title' | 'amount'>>,
  ) => {
    onChange({
      ...value,
      rewardRows: value.rewardRows.map((r) =>
        r.id === id ? {...r, ...patch} : r,
      ),
    });
  };

  const handleRemoveRewardRow = (id: string) => {
    if (value.rewardRows.length <= 1) {
      handleUpdateRewardRow(id, {amount: ''});
      return;
    }
    onChange({
      ...value,
      rewardRows: value.rewardRows.filter((r) => r.id !== id),
    });
  };

  const renderNumberField = (
    key: Exclude<keyof PerformanceFinalFormState, 'rewardRows'>,
    label: string,
    options?: {
      allowNegative?: boolean;
      labelClass?: string;
      inputClass?: string;
      required?: boolean;
      error?: string;
    },
  ) => (
    <div className="min-w-0">
      <label
        className={`block text-[11px] font-semibold leading-4 mb-0.5 truncate ${
          options?.labelClass ?? 'text-[var(--p-text)]'
        }`}
        title={label}
      >
        {label}{' '}
        {options?.required && <span className="text-[var(--p-error)]">*</span>}
      </label>
      <FormattedNumberInput
        compact
        unitLabel=""
        value={value[key]}
        onChange={(v) => setField(key, v)}
        disabled={disabled}
        allowNegative={options?.allowNegative}
        placeholder="0"
        ariaLabel={label}
        className={`!h-8 !min-h-[32px] !rounded-lg !px-2 !py-1 !text-xs ${
          options?.error ? '!border-[var(--p-error)]' : ''
        } ${options?.inputClass ?? ''}`}
      />
      {options?.error && (
        <p
          data-field-error="true"
          className="mt-0.5 text-[10px] font-medium text-[var(--p-error-text)]"
        >
          {options.error}
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-2.5 min-w-0">
      {/* Top Strip: metadata inputs (8 cols) + dark total-debt KPI card (4 cols) */}
      {(topFields || showKpiBanner) && (
        <section
          aria-label="مشخصات ابلاغ و صدور برگ قطعی"
          className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch min-w-0"
        >
          {topFields && (
            <div className="lg:col-span-8 min-w-0 rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3 py-2 flex items-center">
              <div className="w-full">{topFields}</div>
            </div>
          )}
          {showKpiBanner && (
            <div
              className={`${
                topFields ? 'lg:col-span-4' : 'lg:col-span-12'
              } min-w-0 rounded-xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] px-3.5 py-2 flex items-center justify-between gap-2`}
            >
              <div className="min-w-0">
                <span className="block text-[11px] font-semibold leading-4 text-[var(--p-tertiary-bg)]">
                  جمع بدهی مالیاتی (نهایی)
                </span>
                <span className="block text-base sm:text-lg font-extrabold text-[var(--p-sidebar-text)] font-mono-num tabular-nums truncate">
                  {formatRials(calc.totalDebt)}
                </span>
              </div>
              <span className="w-8 h-8 rounded-lg bg-[var(--p-tertiary)] text-white flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </span>
            </div>
          )}
        </section>
      )}

      {/* Primary 12-Col Split: Table 1 (6 cols) | Table 2 + Table 3 (6 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch min-w-0">
        {/* RIGHT COLUMN (6 cols): ۱. محاسبه مأخذ / درآمد مشمول مالیات */}
        <section
          aria-label="جدول محاسبه مأخذ و درآمد مشمول مالیات"
          className="lg:col-span-6 min-w-0 rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between border-b border-[var(--p-border)]/70 pb-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Calculator className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
              <h3 className="text-[13px] font-bold text-[var(--p-text)] truncate">
                ۱. محاسبه مأخذ / درآمد مشمول مالیات
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-[var(--p-surface-low)] text-[var(--p-primary-text)] text-[11px] font-semibold leading-4 shrink-0">
              مبالغ به ریال
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-2.5 gap-y-1.5 flex-1">
            {renderNumberField('profit', 'سود (زیان) ویژه', {
              allowNegative: true,
              inputClass: '!text-[var(--p-error)]',
            })}
            {renderNumberField('adjPrior', 'تعدیلات سنواتی (±)', {
              allowNegative: true,
            })}
            {renderNumberField('adjPeriod', 'اضافه/کسر سود دوره', {
              allowNegative: true,
            })}
            {renderNumberField('exemptIncome', 'درآمد معاف/مقطوع (-)', {
              inputClass: '!text-[var(--p-tertiary-text)]',
            })}
            {renderNumberField('aidPaid', 'کمک‌های پرداختی (-)')}
            {renderNumberField('aidExcess', 'مازاد کمک‌های پرداختی (+)')}

            <div className="md:col-span-2 min-w-0 rounded-lg bg-[var(--p-surface-low)] px-2.5 py-1.5 flex items-center justify-between border border-[var(--p-border)]/60">
              <span className="text-[11px] font-semibold leading-4 text-[var(--p-text-muted)]">
                جمع تعدیلات (اضافه / کسر)
              </span>
              <span className="font-mono-num text-xs font-bold text-[var(--p-primary-text)] tabular-nums">
                {formatRials(calc.adjTotal)}
              </span>
            </div>

            {renderNumberField('currentLoss', 'زیان سال جاری')}

            <div className="min-w-0 rounded-lg bg-[var(--p-surface-low)] px-2.5 py-1 flex flex-col justify-center border border-[var(--p-border)]/60">
              <span className="text-[11px] font-semibold leading-4 text-[var(--p-text-muted)]">
                مشمول قبل از معافیت/زیان
              </span>
              <span className="font-mono-num text-xs font-bold text-[var(--p-text)] tabular-nums">
                {formatRials(calc.preExempt)}
              </span>
            </div>

            {renderNumberField('art101', 'معافیت ماده ۱۰۱ (-)')}
            {renderNumberField('lossCarry', 'استهلاک زیان قبل (-)')}
            {renderNumberField('art165', 'خسارت ماده ۱۶۵ (-)')}
            {renderNumberField('chamber', 'سهم اتاق/اصناف م۱۸۶ (-)')}
          </div>

          <div className="rounded-lg bg-[var(--p-surface-container)] border border-[var(--p-primary)]/30 px-2.5 py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-[var(--p-text)]">
                درآمد / مأخذ مشمول مالیات خالص
              </span>
              <span className="block text-[11px] leading-4 text-[var(--p-text-muted)] tabular-nums">
                ناخالص: {formatRials(calc.grossTaxable)}
              </span>
            </div>
            <span className="font-mono-num text-sm font-extrabold text-[var(--p-primary-text)] tabular-nums shrink-0">
              {formatRials(calc.netTaxable)}
            </span>
          </div>
        </section>

        {/* LEFT COLUMN (6 cols): ۲. محاسبه مالیات متعلقه + ۳. محاسبه جوایز خوش‌حسابی */}
        <section
          aria-label="جدول محاسبه مالیات متعلقه و جوایز خوش‌حسابی"
          className="lg:col-span-6 min-w-0 flex flex-col gap-2.5"
        >
          {/* Table 2 */}
          <div className="rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--p-border)]/70 pb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Percent className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
                <h3 className="text-[13px] font-bold text-[var(--p-text)] truncate">
                  ۲. محاسبه مالیات متعلقه
                </h3>
              </div>
              {!disabled && (
                <button
                  type="button"
                  onClick={handleCalc25Percent}
                  className="px-2 py-0.5 rounded-md bg-[var(--p-surface-low)] text-[var(--p-primary-text)] text-[11px] font-semibold leading-4 hover:bg-[var(--p-surface-container)] transition-colors shrink-0"
                >
                  محاسبه ۲۵٪ مأخذ خالص
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-2.5 gap-y-1.5">
              {renderNumberField('taxGross', 'مالیات متعلقه')}
              {renderNumberField('taxDiscount', 'معافیت و بخشودگی (-)', {
                labelClass: 'text-[var(--p-tertiary-text)]',
                inputClass: '!text-[var(--p-tertiary-text)]',
              })}
              {renderNumberField('taxPaid', 'پرداختی اظهارنامه (-)', {
                labelClass: 'text-[var(--p-tertiary-text)]',
                inputClass: '!text-[var(--p-tertiary-text)]',
                required: taxPaidRequired,
                error: taxPaidError,
              })}

              <div className="min-w-0 rounded-lg bg-[var(--p-surface-container)] px-2.5 py-1 flex flex-col justify-center border border-[var(--p-primary)]/30">
                <span className="text-[11px] font-semibold leading-4 text-[var(--p-text-muted)]">
                  مانده اصل مالیات
                </span>
                <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums">
                  {formatRials(Math.max(0, calc.taxGross - calc.taxPaid))}
                </span>
              </div>

              <div className="min-w-0 rounded-lg bg-[var(--p-surface-low)] px-2.5 py-1 flex flex-col justify-center border border-[var(--p-border)]/60">
                <span className="text-[11px] font-semibold leading-4 text-[var(--p-text-muted)]">
                  مانده مالیات متعلقه
                </span>
                <span className="font-mono-num text-xs font-bold text-[var(--p-primary-text)] tabular-nums">
                  {formatRials(calc.taxBalance)}
                </span>
              </div>

              {renderNumberField('penaltiesTotal', 'جرایم تا صدور برگ (+)', {
                labelClass: 'text-[var(--p-error-text)]',
                inputClass: '!text-[var(--p-error)]',
              })}

              {renderNumberField('penaltyWaiver', 'بخشودگی جرایم (-)', {
                labelClass: 'text-[var(--p-tertiary-text)]',
                inputClass: '!text-[var(--p-tertiary-text)]',
              })}

              {shouldShowAutoPayments && (
                <>
                  <div className="min-w-0">
                    <label
                      className="block text-[11px] font-semibold leading-4 mb-0.5 truncate text-[var(--p-tertiary-text)]"
                      title="پرداختی بابت اصل مالیات (خودکار از جدول پرداخت‌ها)"
                    >
                      پرداختی بابت اصل مالیات{' '}
                      <span className="font-normal text-[var(--p-text-muted)]">
                        (خودکار)
                      </span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={formatGroupedDigits(calc.autoPaidPrincipal)}
                      aria-label="پرداختی بابت اصل مالیات"
                      className="w-full h-8 min-h-[32px] rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)]/80 px-2 py-1 text-xs font-mono-num text-left text-[var(--p-tertiary-text)] cursor-not-allowed focus:outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label
                      className="block text-[11px] font-semibold leading-4 mb-0.5 truncate text-[var(--p-tertiary-text)]"
                      title="پرداختی بابت جریمه (خودکار از جدول پرداخت‌ها)"
                    >
                      پرداختی بابت جریمه{' '}
                      <span className="font-normal text-[var(--p-text-muted)]">
                        (خودکار)
                      </span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={formatGroupedDigits(calc.autoPaidPenalty)}
                      aria-label="پرداختی بابت جریمه"
                      className="w-full h-8 min-h-[32px] rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)]/80 px-2 py-1 text-xs font-mono-num text-left text-[var(--p-tertiary-text)] cursor-not-allowed focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div className="min-w-0 rounded-lg bg-[var(--p-tertiary-bg)]/45 px-2.5 py-1 flex flex-col justify-center border border-[var(--p-tertiary)]/30">
                <span className="text-[11px] font-semibold leading-4 text-[var(--p-tertiary-text)]">
                  جوایز خوش‌حسابی (جدول ۳) (-)
                </span>
                <span className="font-mono-num text-xs font-bold text-[var(--p-tertiary-text)] tabular-nums">
                  {formatRials(calc.rewardSum)}
                </span>
              </div>
            </div>

            <div className="rounded-lg bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--p-tertiary-bg)]">
                جمع بدهی مالیاتی
              </span>
              <span className="font-mono-num text-sm font-extrabold text-[var(--p-sidebar-text)] tabular-nums">
                {formatRials(calc.totalDebt)}
              </span>
            </div>
          </div>

          {/* Table 3 */}
          <div className="flex-1 rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--p-border)]/70 pb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Award className="w-4 h-4 text-[var(--p-tertiary-text)] shrink-0" />
                <h3 className="text-[13px] font-bold text-[var(--p-text)] truncate">
                  ۳. محاسبه جوایز خوش‌حسابی
                </h3>
              </div>
              {!disabled && (
                <button
                  type="button"
                  onClick={handleAddRewardRow}
                  className="text-[var(--p-primary-text)] text-[11px] font-semibold leading-4 hover:underline inline-flex items-center gap-0.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن ردیف</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-12 gap-2 text-[11px] leading-4 font-semibold text-[var(--p-text-muted)] px-1">
              <span className="col-span-1 text-center">ردیف</span>
              <span className="col-span-7">شرح جایزه</span>
              <span className="col-span-4 text-left">مبلغ (ریال)</span>
            </div>

            <div className="flex flex-col gap-1.5">
              {value.rewardRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-12 gap-2 items-center"
                >
                  <span className="col-span-1 text-center font-mono-num text-xs text-[var(--p-text-muted)] tabular-nums">
                    {toPersianDigits(idx + 1)}
                  </span>
                  <div className="col-span-7 min-w-0 flex items-center gap-1">
                    <input
                      type="text"
                      value={row.title}
                      disabled={disabled}
                      onChange={(e) =>
                        handleUpdateRewardRow(row.id, {title: e.target.value})
                      }
                      placeholder="شرح جایزه خوش‌حسابی..."
                      className="w-full min-w-0 h-8 px-2 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 disabled:opacity-70"
                    />
                    {!disabled && value.rewardRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRewardRow(row.id)}
                        aria-label="حذف ردیف جایزه"
                        className="shrink-0 p-1 rounded-md text-[var(--p-text-muted)] hover:text-[var(--p-error)] hover:bg-[var(--p-error-bg)]/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="col-span-4 min-w-0">
                    <FormattedNumberInput
                      compact
                      unitLabel=""
                      value={row.amount}
                      disabled={disabled}
                      onChange={(v) =>
                        handleUpdateRewardRow(row.id, {amount: v})
                      }
                      placeholder="0"
                      ariaLabel={`مبلغ جایزه ردیف ${idx + 1}`}
                      className="!h-8 !min-h-[32px] !rounded-lg !px-2 !py-1 !text-xs !text-[var(--p-tertiary-text)]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-auto rounded-lg bg-[var(--p-surface-low)] px-2.5 py-1.5 flex items-center justify-between border border-[var(--p-border)]/60">
              <span className="text-[11px] font-semibold leading-4 text-[var(--p-text)]">
                مجموع جوایز خوش‌حسابی
              </span>
              <span className="font-mono-num text-xs font-bold text-[var(--p-tertiary-text)] tabular-nums">
                {formatRials(calc.rewardSum)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
