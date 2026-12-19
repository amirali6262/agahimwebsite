import {describe, expect, it} from 'vitest';
import {TaxCase} from '../../types/tax';
import {
  computeArticle190Penalty,
  getArticle190TaxBaseRials,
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
