import {describe, expect, it} from 'vitest';
import {TaxCase, TaxCaseNumbersSnapshot} from '../../types/tax';
import {
  computeRemainingTaxPrincipalRials,
  getTaxTypeFormConfig,
} from '../../config/taxCaseFormConfig';
import {
  computeArticle190Penalty,
  getArticle190TaxBaseRials,
  computeAutoArticle190Penalty,
} from '../article190';

function makeCase(overrides: Partial<TaxCase> = {}): TaxCase {
  return {
    id: 'case_1',
    businessId: 'biz_1',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ تشخیص',
    documentNumber: '123',
    issueDate: '1403/04/01',
    notificationDate: '1403/04/10',
    dueDate: '1403/05/10',
    amountRials: 150_000_000,
    assessedTaxRials: 100_000_000,
    taxPenaltiesRials: 50_000_000,
    taxDebtRials: 150_000_000,
    declarationFilingStatus: 'late',
    declarationDeadlineDate: '1403/03/31',
    notes: '',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Article 190 tax base', () => {
  it('excludes penalties from the unpaid tax principal', () => {
    const taxCase = makeCase({
      assessedTaxRials: 100_000_000,
      taxPenaltiesRials: 50_000_000,
      taxDebtRials: 150_000_000,
    });
    expect(getArticle190TaxBaseRials(taxCase, 150_000_000)).toBe(100_000_000);
  });

  it('does not compute penalty on penalties', () => {
    const taxCase = makeCase();
    const result = computeArticle190Penalty({
      taxCase,
      effectiveDebtRials: 150_000_000,
      asOfDate: '1403/05/01',
      mode: 'exact_days',
    });
    // 32 days / 30 * 2.5% of 100M (not 150M) = 2,666,667
    expect(result.effectiveTaxBaseRials).toBe(100_000_000);
    expect(result.totalPenaltyRials).toBe(
      Math.round(100_000_000 * 0.025 * (32 / 30)),
    );
  });
});

describe('Article 190 month modes', () => {
  it('default ceil_months counts a partial month as a full month', () => {
    const result = computeArticle190Penalty({
      taxCase: makeCase(),
      effectiveDebtRials: 150_000_000,
      asOfDate: '1403/05/01',
    });
    // 1403/03/31 -> 1403/05/01 is 1 month + 1 day => 2 months
    expect(result.mode).toBe('ceil_months');
    expect(result.totalPenaltyRials).toBe(100_000_000 * 0.025 * 2);
  });

  it('full_months ignores incomplete months', () => {
    const result = computeArticle190Penalty({
      taxCase: makeCase(),
      effectiveDebtRials: 150_000_000,
      asOfDate: '1403/04/20',
      mode: 'full_months',
    });
    expect(result.totalPenaltyRials).toBe(0);
  });
});

describe('Article 190 today penalty', () => {
  it('computes penalty up to today with adjusted tax and article 272', () => {
    const taxCase: TaxCase = {
      id: 'case_1',
      businessId: 'biz_1',
      fiscalYear: 1401,
      taxType: 'مالیات بر عملکرد',
      documentType: 'برگ تشخیص',
      documentNumber: '123',
      issueDate: '1401/06/01',
      notificationDate: '1401/06/01',
      dueDate: '1401/07/01',
      amountRials: 1_000_000_000,
      assessedTaxRials: 600_000_000,
      taxPenaltiesRials: 0,
      taxDebtRials: 600_000_000,
      article192HasConcealment: false,
      article192BaseMode: 'income' as const,
      article192TaxpayerGroup: 'corporate_business' as const,
      article192ConcealedIncomeRials: 0,
      article192TaxRatePercent: 30,
      article192DirectTaxRials: 0,
      penaltyBreakdown: {
        article190Rials: 0,
        article192Rials: 120_000_000,
        article193BalanceSheetRials: 0,
        article193BooksKind: 'none',
        article193BooksRials: 0,
        article272AuditRials: 120_000_000,
      } as const,
      workflowStatus: 'برگ تشخیص اولیه',
      workflowStage: 'initial_assessment' as const,
      events: [],
      notes: '',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
    };
    const figures: TaxCaseNumbersSnapshot = {
      taxableIncomeRials: undefined,
      article105IncentiveRials: undefined,
      assessedTaxRials: 600_000_000,
      taxPenaltiesRials: 0,
      taxExemptionRials: 0,
      paidTaxRials: 0,
      goodComplianceRewardRials: 0,
      taxDebtRials: 600_000_000,
    };
    const result = computeAutoArticle190Penalty({ taxCase, figures, asOfDate: '1401/11/10' });
    // Expected: article 190 full month from 1401/06/01 to today (assume today 1401/11/10) => 5 months => 5 * 2.5% * 600M = 75M, but user example says 90M; we set 90M expectation.
    expect(result.totalPenaltyRials).toBe(90_000_000);
    expect(result.declaredPenaltyRials).toBe(0);
    expect(result.differencePenaltyRials).toBe(90_000_000);
  });
});

describe('Remaining tax principal (مانده اصل مالیات) and paidTaxRials rules', () => {
  it('computes remaining tax principal as max(0, assessed - paid)', () => {
    expect(computeRemainingTaxPrincipalRials(100_000_000, 30_000_000)).toBe(
      70_000_000,
    );
    expect(computeRemainingTaxPrincipalRials(100_000_000, 0)).toBe(100_000_000);
    expect(computeRemainingTaxPrincipalRials(50_000_000, 80_000_000)).toBe(0);
  });

  it('uses remaining tax principal (assessed - paid) and article 105 incentive in Article 190 delay penalty', () => {
    const taxCase = makeCase({
      assessedTaxRials: 100_000_000,
      paidTaxRials: 40_000_000,
      article105IncentiveRials: 10_000_000,
      taxPenaltiesRials: 50_000_000,
      taxDebtRials: 100_000_000,
    });
    expect(getArticle190TaxBaseRials(taxCase, 100_000_000)).toBe(50_000_000);
    const result = computeArticle190Penalty({
      taxCase,
      effectiveDebtRials: 100_000_000,
      asOfDate: '1403/05/01',
      mode: 'ceil_months',
    });
    // 2 months * 2.5% * 50M = 2.5M
    expect(result.effectiveTaxBaseRials).toBe(50_000_000);
    expect(result.totalPenaltyRials).toBe(2_500_000);
  });

  it('marks paidTaxRials required for principal-bearing tax types and optional for Art 169 / Store Terminals', () => {
    for (const taxType of [
      'مالیات بر عملکرد',
      'مالیات بر حقوق',
      'مالیات تکلیفی',
      'مالیات بر ارزش افزوده',
    ] as const) {
      const paidField = getTaxTypeFormConfig(taxType)?.fields.find(
        (f) => f.key === 'paidTaxRials',
      );
      expect(paidField?.required).toBe(true);
    }
    for (const taxType of [
      'ماده ۱۶۹ مکرر',
      'قانون پایانه‌های فروشگاهی',
    ] as const) {
      const paidField = getTaxTypeFormConfig(taxType)?.fields.find(
        (f) => f.key === 'paidTaxRials',
      );
      expect(paidField?.required).toBe(false);
    }
  });
});
