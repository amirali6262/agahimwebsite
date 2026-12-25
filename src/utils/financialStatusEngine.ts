import {
  Article199ViolationKind,
  CasePaymentRecord,
  DeclarationFilingStatus,
  EntityType,
  PaymentPurpose,
  SEASONAL_TAX_TYPES,
  TAX_SEASONS,
  TaxCase,
  TaxCaseEvent,
  TaxCaseNumbersSnapshot,
  TaxSeason,
  TaxType,
} from '../types/tax';
import {computeRemainingTaxPrincipalRials} from '../config/taxCaseFormConfig';
import {
  diffJalaliDays,
  getDefaultDeclarationDeadline,
} from './article190';
import {resolveCaseEngine} from './caseLifecycle';
import {
  addMonthsToJalaliString,
  compareJalaliDates,
  getJalaliDelayParts,
  getTodayJalaliString,
  parseJalaliString,
  toPersianDigits,
} from './jalali';

export type MonthBasis =
  | 'exact_days_30'
  | 'full_months'
  | 'ceil_months'
  | 'year_365';

export type PrincipalBasisMode = 'final_effective' | 'staged_by_sheet';

export type FinancialTaxCategory =
  | 'performance_190'
  | 'withholding_199'
  | 'vat_37'
  | 'violation_zero_delay';

export type FinancialSheetKind =
  | 'initial_assessment'
  | 'amended_assessment'
  | 'initial_final_sheet'
  | 'amended_final_sheet'
  | 'supplementary_assessment'
  | 'direct_executive';

export interface FinancialSheetEntry {
  id: string;
  sourceCaseId: string;
  sourceEventId?: string;
  kind: FinancialSheetKind;
  kindLabel: string;
  documentNumber: string;
  issueDate: string;
  notificationDate: string;
  effectiveDate: string;
  season?: TaxSeason;
  taxableBaseRials?: number;
  grossAssessedTaxRials: number; // مالیات متعلق ناخالص قبل از کسر معافیت/مشوق/پرداختی
  paidTaxOnSheetRials: number; // مالیات پرداختی / ابرازی درج‌شده روی برگ (برای اوراق دارای اصل مالیات)
  principalTaxRials: number; // اصل بدهی خالص برگ (پس از کسر مشوق/بخشودگی/جوائز/مالیات پرداختی برگ)
  fixedPenaltiesRials: number;
  delayPenaltyOnSheetRials: number;
  exemptionsAndRewardsRials: number;
  sheetTotalDebtRials: number;
  isSupplementary: boolean;
}

export interface FinancialPaymentEntry {
  id: string;
  sourceCaseId: string;
  paymentDate: string;
  amountRials: number;
  status: 'paid' | 'pending';
  method: CasePaymentRecord['method'];
  purpose: PaymentPurpose;
  purposeLabel: string;
  payerParty: 'withholder' | 'main_taxpayer';
  receiptNumber?: string;
  notes?: string;
  season?: TaxSeason;
  countsTowardPrincipal: boolean;
  countsTowardPenalty: boolean;
  isMainTaxpayerPayment: boolean;
}

export interface PenaltyTimelineSlice {
  sliceIndex: number;
  bucket: 'declared' | 'difference' | 'total' | 'vat' | 'withholding_monthly';
  bucketLabel: string;
  season?: TaxSeason;
  startDate: string;
  endDate: string;
  totalDays: number;
  exemptedDays: number;
  chargeableDays: number;
  monthFactor: number;
  principalBeforeRials: number;
  principalAfterRials: number;
  eventAtEnd:
    | 'payment'
    | 'assessment_change'
    | 'cutoff'
    | 'exempt_boundary'
    | 'main_taxpayer_payment';
  eventLabel: string;
  paymentAppliedRials: number;
  monthlyRate: number;
  penaltyAccruedRials: number;
  isInArt190ExemptWindow: boolean;
  isSimulatedExempt: boolean;
}

export interface Art190ObjectionSummary {
  status:
    | 'no_objection'
    | 'under_one_year'
    | 'confirmed_exempt'
    | 'pending_not_simulated'
    | 'simulated_pending';
  objectionReceiptDate?: string;
  finalizationDate?: string;
  disputeDays: number;
  exemptStartDate?: string;
  exemptEndDate?: string;
  exemptDays: number;
  isSimulated: boolean;
  badgeLabel: string;
  explanation: string;
}

export interface FinancialMethodReport {
  method: 'last_action' | 'today';
  cutoffDate: string;
  cutoffReasonLabel: string;
  principalBasis: PrincipalBasisMode;
  monthBasis: MonthBasis;
  basePrincipalRials: number;
  paidToPrincipalRials: number;
  paidToPenaltyRials: number;
  overpaymentRials: number;
  remainingPrincipalRials: number;
  fixedPenaltyRials: number;
  fixedPenaltyLabel: string;
  monthlyDelayPenaltyRials: number;
  monthlyRate: number;
  grossDelayPenaltyBeforeCapRials: number;
  art190ExemptedPenaltyRials: number;
  art190ObjectionSummary?: Art190ObjectionSummary;
  totalPenaltyRials: number;
  forgivenPenaltyRials: number;
  remainingPenaltyRials: number;
  totalRemainingPayableRials: number;
  fullMonthsComparisonPenaltyRials: number;
  monthBasisDeltaVsFullMonthsRials: number;
  alternatePrincipalBasisPenaltyRials: number;
  alternatePrincipalBasisLabel: string;
  timelineSlices: PenaltyTimelineSlice[];
}

export interface FinancialDateSource<T = string> {
  value: T;
  source: 'manual_override' | 'auto_case' | 'default_statutory' | 'missing';
  sourceLabel: string;
}

export interface FinancialSeasonSummary {
  season: TaxSeason;
  casesCount: number;
  basePrincipalRials: number;
  remainingPrincipalRials: number;
  lastActionReport: FinancialMethodReport;
  todayReport: FinancialMethodReport;
  sheets: FinancialSheetEntry[];
  payments: FinancialPaymentEntry[];
  startDate: string;
}

export interface FinancialStatusOverrides {
  statutoryDueDate?: string;
  returnDeadlineDate?: string;
  assessmentObjectionReceiptDate?: string;
  finalizationDate?: string;
  filingStatus?: DeclarationFilingStatus;
  declaredTaxRials?: number;
  art199ViolationKind?: Article199ViolationKind;
  primaryTaxpayerPaidDate?: string;
  primaryTaxpayerPaidAmountRials?: number;
  simulatePendingArt190Note2?: boolean;
}

export interface FinancialStatusReport {
  fiscalYear: number;
  taxType: TaxType;
  category: FinancialTaxCategory;
  legalBasisTitle: string;
  legalRuleSummary: string;
  selectedSeason: TaxSeason | 'all';
  isSeasonal: boolean;
  monthBasis: MonthBasis;
  principalBasis: PrincipalBasisMode;
  matchedCases: TaxCase[];
  hasData: boolean;
  sheets: FinancialSheetEntry[];
  payments: FinancialPaymentEntry[];
  pendingPayments: FinancialPaymentEntry[];
  sheetPrintedDelayPenaltyRials: number;
  keyDates: {
    startDate: FinancialDateSource;
    statutoryDueDate: FinancialDateSource;
    returnDeadlineDate: FinancialDateSource;
    assessmentNotificationDate: FinancialDateSource;
    objectionReceiptDate: FinancialDateSource;
    finalizationDate: FinancialDateSource;
    primaryTaxpayerPaidDate: FinancialDateSource;
  };
  art199ViolationKind: Article199ViolationKind;
  lastActionReport: FinancialMethodReport;
  todayReport: FinancialMethodReport;
  seasonalBreakdown: FinancialSeasonSummary[];
  warnings: string[];
  missingFields: string[];
  monthBasisFootnote: string;
}

export const MONTH_BASIS_OPTIONS: readonly {
  value: MonthBasis;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    value: 'exact_days_30',
    label: 'روزشمار دقیق (روز ÷ ۳۰)',
    shortLabel: 'روز ÷ ۳۰',
    description: 'دقیق‌ترین مبنا برای پرداخت‌های جزئی و کسر بازه تبصره ۲ ماده ۱۹۰.',
  },
  {
    value: 'full_months',
    label: 'فقط ماه‌های کامل شمسی',
    shortLabel: 'ماه کامل',
    description: 'ماه‌های ناقص شمسی لحاظ نمی‌شوند (حداقل جریمه).',
  },
  {
    value: 'ceil_months',
    label: 'کسر ماه = یک ماه کامل',
    shortLabel: 'کسر ماه = کامل',
    description: 'حتی یک روز تأخیر اضافه به‌عنوان یک ماه کامل محاسبه می‌شود.',
  },
  {
    value: 'year_365',
    label: 'روزشمار سال شمسی (روز ÷ ۳۰.۴۱۶۷)',
    shortLabel: 'سال ۳۶۵ روزه',
    description: 'معادل‌سازی بر اساس سال ۳۶۵ روزه (تقسیم روزها بر 365/12).',
  },
] as const;

export const PAYMENT_PURPOSE_LABELS: Record<PaymentPurpose, string> = {
  combined: 'ترکیبی / کل بدهی',
  principal: 'اصل مالیات',
  penalty_delay: 'جریمه دیرکرد ماهانه',
  penalty_fixed: 'جریمه ثابت / تخلف',
  penalty_general: 'جرایم (کلی)',
  third_party_taxpayer: 'پرداخت توسط مؤدی اصلی (م۱۹۹)',
};

export const ARTICLE_199_VIOLATION_LABELS: Record<
  Article199ViolationKind,
  {title: string; detail: string}
> = {
  non_deduction: {
    title: 'عدم کسر (مؤدی مالیات را کسر نکرده است)',
    detail:
      'جریمه ثابت ۱۰٪ روی اصل پرداخت‌نشده در موعد + ۲.۵٪ ماهانه. پرداخت اصل مالیات توسط مؤدی اصلی، مبنای جریمه ماهانه ۲.۵٪ کسرکننده را از تاریخ پرداخت متوقف یا کاهش می‌دهد.',
  },
  non_remittance: {
    title: 'عدم ایصال (مالیات کسر شده اما به موقع پرداخت نشده است)',
    detail:
      'جریمه ثابت ۱۰٪ روی اصل ایصال‌نشده در موعد + ۲.۵٪ ماهانه تا تاریخ ایصال واقعی توسط کسرکننده. پرداخت مؤدی اصلی در حالت عدم ایصال به‌تنهایی تکلیف ایصال را ساقط نمی‌کند.',
  },
};

export function getMonthBasisLabel(basis: MonthBasis): string {
  return (
    MONTH_BASIS_OPTIONS.find((o) => o.value === basis)?.label ?? basis
  );
}

export function getFinancialTaxCategory(taxType: TaxType): FinancialTaxCategory {
  if (taxType === 'مالیات بر عملکرد') return 'performance_190';
  if (taxType === 'مالیات بر حقوق' || taxType === 'مالیات تکلیفی') {
    return 'withholding_199';
  }
  if (taxType === 'مالیات بر ارزش افزوده') return 'vat_37';
  return 'violation_zero_delay';
}

export function getLegalBasisMetadata(taxType: TaxType): {
  title: string;
  summary: string;
  monthlyRate: number;
} {
  switch (getFinancialTaxCategory(taxType)) {
    case 'performance_190':
      return {
        title: 'ماده ۱۹۰ ق.م.م — مالیات بر عملکرد',
        summary:
          'جریمه تأخیر ۲.۵٪ در ماه نسبت به مالیات پرداخت‌نشده. طبق تبصره ۲ ماده ۱۹۰، صرفاً در صورت ثبت اعتراض به برگ تشخیص و طولانی شدن رسیدگی تا قطعیت بیش از ۱ سال، مدت مازاد بر ۱ سال در همان بازه اعتراض معاف است.',
        monthlyRate: 0.025,
      };
    case 'withholding_199':
      return {
        title: 'ماده ۱۹۹ ق.م.م — مالیات بر حقوق و تکلیفی',
        summary:
          'شامل دو مؤلفه مستقل: جریمه ثابت ۱۰٪ (از مالیات پرداخت‌نشده در موعد مقرر) و جریمه دیرکرد ۲.۵٪ در ماه. سقف ۱ ساله ندارد و با تفکیک دقیق «عدم کسر» از «عدم ایصال» محاسبه می‌شود.',
        monthlyRate: 0.025,
      };
    case 'vat_37':
      return {
        title: 'ماده ۳۷ قانون مالیات بر ارزش افزوده (مصوب ۱۴۰۰)',
        summary:
          'جریمه دیرکرد ۲٪ در ماه نسبت به مالیات و عوارض پرداخت‌نشده از زودترین تاریخ بین انقضای مهلت اظهارنامه و سررسید پرداخت تا تاریخ تسویه، بدون سقف زمانی ۱ ساله.',
        monthlyRate: 0.02,
      };
    case 'violation_zero_delay':
    default:
      return {
        title:
          taxType === 'ماده ۱۶۹ مکرر'
            ? 'ماده ۱۶۹ ق.م.م — جرایم صورت‌معاملات'
            : 'ماده ۲۲ قانون پایانه‌های فروشگاهی و سامانه مؤدیان',
        summary:
          'این موارد صرفاً جریمه تخلف/عدم انجام تکلیف هستند و اصل مالیات ایجاد نمی‌کنند؛ بنابراین هیچ‌گونه جریمه دیرکرد پرداخت ماهانه (۰٪) به آن‌ها تعلق نمی‌گیرد.',
        monthlyRate: 0,
      };
  }
}

