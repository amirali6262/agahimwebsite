import {FinancialFieldKey} from '../../../config/taxCaseFormConfig';
import {
  AttachmentMeta,
  TaxCase,
  TaxCaseWorkflowStatus,
  TaxSeason,
  WorkflowStageId,
} from '../../../types/tax';
import {addDeadlineDays, parseGroupedNumber} from '../../../utils/jalali';
import {createId} from '../../../utils/ids';

export type FieldErrorMap = Partial<Record<string, string>>;

export const QUICK_FORM_FIELD_KEYS: ReadonlySet<FinancialFieldKey> = new Set([
  'article105IncentiveRials',
  'taxPenaltiesRials',
  'taxExemptionRials',
  'goodComplianceRewardRials',
]);

export interface CaseRowDraft {
  rowId: string;
  season: TaxSeason | '';
  isSupplementary: boolean;
  /** فصل هنوز صادر نشده (فیلدهای این فصل اجباری نیستند و ذخیره نمی‌شود) */
  notIssued?: boolean;
  documentNumber: string;
  issueDate: string;
  notificationDate: string;
  fieldInputs: Record<FinancialFieldKey, string>;
  legacyAmountInput: string;
  notes: string;
  selectedFile: File | null;
  existingAttachment?: AttachmentMeta;
  selectedAuditReportFiles: File[];
  existingAuditReportAttachments: AttachmentMeta[];
  auditReportText: string;
  /** ریز مبالغ ارزش افزوده برای همین سطر (فصل) */
  vatInputs: VatInputsState;
  /** جدول جرائم پایانه فروشگاهی برای همین سطر (فصل) */
  terminalInputs: TerminalInputsState;
}

export type WithholdingCategoryKey =
  | 'article53Note9'
  | 'article104'
  | 'article107'
  | 'other';

export type WithholdingFieldKey = 'payments' | 'tax' | 'penalties';

export type WithholdingInputsState = Record<
  WithholdingCategoryKey,
  Record<WithholdingFieldKey, string>
>;

export const WITHHOLDING_CATEGORY_KEYS: readonly WithholdingCategoryKey[] = [
  'article53Note9',
  'article104',
  'article107',
  'other',
];

export const WITHHOLDING_CATEGORIES: readonly {
  key: WithholdingCategoryKey;
  title: string;
}[] = [
  {
    key: 'article53Note9',
    title: 'مالیات‌های تکلیفی موضوع تبصره ۹ ماده ۵۳',
  },
  {key: 'article104', title: 'مالیات‌های تکلیفی موضوع ماده ۱۰۴'},
  {key: 'article107', title: 'مالیات‌های تکلیفی موضوع ماده ۱۰۷'},
  {
    key: 'other',
    title:
      'مالیات‌های تکلیفی سایر مواد قانونی و احکام بودجه (تکلیفی پزشکان و ...)',
  },
];

export function buildWithholdingInputs(
  source?: Partial<TaxCase> | null,
): WithholdingInputsState {
  const bd = source?.withholdingBreakdown;
  const useLegacyFallback = !bd && source?.taxType === 'مالیات تکلیفی';
  const mk = (key: WithholdingCategoryKey) => {
    const cat = bd?.[key];
    if (cat) {
      return {
        payments:
          cat.paymentsRials !== undefined ? String(cat.paymentsRials) : '',
        tax: cat.taxRials !== undefined ? String(cat.taxRials) : '',
        penalties:
          cat.penaltiesRials !== undefined ? String(cat.penaltiesRials) : '',
      };
    }
    if (useLegacyFallback && key === 'other') {
      return {
        payments:
          source?.taxableIncomeRials !== undefined
            ? String(source.taxableIncomeRials)
            : '',
        tax:
          source?.assessedTaxRials !== undefined
            ? String(source.assessedTaxRials)
            : '',
        penalties:
          source?.taxPenaltiesRials !== undefined
            ? String(source.taxPenaltiesRials)
            : '',
      };
    }
    return {payments: '', tax: '', penalties: ''};
  };
  return {
    article53Note9: mk('article53Note9'),
    article104: mk('article104'),
    article107: mk('article107'),
    other: mk('other'),
  };
}

export type Article169CategoryKey =
  | 'noInvoiceIssued'
  | 'noEconomicCodeOnSaleInvoices'
  | 'noEconomicCodeOnPurchaseInvoices'
  | 'noEconomicCodeOnContracts'
  | 'usingOthersEconomicCode'
  | 'othersUsingOwnEconomicCode'
  | 'noTransactionListSubmitted';

export type Article169FieldKey = 'invoicesCount' | 'amount';

export type Article169InputsState = Record<
  Article169CategoryKey,
  Record<Article169FieldKey, string>
>;

