import {FinancialFieldKey} from '../../../config/taxCaseFormConfig';
import {
  TaxCase,
  Article169FinalSheetBreakdown,
  SalaryFinalSheetBreakdown,
  TaxCaseNumbersSnapshot,
  WithholdingFinalSheetBreakdown,
} from '../../../types/tax';
import {parseGroupedNumber} from '../../../utils/jalali';

export type FiguresInputMap = Record<FinancialFieldKey, string>;

export function snapshotToInputs(snapshot: TaxCaseNumbersSnapshot): FiguresInputMap {
  const str = (v: number | undefined) => (v !== undefined ? String(v) : '0');
  return {
    taxableIncomeRials: str(snapshot.taxableIncomeRials),
    article105IncentiveRials: str(snapshot.article105IncentiveRials),
    assessedTaxRials: str(snapshot.assessedTaxRials),
    taxPenaltiesRials: str(snapshot.taxPenaltiesRials),
    taxExemptionRials: str(snapshot.taxExemptionRials),
    paidTaxRials: str(snapshot.paidTaxRials),
    goodComplianceRewardRials: str(snapshot.goodComplianceRewardRials),
  };
}

export function inputsToValues(
  inputs: FiguresInputMap,
): Partial<Record<FinancialFieldKey, number>> {
  return {
    taxableIncomeRials: parseGroupedNumber(inputs.taxableIncomeRials) ?? 0,
    article105IncentiveRials:
      parseGroupedNumber(inputs.article105IncentiveRials) ?? 0,
    assessedTaxRials: parseGroupedNumber(inputs.assessedTaxRials) ?? 0,
    taxPenaltiesRials: parseGroupedNumber(inputs.taxPenaltiesRials) ?? 0,
    taxExemptionRials: parseGroupedNumber(inputs.taxExemptionRials) ?? 0,
    paidTaxRials: parseGroupedNumber(inputs.paidTaxRials) ?? 0,
    goodComplianceRewardRials:
      parseGroupedNumber(inputs.goodComplianceRewardRials) ?? 0,
  };
}

export type WithholdingFinalFieldKey =
  | 'payments'
  | 'tax'
  | 'p104'
  | 'p53'
  | 'p107'
  | 'pOther'
  | 'p199'
  | 'courtCost'
  | 'penaltyWaiver'
  | 'paidPrincipal'
  | 'paidPenalty';

export type WithholdingFinalInputs = Record<WithholdingFinalFieldKey, string>;

export interface FinalSheetAutoPaymentOverride {
  paidPrincipalRials: number;
  paidPenaltyRials: number;
}

export function buildWithholdingFinalInputs(
  breakdown?: WithholdingFinalSheetBreakdown,
  fallbackFigures?: TaxCaseNumbersSnapshot,
): WithholdingFinalInputs {
  const str = (v: number | undefined) =>
    v !== undefined && v !== 0 ? String(v) : '';
  if (breakdown) {
    return {
      payments: str(breakdown.paymentsRials),
      tax: str(breakdown.taxRials),
      p104: str(breakdown.article104PenaltyRials),
      p53: str(breakdown.article53PenaltyRials),
      p107: str(breakdown.article107PenaltyRials),
      pOther: str(breakdown.otherPenaltiesRials),
      p199: str(breakdown.article199PenaltyRials),
      courtCost: str(breakdown.courtCostRials),
      penaltyWaiver: str(breakdown.penaltyWaiverRials),
      paidPrincipal: str(breakdown.paidPrincipalRials),
      paidPenalty: str(breakdown.paidPenaltyRials),
    };
  }
  return {
    payments: fallbackFigures?.taxableIncomeRials
      ? String(fallbackFigures.taxableIncomeRials)
      : '',
    tax: fallbackFigures?.assessedTaxRials
      ? String(fallbackFigures.assessedTaxRials)
      : '',
    p104: '',
    p53: '',
    p107: '',
    pOther: fallbackFigures?.taxPenaltiesRials
      ? String(fallbackFigures.taxPenaltiesRials)
      : '',
    p199: '',
    courtCost: '',
    penaltyWaiver: '',
    paidPrincipal: fallbackFigures?.paidTaxRials
      ? String(fallbackFigures.paidTaxRials)
      : '',
    paidPenalty: '',
  };
}