export function isSeasonalFinancialTaxType(taxType: TaxType): boolean {
  return SEASONAL_TAX_TYPES.includes(taxType);
}

/**
 * Converts a Jalali interval to its equivalent month multiplier using the selected basis.
 */
export function computeMonthFactor(params: {
  chargeableDays: number;
  basis: MonthBasis;
  startDate?: string;
  endDate?: string;
  isClippedInterval?: boolean;
}): number {
  const {chargeableDays, basis, startDate, endDate, isClippedInterval} = params;
  if (chargeableDays <= 0) return 0;

  switch (basis) {
    case 'full_months': {
      if (!isClippedInterval && startDate && endDate) {
        const parts = getJalaliDelayParts(startDate, endDate);
        if (parts) return parts.fullMonths;
      }
      return Math.floor(chargeableDays / 30);
    }
    case 'ceil_months': {
      if (!isClippedInterval && startDate && endDate) {
        const parts = getJalaliDelayParts(startDate, endDate);
        if (parts) {
          return parts.fullMonths + (parts.remainderDays > 0 ? 1 : 0);
        }
      }
      return Math.ceil(chargeableDays / 30);
    }
    case 'year_365':
      return chargeableDays / (365 / 12);
    case 'exact_days_30':
    default:
      return chargeableDays / 30;
  }
}

function getValidDate(value?: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  return parseJalaliString(trimmed) ? trimmed : '';
}

function pickEarliestDate(dates: Array<string | undefined>): string {
  let best = '';
  for (const d of dates) {
    const valid = getValidDate(d);
    if (!valid) continue;
    if (!best) {
      best = valid;
    } else {
      const cmp = compareJalaliDates(valid, best);
      if (cmp !== null && cmp < 0) best = valid;
    }
  }
  return best;
}

function pickLatestDateWithReason(
  entries: Array<{date?: string; reason: string}>,
): {date: string; reason: string} {
  let bestDate = '';
  let bestReason = 'فاقد تاریخ معتبر';
  for (const item of entries) {
    const valid = getValidDate(item.date);
    if (!valid) continue;
    if (!bestDate) {
      bestDate = valid;
      bestReason = item.reason;
    } else {
      const cmp = compareJalaliDates(valid, bestDate);
      if (cmp !== null && cmp >= 0) {
        bestDate = valid;
        bestReason = item.reason;
      }
    }
  }
  return {date: bestDate, reason: bestReason};
}

function extractPrincipalFromFigures(
  taxCase: TaxCase,
  figures: TaxCaseNumbersSnapshot,
): number {
  const category = getFinancialTaxCategory(taxCase.taxType);
  if (category === 'violation_zero_delay') {
    // Violations (Art 169 & Store Terminals Art 22) are pure penalties with no principal tax payment deduction.
    return 0;
  }
  if (
    typeof figures.assessedTaxRials === 'number' &&
    Number.isFinite(figures.assessedTaxRials)
  ) {
    const remainingTaxPrincipal = computeRemainingTaxPrincipalRials(
      figures.assessedTaxRials,
      figures.paidTaxRials,
    );
    const otherDeductions =
      Math.max(0, figures.article105IncentiveRials ?? 0) +
      Math.max(0, figures.taxExemptionRials ?? 0) +
      Math.max(0, figures.goodComplianceRewardRials ?? 0);
    return Math.max(0, Math.round(remainingTaxPrincipal - otherDeductions));
  }
  const fallback =
    Math.max(0, figures.taxDebtRials ?? 0) -
    Math.max(0, figures.taxPenaltiesRials ?? 0);
  return Math.max(0, Math.round(fallback));
}

function getFinalSheetPaidTaxRials(
  taxCase: TaxCase,
  evt: TaxCaseEvent,
  fig: TaxCaseNumbersSnapshot,
): number {
  const category = getFinancialTaxCategory(taxCase.taxType);
  if (category === 'violation_zero_delay') return 0;

  if (taxCase.taxType === 'مالیات بر عملکرد') {
    const perfPaid = evt.finalSheetPerformanceBreakdown?.returnPaymentsRials;
    if (typeof perfPaid === 'number' && perfPaid > 0) return Math.round(perfPaid);
  }
  if (taxCase.taxType === 'مالیات بر حقوق') {
    const sal = evt.finalSheetSalaryBreakdown;
    const salPaid = sal?.paidTaxRials ?? sal?.paidPrincipalRials;
    if (typeof salPaid === 'number' && salPaid > 0) return Math.round(salPaid);
  }
  if (taxCase.taxType === 'مالیات تکلیفی') {
    const whPaid = evt.finalSheetWithholdingBreakdown?.paidPrincipalRials;
    if (typeof whPaid === 'number' && whPaid > 0) return Math.round(whPaid);
  }
  return Math.max(0, Math.round(fig.paidTaxRials ?? 0));
}

function extractViolationTotalFromCase(
  taxCase: TaxCase,
  evt?: TaxCaseEvent,
): number {
  if (taxCase.taxType === 'ماده ۱۶۹ مکرر') {
    const b = evt?.finalSheetArticle169Breakdown;
    if (b) {
      const sum =
        (b.noInvoiceIssuedRials ?? 0) +
        (b.noEconomicCodeOnSaleInvoicesRials ?? 0) +
        (b.noEconomicCodeOnPurchaseInvoicesRials ?? 0) +
        (b.noEconomicCodeOnContractsRials ?? 0) +
        (b.usingOthersEconomicCodeRials ?? 0) +
        (b.othersUsingOwnEconomicCodeRials ?? 0) +
        (b.noTransactionListSubmittedRials ?? 0) +
        (b.courtCostRials ?? 0) -
        (b.discountRials ?? 0);
      if (sum > 0) return Math.round(sum);
    }
    const raw =
      evt?.finalAmountRials ??
      evt?.figures?.taxDebtRials ??
      evt?.figures?.taxPenaltiesRials ??
      taxCase.taxDebtRials ??
      taxCase.taxPenaltiesRials ??
      taxCase.amountRials ??
      0;
    return Math.max(0, Math.round(raw));
  }

  // قانون پایانه‌های فروشگاهی (ماده ۲۲)
  const term = taxCase.terminalBreakdown;
  if (!evt && term) {
    const rows = [term.a, term.b, term.p, term.t, term.s];
    const sum = rows.reduce((acc, r) => {
      if (!r) return acc;
      return acc + Math.max(0, (r.penaltyRials ?? 0) - (r.discountRials ?? 0));
    }, 0);
    if (sum > 0) return Math.round(sum);
  }
  const raw =
    evt?.finalAmountRials ??
    evt?.figures?.taxDebtRials ??
    evt?.figures?.taxPenaltiesRials ??
    taxCase.taxDebtRials ??
    taxCase.taxPenaltiesRials ??
    taxCase.amountRials ??
    0;
  return Math.max(0, Math.round(raw));
}

function getSheetKindLabel(kind: FinancialSheetKind): string {
  switch (kind) {
    case 'initial_assessment':
      return 'برگ تشخیص اصلی';
    case 'amended_assessment':
      return 'برگ تشخیص اصلاحی';
    case 'initial_final_sheet':
      return 'برگ قطعی اصلی';
    case 'amended_final_sheet':
      return 'برگ قطعی اصلاحی';
    case 'supplementary_assessment':
      return 'برگ متمم';
    case 'direct_executive':
      return 'برگ اجرایی';
  }
}