export const ARTICLE169_CATEGORIES: readonly {
  key: Article169CategoryKey;
  title: string;
  percent: number;
}[] = [
  {key: 'noInvoiceIssued', title: 'عدم صدور صورتحساب فروش', percent: 2},
  {
    key: 'noEconomicCodeOnSaleInvoices',
    title:
      'عدم درج شماره اقتصادی مودی یا طرف معامله بر روی صورتحساب‌های فروش',
    percent: 2,
  },
  {
    key: 'noEconomicCodeOnPurchaseInvoices',
    title:
      'عدم درج شماره اقتصادی مودی یا طرف معامله بر روی صورتحساب‌های خرید',
    percent: 2,
  },
  {
    key: 'noEconomicCodeOnContracts',
    title: 'عدم درج شماره اقتصادی مودی بر روی قراردادها، اوراق و فرم‌ها',
    percent: 2,
  },
  {
    key: 'usingOthersEconomicCode',
    title: 'استفاده از شماره اقتصادی دیگران برای معاملات مودی',
    percent: 2,
  },
  {
    key: 'othersUsingOwnEconomicCode',
    title: 'استفاده از شماره اقتصادی مودی برای معاملات دیگران',
    percent: 2,
  },
  {
    key: 'noTransactionListSubmitted',
    title: 'عدم ارائه فهرست معاملات در موعد مقرر',
    percent: 1,
  },
];

export function buildArticle169Inputs(
  source?: Partial<TaxCase> | null,
): Article169InputsState {
  const bd = source?.article169Breakdown;
  const out = {} as Article169InputsState;
  for (const def of ARTICLE169_CATEGORIES) {
    const cat = bd?.[def.key];
    out[def.key] = {
      invoicesCount:
        cat?.invoicesCount !== undefined ? String(cat.invoicesCount) : '',
      amount: cat?.amountRials !== undefined ? String(cat.amountRials) : '',
    };
  }
  return out;
}

export type VatFieldKey =
  | 'taxBase'
  | 'salesTax'
  | 'purchaseTax'
  | 'penalty2636'
  | 'penalty37';

export type VatInputsState = Record<VatFieldKey, string>;

export function buildVatInputs(source?: Partial<TaxCase> | null): VatInputsState {
  const s = source;
  const numToInput = (v: number | undefined) =>
    v !== undefined ? String(v) : '';
  const penalty2636 =
    s?.vatBreakdown?.penalty2636Rials !== undefined
      ? numToInput(s.vatBreakdown.penalty2636Rials)
      : numToInput(s?.taxPenaltiesRials);
  return {
    taxBase: numToInput(s?.taxableIncomeRials),
    salesTax: numToInput(s?.assessedTaxRials),
    purchaseTax:
      s?.paidTaxRials !== undefined ? numToInput(s.paidTaxRials) : s ? '0' : '',
    penalty2636,
    penalty37: numToInput(s?.vatBreakdown?.penalty37Rials),
  };
}

export function computeVatTotals(inputs: VatInputsState) {
  const taxBase = parseGroupedNumber(inputs.taxBase) ?? 0;
  const salesTax = parseGroupedNumber(inputs.salesTax) ?? 0;
  const purchaseTax = parseGroupedNumber(inputs.purchaseTax) ?? 0;
  const penalty2636 = parseGroupedNumber(inputs.penalty2636) ?? 0;
  const penalty37 = parseGroupedNumber(inputs.penalty37) ?? 0;
  const difference = salesTax - purchaseTax;
  const totalPenalties = penalty2636 + penalty37;
  const total = difference + totalPenalties;
  return {
    taxBase,
    salesTax,
    purchaseTax,
    difference,
    penalty2636,
    penalty37,
    totalPenalties,
    total,
  };
}

export type TerminalRowKey = 'a' | 'b' | 'p' | 't' | 's';
export type TerminalRowFieldKey =
  | 'systemBase'
  | 'manualBase'
  | 'penalty'
  | 'discount';
export type TerminalInputsState = Record<
  TerminalRowKey,
  Record<TerminalRowFieldKey, string>
>;

export const TERMINAL_ROWS: readonly {key: TerminalRowKey; label: string}[] = [
  {key: 'a', label: 'بند (الف) ماده ۲۲'},
  {key: 'b', label: 'بند (ب) ماده ۲۲'},
  {key: 'p', label: 'بند (پ) ماده ۲۲'},
  {key: 't', label: 'بند (ت) ماده ۲۲'},
  {key: 's', label: 'بند (ث) ماده ۲۲'},
];

