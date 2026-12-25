import {computeRemainingTaxPrincipalRials} from '../config/taxCaseFormConfig';
import {
  Article190CalculationMode,
  DeclarationFilingStatus,
  EntityType,
  TaxCase,
  TaxCaseNumbersSnapshot,
} from '../types/tax';
import {
  compareJalaliDates,
  formatRials,
  getJalaliDelayParts,
  getTodayJalaliString,
  jalaliToGregorian,
  parseJalaliString,
  toPersianDigits,
} from './jalali';

export const ARTICLE_190_MONTHLY_RATE = 0.025; // ۲.۵ درصد به ازای هر ماه تأخیر

export interface Article190Slice {
  id: string;
  component: 'declared' | 'difference' | 'total';
  label: string;
  principalRials: number;
  startDate: string;
  endDate: string;
  endReason: 'as_of' | 'payment';
  daysDelayed: number;
  monthsEquivalent: number;
  penaltyRials: number;
}

export interface Article190Result {
  applicable: boolean;
  configured: boolean;
  filingStatus?: DeclarationFilingStatus;
  declarationDeadlineDate?: string;
  assessmentNotificationDate?: string;
  asOfDate: string;
  mode: Article190CalculationMode;
  effectiveTaxBaseRials: number;
  declaredTaxRials: number;
  differenceTaxRials: number;
  paidAllocatedToDeclaredRials: number;
  paidAllocatedToDifferenceRials: number;
  declaredPenaltyRials: number;
  differencePenaltyRials: number;
  totalPenaltyRials: number;
  slices: Article190Slice[];
  missingReason?: string;
}

/**
 * Default statutory declaration filing deadline for income tax (`مالیات بر عملکرد`):
 * - حقیقی: ۳۱ خرداد سال بعد از سال مالی
 * - حقوقی: ۳۱ تیر سال بعد از سال مالی (۴ ماه پس از پایان سال مالی منطبق بر شمسی)
 */
export function getDefaultDeclarationDeadline(
  fiscalYear: number | null,
  entityType?: EntityType,
): string {
  if (!fiscalYear || fiscalYear < 1300 || fiscalYear > 1600) return '';
  const dueYear = fiscalYear + 1;
  if (entityType === 'حقیقی') {
    return `${dueYear}/03/31`;
  }
  return `${dueYear}/04/31`;
}

/**
 * Exact difference in calendar days between two Jalali dates (`endDate - startDate`).
 */
export function diffJalaliDays(
  startDate: string,
  endDate: string,
): number | null {
  const s = parseJalaliString(startDate);
  const e = parseJalaliString(endDate);
  if (!s || !e) return null;
  const sg = jalaliToGregorian(s.jy, s.jm, s.jd);
  const eg = jalaliToGregorian(e.jy, e.jm, e.jd);
  const startMs = Date.UTC(sg.gy, sg.gm - 1, sg.gd);
  const endMs = Date.UTC(eg.gy, eg.gm - 1, eg.gd);
  return Math.round((endMs - startMs) / 86_400_000);
}

export function getMonthFactor(
  days: number,
  mode: Article190CalculationMode,
  startDate?: string,
  endDate?: string,
): number {
  if (days <= 0) return 0;
  const parts =
    startDate && endDate ? getJalaliDelayParts(startDate, endDate) : null;
  switch (mode) {
    case 'full_months': {
      if (parts) return parts.fullMonths;
      return Math.floor(days / 30);
    }
    case 'ceil_months': {
      if (parts) {
        return parts.fullMonths + (parts.remainderDays > 0 ? 1 : 0);
      }
      return Math.ceil(days / 30);
    }
    case 'exact_days':
    default:
      return days / 30;
  }
}

/**
 * Returns the unpaid tax principal (اصل مالیات) excluding penalties.
 * Article 190 monthly penalty applies to unpaid tax, not to penalties
 * (Article 192/193/272) nor to amounts already deducted in the figures.
 */