function extractSheetsFromCases(cases: TaxCase[]): {
  sheets: FinancialSheetEntry[];
  printedDelayPenaltyRials: number;
  forgivenPenaltyRials: number;
} {
  const sheets: FinancialSheetEntry[] = [];
  let printedDelayPenaltyRials = 0;
  let forgivenPenaltyRials = 0;

  const sortedCases = [...cases].sort((a, b) => {
    const cmp = compareJalaliDates(
      a.notificationDate || a.issueDate,
      b.notificationDate || b.issueDate,
    );
    if (cmp !== null && cmp !== 0) return cmp;
    return a.createdAt.localeCompare(b.createdAt);
  });

  for (const tc of sortedCases) {
    const category = getFinancialTaxCategory(tc.taxType);
    const rootFigures: TaxCaseNumbersSnapshot = {
      taxableIncomeRials: tc.taxableIncomeRials,
      article105IncentiveRials: tc.article105IncentiveRials,
      assessedTaxRials: tc.assessedTaxRials,
      taxPenaltiesRials: tc.taxPenaltiesRials,
      taxExemptionRials: tc.taxExemptionRials,
      paidTaxRials: tc.paidTaxRials,
      goodComplianceRewardRials: tc.goodComplianceRewardRials,
      taxDebtRials: tc.taxDebtRials ?? tc.amountRials ?? 0,
    };

    const isDirectFinal = tc.documentType === 'برگ قطعی';
    const isDirectExec = tc.documentType === 'برگ اجرایی';
    const isSupplementary = Boolean(tc.isSupplementary || tc.supplementaryOfCaseId);
    const hasPriorFinal = sheets.some(
      (s) =>
        s.kind === 'initial_final_sheet' || s.kind === 'amended_final_sheet',
    );
    const kind: FinancialSheetKind = isDirectExec
      ? 'direct_executive'
      : isDirectFinal
        ? hasPriorFinal
          ? 'amended_final_sheet'
          : 'initial_final_sheet'
        : isSupplementary
          ? 'supplementary_assessment'
          : tc.parentCaseId
            ? 'amended_assessment'
            : 'initial_assessment';

    const rootDelayPenalty =
      tc.penaltyBreakdown?.article190Rials ??
      tc.vatBreakdown?.penalty37Rials ??
      0;
    const rootFixedPenalty =
      category === 'violation_zero_delay'
        ? extractViolationTotalFromCase(tc)
        : Math.max(
            0,
            Math.round(
              (tc.taxPenaltiesRials ?? 0) - rootDelayPenalty ||
                (tc.article197PenaltyRials ?? 0) +
                  (tc.article199PenaltyRials ?? 0) +
                  (tc.vatBreakdown?.penalty2636Rials ?? 0),
            ),
          );

    const rootGrossAssessed =
      category === 'violation_zero_delay'
        ? 0
        : Math.max(0, Math.round(tc.assessedTaxRials ?? 0));
    const rootPaidOnSheet =
      category === 'violation_zero_delay'
        ? 0
        : Math.max(0, Math.round(tc.paidTaxRials ?? 0));

    const rootPrincipal =
      category === 'violation_zero_delay'
        ? 0
        : extractPrincipalFromFigures(tc, rootFigures);

    if (rootDelayPenalty > 0) {
      printedDelayPenaltyRials = Math.max(
        printedDelayPenaltyRials,
        Math.round(rootDelayPenalty),
      );
    }

    const issueDate = tc.issueDate || '';
    const notificationDate = tc.notificationDate || tc.issueDate || '';
    sheets.push({
      id: `sheet_${tc.id}_root`,
      sourceCaseId: tc.id,
      kind,
      kindLabel: getSheetKindLabel(kind),
      documentNumber: tc.documentNumber || '—',
      issueDate,
      notificationDate,
      effectiveDate: notificationDate || issueDate,
      season: tc.season,
      taxableBaseRials: tc.taxableIncomeRials,
      grossAssessedTaxRials: rootGrossAssessed,
      paidTaxOnSheetRials: rootPaidOnSheet,
      principalTaxRials: rootPrincipal,
      fixedPenaltiesRials: rootFixedPenalty,
      delayPenaltyOnSheetRials: Math.round(rootDelayPenalty),
      exemptionsAndRewardsRials: Math.round(
        (tc.taxExemptionRials ?? 0) +
          (tc.goodComplianceRewardRials ?? 0) +
          (tc.article105IncentiveRials ?? 0),
      ),
      sheetTotalDebtRials: Math.round(tc.taxDebtRials ?? tc.amountRials ?? 0),
      isSupplementary,
    });

    // Extract amended assessments & final sheets recorded as active events
    const activeEvents = (tc.events ?? []).filter((e) => !e.voided);
    let finalSheetCount = isDirectFinal ? 1 : 0;

    for (const evt of activeEvents) {
      if (evt.type === 'penalty_forgiveness_191' && evt.forgivenPenaltyRials) {
        forgivenPenaltyRials += Math.max(0, Math.round(evt.forgivenPenaltyRials));
      }

      if (evt.type === 'amended_assessment_issued') {
        const fig = evt.figures ?? rootFigures;
        const p =
          category === 'violation_zero_delay'
            ? 0
            : extractPrincipalFromFigures(tc, fig);
        const effIssue = evt.newAssessmentIssueDate || evt.issueDate || evt.eventDate;
        const effNotif =
          evt.newAssessmentNotificationDate ||
          evt.notificationDate ||
          effIssue;
        sheets.push({
          id: `sheet_${tc.id}_${evt.id}`,
          sourceCaseId: tc.id,
          sourceEventId: evt.id,
          kind: 'amended_assessment',
          kindLabel: getSheetKindLabel('amended_assessment'),
          documentNumber: evt.newAssessmentNumber || evt.documentNumber || '—',
          issueDate: effIssue,
          notificationDate: effNotif,
          effectiveDate: effNotif || effIssue,
          season: tc.season,
          taxableBaseRials: fig.taxableIncomeRials,
          grossAssessedTaxRials:
            category === 'violation_zero_delay'
              ? 0
              : Math.max(0, Math.round(fig.assessedTaxRials ?? 0)),
          paidTaxOnSheetRials:
            category === 'violation_zero_delay'
              ? 0
              : Math.max(0, Math.round(fig.paidTaxRials ?? 0)),
          principalTaxRials: p,
          fixedPenaltiesRials:
            category === 'violation_zero_delay'
              ? extractViolationTotalFromCase(tc, evt)
              : Math.max(0, Math.round(fig.taxPenaltiesRials ?? 0)),
          delayPenaltyOnSheetRials: 0,
          exemptionsAndRewardsRials: Math.round(
            (fig.taxExemptionRials ?? 0) +
              (fig.goodComplianceRewardRials ?? 0) +
              (fig.article105IncentiveRials ?? 0),
          ),
          sheetTotalDebtRials: Math.round(fig.taxDebtRials ?? 0),
          isSupplementary: false,
        });
      }

      if (evt.type === 'final_sheet_issued') {
        finalSheetCount += 1;
        const fig = evt.figures ?? {
          ...rootFigures,
          taxDebtRials: evt.finalAmountRials ?? rootFigures.taxDebtRials,
        };
        const evtDelayPenalty =
          evt.finalSheetPerformanceBreakdown?.article190PenaltyRials ??
          evt.finalSheetPenaltyBreakdown?.article190Rials ??
          evt.finalSheetSalaryBreakdown?.article199DelayPenaltyRials ??
          evt.finalSheetWithholdingBreakdown?.article199PenaltyRials ??
          0;
        if (evtDelayPenalty > 0) {
          printedDelayPenaltyRials = Math.round(evtDelayPenalty);
        }

        const fixedFromBreakdown =
          category === 'violation_zero_delay'
            ? extractViolationTotalFromCase(tc, evt)
            : Math.max(
                0,
                Math.round(
                  (evt.finalSheetPenaltiesRials ?? fig.taxPenaltiesRials ?? 0) -
                    (category === 'performance_190' ? evtDelayPenalty : 0),
                ),
              );

        const sheetPenaltyWaiver = Math.max(
          0,
          Math.round(
            evt.finalSheetPerformanceBreakdown?.penaltyWaiverRials ??
              evt.finalSheetSalaryBreakdown?.penaltyWaiverRials ??
              evt.finalSheetWithholdingBreakdown?.penaltyWaiverRials ??
              evt.finalSheetArticle169Breakdown?.discountRials ??
              evt.finalSheetPenaltyWaiverRials ??
              0,
          ),
        );
        if (sheetPenaltyWaiver > 0) {
          forgivenPenaltyRials += sheetPenaltyWaiver;
        }

        const perfTax = evt.finalSheetPerformanceBreakdown?.assessedTaxRials;
        const salaryTax = evt.finalSheetSalaryBreakdown?.assessedTaxRials;
        const withTax = evt.finalSheetWithholdingBreakdown?.taxRials;
        const explicitPrincipal = perfTax ?? salaryTax ?? withTax;
        const finalPaidOnSheet = getFinalSheetPaidTaxRials(tc, evt, fig);
        const rawFigExemption = Math.max(
          0,
          Math.round(fig.taxExemptionRials ?? 0),
        );
        const principalExemption =
          evt.finalSheetPerformanceBreakdown?.exemptionsRials ??
          (evt.finalSheetSalaryBreakdown || evt.finalSheetWithholdingBreakdown
            ? 0
            : Math.max(0, rawFigExemption - sheetPenaltyWaiver));
        const finalExemptions =
          principalExemption +
          (evt.finalSheetPerformanceBreakdown?.goodComplianceRewardRials ??
            fig.goodComplianceRewardRials ??
            0) +
          (fig.article105IncentiveRials ?? 0);
        const principalTaxRials =
          category === 'violation_zero_delay'
            ? 0
            : explicitPrincipal !== undefined
              ? Math.max(
                  0,
                  Math.round(
                    explicitPrincipal - finalExemptions - finalPaidOnSheet,
                  ),
                )
              : extractPrincipalFromFigures(tc, {
                  ...fig,
                  paidTaxRials: finalPaidOnSheet,
                });

        const evtKind: FinancialSheetKind =
          finalSheetCount > 1 ? 'amended_final_sheet' : 'initial_final_sheet';
        const effIssue = evt.issueDate || evt.eventDate;
        const effNotif = evt.notificationDate || effIssue;

        sheets.push({
          id: `sheet_${tc.id}_${evt.id}`,
          sourceCaseId: tc.id,
          sourceEventId: evt.id,
          kind: evtKind,
          kindLabel: getSheetKindLabel(evtKind),
          documentNumber: evt.documentNumber || '—',
          issueDate: effIssue,
          notificationDate: effNotif,
          effectiveDate: effNotif || effIssue,
          season: tc.season,
          taxableBaseRials: fig.taxableIncomeRials,
          grossAssessedTaxRials:
            category === 'violation_zero_delay'
              ? 0
              : Math.max(
                  0,
                  Math.round(explicitPrincipal ?? fig.assessedTaxRials ?? 0),
                ),
          paidTaxOnSheetRials: finalPaidOnSheet,
          principalTaxRials,
          fixedPenaltiesRials: fixedFromBreakdown,
          delayPenaltyOnSheetRials: Math.round(evtDelayPenalty),
          exemptionsAndRewardsRials: Math.round(finalExemptions),
          sheetTotalDebtRials: Math.round(
            evt.finalAmountRials ?? fig.taxDebtRials ?? 0,
          ),
          isSupplementary: false,
        });
      }
    }
  }

  sheets.sort((a, b) => {
    const cmp = compareJalaliDates(a.effectiveDate, b.effectiveDate);
    if (cmp !== null && cmp !== 0) return cmp;
    const rank = (k: FinancialSheetKind): number => {
      switch (k) {
        case 'initial_assessment':
          return 1;
        case 'supplementary_assessment':
          return 2;
        case 'amended_assessment':
          return 3;
        case 'initial_final_sheet':
          return 4;
        case 'amended_final_sheet':
          return 5;
        case 'direct_executive':
          return 6;
      }
    };
    return rank(a.kind) - rank(b.kind);
  });

  return {sheets, printedDelayPenaltyRials, forgivenPenaltyRials};
}

function extractPaymentsFromCases(
  cases: TaxCase[],
  category: FinancialTaxCategory,
): {paid: FinancialPaymentEntry[]; pending: FinancialPaymentEntry[]} {
  const all: FinancialPaymentEntry[] = [];
  for (const tc of cases) {
    for (const p of tc.payments ?? []) {
      const purpose: PaymentPurpose =
        p.purpose ?? (category === 'violation_zero_delay' ? 'penalty_fixed' : 'combined');
      const payerParty =
        p.payerParty ??
        (purpose === 'third_party_taxpayer' ? 'main_taxpayer' : 'withholder');
      const isMainTaxpayerPayment =
        payerParty === 'main_taxpayer' || purpose === 'third_party_taxpayer';
      const countsTowardPenalty =
        purpose === 'penalty_delay' ||
        purpose === 'penalty_fixed' ||
        purpose === 'penalty_general';
      const countsTowardPrincipal =
        !countsTowardPenalty &&
        (purpose === 'principal' ||
          purpose === 'combined' ||
          purpose === 'third_party_taxpayer');

      all.push({
        id: p.id,
        sourceCaseId: tc.id,
        paymentDate: p.paymentDate,
        amountRials: Math.max(0, Math.round(p.amountRials || 0)),
        status: p.status,
        method: p.method,
        purpose,
        purposeLabel: PAYMENT_PURPOSE_LABELS[purpose],
        payerParty,
        receiptNumber: p.receiptNumber,
        notes: p.notes,
        season: tc.season,
        countsTowardPrincipal,
        countsTowardPenalty,
        isMainTaxpayerPayment,
      });
    }
  }

  all.sort((a, b) => {
    const cmp = compareJalaliDates(a.paymentDate, b.paymentDate);
    if (cmp !== null && cmp !== 0) return cmp;
    return a.id.localeCompare(b.id);
  });

  return {
    paid: all.filter((p) => p.status === 'paid' && p.amountRials > 0),
    pending: all.filter((p) => p.status === 'pending' && p.amountRials > 0),
  };
}

function extractObjectionAndFinalizationDates(cases: TaxCase[]): {
  objectionReceiptDate: string;
  finalizationDate: string;
  assessmentNotificationDate: string;
  filingStatus?: DeclarationFilingStatus;
  declarationDeadlineDate: string;
  declaredTaxRials: number;
  statutoryDueDate: string;
  returnDeadlineDate: string;
  primaryTaxpayerPaidDate: string;
  primaryTaxpayerPaidAmountRials: number;
  art199ViolationKind?: Article199ViolationKind;
} {
  const objectionCandidates: string[] = [];
  const finalizationCandidates: string[] = [];
  const assessmentNotifs: string[] = [];
  let filingStatus: DeclarationFilingStatus | undefined;
  let declarationDeadlineDate = '';
  let declaredTaxRials = 0;
  let statutoryDueDate = '';
  let returnDeadlineDate = '';
  let primaryTaxpayerPaidDate = '';
  let primaryTaxpayerPaidAmountRials = 0;
  let art199ViolationKind: Article199ViolationKind | undefined;

  for (const tc of cases) {
    if (tc.assessmentObjectionReceiptDate) {
      objectionCandidates.push(tc.assessmentObjectionReceiptDate);
    }
    if (tc.article238ObjectionDate) {
      objectionCandidates.push(tc.article238ObjectionDate);
    }
    if (tc.boardObjectionDate) {
      objectionCandidates.push(tc.boardObjectionDate);
    }
    if (tc.finalizationDate) {
      finalizationCandidates.push(tc.finalizationDate);
    }
    if (
      tc.documentType === 'برگ تشخیص' ||
      tc.documentType === 'برگ مطالبه'
    ) {
      if (tc.notificationDate || tc.issueDate) {
        assessmentNotifs.push(tc.notificationDate || tc.issueDate);
      }
    }
    if (tc.documentType === 'برگ قطعی') {
      if (tc.notificationDate || tc.issueDate) {
        finalizationCandidates.push(tc.notificationDate || tc.issueDate);
      }
    }
    if (!filingStatus && tc.declarationFilingStatus) {
      filingStatus = tc.declarationFilingStatus;
    }
    if (!declarationDeadlineDate && tc.declarationDeadlineDate) {
      declarationDeadlineDate = tc.declarationDeadlineDate;
    }
    if (tc.declaredTaxRials && tc.declaredTaxRials > declaredTaxRials) {
      declaredTaxRials = Math.round(tc.declaredTaxRials);
    }
    if (!statutoryDueDate && tc.statutoryDueDate) {
      statutoryDueDate = tc.statutoryDueDate;
    }
    if (!returnDeadlineDate && tc.returnDeadlineDate) {
      returnDeadlineDate = tc.returnDeadlineDate;
    }
    if (!primaryTaxpayerPaidDate && tc.primaryTaxpayerPaidDate) {
      primaryTaxpayerPaidDate = tc.primaryTaxpayerPaidDate;
    }
    if (tc.primaryTaxpayerPaidAmountRials) {
      primaryTaxpayerPaidAmountRials += Math.round(
        tc.primaryTaxpayerPaidAmountRials,
      );
    }
    if (!art199ViolationKind && tc.art199ViolationKind) {
      art199ViolationKind = tc.art199ViolationKind;
    }

    const activeEvents = (tc.events ?? []).filter((e) => !e.voided);
    for (const evt of activeEvents) {
      if (evt.type === 'objection_238') {
        objectionCandidates.push(evt.eventDate || evt.notificationDate || '');
      }
      if (
        evt.type === 'deadline_expired_no_action' &&
        (tc.notificationType ?? 'واقعی') === 'قانونی'
      ) {
        // Legal notification goes to primary board as objection deemed
        objectionCandidates.push(evt.eventDate || '');
      }
      if (evt.type === 'final_sheet_issued') {
        finalizationCandidates.push(
          evt.notificationDate || evt.issueDate || evt.eventDate || '',
        );
      }
      if (
        evt.type === 'board_verdict' &&
        evt.boardLevel === 'appeal' &&
        evt.verdictOutcome === 'confirm_as_is'
      ) {
        finalizationCandidates.push(evt.notificationDate || evt.eventDate || '');
      }
    }

    // Legacy workflow finalized check
    if (
      resolveCaseEngine(tc) === 'legacy' &&
      tc.workflowStage === 'finalized' &&
      (tc.boardVerdictDate || tc.notificationDate)
    ) {
      finalizationCandidates.push(tc.boardVerdictDate || tc.notificationDate);
    }
  }

  return {
    objectionReceiptDate: pickEarliestDate(objectionCandidates),
    finalizationDate: pickEarliestDate(finalizationCandidates),
    assessmentNotificationDate: pickEarliestDate(assessmentNotifs),
    filingStatus,
    declarationDeadlineDate: getValidDate(declarationDeadlineDate),
    declaredTaxRials,
    statutoryDueDate: getValidDate(statutoryDueDate),
    returnDeadlineDate: getValidDate(returnDeadlineDate),
    primaryTaxpayerPaidDate: getValidDate(primaryTaxpayerPaidDate),
    primaryTaxpayerPaidAmountRials,
    art199ViolationKind,
  };
}