export function computeWithholdingFinal(
  inputs: WithholdingFinalInputs,
  autoPayments?: FinalSheetAutoPaymentOverride,
) {
  const num = (v: string) => parseGroupedNumber(v) ?? 0;
  const payments = num(inputs.payments);
  const tax = num(inputs.tax);
  const p104 = num(inputs.p104);
  const p53 = num(inputs.p53);
  const p107 = num(inputs.p107);
  const pOther = num(inputs.pOther);
  const p199 = num(inputs.p199);
  const courtCost = num(inputs.courtCost);
  const penaltyWaiver = num(inputs.penaltyWaiver);
  const paidPrincipal = autoPayments
    ? Math.max(0, Math.round(autoPayments.paidPrincipalRials))
    : num(inputs.paidPrincipal);
  const paidPenalty = autoPayments
    ? Math.max(0, Math.round(autoPayments.paidPenaltyRials))
    : num(inputs.paidPenalty);
  const totalAdditions = p104 + p53 + p107 + pOther + p199 + courtCost;
  const totalPaid = paidPrincipal + paidPenalty;
  const debt = Math.max(0, tax + totalAdditions - penaltyWaiver - totalPaid);
  return {
    payments,
    tax,
    p104,
    p53,
    p107,
    pOther,
    p199,
    courtCost,
    penaltyWaiver,
    paidPrincipal,
    paidPenalty,
    totalAdditions,
    totalPaid,
    debt,
  };
}

export type SalaryFinalFieldKey =
  | 'taxBase'
  | 'assessedTax'
  | 'p197'
  | 'p199'
  | 'p199Delay'
  | 'courtCost'
  | 'penaltyWaiver'
  | 'paidPrincipal'
  | 'paidPenalty'
  | 'paidTax';

export type SalaryFinalInputs = Record<SalaryFinalFieldKey, string>;

export function buildSalaryFinalInputs(
  breakdown?: SalaryFinalSheetBreakdown,
  fallbackFigures?: TaxCaseNumbersSnapshot,
  fallbackCase?: TaxCase,
): SalaryFinalInputs {
  const str = (v: number | undefined) =>
    v !== undefined && v !== 0 ? String(v) : '';
  if (breakdown) {
    return {
      taxBase: str(breakdown.taxBaseRials),
      assessedTax: str(breakdown.assessedTaxRials),
      p197: str(breakdown.article197PenaltyRials),
      p199: str(breakdown.article199PenaltyRials),
      p199Delay: str(breakdown.article199DelayPenaltyRials),
      courtCost: str(breakdown.courtCostRials),
      penaltyWaiver: str(breakdown.penaltyWaiverRials),
      paidPrincipal: str(breakdown.paidPrincipalRials),
      paidPenalty: str(breakdown.paidPenaltyRials),
      paidTax: str(breakdown.paidTaxRials),
    };
  }
  return {
    taxBase: fallbackFigures?.taxableIncomeRials
      ? String(fallbackFigures.taxableIncomeRials)
      : '',
    assessedTax: fallbackFigures?.assessedTaxRials
      ? String(fallbackFigures.assessedTaxRials)
      : '',
    p197: fallbackCase?.article197PenaltyRials
      ? String(fallbackCase.article197PenaltyRials)
      : '',
    p199: fallbackCase?.article199PenaltyRials
      ? String(fallbackCase.article199PenaltyRials)
      : '',
    p199Delay: '',
    courtCost: '',
    penaltyWaiver: '',
    paidPrincipal: '',
    paidPenalty: '',
    paidTax: fallbackFigures?.paidTaxRials
      ? String(fallbackFigures.paidTaxRials)
      : '',
  };
}

export function computeSalaryFinal(
  inputs: SalaryFinalInputs,
  autoPayments?: FinalSheetAutoPaymentOverride,
) {
  const num = (v: string) => parseGroupedNumber(v) ?? 0;
  const taxBase = num(inputs.taxBase);
  const assessedTax = num(inputs.assessedTax);
  const p197 = num(inputs.p197);
  const p199 = num(inputs.p199);
  const p199Delay = num(inputs.p199Delay);
  const courtCost = num(inputs.courtCost);
  const penaltyWaiver = num(inputs.penaltyWaiver);
  const paidPrincipal = autoPayments
    ? Math.max(0, Math.round(autoPayments.paidPrincipalRials))
    : num(inputs.paidPrincipal);
  const paidPenalty = autoPayments
    ? Math.max(0, Math.round(autoPayments.paidPenaltyRials))
    : num(inputs.paidPenalty);
  const paidTax = num(inputs.paidTax);
  const totalAdditions = p197 + p199 + p199Delay + courtCost;
  const totalPaid = paidPrincipal + paidPenalty + paidTax;
  const debt = Math.max(
    0,
    assessedTax + totalAdditions - penaltyWaiver - totalPaid,
  );
  return {
    taxBase,
    assessedTax,
    p197,
    p199,
    p199Delay,
    courtCost,
    penaltyWaiver,
    paidPrincipal,
    paidPenalty,
    paidTax,
    totalAdditions,
    totalPaid,
    debt,
  };
}

export type Article169FinalRowKey =
  | 'noInvoiceIssued'
  | 'noEconomicCodeOnSaleInvoices'
  | 'noEconomicCodeOnPurchaseInvoices'
  | 'noEconomicCodeOnContracts'
  | 'usingOthersEconomicCode'
  | 'othersUsingOwnEconomicCode'
  | 'noTransactionListSubmitted';

export type Article169FinalFieldKey =
  | Article169FinalRowKey
  | 'courtCost'
  | 'discount'
  | 'paidPrincipal'
  | 'paidPenalty';

