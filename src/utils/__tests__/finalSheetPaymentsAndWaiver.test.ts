import {describe, expect, it} from 'vitest';
import {CasePaymentRecord} from '../../types/tax';
import {
  getCasePaidTotalsByPurpose,
  getFinalSheetAutoPayments,
} from '../casePayments';
import {
  buildArticle169FinalInputs,
  buildSalaryFinalInputs,
  buildWithholdingFinalInputs,
  computeArticle169Final,
  computeSalaryFinal,
  computeWithholdingFinal,
} from '../../components/portal/events-workflow/figureInputs';
import {
  buildPerformanceFinalFormState,
  computePerformanceFinalForm,
  performanceFinalFormToBreakdown,
} from '../../components/portal/PerformanceFinalSheetForm';

const makePayment = (
  overrides: Partial<CasePaymentRecord> & Pick<CasePaymentRecord, 'id' | 'amountRials'>,
): CasePaymentRecord => ({
  paymentDate: '1404/02/15',
  status: 'paid',
  method: 'نقدی / فیش بانکی',
  createdAt: '2025-05-05T10:00:00.000Z',
  ...overrides,
});

describe('final sheet auto-pulled payments from case payments table', () => {
  it('counts only paid records and splits principal, penalty, and combined totals', () => {
    const payments: CasePaymentRecord[] = [
      makePayment({id: 'p1', amountRials: 10_000_000, purpose: 'principal'}),
      makePayment({id: 'p2', amountRials: 2_500_000, purpose: 'third_party_taxpayer'}),
      makePayment({id: 'p3', amountRials: 1_200_000, purpose: 'penalty_delay'}),
      makePayment({id: 'p4', amountRials: 800_000, purpose: 'penalty_fixed'}),
      makePayment({id: 'p5', amountRials: 500_000, purpose: 'penalty_general'}),
      makePayment({id: 'p6', amountRials: 3_000_000, purpose: 'combined'}),
      makePayment({id: 'p7', amountRials: 1_000_000}), // undefined purpose -> combined
      makePayment({
        id: 'p8',
        amountRials: 99_000_000,
        status: 'pending',
        purpose: 'principal',
      }),
    ];

    const totals = getCasePaidTotalsByPurpose({payments});
    expect(totals.paidPrincipalRials).toBe(12_500_000);
    expect(totals.paidPenaltyRials).toBe(2_500_000);
    expect(totals.paidCombinedRials).toBe(4_000_000);
    expect(totals.totalPaidRials).toBe(19_000_000);
    expect(totals.paidCount).toBe(7);

    // Principal-bearing tax types route combined receipts to principal
    const salaryAuto = getFinalSheetAutoPayments({
      taxType: 'مالیات بر حقوق',
      payments,
    });
    expect(salaryAuto.paidPrincipalRials).toBe(16_500_000);
    expect(salaryAuto.paidPenaltyRials).toBe(2_500_000);

    // Article 169 (penalty-only) routes combined receipts to penalty
    const art169Auto = getFinalSheetAutoPayments({
      taxType: 'ماده ۱۶۹ مکرر',
      payments,
    });
    expect(art169Auto.paidPrincipalRials).toBe(12_500_000);
    expect(art169Auto.paidPenaltyRials).toBe(6_500_000);
  });
});

describe('final sheet penalty waiver and auto-payment calculations', () => {
  it('computes salary final sheet debt with penalty waiver and auto payments overriding manual inputs', () => {
    const inputs = buildSalaryFinalInputs({
      taxBaseRials: 500_000_000,
      assessedTaxRials: 50_000_000,
      article197PenaltyRials: 5_000_000,
      article199PenaltyRials: 10_000_000,
      article199DelayPenaltyRials: 3_000_000,
      courtCostRials: 2_000_000,
      penaltyWaiverRials: 8_000_000,
      paidPrincipalRials: 999, // ignored when auto override is supplied
      paidPenaltyRials: 999,
      paidTaxRials: 12_000_000,
    });

    const calc = computeSalaryFinal(inputs, {
      paidPrincipalRials: 15_000_000,
      paidPenaltyRials: 5_000_000,
    });

    // 50M + (5M+10M+3M+2M) - 8M waiver - (15M+5M+12M) = 30M
    expect(calc.penaltyWaiver).toBe(8_000_000);
    expect(calc.paidPrincipal).toBe(15_000_000);
    expect(calc.paidPenalty).toBe(5_000_000);
    expect(calc.totalPaid).toBe(32_000_000);
    expect(calc.debt).toBe(30_000_000);
  });

  it('computes withholding final sheet debt with penalty waiver and clamps at zero', () => {
    const inputs = buildWithholdingFinalInputs({
      paymentsRials: 100_000_000,
      taxRials: 10_000_000,
      otherPenaltiesRials: 4_000_000,
      penaltyWaiverRials: 3_000_000,
    });

    const calc = computeWithholdingFinal(inputs, {
      paidPrincipalRials: 5_000_000,
      paidPenaltyRials: 1_000_000,
    });
    expect(calc.debt).toBe(5_000_000);

    const clamped = computeWithholdingFinal(inputs, {
      paidPrincipalRials: 20_000_000,
      paidPenaltyRials: 5_000_000,
    });
    expect(clamped.debt).toBe(0);
  });

  it('computes article 169 final sheet debt with discount and auto payments', () => {
    const inputs = buildArticle169FinalInputs({
      noInvoiceIssuedRials: 20_000_000,
      courtCostRials: 1_000_000,
      discountRials: 6_000_000,
      paidPrincipalRials: 0,
      paidPenaltyRials: 0,
    });
    const calc = computeArticle169Final(inputs, {
      paidPrincipalRials: 0,
      paidPenaltyRials: 5_000_000,
    });
    expect(calc.debt).toBe(10_000_000);
  });

  it('computes performance final sheet debt with penalty waiver and auto payments and round-trips breakdown', () => {
    const state = buildPerformanceFinalFormState({
      assessedTaxRials: 100_000_000,
      exemptionsRials: 10_000_000,
      returnPaymentsRials: 20_000_000,
      penaltiesUntilIssueRials: 30_000_000,
      penaltyWaiverRials: 15_000_000,
      goodComplianceRewardRials: 5_000_000,
    });

    const calc = computePerformanceFinalForm(state, {
      paidPrincipalRials: 25_000_000,
      paidPenaltyRials: 5_000_000,
    });

    // taxBalance = 100M - 10M - 20M = 70M
    // totalDebt = 70M + 30M - 15M waiver - 5M reward - 30M autoPaid = 50M
    expect(calc.taxBalance).toBe(70_000_000);
    expect(calc.penaltyWaiver).toBe(15_000_000);
    expect(calc.autoPaidTotal).toBe(30_000_000);
    expect(calc.totalDebt).toBe(50_000_000);

    const saved = performanceFinalFormToBreakdown(state);
    expect(saved.penaltyWaiverRials).toBe(15_000_000);
  });
});