export function buildTerminalInputs(
  source?: Partial<TaxCase> | null,
): TerminalInputsState {
  const bd = source?.terminalBreakdown;
  const str = (v: number | undefined) => (v !== undefined ? String(v) : '');
  const out = {} as TerminalInputsState;
  for (const def of TERMINAL_ROWS) {
    const row = bd?.[def.key];
    out[def.key] = {
      systemBase: str(row?.systemBaseRials),
      manualBase: str(row?.manualBaseRials),
      penalty: str(row?.penaltyRials),
      discount: str(row?.discountRials),
    };
  }
  // پرونده‌های قدیمی پایانه فروشگاهی که جدول بندها را ندارند:
  // مبالغ قبلی در ردیف بند (الف) قرار می‌گیرد.
  if (
    !bd &&
    source?.taxType === 'قانون پایانه‌های فروشگاهی' &&
    (source.taxableIncomeRials !== undefined ||
      source.taxPenaltiesRials !== undefined)
  ) {
    out.a = {
      systemBase: '',
      manualBase: str(source.taxableIncomeRials),
      penalty: str(source.taxPenaltiesRials ?? source.assessedTaxRials),
      discount: '',
    };
  }
  return out;
}

export function computeTerminalTotals(inputs: TerminalInputsState) {
  let totalPenalty = 0;
  let totalDiscount = 0;
  let totalPayable = 0;
  let totalBases = 0;
  const rows = {} as Record<
    TerminalRowKey,
    {payable: number; penalty: number; discount: number}
  >;
  for (const def of TERMINAL_ROWS) {
    const r = inputs[def.key];
    const systemBase = parseGroupedNumber(r.systemBase) ?? 0;
    const manualBase = parseGroupedNumber(r.manualBase) ?? 0;
    const penalty = parseGroupedNumber(r.penalty) ?? 0;
    const discount = parseGroupedNumber(r.discount) ?? 0;
    const payable = Math.max(0, penalty - discount);
    totalBases += systemBase + manualBase;
    totalPenalty += penalty;
    totalDiscount += discount;
    totalPayable += payable;
    rows[def.key] = {payable, penalty, discount};
  }
  return {rows, totalBases, totalPenalty, totalDiscount, totalPayable};
}

export interface AdvancedStageOption {
  stage: WorkflowStageId;
  label: string;
  status: TaxCaseWorkflowStatus;
  authorityLabel: string;
  defaultDueDays: number;
  needsRef?: boolean;
  refLabel?: string;
  needsInviteFields?: boolean;
  needsExpertFields?: boolean;
  needsVerdictOutcome?: boolean;
  needsParallelOrigin?: boolean;
}