export type Article169FinalInputs = Record<Article169FinalFieldKey, string>;

export const ARTICLE169_FINAL_ROWS: readonly {
  key: Article169FinalRowKey;
  label: string;
  percent: number;
}[] = [
  {key: 'noInvoiceIssued', label: 'عدم صدور صورتحساب فروش', percent: 2},
  {
    key: 'noEconomicCodeOnSaleInvoices',
    label:
      'عدم درج شماره اقتصادی مودی یا طرف معامله بر روی صورتحساب‌های فروش',
    percent: 2,
  },
  {
    key: 'noEconomicCodeOnPurchaseInvoices',
    label:
      'عدم درج شماره اقتصادی مودی یا طرف معامله بر روی صورتحساب‌های خرید',
    percent: 2,
  },
  {
    key: 'noEconomicCodeOnContracts',
    label: 'عدم درج شماره اقتصادی مودی بر روی قراردادها، اوراق و فرم‌ها',
    percent: 2,
  },
  {
    key: 'usingOthersEconomicCode',
    label: 'استفاده از شماره اقتصادی دیگران برای معاملات مودی',
    percent: 2,
  },
  {
    key: 'othersUsingOwnEconomicCode',
    label: 'استفاده از شماره اقتصادی مودی برای معاملات دیگران',
    percent: 2,
  },
  {
    key: 'noTransactionListSubmitted',
    label: 'عدم ارائه فهرست معاملات در موعد مقرر',
    percent: 1,
  },
];

export function buildArticle169FinalInputs(
  breakdown?: Article169FinalSheetBreakdown,
  fallbackCase?: TaxCase,
): Article169FinalInputs {
  const str = (v: number | undefined) =>
    v !== undefined && v !== 0 ? String(v) : '';
  const empty = {} as Article169FinalInputs;
  for (const row of ARTICLE169_FINAL_ROWS) empty[row.key] = '';
  empty.courtCost = '';
  empty.discount = '';
  empty.paidPrincipal = '';
  empty.paidPenalty = '';
  if (breakdown) {
    empty.noInvoiceIssued = str(breakdown.noInvoiceIssuedRials);
    empty.noEconomicCodeOnSaleInvoices = str(
      breakdown.noEconomicCodeOnSaleInvoicesRials,
    );
    empty.noEconomicCodeOnPurchaseInvoices = str(
      breakdown.noEconomicCodeOnPurchaseInvoicesRials,
    );
    empty.noEconomicCodeOnContracts = str(
      breakdown.noEconomicCodeOnContractsRials,
    );
    empty.usingOthersEconomicCode = str(
      breakdown.usingOthersEconomicCodeRials,
    );
    empty.othersUsingOwnEconomicCode = str(
      breakdown.othersUsingOwnEconomicCodeRials,
    );
    empty.noTransactionListSubmitted = str(
      breakdown.noTransactionListSubmittedRials,
    );
    empty.courtCost = str(breakdown.courtCostRials);
    empty.discount = str(breakdown.discountRials);
    empty.paidPrincipal = str(breakdown.paidPrincipalRials);
    empty.paidPenalty = str(breakdown.paidPenaltyRials);
    return empty;
  }
  // پیش‌پر کردن از ریز برگ تشخیص (مبلغ معامله × درصد جریمه)
  const bd = fallbackCase?.article169Breakdown;
  if (bd) {
    for (const row of ARTICLE169_FINAL_ROWS) {
      const amount = bd[row.key]?.amountRials ?? 0;
      const penalty = Math.round((amount * row.percent) / 100);
      if (penalty > 0) empty[row.key] = String(penalty);
    }
  }
  return empty;
}

export function computeArticle169Final(
  inputs: Article169FinalInputs,
  autoPayments?: FinalSheetAutoPaymentOverride,
) {
  const num = (v: string) => parseGroupedNumber(v) ?? 0;
  let penaltiesTotal = 0;
  const rowPenalties = {} as Record<Article169FinalRowKey, number>;
  for (const row of ARTICLE169_FINAL_ROWS) {
    const val = num(inputs[row.key]);
    rowPenalties[row.key] = val;
    penaltiesTotal += val;
  }
  const courtCost = num(inputs.courtCost);
  const discount = num(inputs.discount);
  const paidPrincipal = autoPayments
    ? Math.max(0, Math.round(autoPayments.paidPrincipalRials))
    : num(inputs.paidPrincipal);
  const paidPenalty = autoPayments
    ? Math.max(0, Math.round(autoPayments.paidPenaltyRials))
    : num(inputs.paidPenalty);
  const totalPaid = paidPrincipal + paidPenalty;
  const debt = Math.max(
    0,
    penaltiesTotal + courtCost - discount - totalPaid,
  );
  return {
    rowPenalties,
    penaltiesTotal,
    courtCost,
    discount,
    paidPrincipal,
    paidPenalty,
    totalPaid,
    debt,
  };
}