interface TimelinePaymentEvent {
  date: string;
  amount: number;
  label: string;
  kind: 'payment' | 'main_taxpayer_payment';
}

interface TimelineSheetChange {
  date: string;
  newPrincipal: number;
  label: string;
}

interface ExemptWindow {
  start: string;
  end: string;
  isSimulated: boolean;
}

function buildUnifiedTimelineSlices(params: {
  bucket: PenaltyTimelineSlice['bucket'];
  bucketLabel: string;
  season?: TaxSeason;
  startDate: string;
  cutoffDate: string;
  initialPrincipal: number;
  monthlyRate: number;
  monthBasis: MonthBasis;
  paymentEvents: TimelinePaymentEvent[];
  sheetChanges?: TimelineSheetChange[];
  exemptWindow?: ExemptWindow;
  startSliceIndex: number;
}): {
  slices: PenaltyTimelineSlice[];
  penaltyTotal: number;
  grossBeforeExemptTotal: number;
  fullMonthsPenaltyTotal: number;
  paidAllocated: number;
  endingRemainingPrincipal: number;
} {
  const {
    bucket,
    bucketLabel,
    season,
    startDate,
    cutoffDate,
    initialPrincipal,
    monthlyRate,
    monthBasis,
    paymentEvents,
    sheetChanges = [],
    exemptWindow,
    startSliceIndex,
  } = params;

  const slices: PenaltyTimelineSlice[] = [];
  let currentGrossPrincipal = Math.max(0, Math.round(initialPrincipal));
  let cumulativePaid = 0;

  const parsedStart = parseJalaliString(startDate);
  const parsedCutoff = parseJalaliString(cutoffDate);
  if (!parsedStart || !parsedCutoff || monthlyRate <= 0) {
    return {
      slices,
      penaltyTotal: 0,
      grossBeforeExemptTotal: 0,
      fullMonthsPenaltyTotal: 0,
      paidAllocated: 0,
      endingRemainingPrincipal: currentGrossPrincipal,
    };
  }

  // Clone payment pool for consumption
  const pool = paymentEvents
    .filter((p) => p.amount > 0 && getValidDate(p.date))
    .map((p) => ({...p}))
    .sort((a, b) => {
      const cmp = compareJalaliDates(a.date, b.date);
      return cmp ?? 0;
    });

  // Apply payments on or before startDate (zero delay penalty!)
  for (const p of pool) {
    const cmpStart = compareJalaliDates(p.date, startDate);
    if (cmpStart !== null && cmpStart <= 0) {
      const remaining = Math.max(0, currentGrossPrincipal - cumulativePaid);
      const used = Math.min(remaining, p.amount);
      cumulativePaid += used;
      p.amount -= used;
    }
  }

  // Apply sheet changes on or before startDate
  const futureSheetChanges: TimelineSheetChange[] = [];
  for (const sc of sheetChanges) {
    const cmpStart = compareJalaliDates(sc.date, startDate);
    if (cmpStart !== null && cmpStart <= 0) {
      currentGrossPrincipal = Math.max(0, Math.round(sc.newPrincipal));
    } else {
      const cmpCut = compareJalaliDates(sc.date, cutoffDate);
      if (cmpCut !== null && cmpCut <= 0) {
        futureSheetChanges.push(sc);
      }
    }
  }

  const cmpStartCutoff = compareJalaliDates(startDate, cutoffDate);
  if (cmpStartCutoff !== null && cmpStartCutoff >= 0) {
    return {
      slices,
      penaltyTotal: 0,
      grossBeforeExemptTotal: 0,
      fullMonthsPenaltyTotal: 0,
      paidAllocated: cumulativePaid,
      endingRemainingPrincipal: Math.max(0, currentGrossPrincipal - cumulativePaid),
    };
  }

  // Collect all unique sorted breakpoints in (startDate, cutoffDate]
  const bpSet = new Set<string>([cutoffDate]);
  for (const p of pool) {
    if (p.amount <= 0) continue;
    const c1 = compareJalaliDates(p.date, startDate);
    const c2 = compareJalaliDates(p.date, cutoffDate);
    if (c1 !== null && c1 > 0 && c2 !== null && c2 <= 0) {
      bpSet.add(p.date);
    }
  }
  for (const sc of futureSheetChanges) {
    bpSet.add(sc.date);
  }
  if (exemptWindow) {
    const exS1 = compareJalaliDates(exemptWindow.start, startDate);
    const exS2 = compareJalaliDates(exemptWindow.start, cutoffDate);
    if (exS1 !== null && exS1 > 0 && exS2 !== null && exS2 <= 0) {
      bpSet.add(exemptWindow.start);
    }
    const exE1 = compareJalaliDates(exemptWindow.end, startDate);
    const exE2 = compareJalaliDates(exemptWindow.end, cutoffDate);
    if (exE1 !== null && exE1 > 0 && exE2 !== null && exE2 <= 0) {
      bpSet.add(exemptWindow.end);
    }
  }

  const breakpoints = Array.from(bpSet).sort((a, b) => compareJalaliDates(a, b) ?? 0);

  let cursor = startDate;
  let penaltyTotal = 0;
  let grossBeforeExemptTotal = 0;
  let fullMonthsPenaltyTotal = 0;
  let idx = startSliceIndex;

  for (const bp of breakpoints) {
    const totalDays = Math.max(0, diffJalaliDays(cursor, bp) ?? 0);
    if (totalDays <= 0) continue;

    const principalBefore = Math.max(0, currentGrossPrincipal - cumulativePaid);

    // Check if [cursor, bp] is strictly inside exemptWindow
    let inExempt = false;
    if (exemptWindow) {
      const cStart = compareJalaliDates(cursor, exemptWindow.start);
      const cEnd = compareJalaliDates(bp, exemptWindow.end);
      if (cStart !== null && cStart >= 0 && cEnd !== null && cEnd <= 0) {
        inExempt = true;
      }
    }

    const exemptedDays = inExempt ? totalDays : 0;
    const chargeableDays = totalDays - exemptedDays;

    const isClipped = Boolean(exemptWindow);
    const grossMonthFactor = computeMonthFactor({
      chargeableDays: totalDays,
      basis: monthBasis,
      startDate: cursor,
      endDate: bp,
      isClippedInterval: isClipped,
    });
    const chargeableMonthFactor = inExempt ? 0 : grossMonthFactor;
    const fullMonthsFactor = inExempt
      ? 0
      : computeMonthFactor({
          chargeableDays,
          basis: 'full_months',
          startDate: cursor,
          endDate: bp,
          isClippedInterval: isClipped,
        });

    const penaltyGross = Math.round(
      principalBefore * monthlyRate * grossMonthFactor,
    );
    const penaltyAccrued = Math.round(
      principalBefore * monthlyRate * chargeableMonthFactor,
    );
    const penaltyFullMonths = Math.round(
      principalBefore * monthlyRate * fullMonthsFactor,
    );

    // Determine events occurring at breakpoint bp
    const paysHere = pool.filter(
      (p) => p.amount > 0 && compareJalaliDates(p.date, bp) === 0,
    );
    const sheetsHere = futureSheetChanges.filter(
      (s) => compareJalaliDates(s.date, bp) === 0,
    );
    const isExemptBoundary =
      Boolean(exemptWindow) &&
      (compareJalaliDates(bp, exemptWindow!.start) === 0 ||
        compareJalaliDates(bp, exemptWindow!.end) === 0);

    let appliedAtBp = 0;
    let hasMainTaxpayerHere = false;
    for (const p of paysHere) {
      const rem = Math.max(0, currentGrossPrincipal - cumulativePaid);
      const used = Math.min(rem, p.amount);
      cumulativePaid += used;
      p.amount -= used;
      appliedAtBp += used;
      if (p.kind === 'main_taxpayer_payment') hasMainTaxpayerHere = true;
    }

    let sheetChangedHere = false;
    let sheetLabel = '';
    for (const sc of sheetsHere) {
      currentGrossPrincipal = Math.max(0, Math.round(sc.newPrincipal));
      sheetChangedHere = true;
      sheetLabel = sc.label;
    }

    const principalAfter = Math.max(0, currentGrossPrincipal - cumulativePaid);

    let eventAtEnd: PenaltyTimelineSlice['eventAtEnd'] = 'cutoff';
    let eventLabel = `پایان بازه محاسبه (${toPersianDigits(bp)})`;
    if (paysHere.length > 0 && hasMainTaxpayerHere) {
      eventAtEnd = 'main_taxpayer_payment';
      eventLabel = 'پرداخت توسط مؤدی اصلی — توقف/کاهش مبنای ۲.۵٪ کسرکننده';
    } else if (paysHere.length > 0) {
      eventAtEnd = 'payment';
      eventLabel = paysHere.map((p) => p.label).join(' · ');
    } else if (sheetChangedHere) {
      eventAtEnd = 'assessment_change';
      eventLabel = sheetLabel;
    } else if (isExemptBoundary) {
      eventAtEnd = 'exempt_boundary';
      eventLabel =
        compareJalaliDates(bp, exemptWindow!.start) === 0
          ? 'پایان ۱ سال رسیدگی — شروع بازه معاف تبصره ۲ م۱۹۰'
          : exemptWindow!.isSimulated
            ? 'پایان شبیه‌سازی بازه معاف تبصره ۲ (غیرقطعی)'
            : 'تاریخ قطعیت مالیات — پایان بازه معاف تبصره ۲ م۱۹۰';
    }

    if (principalBefore > 0 || sheetChangedHere || paysHere.length > 0) {
      slices.push({
        sliceIndex: idx++,
        bucket,
        bucketLabel,
        season,
        startDate: cursor,
        endDate: bp,
        totalDays,
        exemptedDays,
        chargeableDays,
        monthFactor: chargeableMonthFactor,
        principalBeforeRials: principalBefore,
        principalAfterRials: principalAfter,
        eventAtEnd,
        eventLabel,
        paymentAppliedRials: appliedAtBp,
        monthlyRate,
        penaltyAccruedRials: penaltyAccrued,
        isInArt190ExemptWindow: inExempt,
        isSimulatedExempt: inExempt && Boolean(exemptWindow?.isSimulated),
      });
    }

    penaltyTotal += penaltyAccrued;
    grossBeforeExemptTotal += penaltyGross;
    fullMonthsPenaltyTotal += penaltyFullMonths;
    cursor = bp;
  }

  return {
    slices,
    penaltyTotal,
    grossBeforeExemptTotal,
    fullMonthsPenaltyTotal,
    paidAllocated: cumulativePaid,
    endingRemainingPrincipal: Math.max(0, currentGrossPrincipal - cumulativePaid),
  };
}