export const ADVANCED_STAGE_OPTIONS: readonly AdvancedStageOption[] = [
  {
    stage: 'art238_objected',
    label: 'اعتراض ماده ۲۳۸ ق.م.م (در انتظار رسیدگی ممیز کل)',
    status: 'اعتراض ماده ۲۳۸ ق.م.م',
    authorityLabel: 'ممیز کل (ماده ۲۳۸)',
    defaultDueDays: 30,
  },
  {
    stage: 'art238_expert_order',
    label: 'قرار کارشناسی مجدد ماده ۲۳۸ ق.م.م',
    status: 'قرار کارشناسی مجدد ماده ۲۳۸',
    authorityLabel: 'ممیز کل (ماده ۲۳۸)',
    defaultDueDays: 30,
    needsRef: true,
    refLabel: 'شماره قرار کارشناسی',
    needsExpertFields: true,
  },
  {
    stage: 'board_primary_objected',
    label: 'ثبت اعتراض / ارجاع به هیأت حل اختلاف بدوی',
    status: 'عدم توافق - ثبت اعتراض به هیأت',
    authorityLabel: 'هیأت حل اختلاف بدوی',
    defaultDueDays: 30,
  },
  {
    stage: 'board_primary_invited',
    label: 'ابلاغ دعوت به هیأت بدوی (جلسه تعیین شده)',
    status: 'ابلاغ دعوت به هیات بدوی',
    authorityLabel: 'هیأت حل اختلاف بدوی',
    defaultDueDays: 15,
    needsRef: true,
    refLabel: 'شماره ابلاغ دعوت‌نامه',
    needsInviteFields: true,
  },
  {
    stage: 'board_primary_expert_order',
    label: 'صدور رأی اجرای قرار کارشناسی هیأت حل اختلاف مالیاتی بدوی',
    status: 'ابلاغ رای هیات - اجرای قرار کارشناسی',
    authorityLabel: 'هیأت حل اختلاف مالیاتی بدوی',
    defaultDueDays: 30,
    needsRef: true,
    refLabel: 'شماره قرار کارشناسی',
    needsExpertFields: true,
  },
  {
    stage: 'board_primary_verdict',
    label: 'صدور رای هیأت حل اختلاف بدوی',
    status: 'رای هیات بدوی - تایید عینی برگ تشخیص',
    authorityLabel: 'هیأت حل اختلاف بدوی',
    defaultDueDays: 20,
    needsRef: true,
    refLabel: 'شماره رای هیأت بدوی',
    needsVerdictOutcome: true,
  },
  {
    stage: 'board_appeal_objected',
    label: 'اعتراض به هیأت حل اختلاف تجدیدنظر',
    status: 'اعتراض به هیأت تجدیدنظر',
    authorityLabel: 'هیأت حل اختلاف تجدیدنظر',
    defaultDueDays: 30,
  },
  {
    stage: 'board_appeal_invited',
    label: 'ابلاغ دعوت به هیأت حل اختلاف تجدیدنظر',
    status: 'ابلاغ دعوت به هیات تجدیدنظر',
    authorityLabel: 'هیأت حل اختلاف تجدیدنظر',
    defaultDueDays: 15,
    needsRef: true,
    refLabel: 'شماره ابلاغ دعوت‌نامه',
    needsInviteFields: true,
  },
  {
    stage: 'finalized',
    label: 'صدور برگ قطعی (پرونده قطعی شده)',
    status: 'برگ قطعی صادره',
    authorityLabel: 'برگ قطعی مالیاتی',
    defaultDueDays: 30,
    needsRef: true,
    refLabel: 'شماره برگ قطعی',
  },
  {
    stage: 'supreme_council_objected',
    label: 'اعتراض به شورای عالی مالیاتی',
    status: 'اعتراض به شورای عالی مالیاتی',
    authorityLabel: 'شورای عالی مالیاتی',
    defaultDueDays: 30,
  },
  {
    stage: 'board_parallel_objected',
    label: 'ارجاع به هیأت همعرض حل اختلاف مالیاتی (نقض رای)',
    status: 'رای شورای عالی - نقض و ارجاع به همعرض',
    authorityLabel: 'هیأت همعرض حل اختلاف مالیاتی',
    defaultDueDays: 30,
    needsParallelOrigin: true,
  },
  {
    stage: 'divan_objected',
    label: 'شکایت به دیوان عدالت اداری',
    status: 'دادخواست به دیوان عدالت اداری',
    authorityLabel: 'دیوان عدالت اداری',
    defaultDueDays: 30,
  },
  {
    stage: 'art251_objected',
    label: 'اعتراض ماده ۲۵۱ مکرر ق.م.م',
    status: 'اعتراض ماده ۲۵۱ مکرر ق.م.م',
    authorityLabel: 'هیأت ویژه ماده ۲۵۱ مکرر',
    defaultDueDays: 30,
  },
];

export function createRowId(): string {
  return createId('row');
}

export function computeDueDate(
  notificationStr: string,
  deadlineDays: number,
): string {
  return addDeadlineDays(notificationStr, deadlineDays) ?? '';
}

export function fileMimeFallback(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}

export function buildInitialFieldInputs(
  source?: Partial<TaxCase> | null,
): Record<FinancialFieldKey, string> {
  const strOrEmpty = (val: number | undefined, fallback = '') =>
    val !== undefined ? String(val) : fallback;

  return {
    taxableIncomeRials: strOrEmpty(source?.taxableIncomeRials, ''),
    article105IncentiveRials: strOrEmpty(source?.article105IncentiveRials, ''),
    assessedTaxRials: strOrEmpty(source?.assessedTaxRials, ''),
    taxPenaltiesRials: strOrEmpty(source?.taxPenaltiesRials, ''),
    taxExemptionRials: strOrEmpty(source?.taxExemptionRials, '0'),
    paidTaxRials: strOrEmpty(source?.paidTaxRials, source ? '0' : ''),
    goodComplianceRewardRials: strOrEmpty(source?.goodComplianceRewardRials, '0'),
  };
}

export function createRowDraft(source?: Partial<TaxCase> | null): CaseRowDraft {
  return {
    rowId: createRowId(),
    season: source?.season ?? '',
    isSupplementary: Boolean(source?.isSupplementary),
    notIssued: false,
    documentNumber: source?.documentNumber ?? '',
    issueDate: source?.issueDate ?? '',
    notificationDate: source?.notificationDate ?? '',
    fieldInputs: buildInitialFieldInputs(source),
    legacyAmountInput:
      source?.taxDebtRials !== undefined
        ? String(source.taxDebtRials)
        : source?.amountRials !== undefined
          ? String(source.amountRials)
          : '',
    notes: source?.notes ?? '',
    selectedFile: null,
    existingAttachment: source?.attachment,
    selectedAuditReportFiles: [],
    existingAuditReportAttachments: source?.auditReportAttachments
      ? [...source.auditReportAttachments]
      : [],
    auditReportText: source?.auditReportText ?? '',
    vatInputs: buildVatInputs(source),
    terminalInputs: buildTerminalInputs(source),
  };
}