export function getArticle190TaxBaseRials(
  taxCase: TaxCase,
  fallbackDebtRials: number,
): number {
  return getArticle190TaxBaseFromFigures(
    {
      article105IncentiveRials: taxCase.article105IncentiveRials,
      assessedTaxRials: taxCase.assessedTaxRials,
      taxExemptionRials: taxCase.taxExemptionRials,
      paidTaxRials: taxCase.paidTaxRials,
      goodComplianceRewardRials: taxCase.goodComplianceRewardRials,
      taxDebtRials: fallbackDebtRials,
    },
    fallbackDebtRials,
  );
}

/**
 * Computes the unpaid tax principal from an effective figures snapshot
 * (including figures adjusted in later stages such as Article 238 or board verdicts).
 * Uses `مانده اصل مالیات` (`max(0, assessedTaxRials - paidTaxRials)`) as the base
 * before subtracting non-payment credits.
 */
export function getArticle190TaxBaseFromFigures(
  figures: TaxCaseNumbersSnapshot,
  fallbackDebtRials: number,
): number {
  const assessed = figures.assessedTaxRials;
  if (typeof assessed === 'number' && Number.isFinite(assessed)) {
    const remainingTaxPrincipal = computeRemainingTaxPrincipalRials(
      assessed,
      figures.paidTaxRials,
    );
    const otherDeductions =
      (figures.article105IncentiveRials ?? 0) +
      (figures.taxExemptionRials ?? 0) +
      (figures.goodComplianceRewardRials ?? 0);
    return Math.max(0, Math.round(remainingTaxPrincipal - otherDeductions));
  }
  return Math.max(0, Math.round(Number(fallbackDebtRials) || 0));
}

export function getCalculationModeLabel(
  mode: Article190CalculationMode,
): string {
  switch (mode) {
    case 'full_months':
      return 'فقط ماه‌های کامل';
    case 'ceil_months':
      return 'کسر ماه = یک ماه کامل';
    case 'exact_days':
    default:
      return 'روزشمار دقیق (روز ÷ ۳۰)';
  }
}

export function getFilingStatusShortLabel(
  status?: DeclarationFilingStatus,
): string {
  switch (status) {
    case 'timely':
      return 'تسلیم به‌موقع';
    case 'late':
      return 'تسلیم خارج از موعد';
    case 'not_filed':
      return 'عدم تسلیم اظهارنامه';
    default:
      return 'نامشخص';
  }
}

function buildStepwiseSlices(params: {
  component: 'declared' | 'difference' | 'total';
  label: string;
  initialPrincipal: number;
  startDate: string;
  asOfDate: string;
  mode: Article190CalculationMode;
  paymentEvents: Array<{date: string; amount: number}>;
}): {slices: Article190Slice[]; penaltyTotal: number; allocatedPaid: number} {
  const {
    component,
    label,
    initialPrincipal,
    startDate,
    asOfDate,
    mode,
    paymentEvents,
  } = params;

  const slices: Article190Slice[] = [];
  let remaining = Math.max(0, Math.round(initialPrincipal));
  let allocatedPaid = 0;

  if (remaining <= 0) {
    return {slices, penaltyTotal: 0, allocatedPaid: 0};
  }

  const parsedStart = parseJalaliString(startDate);
  const parsedAsOf = parseJalaliString(asOfDate);
  if (!parsedStart || !parsedAsOf) {
    return {slices, penaltyTotal: 0, allocatedPaid: 0};
  }

  let cursorDate = startDate;
  let seq = 0;

  // Apply payments chronologically on or before asOfDate
  for (const pay of paymentEvents) {
    if (remaining <= 0) break;
    if (pay.amount <= 0) continue;
    const cmpToAsOf = compareJalaliDates(pay.date, asOfDate);
    if (cmpToAsOf === null || cmpToAsOf > 0) continue;

    const cmpToStart = compareJalaliDates(pay.date, startDate);
    if (cmpToStart !== null && cmpToStart <= 0) {
      // Paid on or before start date: reduces principal with zero delay penalty
      const used = Math.min(remaining, pay.amount);
      remaining -= used;
      pay.amount -= used;
      allocatedPaid += used;
      continue;
    }

    // Paid after start date: record slice from cursorDate to pay.date
    const used = Math.min(remaining, pay.amount);
    const days = Math.max(0, diffJalaliDays(cursorDate, pay.date) ?? 0);
    if (days > 0) {
      const months = getMonthFactor(days, mode, cursorDate, pay.date);
      const penalty = Math.round(remaining * ARTICLE_190_MONTHLY_RATE * months);
      slices.push({
        id: `${component}_${seq++}`,
        component,
        label,
        principalRials: remaining,
        startDate: cursorDate,
        endDate: pay.date,
        endReason: 'payment',
        daysDelayed: days,
        monthsEquivalent: months,
        penaltyRials: penalty,
      });
    }
    remaining -= used;
    pay.amount -= used;
    allocatedPaid += used;
    cursorDate = pay.date;
  }

  // Final slice for whatever principal remains until asOfDate
  if (remaining > 0) {
    const days = Math.max(0, diffJalaliDays(cursorDate, asOfDate) ?? 0);
    const months = getMonthFactor(days, mode, cursorDate, asOfDate);
    const penalty = Math.round(remaining * ARTICLE_190_MONTHLY_RATE * months);
    slices.push({
      id: `${component}_${seq}`,
      component,
      label,
      principalRials: remaining,
      startDate: cursorDate,
      endDate: asOfDate,
      endReason: 'as_of',
      daysDelayed: days,
      monthsEquivalent: months,
      penaltyRials: penalty,
    });
  }

  const penaltyTotal = slices.reduce((sum, s) => sum + s.penaltyRials, 0);
  return {slices, penaltyTotal, allocatedPaid};
}