function buildArt190ObjectionSummary(params: {
  objectionReceiptDate: string;
  finalizationDate: string;
  cutoffDate: string;
  simulatePending: boolean;
}): {summary: Art190ObjectionSummary; exemptWindow?: ExemptWindow} {
  const {objectionReceiptDate, finalizationDate, cutoffDate, simulatePending} =
    params;

  if (!objectionReceiptDate) {
    return {
      summary: {
        status: 'no_objection',
        disputeDays: 0,
        exemptDays: 0,
        isSimulated: false,
        badgeLabel: 'بدون اعتراض — تبصره ۲ فعال نیست',
        explanation:
          'چون تاریخ وصول اعتراض نسبت به برگ تشخیص ثبت نشده، تبصره ۲ ماده ۱۹۰ اعمال نمی‌شود و کل دوره تأخیر مشمول جریمه ۲.۵٪ ماهانه است.',
      },
    };
  }

  const oneYearLater = addMonthsToJalaliString(objectionReceiptDate, 12) ?? '';
  if (!oneYearLater) {
    return {
      summary: {
        status: 'no_objection',
        objectionReceiptDate,
        disputeDays: 0,
        exemptDays: 0,
        isSimulated: false,
        badgeLabel: 'تاریخ اعتراض نامعتبر',
        explanation: 'تاریخ وصول اعتراض به برگ تشخیص نامعتبر است.',
      },
    };
  }

  if (finalizationDate) {
    const disputeDays = Math.max(
      0,
      diffJalaliDays(objectionReceiptDate, finalizationDate) ?? 0,
    );
    const cmpExceed = compareJalaliDates(finalizationDate, oneYearLater);
    if (cmpExceed !== null && cmpExceed > 0) {
      const exemptDays = Math.max(
        0,
        diffJalaliDays(oneYearLater, finalizationDate) ?? 0,
      );
      return {
        summary: {
          status: 'confirmed_exempt',
          objectionReceiptDate,
          finalizationDate,
          disputeDays,
          exemptStartDate: oneYearLater,
          exemptEndDate: finalizationDate,
          exemptDays,
          isSimulated: false,
          badgeLabel: `تبصره ۲ فعال · کسر ${toPersianDigits(exemptDays)} روز مازاد بر ۱ سال`,
          explanation: `فاصله وصول اعتراض (${toPersianDigits(objectionReceiptDate)}) تا قطعیت (${toPersianDigits(finalizationDate)}) برابر ${toPersianDigits(disputeDays)} روز است؛ بازه مازاد بر یک سال (${toPersianDigits(oneYearLater)} تا ${toPersianDigits(finalizationDate)}) از جریمه معاف شده است.`,
        },
        exemptWindow: {
          start: oneYearLater,
          end: finalizationDate,
          isSimulated: false,
        },
      };
    }

    return {
      summary: {
        status: 'under_one_year',
        objectionReceiptDate,
        finalizationDate,
        disputeDays,
        exemptDays: 0,
        isSimulated: false,
        badgeLabel: 'مدت اعتراض کمتر از ۱ سال — بدون کسر تبصره ۲',
        explanation: `فاصله وصول اعتراض تا قطعیت ${toPersianDigits(disputeDays)} روز است و از ۱ سال شمسی فراتر نرفته است.`,
      },
    };
  }

  // Objection exists, but finalizationDate does NOT exist yet
  const daysToCutoff = Math.max(
    0,
    diffJalaliDays(objectionReceiptDate, cutoffDate) ?? 0,
  );
  const cmpCutoffExceed = compareJalaliDates(cutoffDate, oneYearLater);

  if (simulatePending && cmpCutoffExceed !== null && cmpCutoffExceed > 0) {
    const exemptDays = Math.max(
      0,
      diffJalaliDays(oneYearLater, cutoffDate) ?? 0,
    );
    return {
      summary: {
        status: 'simulated_pending',
        objectionReceiptDate,
        disputeDays: daysToCutoff,
        exemptStartDate: oneYearLater,
        exemptEndDate: cutoffDate,
        exemptDays,
        isSimulated: true,
        badgeLabel: 'غیرقطعی / شبیه‌سازی — صرفاً برآورد داخلی',
        explanation: `پرونده هنوز قطعی نشده است! شبیه‌سازی موقت کسر مازاد بر ۱ سال (${toPersianDigits(oneYearLater)} تا ${toPersianDigits(cutoffDate)} · ${toPersianDigits(exemptDays)} روز) صرفاً برآورد داخلی است و مبنای رسمی بدهی قطعی محسوب نمی‌شود.`,
      },
      exemptWindow: {
        start: oneYearLater,
        end: cutoffDate,
        isSimulated: true,
      },
    };
  }

  return {
    summary: {
      status: 'pending_not_simulated',
      objectionReceiptDate,
      disputeDays: daysToCutoff,
      exemptDays: 0,
      isSimulated: false,
      badgeLabel: 'اعتراض در جریان رسیدگی (بدون تاریخ قطعیت)',
      explanation:
        'تاریخ وصول اعتراض ثبت شده اما هنوز تاریخ قطعیت مالیات مشخص نیست؛ به صورت محافظه‌کارانه بازه معافی کسر نشده است.',
    },
  };
}

function buildMonthBasisFootnote(params: {
  monthBasis: MonthBasis;
  selectedPenaltyRials: number;
  fullMonthsPenaltyRials: number;
  category: FinancialTaxCategory;
}): string {
  const {monthBasis, selectedPenaltyRials, fullMonthsPenaltyRials, category} =
    params;
  if (category === 'violation_zero_delay') {
    return 'برای ماده ۱۶۹ و ماده ۲۲ قانون پایانه‌های فروشگاهی، جریمه دیرکرد پرداخت ماهانه صفر (۰٪) است و مبنای محاسبه ماه تاثیری در مبلغ ندارد.';
  }
  const diff = selectedPenaltyRials - fullMonthsPenaltyRials;
  const absDiff = Math.abs(diff);
  const formattedDiff = new Intl.NumberFormat('fa-IR').format(absDiff);
  if (monthBasis === 'exact_days_30') {
    if (diff === 0) {
      return 'مبنای محاسبه: روزشمار دقیق (روز ÷ ۳۰). در این پرونده نتیجه دقیقاً برابر با محاسبه بر مبنای «ماه کامل شمسی» است.';
    }
    return `توضیح اختلاف مبنای ماه جهت ارائه به ممیز/هیأت: محاسبه پیش‌فرض بر اساس «روزشمار دقیق (روز ÷ ۳۰)» انجام شده است که به دلیل لحاظ کسر ماه‌ها، مبلغ ${formattedDiff} ریال ${diff > 0 ? 'بیشتر' : 'کمتر'} از محاسبه بر مبنای «ماه کامل شمسی» (${new Intl.NumberFormat('fa-IR').format(fullMonthsPenaltyRials)} ریال) است.`;
  }
  return `مبنای انتخابی کاربر: «${getMonthBasisLabel(monthBasis)}». اختلاف این روش با مبنای «ماه کامل شمسی» (${new Intl.NumberFormat('fa-IR').format(fullMonthsPenaltyRials)} ریال) برابر ${formattedDiff} ریال است.`;
}

