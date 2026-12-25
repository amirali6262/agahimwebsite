import {describe, expect, it} from 'vitest';
import {TaxCase} from '../../types/tax';
import {buildFinancialStatusReport} from '../financialStatusEngine';

function makeCase(overrides: Partial<TaxCase>): TaxCase {
  return {
    id: overrides.id ?? 'case_1',
    businessId: 'biz_1',
    fiscalYear: 1400,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ تشخیص',
    documentNumber: '1400-01',
    issueDate: '1401/05/01',
    notificationDate: '1401/05/01',
    dueDate: '1401/06/01',
    amountRials: 100_000_000,
    assessedTaxRials: 100_000_000,
    taxDebtRials: 100_000_000,
    notes: '',
    createdAt: '2022-07-23T00:00:00.000Z',
    updatedAt: '2022-07-23T00:00:00.000Z',
    ...overrides,
  };
}

describe('financialStatusEngine', () => {
  it('1. Performance (Art 190) without objection over 3 years applies NO Note 2 exemption', () => {
    const tc = makeCase({
      declarationFilingStatus: 'not_filed',
      declarationDeadlineDate: '1401/04/31',
      assessedTaxRials: 100_000_000,
      taxDebtRials: 100_000_000,
    });
    const report = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      entityType: 'حقوقی',
      monthBasis: 'exact_days_30',
      todayDate: '1404/04/31',
    });

    expect(report.todayReport.art190ObjectionSummary?.status).toBe(
      'no_objection',
    );
    expect(report.todayReport.art190ExemptedPenaltyRials).toBe(0);
    // ~3 years (1095 days / 30 = 36.5 months) * 2.5% * 100M
    expect(report.todayReport.monthlyDelayPenaltyRials).toBeGreaterThan(
      85_000_000,
    );
    expect(report.todayReport.monthlyDelayPenaltyRials).toBeLessThan(
      95_000_000,
    );
  });

  it('2. Performance (Art 190) with objection & 2.5-year review exempts excess > 1 year', () => {
    const tc = makeCase({
      declarationFilingStatus: 'late',
      declarationDeadlineDate: '1401/04/31',
      assessmentObjectionReceiptDate: '1401/05/15',
      finalizationDate: '1403/11/15', // 2.5 years after objection
      assessedTaxRials: 100_000_000,
      taxDebtRials: 100_000_000,
    });
    const report = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      entityType: 'حقوقی',
      monthBasis: 'exact_days_30',
      todayDate: '1404/01/15',
    });

    const obj = report.todayReport.art190ObjectionSummary;
    expect(obj?.status).toBe('confirmed_exempt');
    expect(obj?.isSimulated).toBe(false);
    expect(obj?.exemptStartDate).toBe('1402/05/15');
    expect(obj?.exemptEndDate).toBe('1403/11/15');
    expect(obj?.exemptDays).toBeGreaterThan(530); // ~1.5 years
    expect(report.todayReport.art190ExemptedPenaltyRials).toBeGreaterThan(
      40_000_000,
    );
    expect(report.todayReport.monthlyDelayPenaltyRials).toBeLessThan(
      report.todayReport.grossDelayPenaltyBeforeCapRials,
    );
  });

  it('3. Performance (Art 190) pending objection labels simulation loudly and stays conservative by default', () => {
    const tc = makeCase({
      declarationFilingStatus: 'not_filed',
      declarationDeadlineDate: '1401/04/31',
      assessmentObjectionReceiptDate: '1401/05/15',
      assessedTaxRials: 100_000_000,
      taxDebtRials: 100_000_000,
    });

    const conservative = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      todayDate: '1403/11/15',
    });
    expect(conservative.todayReport.art190ObjectionSummary?.status).toBe(
      'pending_not_simulated',
    );
    expect(conservative.todayReport.art190ExemptedPenaltyRials).toBe(0);

    const simulated = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      todayDate: '1403/11/15',
      overrides: {simulatePendingArt190Note2: true},
    });
    expect(simulated.todayReport.art190ObjectionSummary?.status).toBe(
      'simulated_pending',
    );
    expect(simulated.todayReport.art190ObjectionSummary?.isSimulated).toBe(
      true,
    );
    expect(simulated.todayReport.art190ObjectionSummary?.badgeLabel).toContain(
      'غیرقطعی / شبیه‌سازی',
    );
    expect(simulated.todayReport.art190ExemptedPenaltyRials).toBeGreaterThan(0);
    expect(
      simulated.todayReport.timelineSlices.some((s) => s.isSimulatedExempt),
    ).toBe(true);
  });

  it('4. Performance (Art 190) partial payments inside exempt window reduce remaining principal after finalization', () => {
    const tc = makeCase({
      declarationFilingStatus: 'not_filed',
      declarationDeadlineDate: '1401/04/31',
      assessmentObjectionReceiptDate: '1401/04/31',
      finalizationDate: '1403/04/31', // 1 year exempt window: 1402/04/31 -> 1403/04/31
      assessedTaxRials: 100_000_000,
      taxDebtRials: 100_000_000,
      payments: [
        {
          id: 'p1',
          amountRials: 60_000_000,
          paymentDate: '1402/10/30', // mid exempt window
          status: 'paid',
          method: 'نقدی / فیش بانکی',
          purpose: 'principal',
          createdAt: '2024-01-20T00:00:00.000Z',
        },
        {
          id: 'p_pending',
          amountRials: 40_000_000,
          paymentDate: '1403/01/01',
          status: 'pending', // must be ignored!
          method: 'چک',
          purpose: 'principal',
          createdAt: '2024-03-20T00:00:00.000Z',
        },
      ],
    });
    const report = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      todayDate: '1403/10/30',
    });

    expect(report.todayReport.remainingPrincipalRials).toBe(40_000_000);
    // After 1403/04/31 finalization, penalty slice must accrue on 40M (NOT 100M!)
    const postFinalSlice = report.todayReport.timelineSlices.find(
      (s) => s.startDate === '1403/04/31',
    );
    expect(postFinalSlice?.principalBeforeRials).toBe(40_000_000);
  });

  it('5. Article 199 explicitly separates 10% fixed from 2.5% monthly AND locks non_deduction vs non_remittance', () => {
    const baseCase: Partial<TaxCase> = {
      taxType: 'مالیات تکلیفی',
      fiscalYear: 1402,
      statutoryDueDate: '1402/02/31',
      assessedTaxRials: 100_000_000,
      taxDebtRials: 100_000_000,
      payments: [
        {
          id: 'p_main',
          amountRials: 100_000_000,
          paymentDate: '1402/06/31', // main taxpayer paid 4 months late
          status: 'paid',
          method: 'نقدی / فیش بانکی',
          purpose: 'third_party_taxpayer',
          payerParty: 'main_taxpayer',
          createdAt: '2023-09-22T00:00:00.000Z',
        },
      ],
    };

    // (A) non_deduction (عدم کسر): main taxpayer payment STOPS 2.5% monthly base on 1402/06/31; 10% fixed stays!
    const nonDeduction = buildFinancialStatusReport({
      allCases: [makeCase({...baseCase, art199ViolationKind: 'non_deduction'})],
      businessId: 'biz_1',
      fiscalYear: 1402,
      taxType: 'مالیات تکلیفی',
      monthBasis: 'exact_days_30',
      todayDate: '1403/02/31', // 12 months after due date
    });

    expect(nonDeduction.todayReport.fixedPenaltyRials).toBe(10_000_000);
    expect(nonDeduction.todayReport.remainingPrincipalRials).toBe(0);
    // Only ~4 months (124 days) of 2.5% monthly delay instead of 12 months!
    expect(nonDeduction.todayReport.monthlyDelayPenaltyRials).toBeGreaterThan(
      9_500_000,
    );
    expect(nonDeduction.todayReport.monthlyDelayPenaltyRials).toBeLessThan(
      11_500_000,
    );
    expect(
      nonDeduction.todayReport.timelineSlices.some(
        (s) => s.eventAtEnd === 'main_taxpayer_payment',
      ),
    ).toBe(true);

    // (B) non_remittance (عدم ایصال): main taxpayer payment does NOT stop withholder's 2.5% base & warns!
    const nonRemittance = buildFinancialStatusReport({
      allCases: [
        makeCase({...baseCase, art199ViolationKind: 'non_remittance'}),
      ],
      businessId: 'biz_1',
      fiscalYear: 1402,
      taxType: 'مالیات تکلیفی',
      monthBasis: 'exact_days_30',
      todayDate: '1403/02/31',
    });

    expect(nonRemittance.todayReport.fixedPenaltyRials).toBe(10_000_000);
    expect(nonRemittance.todayReport.remainingPrincipalRials).toBe(100_000_000);
    // Full ~12 months (366 days leap year) of 2.5% monthly delay (~30.5M)
    expect(nonRemittance.todayReport.monthlyDelayPenaltyRials).toBeGreaterThan(
      29_000_000,
    );
    expect(nonRemittance.warnings.some((w) => w.includes('عدم ایصال'))).toBe(
      true,
    );
  });

  it('6. VAT (Art 37 law 1400): 2%/month, no 1-year cap, earliest deadline, independent seasons', () => {
    const spring = makeCase({
      id: 'vat_spring',
      taxType: 'مالیات بر ارزش افزوده',
      fiscalYear: 1401,
      season: 'بهار',
      returnDeadlineDate: '1401/04/15', // earlier!
      statutoryDueDate: '1401/04/31',
      assessedTaxRials: 50_000_000,
      taxDebtRials: 50_000_000,
      payments: [
        {
          id: 'vp1',
          amountRials: 50_000_000,
          paymentDate: '1401/05/15',
          status: 'paid',
          method: 'نقدی / فیش بانکی',
          purpose: 'principal',
          createdAt: '2022-08-06T00:00:00.000Z',
        },
      ],
    });
    const fall = makeCase({
      id: 'vat_fall',
      taxType: 'مالیات بر ارزش افزوده',
      fiscalYear: 1401,
      season: 'پاییز',
      returnDeadlineDate: '1401/10/15',
      statutoryDueDate: '1401/10/10', // earlier than returnDeadlineDate!
      assessedTaxRials: 100_000_000,
      taxDebtRials: 100_000_000,
    });

    const report = buildFinancialStatusReport({
      allCases: [spring, fall],
      businessId: 'biz_1',
      fiscalYear: 1401,
      taxType: 'مالیات بر ارزش افزوده',
      season: 'all',
      monthBasis: 'exact_days_30',
      todayDate: '1403/10/10', // 2 full years after fall due date
    });

    expect(report.seasonalBreakdown).toHaveLength(2);
    const springSum = report.seasonalBreakdown.find((s) => s.season === 'بهار');
    const fallSum = report.seasonalBreakdown.find((s) => s.season === 'پاییز');

    expect(springSum?.startDate).toBe('1401/04/15');
    expect(springSum?.remainingPrincipalRials).toBe(0);
    expect(fallSum?.startDate).toBe('1401/10/10');
    expect(fallSum?.remainingPrincipalRials).toBe(100_000_000);
    // 2 years * 12 * 2% * 100M = ~48M (NO 1-year cap!)
    expect(fallSum?.todayReport.monthlyDelayPenaltyRials).toBeGreaterThan(
      46_000_000,
    );
  });

  it('7. Article 169 and Store Terminals Article 22 have 0% monthly delay penalty', () => {
    const c169 = makeCase({
      id: 'c169',
      taxType: 'ماده ۱۶۹ مکرر',
      fiscalYear: 1400,
      assessedTaxRials: 0,
      taxPenaltiesRials: 25_000_000,
      taxDebtRials: 25_000_000,
      amountRials: 25_000_000,
      notificationDate: '1401/01/10',
    });
    const r169 = buildFinancialStatusReport({
      allCases: [c169],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'ماده ۱۶۹ مکرر',
      todayDate: '1405/01/10',
    });
    expect(r169.lastActionReport.monthlyDelayPenaltyRials).toBe(0);
    expect(r169.todayReport.monthlyDelayPenaltyRials).toBe(0);
    expect(r169.todayReport.fixedPenaltyRials).toBe(25_000_000);
    expect(r169.todayReport.totalRemainingPayableRials).toBe(25_000_000);

    const c22 = makeCase({
      id: 'c22',
      taxType: 'قانون پایانه‌های فروشگاهی',
      fiscalYear: 1402,
      season: 'تابستان',
      assessedTaxRials: 0,
      taxPenaltiesRials: 12_000_000,
      taxDebtRials: 12_000_000,
      amountRials: 12_000_000,
      notificationDate: '1402/08/01',
    });
    const r22 = buildFinancialStatusReport({
      allCases: [c22],
      businessId: 'biz_1',
      fiscalYear: 1402,
      taxType: 'قانون پایانه‌های فروشگاهی',
      season: 'تابستان',
      todayDate: '1405/08/01',
    });
    expect(r22.todayReport.monthlyDelayPenaltyRials).toBe(0);
    expect(r22.todayReport.fixedPenaltyRials).toBe(12_000_000);
  });

  it('8. Staged-by-sheet vs final-effective principal basis tracks assessment_change breakpoints', () => {
    const tc = makeCase({
      declarationFilingStatus: 'not_filed',
      declarationDeadlineDate: '1401/04/31',
      assessedTaxRials: 200_000_000, // Initial sheet: 200M
      taxDebtRials: 200_000_000,
      notificationDate: '1401/05/01',
      events: [
        {
          id: 'ev_final',
          type: 'final_sheet_issued',
          eventDate: '1402/04/31',
          notificationDate: '1402/04/31',
          documentNumber: 'F-100',
          finalAmountRials: 100_000_000,
          figures: {
            assessedTaxRials: 100_000_000, // Final reduced to 100M
            taxDebtRials: 100_000_000,
          },
          createdAt: '2023-07-22T00:00:00.000Z',
        },
      ],
    });

    const staged = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      principalBasis: 'staged_by_sheet',
      todayDate: '1403/04/31',
    });
    const finalEff = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      principalBasis: 'final_effective',
      todayDate: '1403/04/31',
    });

    expect(
      staged.todayReport.timelineSlices.some(
        (s) => s.eventAtEnd === 'assessment_change',
      ),
    ).toBe(true);
    // Staged accrues 200M during year 1 + 100M during year 2 -> strictly higher than finalEff (100M both years)
    expect(staged.todayReport.monthlyDelayPenaltyRials).toBeGreaterThan(
      finalEff.todayReport.monthlyDelayPenaltyRials,
    );
    expect(finalEff.todayReport.alternatePrincipalBasisPenaltyRials).toBe(
      staged.todayReport.monthlyDelayPenaltyRials,
    );
  });

  it('9. Month-basis footnote clearly compares exact_days_30 vs full_months', () => {
    const tc = makeCase({
      declarationFilingStatus: 'not_filed',
      declarationDeadlineDate: '1402/01/01',
      assessedTaxRials: 100_000_000,
      taxDebtRials: 100_000_000,
    });
    const report = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      monthBasis: 'exact_days_30',
      todayDate: '1402/02/15', // 1 month + 14 days
    });

    expect(report.todayReport.monthlyDelayPenaltyRials).toBeGreaterThan(
      report.todayReport.fullMonthsComparisonPenaltyRials,
    );
    expect(report.monthBasisFootnote).toContain('روزشمار دقیق');
    expect(report.monthBasisFootnote).toContain('ماه کامل شمسی');
  });

  it('10. Deducts paidTaxRials / returnPaymentsRials on Performance sheets without double-counting timely declaredTaxRials', () => {
    const tc = makeCase({
      declarationFilingStatus: 'timely',
      declarationDeadlineDate: '1401/04/31',
      notificationDate: '1401/08/01',
      assessedTaxRials: 100_000_000,
      paidTaxRials: 40_000_000, // Already paid with declaration on assessment sheet!
      declaredTaxRials: 40_000_000,
      taxDebtRials: 60_000_000,
      events: [
        {
          id: 'ev_final_paid',
          type: 'final_sheet_issued',
          eventDate: '1402/02/01',
          notificationDate: '1402/02/01',
          documentNumber: 'F-200',
          finalAmountRials: 60_000_000,
          finalSheetPerformanceBreakdown: {
            assessedTaxRials: 100_000_000,
            returnPaymentsRials: 40_000_000,
          },
          figures: {
            assessedTaxRials: 100_000_000,
            paidTaxRials: 40_000_000,
            taxDebtRials: 60_000_000,
          },
          createdAt: '2023-04-21T00:00:00.000Z',
        },
      ],
    });

    const report = buildFinancialStatusReport({
      allCases: [tc],
      businessId: 'biz_1',
      fiscalYear: 1400,
      taxType: 'مالیات بر عملکرد',
      todayDate: '1402/08/01',
    });

    // Both initial assessment and final sheet must show 100M gross, 40M paid on sheet, 60M net principal
    expect(report.sheets[0].grossAssessedTaxRials).toBe(100_000_000);
    expect(report.sheets[0].paidTaxOnSheetRials).toBe(40_000_000);
    expect(report.sheets[0].principalTaxRials).toBe(60_000_000);
    expect(report.sheets[1].paidTaxOnSheetRials).toBe(40_000_000);
    expect(report.sheets[1].principalTaxRials).toBe(60_000_000);
    expect(report.todayReport.basePrincipalRials).toBe(60_000_000);
    expect(report.todayReport.remainingPrincipalRials).toBe(60_000_000);
    // Because declaredTaxRials (40M) was already paid on the sheet, NO 'declared' slice should accrue from 1401/04/31!
    expect(
      report.todayReport.timelineSlices.some((s) => s.bucket === 'declared'),
    ).toBe(false);
    // Only the 60M difference bucket should accrue from 1401/08/01!
    const diffSlice = report.todayReport.timelineSlices.find(
      (s) => s.bucket === 'difference',
    );
    expect(diffSlice?.startDate).toBe('1401/08/01');
    expect(diffSlice?.principalBeforeRials).toBe(60_000_000);
  });

  it('11. Deducts paidTaxRials on Salary, Withholding, and VAT, while excluding Art 169 & Store Terminals Art 22', () => {
    const salaryCase = makeCase({
      id: 'sal_1',
      taxType: 'مالیات بر حقوق',
      fiscalYear: 1402,
      statutoryDueDate: '1402/02/31',
      assessedTaxRials: 80_000_000,
      paidTaxRials: 30_000_000,
      taxDebtRials: 50_000_000,
    });
    const salaryReport = buildFinancialStatusReport({
      allCases: [salaryCase],
      businessId: 'biz_1',
      fiscalYear: 1402,
      taxType: 'مالیات بر حقوق',
      todayDate: '1402/06/31',
    });
    expect(salaryReport.todayReport.basePrincipalRials).toBe(50_000_000);
    expect(salaryReport.todayReport.fixedPenaltyRials).toBe(5_000_000); // 10% of 50M net unpaid!

    const whCase = makeCase({
      id: 'wh_1',
      taxType: 'مالیات تکلیفی',
      fiscalYear: 1402,
      statutoryDueDate: '1402/02/31',
      assessedTaxRials: 90_000_000,
      paidTaxRials: 20_000_000,
      taxDebtRials: 70_000_000,
    });
    const whReport = buildFinancialStatusReport({
      allCases: [whCase],
      businessId: 'biz_1',
      fiscalYear: 1402,
      taxType: 'مالیات تکلیفی',
      todayDate: '1402/06/31',
    });
    expect(whReport.todayReport.basePrincipalRials).toBe(70_000_000);
    expect(whReport.todayReport.fixedPenaltyRials).toBe(7_000_000); // 10% of 70M net unpaid!

    const vatCase = makeCase({
      id: 'vat_1',
      taxType: 'مالیات بر ارزش افزوده',
      fiscalYear: 1402,
      season: 'بهار',
      returnDeadlineDate: '1402/04/31',
      assessedTaxRials: 120_000_000,
      paidTaxRials: 45_000_000,
      taxDebtRials: 75_000_000,
    });
    const vatReport = buildFinancialStatusReport({
      allCases: [vatCase],
      businessId: 'biz_1',
      fiscalYear: 1402,
      taxType: 'مالیات بر ارزش افزوده',
      season: 'بهار',
      todayDate: '1402/08/30',
    });
    expect(vatReport.todayReport.basePrincipalRials).toBe(75_000_000);

    // Art 169 & Art 22 ignore principal paidTaxRials completely
    const c169 = makeCase({
      id: 'c169_paid',
      taxType: 'ماده ۱۶۹ مکرر',
      fiscalYear: 1402,
      assessedTaxRials: 0,
      paidTaxRials: 5_000_000,
      taxPenaltiesRials: 25_000_000,
      taxDebtRials: 25_000_000,
      amountRials: 25_000_000,
    });
    const r169 = buildFinancialStatusReport({
      allCases: [c169],
      businessId: 'biz_1',
      fiscalYear: 1402,
      taxType: 'ماده ۱۶۹ مکرر',
      todayDate: '1403/01/01',
    });
    expect(r169.sheets[0].paidTaxOnSheetRials).toBe(0);
    expect(r169.todayReport.basePrincipalRials).toBe(0);
    expect(r169.todayReport.fixedPenaltyRials).toBe(25_000_000);

    const c22 = makeCase({
      id: 'c22_paid',
      taxType: 'قانون پایانه‌های فروشگاهی',
      fiscalYear: 1402,
      season: 'تابستان',
      assessedTaxRials: 0,
      paidTaxRials: 3_000_000,
      taxPenaltiesRials: 12_000_000,
      taxDebtRials: 12_000_000,
      amountRials: 12_000_000,
    });
    const r22 = buildFinancialStatusReport({
      allCases: [c22],
      businessId: 'biz_1',
      fiscalYear: 1402,
      taxType: 'قانون پایانه‌های فروشگاهی',
      season: 'تابستان',
      todayDate: '1403/01/01',
    });
    expect(r22.sheets[0].paidTaxOnSheetRials).toBe(0);
    expect(r22.todayReport.basePrincipalRials).toBe(0);
    expect(r22.todayReport.fixedPenaltyRials).toBe(12_000_000);
  });
});
