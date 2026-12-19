import {describe, expect, it} from 'vitest';
import {TaxCase} from '../../types/tax';
import {
  computeArticle192Penalty,
  computeIndividualIncomeTaxRials,
} from '../article192';

function makeCase(overrides: Partial<TaxCase> = {}): TaxCase {
  return {
    id: 'case_1',
    businessId: 'biz_1',
    fiscalYear: 1404,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ تشخیص',
    documentNumber: '123',
    issueDate: '1404/04/01',
    notificationDate: '1404/04/10',
    dueDate: '1404/05/10',
    amountRials: 0,
    article192HasConcealment: true,
    article192BaseMode: 'income',
    article192ConcealedIncomeRials: 700_000_000,
    notes: '',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Article 192 rates', () => {
  it('uses progressive Article 131 brackets for individuals', () => {
    // 1404: 500M at 15% + 200M at 20% = 75M + 40M = 115M
    expect(computeIndividualIncomeTaxRials(700_000_000, 1404)).toBe(
      115_000_000,
    );
    const result = computeArticle192Penalty({
      taxCase: makeCase(),
      entityType: 'حقیقی',
      overrideTaxpayerGroup: 'other',
    });
    expect(result.taxOnConcealedRials).toBe(115_000_000);
    expect(result.penaltyRials).toBe(
      Math.round(115_000_000 * (result.penaltyRatePercent / 100)),
    );
  });

  it('keeps flat 25% for legal entities', () => {
    const result = computeArticle192Penalty({
      taxCase: makeCase({article192ConcealedIncomeRials: 1_000_000_000}),
      entityType: 'حقوقی',
    });
    expect(result.taxOnConcealedRials).toBe(250_000_000);
    expect(result.penaltyRials).toBe(75_000_000);
  });

  it('uses the wider 1405 brackets for fiscal year 1405', () => {
    // 1405: first 4B at 15%
    expect(computeIndividualIncomeTaxRials(1_000_000_000, 1405)).toBe(
      150_000_000,
    );
  });
});