function computeSingleGroupReport(params: {
  taxType: TaxType;
  fiscalYear: number;
  entityType?: EntityType;
  season?: TaxSeason;
  cases: TaxCase[];
  monthBasis: MonthBasis;
  principalBasis: PrincipalBasisMode;
  todayDate: string;
  overrides?: FinancialStatusOverrides;
}): {
  sheets: FinancialSheetEntry[];
  payments: FinancialPaymentEntry[];
  pendingPayments: FinancialPaymentEntry[];
  printedDelayPenaltyRials: number;
  forgivenPenaltyRials: number;
  lastActionReport: FinancialMethodReport;
  todayReport: FinancialMethodReport;
  keyDates: FinancialStatusReport['keyDates'];
  art199ViolationKind: Article199ViolationKind;
  warnings: string[];
  missingFields: string[];
} {
  const {
    taxType,
    fiscalYear,
    entityType,
    season,
    cases,
    monthBasis,
    principalBasis,
    todayDate,
    overrides = {},
  } = params;

  const category = getFinancialTaxCategory(taxType);
  const legalMeta = getLegalBasisMetadata(taxType);
  const warnings: string[] = [];
  const missingFields: string[] = [];

  const {sheets, printedDelayPenaltyRials, forgivenPenaltyRials} =
    extractSheetsFromCases(cases);
  const {paid: paidPayments, pending: pendingPayments} =
    extractPaymentsFromCases(cases, category);
  const extracted = extractObjectionAndFinalizationDates(cases);

  const art199ViolationKind: Article199ViolationKind =
    overrides.art199ViolationKind ??
    extracted.art199ViolationKind ??
    'non_remittance';

  // Determine key dates with transparent source attribution
  const defaultDeclDeadline =
    category === 'performance_190'
      ? getDefaultDeclarationDeadline(fiscalYear, entityType)
      : '';

  const returnDeadlineVal =
    getValidDate(overrides.returnDeadlineDate) ||
    extracted.returnDeadlineDate ||
    extracted.declarationDeadlineDate ||
    defaultDeclDeadline;
  const returnDeadlineSource: FinancialDateSource = getValidDate(
    overrides.returnDeadlineDate,
  )
    ? {
        value: getValidDate(overrides.returnDeadlineDate),
        source: 'manual_override',
        sourceLabel: 'ورودی دستی کاربر',
      }
    : extracted.returnDeadlineDate || extracted.declarationDeadlineDate
      ? {
          value: extracted.returnDeadlineDate || extracted.declarationDeadlineDate,
          source: 'auto_case',
          sourceLabel: 'استخراج‌شده از پرونده',
        }
      : defaultDeclDeadline
        ? {
            value: defaultDeclDeadline,
            source: 'default_statutory',
            sourceLabel:
              entityType === 'حقیقی'
                ? 'پیش‌فرض قانونی حقیقی (۳۱ خرداد)'
                : 'پیش‌فرض قانونی حقوقی (۳۱ تیر)',
          }
        : {value: '', source: 'missing', sourceLabel: 'ثبت نشده'};

  const statutoryDueVal =
    getValidDate(overrides.statutoryDueDate) ||
    extracted.statutoryDueDate ||
    sheets[0]?.notificationDate ||
    sheets[0]?.issueDate ||
    '';
  const statutoryDueSource: FinancialDateSource = getValidDate(
    overrides.statutoryDueDate,
  )
    ? {
        value: getValidDate(overrides.statutoryDueDate),
        source: 'manual_override',
        sourceLabel: 'ورودی دستی کاربر',
      }
    : extracted.statutoryDueDate
      ? {
          value: extracted.statutoryDueDate,
          source: 'auto_case',
          sourceLabel: 'استخراج‌شده از پرونده',
        }
      : statutoryDueVal
        ? {
            value: statutoryDueVal,
            source: 'default_statutory',
            sourceLabel: 'مبنای تاریخ ابلاغ/صدور اولین برگ',
          }
        : {value: '', source: 'missing', sourceLabel: 'ثبت نشده'};

  const assessmentNotifVal = extracted.assessmentNotificationDate;
  const assessmentNotifSource: FinancialDateSource = assessmentNotifVal
    ? {
        value: assessmentNotifVal,
        source: 'auto_case',
        sourceLabel: 'ابلاغ برگ تشخیص',
      }
    : {value: '', source: 'missing', sourceLabel: 'ثبت نشده'};

  const objectionVal =
    getValidDate(overrides.assessmentObjectionReceiptDate) ||
    extracted.objectionReceiptDate;
  const objectionSource: FinancialDateSource = getValidDate(
    overrides.assessmentObjectionReceiptDate,
  )
    ? {
        value: getValidDate(overrides.assessmentObjectionReceiptDate),
        source: 'manual_override',
        sourceLabel: 'ورودی دستی کاربر',
      }
    : extracted.objectionReceiptDate
      ? {
          value: extracted.objectionReceiptDate,
          source: 'auto_case',
          sourceLabel: 'اولین اعتراض ثبت‌شده پرونده',
        }
      : {value: '', source: 'missing', sourceLabel: 'ثبت نشده'};

  const finalizationVal =
    getValidDate(overrides.finalizationDate) || extracted.finalizationDate;
  const finalizationSource: FinancialDateSource = getValidDate(
    overrides.finalizationDate,
  )
    ? {
        value: getValidDate(overrides.finalizationDate),
        source: 'manual_override',
        sourceLabel: 'ورودی دستی کاربر',
      }
    : extracted.finalizationDate
      ? {
          value: extracted.finalizationDate,
          source: 'auto_case',
          sourceLabel: 'تاریخ قطعیت/برگ قطعی پرونده',
        }
      : {value: '', source: 'missing', sourceLabel: 'هنوز قطعی نشده'};

  const primaryPaidDateVal =
    getValidDate(overrides.primaryTaxpayerPaidDate) ||
    extracted.primaryTaxpayerPaidDate ||
    paidPayments.find((p) => p.isMainTaxpayerPayment)?.paymentDate ||
    '';
  const primaryPaidSource: FinancialDateSource = getValidDate(
    overrides.primaryTaxpayerPaidDate,
  )
    ? {
        value: getValidDate(overrides.primaryTaxpayerPaidDate),
        source: 'manual_override',
        sourceLabel: 'ورودی دستی کاربر',
      }
    : primaryPaidDateVal
      ? {
          value: primaryPaidDateVal,
          source: 'auto_case',
          sourceLabel: 'ثبت‌شده در پرداخت‌ها/پرونده',
        }
      : {value: '', source: 'missing', sourceLabel: 'ثبت نشده'};

  // Compute startDate for each category
  let effectiveStartDate = '';
  let startDateSource: FinancialDateSource;

  if (category === 'performance_190') {
    effectiveStartDate = returnDeadlineVal || assessmentNotifVal;
    startDateSource = returnDeadlineVal
      ? returnDeadlineSource
      : assessmentNotifSource;
  } else if (category === 'vat_37') {
    // Earliest of returnDeadlineDate and statutoryDueDate
    const rDate =
      getValidDate(overrides.returnDeadlineDate) ||
      extracted.returnDeadlineDate ||
      extracted.declarationDeadlineDate;
    const dDate =
      getValidDate(overrides.statutoryDueDate) || extracted.statutoryDueDate;
    if (rDate && dDate) {
      const cmp = compareJalaliDates(rDate, dDate);
      if (cmp !== null && cmp <= 0) {
        effectiveStartDate = rDate;
        startDateSource = {
          value: rDate,
          source: returnDeadlineSource.source,
          sourceLabel: 'زودتر از سررسید پرداخت (مهلت اظهارنامه ارزش افزوده)',
        };
      } else {
        effectiveStartDate = dDate;
        startDateSource = {
          value: dDate,
          source: statutoryDueSource.source,
          sourceLabel: 'زودتر از مهلت اظهارنامه (سررسید قانونی پرداخت)',
        };
      }
    } else if (rDate || dDate) {
      effectiveStartDate = rDate || dDate;
      startDateSource = rDate ? returnDeadlineSource : statutoryDueSource;
      warnings.push(
        'برای ارزش افزوده (ماده ۳۷) تنها یکی از دو تاریخ «مهلت اظهارنامه» یا «سررسید پرداخت» ثبت شده است؛ در صورت وجود تاریخ زودتر، آن را در تنظیمات پارامتریک وارد کنید.',
      );
    } else {
      effectiveStartDate = statutoryDueVal;
      startDateSource = statutoryDueSource;
      if (!effectiveStartDate) {
        missingFields.push('مهلت اظهارنامه یا سررسید پرداخت ارزش افزوده');
      }
    }
  } else if (category === 'withholding_199') {
    effectiveStartDate = statutoryDueVal;
    startDateSource = statutoryDueSource;
    if (!effectiveStartDate) {
      missingFields.push('سررسید قانونی پرداخت مالیات حقوق/تکلیفی');
    }
  } else {
    effectiveStartDate = sheets[0]?.effectiveDate || '';
    startDateSource = effectiveStartDate
      ? {value: effectiveStartDate, source: 'auto_case', sourceLabel: 'تاریخ برگ جریمه'}
      : {value: '', source: 'missing', sourceLabel: 'ثبت نشده'};
  }

  // Last action date calculation
  const lastActionCandidates: Array<{date?: string; reason: string}> = [];
  for (const s of sheets) {
    lastActionCandidates.push({
      date: s.notificationDate || s.issueDate,
      reason: `${s.kindLabel}${s.documentNumber !== '—' ? ` (${toPersianDigits(s.documentNumber)})` : ''}`,
    });
  }
  for (const p of paidPayments) {
    lastActionCandidates.push({
      date: p.paymentDate,
      reason: 'آخرین پرداخت ثبت‌شده',
    });
  }
  for (const tc of cases) {
    for (const evt of (tc.events ?? []).filter((e) => !e.voided)) {
      lastActionCandidates.push({
        date: evt.notificationDate || evt.issueDate || evt.eventDate,
        reason: 'آخرین اقدام/رویداد پرونده',
      });
    }
  }
  const lastActionInfo = pickLatestDateWithReason(lastActionCandidates);
  const lastActionDate = lastActionInfo.date || todayDate;

  const cmpLastToToday = compareJalaliDates(lastActionDate, todayDate);
  if (cmpLastToToday !== null && cmpLastToToday > 0) {
    warnings.push(
      `تاریخ آخرین اقدام ثبت‌شده (${toPersianDigits(lastActionDate)}) بعد از تاریخ روز (${toPersianDigits(todayDate)}) است.`,
    );
  }

  // Base principal from latest authoritative sheet (final sheet > amended assessment > initial)
  const latestFinalSheet = [...sheets]
    .reverse()
    .find(
      (s) =>
        s.kind === 'amended_final_sheet' || s.kind === 'initial_final_sheet',
    );
  const latestSheet = latestFinalSheet ?? sheets[sheets.length - 1];
  const basePrincipalRials =
    category === 'violation_zero_delay'
      ? 0
      : Math.max(0, latestSheet?.principalTaxRials ?? 0);

  const baseViolationPenaltyRials =
    category === 'violation_zero_delay'
      ? Math.max(0, latestSheet?.fixedPenaltiesRials ?? 0)
      : 0;

  if (
    category === 'withholding_199' &&
    art199ViolationKind === 'non_remittance' &&
    (paidPayments.some((p) => p.isMainTaxpayerPayment) ||
      Boolean(overrides.primaryTaxpayerPaidDate))
  ) {
    warnings.push(
      'پرونده در حالت «عدم ایصال» قرار دارد؛ طبق منطق ماده ۱۹۹ ق.م.م، در صورت کسر مالیات توسط کسرکننده، پرداخت مؤدی اصلی مبنای جریمه ۲.۵٪ ایصال را برای کسرکننده متوقف نمی‌کند (صرفاً در حالت «عدم کسر» متوقف می‌شود).',
    );
  }

  const paidPrincipalList = paidPayments.filter((p) => p.countsTowardPrincipal);

  // Build sheet change breakpoints for staged calculation
  const sheetChangeBreakpoints: TimelineSheetChange[] = sheets
    .filter((s) => Boolean(getValidDate(s.effectiveDate)))
    .map((s) => ({
      date: s.effectiveDate,
      newPrincipal: s.principalTaxRials,
      label: `تغییر مبنا به ${s.kindLabel} (${new Intl.NumberFormat('fa-IR').format(s.principalTaxRials)} ریال)`,
    }));

  const buildMethodReport = (
    method: 'last_action' | 'today',
    cutoffDate: string,
    cutoffReasonLabel: string,
    activeBasis: PrincipalBasisMode,
  ): FinancialMethodReport => {
    const validPaidUpToCutoff = paidPayments.filter((p) => {
      const cmp = compareJalaliDates(p.paymentDate, cutoffDate);
      return cmp !== null && cmp <= 0;
    });
    const paidToPenaltyRials = validPaidUpToCutoff
      .filter((p) => p.countsTowardPenalty)
      .reduce((sum, p) => sum + p.amountRials, 0);

    // Filter principal-reducing payments per Art 199 non_deduction vs non_remittance rules
    const effectivePrincipalPayments: TimelinePaymentEvent[] = [];
    for (const p of paidPrincipalList) {
      const cmp = compareJalaliDates(p.paymentDate, cutoffDate);
      if (cmp === null || cmp > 0) continue;

      if (p.isMainTaxpayerPayment) {
        if (category === 'withholding_199' && art199ViolationKind === 'non_deduction') {
          effectivePrincipalPayments.push({
            date: p.paymentDate,
            amount: p.amountRials,
            label: 'پرداخت توسط مؤدی اصلی (کاهش مبنای ۲.۵٪)',
            kind: 'main_taxpayer_payment',
          });
        }
        // In non_remittance or other tax types, main_taxpayer_payment does not auto-reduce withholder base
        continue;
      }

      effectivePrincipalPayments.push({
        date: p.paymentDate,
        amount: p.amountRials,
        label: `پرداخت (${p.purposeLabel}) — ${new Intl.NumberFormat('fa-IR').format(p.amountRials)} ریال`,
        kind: 'payment',
      });
    }

    // Add manual/case-level primaryTaxpayerPaidDate if in Art 199 non_deduction and not already in paidPayments
    const hasMainTaxpayerInList = effectivePrincipalPayments.some(
      (p) => p.kind === 'main_taxpayer_payment',
    );
    if (
      category === 'withholding_199' &&
      art199ViolationKind === 'non_deduction' &&
      primaryPaidDateVal &&
      !hasMainTaxpayerInList
    ) {
      const cmp = compareJalaliDates(primaryPaidDateVal, cutoffDate);
      if (cmp !== null && cmp <= 0) {
        const amt =
          overrides.primaryTaxpayerPaidAmountRials !== undefined &&
          overrides.primaryTaxpayerPaidAmountRials > 0
            ? Math.round(overrides.primaryTaxpayerPaidAmountRials)
            : extracted.primaryTaxpayerPaidAmountRials > 0
              ? extracted.primaryTaxpayerPaidAmountRials
              : basePrincipalRials;
        effectivePrincipalPayments.push({
          date: primaryPaidDateVal,
          amount: amt,
          label: 'پرداخت توسط مؤدی اصلی (توقف/کاهش مبنای ۲.۵٪)',
          kind: 'main_taxpayer_payment',
        });
      }
    }

    const totalPrincipalPaidRials = effectivePrincipalPayments.reduce(
      (sum, p) => sum + p.amount,
      0,
    );

    // ─── Category 4: Article 169 & Store Terminals Article 22 (0% monthly delay) ───
    if (category === 'violation_zero_delay') {
      const totalPenalty = baseViolationPenaltyRials;
      const effectivePaidForViolation = validPaidUpToCutoff.reduce(
        (sum, p) => sum + p.amountRials,
        0,
      );
      const netPenaltyAfterForgiveness = Math.max(
        0,
        totalPenalty - forgivenPenaltyRials,
      );
      const remainingPenalty = Math.max(
        0,
        netPenaltyAfterForgiveness - effectivePaidForViolation,
      );
      const overpayment = Math.max(
        0,
        effectivePaidForViolation - netPenaltyAfterForgiveness,
      );

      return {
        method,
        cutoffDate,
        cutoffReasonLabel,
        principalBasis: activeBasis,
        monthBasis,
        basePrincipalRials: 0,
        paidToPrincipalRials: 0,
        paidToPenaltyRials: effectivePaidForViolation,
        overpaymentRials: overpayment,
        remainingPrincipalRials: 0,
        fixedPenaltyRials: totalPenalty,
        fixedPenaltyLabel:
          taxType === 'ماده ۱۶۹ مکرر'
            ? 'جریمه تخلف ماده ۱۶۹ ق.م.م'
            : 'جریمه تخلف ماده ۲۲ پایانه فروشگاهی',
        monthlyDelayPenaltyRials: 0,
        monthlyRate: 0,
        grossDelayPenaltyBeforeCapRials: 0,
        art190ExemptedPenaltyRials: 0,
        totalPenaltyRials: totalPenalty,
        forgivenPenaltyRials,
        remainingPenaltyRials: remainingPenalty,
        totalRemainingPayableRials: remainingPenalty,
        fullMonthsComparisonPenaltyRials: 0,
        monthBasisDeltaVsFullMonthsRials: 0,
        alternatePrincipalBasisPenaltyRials: 0,
        alternatePrincipalBasisLabel: 'بدون جریمه دیرکرد ماهانه',
        timelineSlices: [],
      };
    }

    // ─── Compute principal basis parameters ───
    const computeSlicesForBasis = (basisMode: PrincipalBasisMode) => {
      const useStaged = basisMode === 'staged_by_sheet' && sheets.length > 1;
      const startPrincipal = useStaged
        ? sheets[0]?.principalTaxRials ?? basePrincipalRials
        : basePrincipalRials;
      const changes = useStaged ? sheetChangeBreakpoints.slice(1) : [];

      let slices: PenaltyTimelineSlice[];
      let penaltyTotal: number;
      let grossBeforeExempt: number;
      let fullMonthsTotal: number;
      let art190Summary: Art190ObjectionSummary | undefined;

      if (category === 'performance_190') {
        const filingStatus: DeclarationFilingStatus =
          overrides.filingStatus ?? extracted.filingStatus ?? 'timely';
        const {summary, exemptWindow} = buildArt190ObjectionSummary({
          objectionReceiptDate: objectionVal,
          finalizationDate: finalizationVal,
          cutoffDate,
          simulatePending: Boolean(overrides.simulatePendingArt190Note2),
        });
        art190Summary = summary;

        if (filingStatus === 'timely') {
          const declaredRaw =
            overrides.declaredTaxRials ?? extracted.declaredTaxRials ?? 0;
          // Exclude declared tax already deducted as paidTaxOnSheetRials so we never double-count paid tax
          const sheetPaidAtStart = Math.max(
            0,
            Math.round(
              (useStaged ? sheets[0] : latestSheet)?.paidTaxOnSheetRials ?? 0,
            ),
          );
          const unpaidDeclared = Math.max(
            0,
            Math.round(declaredRaw) - sheetPaidAtStart,
          );
          const cappedDeclared = Math.min(unpaidDeclared, startPrincipal);
          const diffPrincipal = Math.max(0, startPrincipal - cappedDeclared);

          const poolCopy = effectivePrincipalPayments.map((p) => ({...p}));
          const declRes = buildUnifiedTimelineSlices({
            bucket: 'declared',
            bucketLabel: 'مالیات ابرازی پرداخت‌نشده',
            season,
            startDate: returnDeadlineVal || effectiveStartDate,
            cutoffDate,
            initialPrincipal: cappedDeclared,
            monthlyRate: 0.025,
            monthBasis,
            paymentEvents: poolCopy,
            exemptWindow,
            startSliceIndex: 1,
          });

          // Consume declared payments before applying remaining to difference
          let remainingDeclaredToDeduct = declRes.paidAllocated;
          const diffPool: TimelinePaymentEvent[] = [];
          for (const p of effectivePrincipalPayments) {
            if (remainingDeclaredToDeduct <= 0) {
              diffPool.push({...p});
              continue;
            }
            const usedForDecl = Math.min(remainingDeclaredToDeduct, p.amount);
            remainingDeclaredToDeduct -= usedForDecl;
            const left = p.amount - usedForDecl;
            if (left > 0) diffPool.push({...p, amount: left});
          }

          const diffChanges = useStaged
            ? changes.map((c) => ({
                ...c,
                newPrincipal: Math.max(0, c.newPrincipal - cappedDeclared),
              }))
            : [];
          const diffStart =
            assessmentNotifVal || returnDeadlineVal || effectiveStartDate;
          const diffRes = buildUnifiedTimelineSlices({
            bucket: 'difference',
            bucketLabel: 'مابه‌التفاوت برگ تشخیص/قطعی',
            season,
            startDate: diffStart,
            cutoffDate,
            initialPrincipal: diffPrincipal,
            monthlyRate: 0.025,
            monthBasis,
            paymentEvents: diffPool,
            sheetChanges: diffChanges,
            exemptWindow,
            startSliceIndex: declRes.slices.length + 1,
          });

          slices = [...declRes.slices, ...diffRes.slices];
          penaltyTotal = declRes.penaltyTotal + diffRes.penaltyTotal;
          grossBeforeExempt =
            declRes.grossBeforeExemptTotal + diffRes.grossBeforeExemptTotal;
          fullMonthsTotal =
            declRes.fullMonthsPenaltyTotal + diffRes.fullMonthsPenaltyTotal;
        } else {
          const totalRes = buildUnifiedTimelineSlices({
            bucket: 'total',
            bucketLabel:
              filingStatus === 'late'
                ? 'کل اصل مالیات (اظهارنامه خارج از موعد)'
                : 'کل اصل مالیات (عدم تسلیم اظهارنامه)',
            season,
            startDate: returnDeadlineVal || effectiveStartDate,
            cutoffDate,
            initialPrincipal: startPrincipal,
            monthlyRate: 0.025,
            monthBasis,
            paymentEvents: effectivePrincipalPayments,
            sheetChanges: changes,
            exemptWindow,
            startSliceIndex: 1,
          });
          slices = totalRes.slices;
          penaltyTotal = totalRes.penaltyTotal;
          grossBeforeExempt = totalRes.grossBeforeExemptTotal;
          fullMonthsTotal = totalRes.fullMonthsPenaltyTotal;
        }
      } else if (category === 'withholding_199') {
        const res = buildUnifiedTimelineSlices({
          bucket: 'withholding_monthly',
          bucketLabel:
            art199ViolationKind === 'non_deduction'
              ? 'جریمه ماهانه ماده ۱۹۹ (عدم کسر)'
              : 'جریمه ماهانه ماده ۱۹۹ (عدم ایصال)',
          season,
          startDate: effectiveStartDate,
          cutoffDate,
          initialPrincipal: startPrincipal,
          monthlyRate: 0.025,
          monthBasis,
          paymentEvents: effectivePrincipalPayments,
          sheetChanges: changes,
          startSliceIndex: 1,
        });
        slices = res.slices;
        penaltyTotal = res.penaltyTotal;
        grossBeforeExempt = res.grossBeforeExemptTotal;
        fullMonthsTotal = res.fullMonthsPenaltyTotal;
      } else {
        // VAT Article 37 (2% monthly, no 1-year cap)
        const res = buildUnifiedTimelineSlices({
          bucket: 'vat',
          bucketLabel: season
            ? `مالیات و عوارض ارزش افزوده (فصل ${season})`
            : 'مالیات و عوارض ارزش افزوده',
          season,
          startDate: effectiveStartDate,
          cutoffDate,
          initialPrincipal: startPrincipal,
          monthlyRate: 0.02,
          monthBasis,
          paymentEvents: effectivePrincipalPayments,
          sheetChanges: changes,
          startSliceIndex: 1,
        });
        slices = res.slices;
        penaltyTotal = res.penaltyTotal;
        grossBeforeExempt = res.grossBeforeExemptTotal;
        fullMonthsTotal = res.fullMonthsPenaltyTotal;
      }

      return {
        slices,
        penaltyTotal,
        grossBeforeExempt,
        fullMonthsTotal,
        art190Summary,
      };
    };

    const primaryCalc = computeSlicesForBasis(activeBasis);
    const alternateBasis: PrincipalBasisMode =
      activeBasis === 'final_effective' ? 'staged_by_sheet' : 'final_effective';
    const altCalc = computeSlicesForBasis(alternateBasis);

    // Fixed penalties (separated cleanly from monthly delay!)
    let fixedPenaltyRials = 0;
    let fixedPenaltyLabel = 'جریمه ثابت';
    if (category === 'withholding_199') {
      // Article 199: 10% fixed on principal UNPAID AT STATUTORY DUE DATE
      // Note: only payments made on or before statutoryDueDate reduce the 10% fixed base!
      const paidOnOrBeforeDue = effectivePrincipalPayments
        .filter((p) => {
          if (!effectiveStartDate) return false;
          const cmp = compareJalaliDates(p.date, effectiveStartDate);
          return cmp !== null && cmp <= 0;
        })
        .reduce((sum, p) => sum + p.amount, 0);
      const unpaidAtDue = Math.max(0, basePrincipalRials - paidOnOrBeforeDue);
      fixedPenaltyRials = Math.round(unpaidAtDue * 0.1);
      fixedPenaltyLabel =
        art199ViolationKind === 'non_deduction'
          ? 'جریمه ۱۰٪ ثابت ماده ۱۹۹ (عدم کسر در موعد)'
          : 'جریمه ۱۰٪ ثابت ماده ۱۹۹ (عدم ایصال در موعد)';
    } else if (category === 'performance_190') {
      fixedPenaltyRials = Math.max(0, latestSheet?.fixedPenaltiesRials ?? 0);
      fixedPenaltyLabel = 'سایر جرایم ثابت برگ (۱۹۲ / ۱۹۳ / ۲۷۲)';
    } else if (category === 'vat_37') {
      fixedPenaltyRials = Math.max(0, latestSheet?.fixedPenaltiesRials ?? 0);
      fixedPenaltyLabel = 'سایر جرایم ثابت (مواد ۲۶ و ۳۶)';
    }

    const remainingPrincipalRials = Math.max(
      0,
      basePrincipalRials - totalPrincipalPaidRials,
    );
    const overpaymentRials = Math.max(
      0,
      totalPrincipalPaidRials - basePrincipalRials,
    );
    const totalPenaltyRials = fixedPenaltyRials + primaryCalc.penaltyTotal;
    const netPenaltyAfterForgiveness = Math.max(
      0,
      totalPenaltyRials - forgivenPenaltyRials,
    );
    const remainingPenaltyRials = Math.max(
      0,
      netPenaltyAfterForgiveness - paidToPenaltyRials,
    );

    return {
      method,
      cutoffDate,
      cutoffReasonLabel,
      principalBasis: activeBasis,
      monthBasis,
      basePrincipalRials,
      paidToPrincipalRials: Math.min(totalPrincipalPaidRials, basePrincipalRials),
      paidToPenaltyRials,
      overpaymentRials,
      remainingPrincipalRials,
      fixedPenaltyRials,
      fixedPenaltyLabel,
      monthlyDelayPenaltyRials: primaryCalc.penaltyTotal,
      monthlyRate: legalMeta.monthlyRate,
      grossDelayPenaltyBeforeCapRials: primaryCalc.grossBeforeExempt,
      art190ExemptedPenaltyRials: Math.max(
        0,
        primaryCalc.grossBeforeExempt - primaryCalc.penaltyTotal,
      ),
      art190ObjectionSummary: primaryCalc.art190Summary,
      totalPenaltyRials,
      forgivenPenaltyRials,
      remainingPenaltyRials,
      totalRemainingPayableRials:
        remainingPrincipalRials + remainingPenaltyRials,
      fullMonthsComparisonPenaltyRials: primaryCalc.fullMonthsTotal,
      monthBasisDeltaVsFullMonthsRials:
        primaryCalc.penaltyTotal - primaryCalc.fullMonthsTotal,
      alternatePrincipalBasisPenaltyRials: altCalc.penaltyTotal,
      alternatePrincipalBasisLabel:
        alternateBasis === 'staged_by_sheet'
          ? 'مبنای مرحله‌ای تا تاریخ ابلاغ هر برگ'
          : 'مبنای مؤثر نهایی',
      timelineSlices: primaryCalc.slices,
    };
  };

  if (cases.length > 0 && basePrincipalRials === 0 && category !== 'violation_zero_delay') {
    warnings.push(
      'مبلغ اصل مالیات در اوراق ثبت‌شده برابر صفر است؛ لطفاً از تکمیل فیلد «مالیات متعلق» در پرونده مطمئن شوید.',
    );
  }
  if (!effectiveStartDate && category !== 'violation_zero_delay') {
    missingFields.push('مبدأ محاسبه جریمه (سررسید قانونی یا مهلت اظهارنامه)');
  }

  const lastActionReport = buildMethodReport(
    'last_action',
    lastActionDate,
    lastActionInfo.reason,
    principalBasis,
  );
  const todayReport = buildMethodReport(
    'today',
    todayDate,
    'تاریخ جاری سیستم',
    principalBasis,
  );

  // Suppress duplicate paidPayment entries if empty
  return {
    sheets,
    payments: paidPayments,
    pendingPayments,
    printedDelayPenaltyRials,
    forgivenPenaltyRials,
    lastActionReport,
    todayReport,
    keyDates: {
      startDate: startDateSource,
      statutoryDueDate: statutoryDueSource,
      returnDeadlineDate: returnDeadlineSource,
      assessmentNotificationDate: assessmentNotifSource,
      objectionReceiptDate: objectionSource,
      finalizationDate: finalizationSource,
      primaryTaxpayerPaidDate: primaryPaidSource,
    },
    art199ViolationKind,
    warnings,
    missingFields,
  };
}

