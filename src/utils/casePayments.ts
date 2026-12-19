import {CasePaymentRecord, TaxCase} from '../types/tax';
import {createId} from './ids';
import {
  addMonthsToJalaliString,
  compareJalaliDates,
  getTodayJalaliString,
  parseJalaliString,
} from './jalali';

export interface CasePaymentSummary {
  totalPaidRials: number;
  pendingAmountRials: number;
  remainingDebtRials: number;
  paidCount: number;
  pendingCount: number;
  overduePendingCount: number;
  totalCount: number;
  progressPercent: number;
  isFullyPaid: boolean;
  isPartiallyPaid: boolean;
}

export function getCasePayments(taxCase: TaxCase): CasePaymentRecord[] {
  return [...(taxCase.payments ?? [])].sort((a, b) => {
    const cmp = compareJalaliDates(a.paymentDate, b.paymentDate);
    if (cmp !== null && cmp !== 0) return cmp;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function getCasePaymentSummary(
  taxCase: TaxCase,
  effectiveDebtRials: number,
  todayStr: string = getTodayJalaliString(),
): CasePaymentSummary {
  const payments = taxCase.payments ?? [];
  let totalPaidRials = 0;
  let pendingAmountRials = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let overduePendingCount = 0;

  for (const p of payments) {
    const amount = Math.max(0, Number(p.amountRials) || 0);
    if (p.status === 'paid') {
      totalPaidRials += amount;
      paidCount += 1;
    } else {
      pendingAmountRials += amount;
      pendingCount += 1;
      const cmp = compareJalaliDates(todayStr, p.paymentDate);
      if (cmp !== null && cmp > 0) {
        overduePendingCount += 1;
      }
    }
  }

  const debt = Math.max(0, Number(effectiveDebtRials) || 0);
  const remainingDebtRials = Math.max(0, debt - totalPaidRials);
  const progressPercent =
    debt > 0 ? Math.min(100, Math.round((totalPaidRials / debt) * 100)) : 0;
  const isFullyPaid = debt > 0 && remainingDebtRials === 0;
  const isPartiallyPaid = totalPaidRials > 0 && remainingDebtRials > 0;

  return {
    totalPaidRials,
    pendingAmountRials,
    remainingDebtRials,
    paidCount,
    pendingCount,
    overduePendingCount,
    totalCount: payments.length,
    progressPercent,
    isFullyPaid,
    isPartiallyPaid,
  };
}

export function buildInstallmentSchedule(params: {
  totalAmountRials: number;
  count: number;
  firstDueDate: string;
  intervalMonths?: number;
  notes?: string;
}): CasePaymentRecord[] {
  const count = Math.max(2, Math.min(24, Math.floor(params.count)));
  const total = Math.max(0, Math.round(params.totalAmountRials));
  const interval = Math.max(1, Math.min(12, Math.floor(params.intervalMonths ?? 1)));
  if (total <= 0) return [];
  if (!parseJalaliString(params.firstDueDate)) return [];

  const baseAmount = Math.floor(total / count);
  const remainder = total - baseAmount * count;
  const now = new Date().toISOString();

  const records: CasePaymentRecord[] = [];
  for (let i = 0; i < count; i++) {
    const dueDate =
      i === 0
        ? params.firstDueDate
        : addMonthsToJalaliString(params.firstDueDate, i * interval) ??
          params.firstDueDate;
    records.push({
      id: createId('pay'),
      amountRials: i === count - 1 ? baseAmount + remainder : baseAmount,
      paymentDate: dueDate,
      status: 'pending',
      method: 'قسط',
      installmentIndex: i + 1,
      installmentTotal: count,
      notes: params.notes?.trim() || undefined,
      createdAt: now,
    });
  }
  return records;
}
