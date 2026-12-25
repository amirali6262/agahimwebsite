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

export interface CasePaymentAllocationTotals {
  paidPrincipalRials: number;
  paidPenaltyRials: number;
  paidCombinedRials: number;
  totalPaidRials: number;
  paidCount: number;
}

export interface FinalSheetAutoPayments {
  paidPrincipalRials: number;
  paidPenaltyRials: number;
  totalPaidRials: number;
  paidCount: number;
}

/**
 * فقط پرداخت‌های تسویه‌شده (`status === 'paid'`) را بر اساس بابت پرداخت (`purpose`) جمع می‌زند.
 * اقساط/چک‌های در انتظار پرداخت (`pending`) وارد محاسبه برگ قطعی نمی‌شوند.
 */
export function getCasePaidTotalsByPurpose(
  taxCase: Pick<TaxCase, 'payments'>,
): CasePaymentAllocationTotals {
  let paidPrincipalRials = 0;
  let paidPenaltyRials = 0;
  let paidCombinedRials = 0;
  let totalPaidRials = 0;
  let paidCount = 0;

  for (const p of taxCase.payments ?? []) {
    if (p.status !== 'paid') continue;
    const amount = Math.max(0, Math.round(Number(p.amountRials) || 0));
    totalPaidRials += amount;
    paidCount += 1;

    switch (p.purpose) {
      case 'principal':
      case 'third_party_taxpayer':
        paidPrincipalRials += amount;
        break;
      case 'penalty_delay':
      case 'penalty_fixed':
      case 'penalty_general':
        paidPenaltyRials += amount;
        break;
      case 'combined':
      default:
        paidCombinedRials += amount;
        break;
    }
  }

  return {
    paidPrincipalRials,
    paidPenaltyRials,
    paidCombinedRials,
    totalPaidRials,
    paidCount,
  };
}

/**
 * مبالغ خودکار «پرداختی بابت اصل مالیات» و «پرداختی بابت جریمه» برای برگ قطعی را از جدول پرداخت‌ها استخراج می‌کند.
 * پرداخت‌های ترکیبی/بدون تفکیک برای پرونده‌های صرفاً جریمه‌ای (ماده ۱۶۹ مکرر) به جریمه و برای سایر پرونده‌ها به اصل اختصاص می‌یابند.
 */
export function getFinalSheetAutoPayments(
  taxCase: Pick<TaxCase, 'payments' | 'taxType'>,
): FinalSheetAutoPayments {
  const totals = getCasePaidTotalsByPurpose(taxCase);
  const isPenaltyOnly = taxCase.taxType === 'ماده ۱۶۹ مکرر';
  const paidPrincipalRials = isPenaltyOnly
    ? totals.paidPrincipalRials
    : totals.paidPrincipalRials + totals.paidCombinedRials;
  const paidPenaltyRials = isPenaltyOnly
    ? totals.paidPenaltyRials + totals.paidCombinedRials
    : totals.paidPenaltyRials;

  return {
    paidPrincipalRials,
    paidPenaltyRials,
    totalPaidRials: totals.totalPaidRials,
    paidCount: totals.paidCount,
  };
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