function mergeMethodReports(params: {
  method: 'last_action' | 'today';
  reports: FinancialMethodReport[];
  monthBasis: MonthBasis;
  principalBasis: PrincipalBasisMode;
  todayDate: string;
}): FinancialMethodReport {
  const {method, reports, monthBasis, principalBasis, todayDate} = params;
  const latestCutoff = pickLatestDateWithReason(
    reports.map((r) => ({date: r.cutoffDate, reason: r.cutoffReasonLabel})),
  );
  return {
    method,
    cutoffDate: method === 'today' ? todayDate : latestCutoff.date || todayDate,
    cutoffReasonLabel:
      method === 'today'
        ? 'تاریخ جاری سیستم'
        : `تجمیع مستقل فصول (آخرین اقدام: ${toPersianDigits(latestCutoff.date || todayDate)})`,
    principalBasis,
    monthBasis,
    basePrincipalRials: reports.reduce((s, r) => s + r.basePrincipalRials, 0),
    paidToPrincipalRials: reports.reduce((s, r) => s + r.paidToPrincipalRials, 0),
    paidToPenaltyRials: reports.reduce((s, r) => s + r.paidToPenaltyRials, 0),
    overpaymentRials: reports.reduce((s, r) => s + r.overpaymentRials, 0),
    remainingPrincipalRials: reports.reduce(
      (s, r) => s + r.remainingPrincipalRials,
      0,
    ),
    fixedPenaltyRials: reports.reduce((s, r) => s + r.fixedPenaltyRials, 0),
    fixedPenaltyLabel: reports[0]?.fixedPenaltyLabel ?? 'سایر جرایم ثابت',
    monthlyDelayPenaltyRials: reports.reduce(
      (s, r) => s + r.monthlyDelayPenaltyRials,
      0,
    ),
    monthlyRate: reports[0]?.monthlyRate ?? 0,
    grossDelayPenaltyBeforeCapRials: reports.reduce(
      (s, r) => s + r.grossDelayPenaltyBeforeCapRials,
      0,
    ),
    art190ExemptedPenaltyRials: reports.reduce(
      (s, r) => s + r.art190ExemptedPenaltyRials,
      0,
    ),
    totalPenaltyRials: reports.reduce((s, r) => s + r.totalPenaltyRials, 0),
    forgivenPenaltyRials: reports.reduce(
      (s, r) => s + r.forgivenPenaltyRials,
      0,
    ),
    remainingPenaltyRials: reports.reduce(
      (s, r) => s + r.remainingPenaltyRials,
      0,
    ),
    totalRemainingPayableRials: reports.reduce(
      (s, r) => s + r.totalRemainingPayableRials,
      0,
    ),
    fullMonthsComparisonPenaltyRials: reports.reduce(
      (s, r) => s + r.fullMonthsComparisonPenaltyRials,
      0,
    ),
    monthBasisDeltaVsFullMonthsRials: reports.reduce(
      (s, r) => s + r.monthBasisDeltaVsFullMonthsRials,
      0,
    ),
    alternatePrincipalBasisPenaltyRials: reports.reduce(
      (s, r) => s + r.alternatePrincipalBasisPenaltyRials,
      0,
    ),
    alternatePrincipalBasisLabel:
      reports[0]?.alternatePrincipalBasisLabel ?? '',
    timelineSlices: reports.flatMap((r) => r.timelineSlices),
  };
}

