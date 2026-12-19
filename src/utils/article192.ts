import {
  Article192BaseMode,
  Article192TaxpayerGroup,
  EntityType,
  TaxCase,
} from '../types/tax';
import {formatRials, toPersianDigits} from './jalali';

export interface Article192Result {
  applicable: boolean;
  enabled: boolean;
  fiscalYear: number;
  taxpayerGroup: Article192TaxpayerGroup;
  baseMode: Article192BaseMode;
  penaltyRatePercent: number;
  isNonWaivable: boolean;
  legalBasisLabel: string;
  concealedIncomeRials: number;
  taxRatePercent: number;
  taxOnConcealedRials: number;
  penaltyRials: number;
  totalTaxAndPenaltyRials: number;
}

/**
 * Determines the statutory Article 192 QMM concealment penalty rate:
 * - From fiscal year 1395 onward (amendment of 31 Tir 1394):
 *   - Legal entities & business owners (`corporate_business`): 30% (non-waivable)
 *   - Other taxpayers (`other`): 10% (non-waivable)
 * - Fiscal year 1394 and earlier (prior law):
 *   - Legal entities & bands A/B businesses: 40%
 *   - Other taxpayers: 10%
 */
export function getArticle192PenaltyRate(
  fiscalYear: number,
  taxpayerGroup: Article192TaxpayerGroup,
): {ratePercent: number; legalBasisLabel: string} {
  if (taxpayerGroup === 'other') {
    return {
      ratePercent: 10,
      legalBasisLabel: 'سایر مؤدیان — ۱۰٪ مالیات متعلق (غیرقابل بخشودگی)',
    };
  }
  if (fiscalYear <= 1394) {
    return {
      ratePercent: 40,
      legalBasisLabel:
        'عملکرد ۱۳۹۴ و قبل (قانون قدیم) — ۴۰٪ مالیات متعلق',
    };
  }
  return {
    ratePercent: 30,
    legalBasisLabel:
      'عملکرد ۱۳۹۵ به بعد (اصلاحیه ۳۱/۰۴/۱۳۹۴) — ۳۰٪ مالیات متعلق (غیرقابل بخشودگی)',
  };
}

export function getDefaultIncomeTaxRate(entityType?: EntityType): number {
  if (entityType === 'حقوقی') return 25;
  return 25;
}

/**
 * One-time flat calculation for Article 192 QMM concealment / fictitious expense penalty.
 * Unlike Article 190, this penalty is NOT monthly.
 */
export function computeArticle192Penalty(params: {
  taxCase: TaxCase;
  entityType?: EntityType;
  overrideEnabled?: boolean;
  overrideTaxpayerGroup?: Article192TaxpayerGroup;
  overrideBaseMode?: Article192BaseMode;
  overrideConcealedIncomeRials?: number;
  overrideTaxRatePercent?: number;
  overrideDirectTaxRials?: number;
}): Article192Result {
  const {taxCase, entityType} = params;
  const applicable = taxCase.taxType === 'مالیات بر عملکرد';
  const enabled =
    params.overrideEnabled ?? Boolean(taxCase.article192HasConcealment);
  const taxpayerGroup: Article192TaxpayerGroup =
    params.overrideTaxpayerGroup ??
    taxCase.article192TaxpayerGroup ??
    'corporate_business';
  const baseMode: Article192BaseMode =
    params.overrideBaseMode ?? taxCase.article192BaseMode ?? 'income';

  const {ratePercent: penaltyRatePercent, legalBasisLabel} =
    getArticle192PenaltyRate(taxCase.fiscalYear, taxpayerGroup);

  const concealedIncomeRials = Math.max(
    0,
    Math.round(
      params.overrideConcealedIncomeRials ??
        taxCase.article192ConcealedIncomeRials ??
        0,
    ),
  );
  const rawTaxRate =
    params.overrideTaxRatePercent ??
    taxCase.article192TaxRatePercent ??
    getDefaultIncomeTaxRate(entityType);
  const taxRatePercent = Math.max(0, Math.min(100, Number(rawTaxRate) || 0));

  const directTaxRials = Math.max(
    0,
    Math.round(
      params.overrideDirectTaxRials ?? taxCase.article192DirectTaxRials ?? 0,
    ),
  );

  const taxOnConcealedRials =
    !applicable || !enabled
      ? 0
      : baseMode === 'tax'
        ? directTaxRials
        : Math.round(concealedIncomeRials * (taxRatePercent / 100));

  const penaltyRials =
    !applicable || !enabled
      ? 0
      : Math.round(taxOnConcealedRials * (penaltyRatePercent / 100));

  return {
    applicable,
    enabled,
    fiscalYear: taxCase.fiscalYear,
    taxpayerGroup,
    baseMode,
    penaltyRatePercent,
    isNonWaivable: true,
    legalBasisLabel,
    concealedIncomeRials,
    taxRatePercent,
    taxOnConcealedRials,
    penaltyRials,
    totalTaxAndPenaltyRials: taxOnConcealedRials + penaltyRials,
  };
}

export function formatArticle192SummaryText(
  result: Article192Result,
  taxCase: TaxCase,
): string {
  const lines = [
    `برآورد جریمه کتمان درآمد و هزینه‌های غیرواقعی (ماده ۱۹۲ ق.م.م) — سال مالی ${toPersianDigits(taxCase.fiscalYear)}`,
    `مبنای قانونی: ${result.legalBasisLabel}`,
    result.baseMode === 'income'
      ? `درآمد کتمان‌شده / هزینه غیرواقعی: ${formatRials(result.concealedIncomeRials)} | نرخ مالیات: ${toPersianDigits(result.taxRatePercent)}٪`
      : 'مبنای محاسبه: ورود مستقیم اصل مالیات متعلق (ماده ۱۳۱ یا نرخ خاص)',
    `اصل مالیات متعلق: ${formatRials(result.taxOnConcealedRials)}`,
    `جریمه مقطوع ماده ۱۹۲ (${toPersianDigits(result.penaltyRatePercent)}٪ — غیرقابل بخشودگی): ${formatRials(result.penaltyRials)}`,
    `جمع اصل مالیات و جریمه ماده ۱۹۲: ${formatRials(result.totalTaxAndPenaltyRials)}`,
  ];
  return lines.join('\n');
}
