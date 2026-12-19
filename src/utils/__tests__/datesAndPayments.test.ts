import {describe, expect, it} from 'vitest';
import {addMonthsToJalaliString, getJalaliDelayParts, parseJalaliString} from '../jalali';
import {buildInstallmentSchedule, getCasePaymentSummary} from '../casePayments';
import {TaxCase} from '../../types/tax';

describe('Jalali date range', () => {
  it('uses the same 1380..1500 range as fiscal years', () => {
    expect(parseJalaliString('1379/12/29')).toBeNull();
    expect(parseJalaliString('1501/01/01')).toBeNull();
    expect(parseJalaliString('1403/06/31')).not.toBeNull();
  });

  it('splits delays into calendar months and remaining days', () => {
    expect(getJalaliDelayParts('1403/03/31', '1403/05/01')).toEqual({
      fullMonths: 1,
      remainderDays: 1,
      totalDays: 32,
    });
    expect(getJalaliDelayParts('1403/01/01', '1403/01/15')).toEqual({
      fullMonths: 0,
      remainderDays: 14,
      totalDays: 14,
    });
  });
});

describe('Installment schedule and payments', () => {
  it('rejects an invalid first due date instead of repeating it', () => {
    expect(
      buildInstallmentSchedule({
        totalAmountRials: 1_000_000,
        count: 4,
        firstDueDate: 'invalid',
      }),
    ).toEqual([]);
  });

  it('creates installments whose sum equals the total', () => {
    const schedule = buildInstallmentSchedule({
      totalAmountRials: 10_000_000,
      count: 3,
      firstDueDate: '1404/01/15',
      intervalMonths: 1,
    });
    expect(schedule).toHaveLength(3);
    expect(schedule.map((s) => s.paymentDate)).toEqual([
      '1404/01/15',
      '1404/02/15',
      '1404/03/15',
    ]);
    expect(schedule.reduce((sum, s) => sum + s.amountRials, 0)).toBe(
      10_000_000,
    );
  });

  it('summarizes paid and pending records', () => {
    const taxCase = {
      payments: [
        {
          id: 'p1',
          amountRials: 4_000_000,
          paymentDate: '1404/01/10',
          status: 'paid',
          method: 'نقدی / فیش بانکی',
          createdAt: '2025-01-01T00:00:00.000Z',
        },
        {
          id: 'p2',
          amountRials: 2_000_000,
          paymentDate: '1404/01/01',
          status: 'pending',
          method: 'قسط',
          createdAt: '2025-01-01T00:00:00.000Z',
        },
      ],
    } as unknown as TaxCase;
    const summary = getCasePaymentSummary(taxCase, 10_000_000, '1404/01/20');
    expect(summary.totalPaidRials).toBe(4_000_000);
    expect(summary.remainingDebtRials).toBe(6_000_000);
    expect(summary.overduePendingCount).toBe(1);
    expect(summary.pendingCount).toBe(1);
  });
});

describe('Date arithmetic helper', () => {
  it('clamps month ends', () => {
    expect(addMonthsToJalaliString('1403/06/31', 6)).toBe('1403/12/30');
  });
});