/**
 * Computes estimated Article 190 QMM 2.5%/month late-payment penalty
 * exclusively for `مالیات بر عملکرد` cases.
 *
 * Rules:
 * - `timely`:
 *   - Unpaid declared tax (`declaredTaxRials`): from `declarationDeadlineDate`
 *   - Assessment difference (`max(0, effectiveTaxBase - declaredTaxRials)`): from `notificationDate`
 * - `late` or `not_filed`:
 *   - Full unpaid effective tax base: from `declarationDeadlineDate`
 */
export function computeArticle190Penalty(params: {
  taxCase: TaxCase;
  effectiveDebtRials: number;
  entityType?: EntityType;
  asOfDate?: string;
  mode?: Article190CalculationMode;
  deductPayments?: boolean;
  overrideFilingStatus?: DeclarationFilingStatus;
  overrideDeadlineDate?: string;
  overrideDeclaredTaxRials?: number;
  overrideTaxBaseRials?: number;
}): Article190Result {
  const {
    taxCase,
    effectiveDebtRials,
    entityType,
    asOfDate = getTodayJalaliString(),
    mode = 'ceil_months',
    deductPayments = true,
  } = params;

  const applicable = taxCase.taxType === 'مالیات بر عملکرد';
  const filingStatus =
    params.overrideFilingStatus ?? taxCase.declarationFilingStatus;
  const declarationDeadlineDate =
    params.overrideDeadlineDate ??
    taxCase.declarationDeadlineDate ??
    getDefaultDeclarationDeadline(taxCase.fiscalYear, entityType);
  const assessmentNotificationDate = taxCase.notificationDate || '';
  const effectiveTaxBaseRials =
    typeof params.overrideTaxBaseRials === 'number' &&
    Number.isFinite(params.overrideTaxBaseRials)
      ? Math.max(0, Math.round(params.overrideTaxBaseRials))
      : getArticle190TaxBaseRials(taxCase, effectiveDebtRials);
  const declaredTaxRials = Math.max(
    0,
    Math.round(
      params.overrideDeclaredTaxRials ?? taxCase.declaredTaxRials ?? 0,
    ),
  );

  if (!applicable) {
    return {
      applicable: false,
      configured: false,
      asOfDate,
      mode,
      effectiveTaxBaseRials,
      declaredTaxRials: 0,
      differenceTaxRials: 0,
      paidAllocatedToDeclaredRials: 0,
      paidAllocatedToDifferenceRials: 0,
      declaredPenaltyRials: 0,
      differencePenaltyRials: 0,
      totalPenaltyRials: 0,
      slices: [],
      missingReason: 'جریمه ماده ۱۹۰ مخصوص پرونده‌های مالیات بر عملکرد است.',
    };
  }

  if (!filingStatus) {
    return {
      applicable: true,
      configured: false,
      declarationDeadlineDate,
      assessmentNotificationDate,
      asOfDate,
      mode,
      effectiveTaxBaseRials,
      declaredTaxRials,
      differenceTaxRials: 0,
      paidAllocatedToDeclaredRials: 0,
      paidAllocatedToDifferenceRials: 0,
      declaredPenaltyRials: 0,
      differencePenaltyRials: 0,
      totalPenaltyRials: 0,
      slices: [],
      missingReason:
        'وضعیت تسلیم اظهارنامه (به‌موقع / خارج از موعد / عدم تسلیم) هنوز مشخص نشده است.',
    };
  }

  if (!parseJalaliString(declarationDeadlineDate)) {
    return {
      applicable: true,
      configured: false,
      filingStatus,
      declarationDeadlineDate,
      assessmentNotificationDate,
      asOfDate,
      mode,
      effectiveTaxBaseRials,
      declaredTaxRials,
      differenceTaxRials: 0,
      paidAllocatedToDeclaredRials: 0,
      paidAllocatedToDifferenceRials: 0,
      declaredPenaltyRials: 0,
      differencePenaltyRials: 0,
      totalPenaltyRials: 0,
      slices: [],
      missingReason: 'تاریخ انقضای مهلت تسلیم اظهارنامه نامعتبر است.',
    };
  }

  // Clone sorted paid payments so FIFO deduction can consume balances cleanly
  const paymentPool = deductPayments
    ? [...(taxCase.payments ?? [])]
        .filter((p) => p.status === 'paid' && p.amountRials > 0)
        .sort((a, b) => {
          const cmp = compareJalaliDates(a.paymentDate, b.paymentDate);
          if (cmp !== null && cmp !== 0) return cmp;
          return a.createdAt.localeCompare(b.createdAt);
        })
        .map((p) => ({
          date: p.paymentDate,
          amount: Math.round(p.amountRials),
        }))
    : [];

  if (filingStatus === 'timely') {
    const cappedDeclared = Math.min(declaredTaxRials, effectiveTaxBaseRials);
    const differenceTaxRials = Math.max(0, effectiveTaxBaseRials - cappedDeclared);

    const declaredRes = buildStepwiseSlices({
      component: 'declared',
      label: 'مالیات ابرازی پرداخت‌نشده',
      initialPrincipal: cappedDeclared,
      startDate: declarationDeadlineDate,
      asOfDate,
      mode,
      paymentEvents: paymentPool,
    });

    const diffStartDate = parseJalaliString(assessmentNotificationDate)
      ? assessmentNotificationDate
      : '';
    const diffRes =
      differenceTaxRials > 0 && diffStartDate
        ? buildStepwiseSlices({
            component: 'difference',
            label: 'مابه‌التفاوت برگ تشخیص',
            initialPrincipal: differenceTaxRials,
            startDate: diffStartDate,
            asOfDate,
            mode,
            paymentEvents: paymentPool,
          })
        : {slices: [], penaltyTotal: 0, allocatedPaid: 0};

    return {
      applicable: true,
      configured: true,
      filingStatus,
      declarationDeadlineDate,
      assessmentNotificationDate,
      asOfDate,
      mode,
      effectiveTaxBaseRials,
      declaredTaxRials: cappedDeclared,
      differenceTaxRials,
      paidAllocatedToDeclaredRials: declaredRes.allocatedPaid,
      paidAllocatedToDifferenceRials: diffRes.allocatedPaid,
      declaredPenaltyRials: declaredRes.penaltyTotal,
      differencePenaltyRials: diffRes.penaltyTotal,
      totalPenaltyRials: declaredRes.penaltyTotal + diffRes.penaltyTotal,
      slices: [...declaredRes.slices, ...diffRes.slices],
      missingReason:
        differenceTaxRials > 0 && !diffStartDate
          ? 'برای محاسبه جریمه مابه‌التفاوت، تاریخ ابلاغ برگ تشخیص ثبت نشده است.'
          : undefined,
    };
  }

  // `late` or `not_filed`: full effective tax base starts from declaration deadline
  const totalRes = buildStepwiseSlices({
    component: 'total',
    label:
      filingStatus === 'late'
        ? 'کل بدهی (اظهارنامه خارج از موعد)'
        : 'کل بدهی (عدم تسلیم اظهارنامه)',
    initialPrincipal: effectiveTaxBaseRials,
    startDate: declarationDeadlineDate,
    asOfDate,
    mode,
    paymentEvents: paymentPool,
  });

  return {
    applicable: true,
    configured: true,
    filingStatus,
    declarationDeadlineDate,
    assessmentNotificationDate,
    asOfDate,
    mode,
    effectiveTaxBaseRials,
    declaredTaxRials: 0,
    differenceTaxRials: effectiveTaxBaseRials,
    paidAllocatedToDeclaredRials: 0,
    paidAllocatedToDifferenceRials: totalRes.allocatedPaid,
    declaredPenaltyRials: 0,
    differencePenaltyRials: totalRes.penaltyTotal,
    totalPenaltyRials: totalRes.penaltyTotal,
    slices: totalRes.slices,
  };
}