/**
 * Main entry point: builds the full Financial Status Report for `(businessId, fiscalYear, taxType, season?)`.
 */
export function buildFinancialStatusReport(params: {
  allCases: TaxCase[];
  businessId: string;
  fiscalYear: number;
  taxType: TaxType;
  season?: TaxSeason | 'all';
  entityType?: EntityType;
  monthBasis?: MonthBasis;
  principalBasis?: PrincipalBasisMode;
  todayDate?: string;
  overrides?: FinancialStatusOverrides;
}): FinancialStatusReport {
  const {
    allCases,
    businessId,
    fiscalYear,
    taxType,
    entityType,
    monthBasis = 'exact_days_30',
    principalBasis = 'final_effective',
    todayDate = getTodayJalaliString(),
    overrides,
  } = params;

  const isSeasonal = isSeasonalFinancialTaxType(taxType);
  const selectedSeason: TaxSeason | 'all' = isSeasonal
    ? params.season ?? 'all'
    : 'all';
  const category = getFinancialTaxCategory(taxType);
  const legalMeta = getLegalBasisMetadata(taxType);

  const matchedCases = allCases.filter((tc) => {
    if (tc.businessId !== businessId) return false;
    if (tc.fiscalYear !== fiscalYear) return false;
    if (tc.taxType !== taxType) return false;
    if (isSeasonal && selectedSeason !== 'all' && tc.season !== selectedSeason) {
      return false;
    }
    return true;
  });

  if (matchedCases.length === 0) {
    const emptyMethod = (method: 'last_action' | 'today'): FinancialMethodReport => ({
      method,
      cutoffDate: todayDate,
      cutoffReasonLabel: method === 'today' ? 'تاریخ جاری سیستم' : 'پرونده‌ای ثبت نشده',
      principalBasis,
      monthBasis,
      basePrincipalRials: 0,
      paidToPrincipalRials: 0,
      paidToPenaltyRials: 0,
      overpaymentRials: 0,
      remainingPrincipalRials: 0,
      fixedPenaltyRials: 0,
      fixedPenaltyLabel: 'جریمه ثابت',
      monthlyDelayPenaltyRials: 0,
      monthlyRate: legalMeta.monthlyRate,
      grossDelayPenaltyBeforeCapRials: 0,
      art190ExemptedPenaltyRials: 0,
      totalPenaltyRials: 0,
      forgivenPenaltyRials: 0,
      remainingPenaltyRials: 0,
      totalRemainingPayableRials: 0,
      fullMonthsComparisonPenaltyRials: 0,
      monthBasisDeltaVsFullMonthsRials: 0,
      alternatePrincipalBasisPenaltyRials: 0,
      alternatePrincipalBasisLabel: '',
      timelineSlices: [],
    });

    return {
      fiscalYear,
      taxType,
      category,
      legalBasisTitle: legalMeta.title,
      legalRuleSummary: legalMeta.summary,
      selectedSeason,
      isSeasonal,
      monthBasis,
      principalBasis,
      matchedCases: [],
      hasData: false,
      sheets: [],
      payments: [],
      pendingPayments: [],
      sheetPrintedDelayPenaltyRials: 0,
      keyDates: {
        startDate: {value: '', source: 'missing', sourceLabel: 'ثبت نشده'},
        statutoryDueDate: {value: '', source: 'missing', sourceLabel: 'ثبت نشده'},
        returnDeadlineDate: {value: '', source: 'missing', sourceLabel: 'ثبت نشده'},
        assessmentNotificationDate: {
          value: '',
          source: 'missing',
          sourceLabel: 'ثبت نشده',
        },
        objectionReceiptDate: {value: '', source: 'missing', sourceLabel: 'ثبت نشده'},
        finalizationDate: {value: '', source: 'missing', sourceLabel: 'ثبت نشده'},
        primaryTaxpayerPaidDate: {
          value: '',
          source: 'missing',
          sourceLabel: 'ثبت نشده',
        },
      },
      art199ViolationKind: overrides?.art199ViolationKind ?? 'non_remittance',
      lastActionReport: emptyMethod('last_action'),
      todayReport: emptyMethod('today'),
      seasonalBreakdown: [],
      warnings: [],
      missingFields: [],
      monthBasisFootnote: '',
    };
  }

  // Seasonal 'all' aggregates each season INDEPENDENTLY so payments never cross seasons!
  if (isSeasonal && selectedSeason === 'all') {
    const seasonalBreakdown: FinancialSeasonSummary[] = [];
    const warningsSet = new Set<string>();
    const missingSet = new Set<string>();
    let totalPrintedDelay = 0;

    for (const s of TAX_SEASONS) {
      const seasonCases = matchedCases.filter((tc) => tc.season === s);
      if (seasonCases.length === 0) continue;
      const single = computeSingleGroupReport({
        taxType,
        fiscalYear,
        entityType,
        season: s,
        cases: seasonCases,
        monthBasis,
        principalBasis,
        todayDate,
        overrides,
      });
      single.warnings.forEach((w) => warningsSet.add(`[${s}] ${w}`));
      single.missingFields.forEach((m) => missingSet.add(`[${s}] ${m}`));
      totalPrintedDelay += single.printedDelayPenaltyRials;
      seasonalBreakdown.push({
        season: s,
        casesCount: seasonCases.length,
        basePrincipalRials: single.lastActionReport.basePrincipalRials,
        remainingPrincipalRials:
          single.todayReport.remainingPrincipalRials,
        lastActionReport: single.lastActionReport,
        todayReport: single.todayReport,
        sheets: single.sheets,
        payments: single.payments,
        startDate: single.keyDates.startDate.value,
      });
    }

    // Handle seasonal cases recorded without a season tag as fallback
    const unseasoned = matchedCases.filter((tc) => !tc.season);
    if (unseasoned.length > 0) {
      const single = computeSingleGroupReport({
        taxType,
        fiscalYear,
        entityType,
        cases: unseasoned,
        monthBasis,
        principalBasis,
        todayDate,
        overrides,
      });
      single.warnings.forEach((w) => warningsSet.add(w));
      single.missingFields.forEach((m) => missingSet.add(m));
      totalPrintedDelay += single.printedDelayPenaltyRials;
      seasonalBreakdown.push({
        season: 'بهار',
        casesCount: unseasoned.length,
        basePrincipalRials: single.lastActionReport.basePrincipalRials,
        remainingPrincipalRials: single.todayReport.remainingPrincipalRials,
        lastActionReport: single.lastActionReport,
        todayReport: single.todayReport,
        sheets: single.sheets,
        payments: single.payments,
        startDate: single.keyDates.startDate.value,
      });
    }

    const lastActionReport = mergeMethodReports({
      method: 'last_action',
      reports: seasonalBreakdown.map((sb) => sb.lastActionReport),
      monthBasis,
      principalBasis,
      todayDate,
    });
    const todayReport = mergeMethodReports({
      method: 'today',
      reports: seasonalBreakdown.map((sb) => sb.todayReport),
      monthBasis,
      principalBasis,
      todayDate,
    });

    const {sheets} = extractSheetsFromCases(matchedCases);
    const {paid: paidPayments, pending: pendingPayments} =
      extractPaymentsFromCases(matchedCases, category);

    return {
      fiscalYear,
      taxType,
      category,
      legalBasisTitle: legalMeta.title,
      legalRuleSummary: legalMeta.summary,
      selectedSeason,
      isSeasonal,
      monthBasis,
      principalBasis,
      matchedCases,
      hasData: true,
      sheets,
      payments: paidPayments,
      pendingPayments,
      sheetPrintedDelayPenaltyRials: totalPrintedDelay,
      keyDates: {
        startDate: {
          value: seasonalBreakdown[0]?.startDate ?? '',
          source: 'auto_case',
          sourceLabel: 'محاسبه مستقل به تفکیک هر فصل',
        },
        statutoryDueDate: {
          value: '',
          source: 'auto_case',
          sourceLabel: 'مختص هر فصل',
        },
        returnDeadlineDate: {
          value: '',
          source: 'auto_case',
          sourceLabel: 'مختص هر فصل',
        },
        assessmentNotificationDate: {
          value: '',
          source: 'auto_case',
          sourceLabel: 'مختص هر فصل',
        },
        objectionReceiptDate: {
          value: '',
          source: 'missing',
          sourceLabel: 'در این دسته کاربرد ندارد',
        },
        finalizationDate: {
          value: '',
          source: 'missing',
          sourceLabel: 'مختص هر فصل',
        },
        primaryTaxpayerPaidDate: {
          value: '',
          source: 'missing',
          sourceLabel: 'در این دسته کاربرد ندارد',
        },
      },
      art199ViolationKind: 'non_remittance',
      lastActionReport,
      todayReport,
      seasonalBreakdown,
      warnings: Array.from(warningsSet),
      missingFields: Array.from(missingSet),
      monthBasisFootnote: buildMonthBasisFootnote({
        monthBasis,
        selectedPenaltyRials: todayReport.monthlyDelayPenaltyRials,
        fullMonthsPenaltyRials: todayReport.fullMonthsComparisonPenaltyRials,
        category,
      }),
    };
  }

  // Standard single-group calculation (Performance, Withholding, Salary, Art 169, single-season VAT/Terminals)
  const single = computeSingleGroupReport({
    taxType,
    fiscalYear,
    entityType,
    season: isSeasonal && selectedSeason !== 'all' ? selectedSeason : undefined,
    cases: matchedCases,
    monthBasis,
    principalBasis,
    todayDate,
    overrides,
  });

  return {
    fiscalYear,
    taxType,
    category,
    legalBasisTitle: legalMeta.title,
    legalRuleSummary: legalMeta.summary,
    selectedSeason,
    isSeasonal,
    monthBasis,
    principalBasis,
    matchedCases,
    hasData: true,
    sheets: single.sheets,
    payments: single.payments,
    pendingPayments: single.pendingPayments,
    sheetPrintedDelayPenaltyRials: single.printedDelayPenaltyRials,
    keyDates: single.keyDates,
    art199ViolationKind: single.art199ViolationKind,
    lastActionReport: single.lastActionReport,
    todayReport: single.todayReport,
    seasonalBreakdown: [],
    warnings: single.warnings,
    missingFields: single.missingFields,
    monthBasisFootnote: buildMonthBasisFootnote({
      monthBasis,
      selectedPenaltyRials: single.todayReport.monthlyDelayPenaltyRials,
      fullMonthsPenaltyRials: single.todayReport.fullMonthsComparisonPenaltyRials,
      category,
    }),
  };
}