/**
 * Automatic Article 190 late-payment estimate for display up to the given date.
 * Falls back to a timely declaration and the statutory filing deadline when the
 * case has no declaration settings saved yet.
 */
export function computeAutoArticle190Penalty(params: {
  taxCase: TaxCase;
  figures: TaxCaseNumbersSnapshot;
  entityType?: EntityType;
  asOfDate?: string;
}): Article190Result {
  const {taxCase, figures, entityType} = params;
  const autoCase: TaxCase = {
    ...taxCase,
    declarationFilingStatus: taxCase.declarationFilingStatus ?? 'timely',
    declarationDeadlineDate:
      taxCase.declarationDeadlineDate ||
      getDefaultDeclarationDeadline(taxCase.fiscalYear, entityType),
  };
  return computeArticle190Penalty({
    taxCase: autoCase,
    effectiveDebtRials: figures.taxDebtRials,
    entityType,
    asOfDate: params.asOfDate ?? getTodayJalaliString(),
    overrideTaxBaseRials: getArticle190TaxBaseFromFigures(
      figures,
      figures.taxDebtRials,
    ),
  });
}

export function formatArticle190SummaryText(
  result: Article190Result,
  taxCase: TaxCase,
): string {
  const lines = [
    `برآورد جریمه تأخیر ماده ۱۹۰ ق.م.م (۲.۵٪ ماهانه) — سال مالی ${toPersianDigits(taxCase.fiscalYear)}`,
    `وضعیت اظهارنامه: ${getFilingStatusShortLabel(result.filingStatus)}`,
    result.declarationDeadlineDate
      ? `تاریخ انقضای مهلت اظهارنامه: ${toPersianDigits(result.declarationDeadlineDate)}`
      : null,
    result.assessmentNotificationDate
      ? `تاریخ ابلاغ برگ تشخیص: ${toPersianDigits(result.assessmentNotificationDate)}`
      : null,
    `محاسبه تا تاریخ: ${toPersianDigits(result.asOfDate)} | روش: ${getCalculationModeLabel(result.mode)}`,
    result.filingStatus === 'timely'
      ? `جریمه مالیات ابرازی: ${formatRials(result.declaredPenaltyRials)} | جریمه مابه‌التفاوت: ${formatRials(result.differencePenaltyRials)}`
      : null,
    `جمع کل جریمه برآوردی ماده ۱۹۰: ${formatRials(result.totalPenaltyRials)}`,
  ].filter(Boolean);
  return lines.join('\n');
}

export function computeArticle190TodayPenalty(
  taxCase: TaxCase,
  figures: TaxCaseNumbersSnapshot,
  entityType?: EntityType,
): Article190Result {
  return computeAutoArticle190Penalty({
    taxCase,
    figures,
    entityType,
    asOfDate: getTodayJalaliString(),
  });
}
