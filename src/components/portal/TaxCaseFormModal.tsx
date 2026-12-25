import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Eye,
  FileText,
  History,
  Info,
  Lock,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  computeRemainingTaxPrincipalRials,
  DebtCalculationResult,
  DEFAULT_OBJECTION_DEADLINE_DAYS,
  FinancialFieldKey,
  getTaxTypeFormConfig,
} from '../../config/taxCaseFormConfig';
import {
  AttachmentMeta,
  Article193BooksPenaltyKind,
  EntityType,
  isAssessmentDocument,
  NOTIFICATION_TYPES,
  NotificationType,
  PerformancePenaltyBreakdown,
  REGISTRATION_DOCUMENT_TYPES,
  TAX_SEASONS,
  TAX_TYPES,
  TaxCase,
  TaxCaseEvent,
  TaxCaseWorkflowStatus,
  TaxDocumentType,
  TaxSeason,
  TaxType,
  WorkflowEvent,
  WorkflowStageId,
} from '../../types/tax';
import {
  buildPerformanceFinalFormState,
  computePerformanceFinalForm,
  PerformanceFinalFormState,
  performanceFinalFormToBreakdown,
  PerformanceFinalSheetForm,
} from './PerformanceFinalSheetForm';
import {
  computeFlatPercentOfTax,
  getArticle193BooksRate,
  hasPenaltyBreakdownValues,
  sumPenaltyBreakdown,
} from '../../utils/performancePenalties';
import {
  findMatchingPrimaryCases,
  formatTaxTypeLabel,
} from '../../utils/caseChains';
import {
  addDeadlineDays,
  compareJalaliDates,
  getMissingHolidayWarning,
  formatRials,
  formatRialsInWords,
  getTodayJalaliString,
  parseGroupedNumber,
  parseJalaliString,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {saveAttachmentBlob, validateAttachmentFile} from '../../utils/storage';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {createId} from '../../utils/ids';
import {JALALI_YEAR_MAX, JALALI_YEAR_MIN} from '../../utils/jalali';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {FiscalYearCombobox} from './FiscalYearCombobox';

interface TaxCaseFormModalProps {
  businessId: string;
  businessName: string;
  businessEntityType?: EntityType;
  existingCases?: TaxCase[];
  initialCase?: TaxCase | null;
  draftTemplate?: Partial<TaxCase> | null;
  initialEditMode?: boolean;
  deleteBlockedReason?: string;
  onClose: () => void;
  onSave: (taxCaseOrList: TaxCase | TaxCase[]) => void;
  onDelete?: (caseId: string) => void;
  onPreviewAttachment?: (attachment: AttachmentMeta) => void;
}

type FieldErrorMap = Partial<Record<string, string>>;

const QUICK_FORM_FIELD_KEYS: ReadonlySet<FinancialFieldKey> = new Set([
  'article105IncentiveRials',
  'taxPenaltiesRials',
  'taxExemptionRials',
  'goodComplianceRewardRials',
]);

interface CaseRowDraft {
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

type WithholdingCategoryKey =
  | 'article53Note9'
  | 'article104'
  | 'article107'
  | 'other';

type WithholdingFieldKey = 'payments' | 'tax' | 'penalties';

type WithholdingInputsState = Record<
  WithholdingCategoryKey,
  Record<WithholdingFieldKey, string>
>;

const WITHHOLDING_CATEGORY_KEYS: readonly WithholdingCategoryKey[] = [
  'article53Note9',
  'article104',
  'article107',
  'other',
];

const WITHHOLDING_CATEGORIES: readonly {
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

function buildWithholdingInputs(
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

type Article169CategoryKey =
  | 'noInvoiceIssued'
  | 'noEconomicCodeOnSaleInvoices'
  | 'noEconomicCodeOnPurchaseInvoices'
  | 'noEconomicCodeOnContracts'
  | 'usingOthersEconomicCode'
  | 'othersUsingOwnEconomicCode'
  | 'noTransactionListSubmitted';

type Article169FieldKey = 'invoicesCount' | 'amount';

type Article169InputsState = Record<
  Article169CategoryKey,
  Record<Article169FieldKey, string>
>;

const ARTICLE169_CATEGORIES: readonly {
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

function buildArticle169Inputs(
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

type VatFieldKey =
  | 'taxBase'
  | 'salesTax'
  | 'purchaseTax'
  | 'penalty2636'
  | 'penalty37';

type VatInputsState = Record<VatFieldKey, string>;

function buildVatInputs(source?: Partial<TaxCase> | null): VatInputsState {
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

function computeVatTotals(inputs: VatInputsState) {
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

type TerminalRowKey = 'a' | 'b' | 'p' | 't' | 's';
type TerminalRowFieldKey =
  | 'systemBase'
  | 'manualBase'
  | 'penalty'
  | 'discount';
type TerminalInputsState = Record<
  TerminalRowKey,
  Record<TerminalRowFieldKey, string>
>;

const TERMINAL_ROWS: readonly {key: TerminalRowKey; label: string}[] = [
  {key: 'a', label: 'بند (الف) ماده ۲۲'},
  {key: 'b', label: 'بند (ب) ماده ۲۲'},
  {key: 'p', label: 'بند (پ) ماده ۲۲'},
  {key: 't', label: 'بند (ت) ماده ۲۲'},
  {key: 's', label: 'بند (ث) ماده ۲۲'},
];

function buildTerminalInputs(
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

function computeTerminalTotals(inputs: TerminalInputsState) {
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

interface AdvancedStageOption {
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

const ADVANCED_STAGE_OPTIONS: readonly AdvancedStageOption[] = [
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

function createRowId(): string {
  return createId('row');
}

function computeDueDate(
  notificationStr: string,
  deadlineDays: number,
): string {
  return addDeadlineDays(notificationStr, deadlineDays) ?? '';
}

function fileMimeFallback(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}

function buildInitialFieldInputs(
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

function createRowDraft(source?: Partial<TaxCase> | null): CaseRowDraft {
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

// Short label for each statutory penalty item with hover hint.
const PenaltyHintLabel: React.FC<{label: string; hint: string}> = ({
  label,
  hint,
}) => (
  <span className="relative inline-flex max-w-full align-top">
    <label
      className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1 truncate cursor-help"
      title={hint}
    >
      {label}
    </label>
    <span
      role="tooltip"
      className="pointer-events-none absolute bottom-full right-0 z-50 mb-0.5 hidden group-hover:block whitespace-nowrap rounded-lg bg-[var(--p-sidebar-bg)] border border-[var(--p-sidebar-border)] px-2 py-1 text-[10px] font-medium text-[var(--p-sidebar-text)] shadow-lg"
    >
      {hint}
    </span>
  </span>
);

export const TaxCaseFormModal: React.FC<TaxCaseFormModalProps> = ({
  businessId,
  businessName,
  businessEntityType: _businessEntityType,
  existingCases = [],
  initialCase,
  draftTemplate,
  initialEditMode = true,
  deleteBlockedReason,
  onClose,
  onSave,
  onDelete,
  onPreviewAttachment,
}) => {
  const [auditReportEditorRowId, setAuditReportEditorRowId] = useState<
    string | null
  >(null);
  const [auditReportEditorDraft, setAuditReportEditorDraft] =
    useState<string>('');
  const [auditReportEditorHadSavedText, setAuditReportEditorHadSavedText] =
    useState<boolean>(false);
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, () => {
    if (auditReportEditorRowId) {
      setAuditReportEditorRowId(null);
      return;
    }
    onClose();
  });
  const todayStr = getTodayJalaliString();
  const previousAssessment =
    initialCase?.previousAssessment ?? draftTemplate?.previousAssessment;

  const isLegacyNonRegistrationDoc = Boolean(
    initialCase &&
      !REGISTRATION_DOCUMENT_TYPES.includes(
        initialCase.documentType as (typeof REGISTRATION_DOCUMENT_TYPES)[number],
      ),
  );

  const [isEditing, setIsEditing] = useState<boolean>(
    initialCase ? initialEditMode : true,
  );
  // New case registration is a 2-step flow: basic fields first, then amounts and the rest.
  const [formStep, setFormStep] = useState<'basic' | 'details'>(
    initialCase ? 'details' : 'basic',
  );
  const [activeSeasonTab, setActiveSeasonTab] = useState<TaxSeason>('بهار');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Section 1 - Row 1: Shared Specifications (سال مالی، نوع مالیات، نوع برگه، نوع ابلاغ)
  const [fiscalYear, setFiscalYear] = useState<number | null>(
    initialCase?.fiscalYear ?? draftTemplate?.fiscalYear ?? null,
  );
  const [taxType, setTaxType] = useState<TaxType | ''>(
    initialCase?.taxType ?? draftTemplate?.taxType ?? '',
  );
  const [documentType, setDocumentType] = useState<TaxDocumentType | ''>(() => {
    if (initialCase?.documentType) return initialCase.documentType;
    if (draftTemplate?.documentType) return draftTemplate.documentType;
    const draftCfg = getTaxTypeFormConfig(draftTemplate?.taxType);
    return draftCfg?.defaultDocumentType ?? '';
  });
  const [notificationType, setNotificationType] = useState<
    NotificationType | ''
  >(initialCase?.notificationType ?? draftTemplate?.notificationType ?? 'واقعی');

  // Separated statutory penalties for مالیات بر عملکرد (Articles 190, 192, 193, 272)
  const initBreakdown =
    initialCase?.penaltyBreakdown ?? draftTemplate?.penaltyBreakdown;
  const [pen190Input, setPen190Input] = useState<string>(
    initBreakdown?.article190Rials !== undefined
      ? String(initBreakdown.article190Rials)
      : '',
  );
  const [pen192Input, setPen192Input] = useState<string>(
    initBreakdown?.article192Rials !== undefined
      ? String(initBreakdown.article192Rials)
      : '',
  );
  const [pen193BalanceInput, setPen193BalanceInput] = useState<string>(
    initBreakdown?.article193BalanceSheetRials !== undefined
      ? String(initBreakdown.article193BalanceSheetRials)
      : '',
  );
  const [pen193BooksKind, setPen193BooksKind] =
    useState<Article193BooksPenaltyKind>(
      initBreakdown?.article193BooksKind ?? 'none',
    );
  const [pen193BooksInput, setPen193BooksInput] = useState<string>(
    initBreakdown?.article193BooksRials !== undefined
      ? String(initBreakdown.article193BooksRials)
      : '',
  );
  const [pen272Input, setPen272Input] = useState<string>(
    initBreakdown?.article272AuditRials !== undefined
      ? String(initBreakdown.article272AuditRials)
      : '',
  );

  // مالیات بر حقوق: جریمه موضوع ماده ۱۹۷ و ماده ۱۹۹
  const legacySalaryPenaltyRials =
    initialCase?.taxType === 'مالیات بر حقوق' &&
    initialCase.article197PenaltyRials === undefined &&
    initialCase.article199PenaltyRials === undefined
      ? (initialCase.taxPenaltiesRials ?? 0)
      : 0;
  const [pen197Input, setPen197Input] = useState<string>(
    initialCase?.article197PenaltyRials !== undefined
      ? String(initialCase.article197PenaltyRials)
      : legacySalaryPenaltyRials > 0
        ? String(legacySalaryPenaltyRials)
        : '',
  );
  const [pen199Input, setPen199Input] = useState<string>(
    initialCase?.article199PenaltyRials !== undefined
      ? String(initialCase.article199PenaltyRials)
      : '',
  );

  // مالیات تکلیفی: ریز مبالغ چهار دسته (تبصره ۹ ماده ۵۳، مواد ۱۰۴، ۱۰۷ و سایر)
  const [withholdingInputs, setWithholdingInputs] = useState(
    (): WithholdingInputsState =>
      buildWithholdingInputs(initialCase ?? draftTemplate),
  );

  // ماده ۱۶۹ مکرر: ریز جرائم هفت‌گانه (تعداد صورتحساب و مبلغ مورد معامله)
  const [article169Inputs, setArticle169Inputs] = useState(
    (): Article169InputsState =>
      buildArticle169Inputs(initialCase ?? draftTemplate),
  );

  // ارزش افزوده: ریز مبالغ هر فصل در row.vatInputs همان سطر نگهداری می‌شود.

  const [isPenaltyBreakdownOpen, setIsPenaltyBreakdownOpen] =
    useState<boolean>(false);

  // Section 1 - Row 2 & Row-level details (1 row for annual / edit; multi-row for seasonal new registration)
  const [rows, setRows] = useState<CaseRowDraft[]>(() => [
    createRowDraft(initialCase ?? draftTemplate),
  ]);
  const [lockedRowIds, setLockedRowIds] = useState<Record<string, boolean>>({});

  // Active config per selected tax type
  const activeConfig = useMemo(() => getTaxTypeFormConfig(taxType), [taxType]);
  const isSeasonalTax = activeConfig?.periodType === 'seasonal';
  const isSalaryTax = taxType === 'مالیات بر حقوق';
  const isWithholdingTax = taxType === 'مالیات تکلیفی';
  const isArticle169Tax = taxType === 'ماده ۱۶۹ مکرر';
  const isVatTax = taxType === 'مالیات بر ارزش افزوده';
  const isTerminalTax = taxType === 'قانون پایانه‌های فروشگاهی';
  const isFourSeasonTax = isVatTax || isTerminalTax;
  const isCompactDetailsTax =
    isSalaryTax ||
    isWithholdingTax ||
    isArticle169Tax ||
    isVatTax ||
    isTerminalTax;
  const article169Totals = useMemo(() => {
    let amounts = 0;
    let penalties = 0;
    let invoicesCount = 0;
    for (const def of ARTICLE169_CATEGORIES) {
      const entry = article169Inputs[def.key];
      invoicesCount += parseGroupedNumber(entry.invoicesCount) ?? 0;
      const amount = parseGroupedNumber(entry.amount) ?? 0;
      amounts += amount;
      penalties += Math.round((amount * def.percent) / 100);
    }
    return {amounts, penalties, invoicesCount};
  }, [article169Inputs]);
  const withholdingTotals = useMemo(() => {
    let payments = 0;
    let tax = 0;
    let penalties = 0;
    for (const key of WITHHOLDING_CATEGORY_KEYS) {
      const cat = withholdingInputs[key];
      payments += parseGroupedNumber(cat.payments) ?? 0;
      tax += parseGroupedNumber(cat.tax) ?? 0;
      penalties += parseGroupedNumber(cat.penalties) ?? 0;
    }
    return {payments, tax, penalties, total: tax + penalties};
  }, [withholdingInputs]);
  const objectionDays =
    activeConfig?.objectionDeadlineDays ?? DEFAULT_OBJECTION_DEADLINE_DAYS;

  const isPerformanceAssessmentDoc = useMemo(() => {
    if (taxType !== 'مالیات بر عملکرد') return false;
    const effectiveType =
      documentType ||
      initialCase?.documentType ||
      activeConfig?.defaultDocumentType;
    return Boolean(effectiveType && isAssessmentDocument(effectiveType));
  }, [taxType, documentType, initialCase?.documentType, activeConfig]);

  const isPerformanceFinalDoc = useMemo(() => {
    if (taxType !== 'مالیات بر عملکرد') return false;
    const effectiveType =
      documentType ||
      initialCase?.documentType ||
      activeConfig?.defaultDocumentType;
    return effectiveType === 'برگ قطعی';
  }, [taxType, documentType, initialCase?.documentType, activeConfig]);

  const [performanceFinalState, setPerformanceFinalState] =
    useState<PerformanceFinalFormState>(() =>
      buildPerformanceFinalFormState(
        initialCase?.finalSheetPerformanceBreakdown,
        initialCase
          ? {
              taxableIncomeRials: initialCase.taxableIncomeRials,
              assessedTaxRials: initialCase.assessedTaxRials,
              taxPenaltiesRials: initialCase.taxPenaltiesRials,
              article105IncentiveRials: initialCase.article105IncentiveRials,
              taxExemptionRials: initialCase.taxExemptionRials,
              paidTaxRials: initialCase.paidTaxRials,
              goodComplianceRewardRials: initialCase.goodComplianceRewardRials,
              taxDebtRials:
                initialCase.taxDebtRials ?? initialCase.amountRials ?? 0,
            }
          : undefined,
        initialCase ?? undefined,
      ),
    );

  const handlePerformanceFinalStateChange = (
    next: PerformanceFinalFormState,
  ) => {
    setPerformanceFinalState(next);
    const calc = computePerformanceFinalForm(next);
    const first = rows[0];
    if (!first) return;
    updateRow(first.rowId, (r) => ({
      ...r,
      fieldInputs: {
        ...r.fieldInputs,
        taxableIncomeRials: String(Math.max(0, calc.netTaxable)),
        assessedTaxRials: String(Math.max(0, calc.taxGross)),
        taxPenaltiesRials: String(Math.max(0, calc.penaltiesTotal)),
        article105IncentiveRials: '0',
        taxExemptionRials: String(Math.max(0, calc.taxDiscount)),
        paidTaxRials:
          parseGroupedNumber(next.taxPaid) === undefined
            ? ''
            : String(Math.max(0, calc.taxPaid)),
        goodComplianceRewardRials: String(Math.max(0, calc.rewardSum)),
      },
    }));
    clearFieldError(rowErrKey(first.rowId, 'taxableIncomeRials'));
    clearFieldError(rowErrKey(first.rowId, 'assessedTaxRials'));
    if (parseGroupedNumber(next.taxPaid) !== undefined) {
      clearFieldError(rowErrKey(first.rowId, 'paidTaxRials'));
    }
  };

  // Tax-type switch confirmation state (only triggered when switching seasonal -> annual drops season/extra rows or drops custom fields)
  const [pendingTaxTypeSwitch, setPendingTaxTypeSwitch] =
    useState<TaxType | null>(null);

  // Field-level errors + save flight state
  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});
  const [saving, setSaving] = useState(false);
  const [pendingSavePayload, setPendingSavePayload] = useState<
    TaxCase[] | null
  >(null);
  const hasCompletedSaveRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Feature 4: "این پرونده قبلاً پیش رفته است" (start from current real-world stage)
  const [isAdvancedStart, setIsAdvancedStart] = useState(false);
  const [advancedStage, setAdvancedStage] =
    useState<WorkflowStageId>('art238_objected');
  const [advancedActionDate, setAdvancedActionDate] = useState('');
  const [advancedDueDate, setAdvancedDueDate] = useState('');
  const [advancedRefNumber, setAdvancedRefNumber] = useState('');
  const [advancedHearingDate, setAdvancedHearingDate] = useState('');
  const [advancedHearingTime, setAdvancedHearingTime] = useState('۱۰:۰۰');
  const [advancedHearingLocation, setAdvancedHearingLocation] = useState('');
  const [advancedExpertName, setAdvancedExpertName] = useState('');
  const [advancedVerdictOutcome, setAdvancedVerdictOutcome] = useState<
    'confirm' | 'adjust'
  >('confirm');
  const [advancedParallelOrigin, setAdvancedParallelOrigin] = useState<
    'supreme_council' | 'divan'
  >('supreme_council');

  const selectedAdvancedMeta = useMemo(
    () =>
      ADVANCED_STAGE_OPTIONS.find((opt) => opt.stage === advancedStage) ??
      ADVANCED_STAGE_OPTIONS[0],
    [advancedStage],
  );

  useEffect(() => {
    if (!pendingSavePayload) return;
    const timer = window.setTimeout(() => {
      if (!hasCompletedSaveRef.current) {
        hasCompletedSaveRef.current = true;
        onSave(
          pendingSavePayload.length === 1
            ? pendingSavePayload[0]
            : pendingSavePayload,
        );
      }
    }, 2050);
    return () => window.clearTimeout(timer);
  }, [pendingSavePayload, onSave]);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = {...prev};
      delete next[key];
      return next;
    });
  };

  const rowErrKey = (rowId: string, field: string) => `${rowId}:${field}`;

  const updateRow = (
    rowId: string,
    updater: (row: CaseRowDraft) => CaseRowDraft,
  ) => {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? updater(r) : r)));
  };

  // Keep the moved financial inputs (penalties, exemptions, rewards, remissions) in one synced total.
  const syncPenaltyTotal = (next: {
    p190?: string;
    p192?: string;
    p193Bal?: string;
    p193Kind?: Article193BooksPenaltyKind;
    p193Books?: string;
    p272?: string;
  }) => {
    const first = rows[0];
    if (!first) return;
    const kind = next.p193Kind ?? pen193BooksKind;
    const total = sumPenaltyBreakdown({
      article190Rials: parseGroupedNumber(next.p190 ?? pen190Input),
      article192Rials: parseGroupedNumber(next.p192 ?? pen192Input),
      article193BalanceSheetRials: parseGroupedNumber(
        next.p193Bal ?? pen193BalanceInput,
      ),
      article193BooksKind: kind,
      article193BooksRials:
        kind === 'none'
          ? 0
          : parseGroupedNumber(next.p193Books ?? pen193BooksInput),
      article272AuditRials: parseGroupedNumber(next.p272 ?? pen272Input),
    });
    updateRow(first.rowId, (r) => ({
      ...r,
      fieldInputs: {...r.fieldInputs, taxPenaltiesRials: String(total)},
    }));
    clearFieldError(rowErrKey(first.rowId, 'taxPenaltiesRials'));
  };

  // Condition to reveal Section 2 (always visible on view/edit so legacy data is never hidden)
  const isSection2Visible = Boolean(
    initialCase ||
      (fiscalYear !== null &&
        activeConfig !== null &&
        (!isSeasonalTax || rows.some((r) => r.season !== ''))),
  );

  const isLegacySimpleDoc = Boolean(
    initialCase &&
      documentType !== '' &&
      !isAssessmentDocument(documentType) &&
      documentType !== 'برگ قطعی',
  );

  // Per-row debt calculations
  const rowDebtMap = useMemo(() => {
    const map: Record<string, DebtCalculationResult> = {};
    for (const row of rows) {
      if (!activeConfig) {
        map[row.rowId] = {
          grossLiability: 0,
          totalDeductions: 0,
          rawDebt: 0,
          finalDebt: 0,
          deductionsExceedDebt: false,
        };
      } else {
        const numericValues: Partial<Record<FinancialFieldKey, number>> = {};
        for (const f of activeConfig.fields) {
          const parsed = parseGroupedNumber(row.fieldInputs[f.key]);
          numericValues[f.key] = parsed ?? f.defaultValue;
        }
        map[row.rowId] = activeConfig.calculateDebt(numericValues);
      }
    }
    return map;
  }, [rows, activeConfig]);

  // Live duplicate document number check per row (against existingCases + sibling rows; non-blocking)
  const getRowDuplicateDocWarning = (row: CaseRowDraft): boolean => {
    const clean = toEnglishDigits(row.documentNumber).trim();
    if (!clean) return false;
    const existsInSaved = existingCases.some(
      (c) =>
        c.id !== initialCase?.id &&
        c.businessId === businessId &&
        toEnglishDigits(c.documentNumber).trim() === clean,
    );
    if (existsInSaved) return true;
    return rows.some(
      (other) =>
        other.rowId !== row.rowId &&
        toEnglishDigits(other.documentNumber).trim() === clean,
    );
  };

  // Uniqueness & Supplementary lookup per row
  const getRowPrimaryCases = (row: CaseRowDraft): TaxCase[] => {
    if (fiscalYear === null || !taxType) return [];
    if (isSeasonalTax && !row.season) return [];
    return findMatchingPrimaryCases(existingCases, {
      businessId,
      fiscalYear,
      taxType: taxType as TaxType,
      season: isSeasonalTax ? (row.season as TaxSeason) : undefined,
      isSeasonal: isSeasonalTax,
      excludeCaseIds: [initialCase?.id, initialCase?.parentCaseId],
    });
  };

  const getRowUniquenessState = (
    row: CaseRowDraft,
  ):
    | {kind: 'duplicate_primary'; primaryCase: TaxCase}
    | {kind: 'missing_primary'}
    | {kind: 'linked_primary'; primaryCase: TaxCase}
    | null => {
    if (fiscalYear === null || !taxType) return null;
    if (isSeasonalTax && !row.season) return null;
    // Allow editing legacy child sheets without false blocking
    if (initialCase?.parentCaseId) return null;

    const matchingPrimaries = getRowPrimaryCases(row);
    const hasSiblingPrimary = rows.some(
      (other) =>
        other.rowId !== row.rowId &&
        !other.isSupplementary &&
        (!isSeasonalTax || other.season === row.season),
    );

    if (!row.isSupplementary) {
      if (matchingPrimaries.length > 0) {
        return {kind: 'duplicate_primary', primaryCase: matchingPrimaries[0]};
      }
      return null;
    }

    if (matchingPrimaries.length > 0) {
      return {kind: 'linked_primary', primaryCase: matchingPrimaries[0]};
    }
    if (hasSiblingPrimary) {
      return null;
    }
    return {kind: 'missing_primary'};
  };

  // Live date relationship check helper
  const validateNotificationDateValue = (
    notifVal: string,
    issueVal: string,
  ): string | undefined => {
    if (!notifVal) return 'انتخاب تاریخ ابلاغ الزامی است.';
    const parsedNotif = parseJalaliString(notifVal);
    if (!parsedNotif) return 'فرمت تاریخ ابلاغ معتبر نیست.';
    const cmpToday = compareJalaliDates(notifVal, todayStr);
    if (cmpToday !== null && cmpToday > 0) {
      return 'تاریخ ابلاغ نمی‌تواند بعد از تاریخ امروز باشد.';
    }
    if (issueVal && parseJalaliString(issueVal)) {
      const cmpIssue = compareJalaliDates(notifVal, issueVal);
      if (cmpIssue !== null && cmpIssue < 0) {
        return 'تاریخ ابلاغ نمی‌تواند قبل از تاریخ صدور باشد.';
      }
    }
    return undefined;
  };

  // Tax-type switching logic: preserve common fields; auto-update documentType from config
  const applyTaxTypeSwitch = (nextType: TaxType | '') => {
    const nextConfig = getTaxTypeFormConfig(nextType);
    if (nextConfig) {
      setRows((prev) => {
        let baseRows: CaseRowDraft[];
        if (
          !initialCase &&
          (nextType === 'مالیات بر ارزش افزوده' ||
            nextType === 'قانون پایانه‌های فروشگاهی')
        ) {
          const existingBySeason = new Map<TaxSeason, CaseRowDraft>();
          for (const r of prev) {
            if (r.season && !existingBySeason.has(r.season)) {
              existingBySeason.set(r.season, r);
            }
          }
          const seedRow =
            prev.length === 1 && !prev[0].season ? prev[0] : null;
          baseRows = TAX_SEASONS.map((season) => {
            const existing = existingBySeason.get(season);
            if (existing) return existing;
            const seed = seedRow ?? createRowDraft();
            return {...seed, rowId: createRowId(), season};
          });
        } else {
          baseRows =
            nextConfig.periodType === 'annual' ? [prev[0]] : [...prev];
        }
        baseRows = baseRows.map((r) => {
          const nextFieldInputs = {...r.fieldInputs};
          if (activeConfig) {
            const nextKeys = new Set(nextConfig.fields.map((f) => f.key));
            for (const f of activeConfig.fields) {
              if (!nextKeys.has(f.key)) {
                nextFieldInputs[f.key] = '';
              }
            }
          }
          return {
            ...r,
            season: nextConfig.periodType === 'annual' ? '' : r.season,
            fieldInputs: nextFieldInputs,
          };
        });
        return baseRows;
      });

      if (!isLegacyNonRegistrationDoc) {
        setDocumentType(nextConfig.defaultDocumentType);
      }
    } else if (!isLegacyNonRegistrationDoc) {
      setDocumentType('');
    }

    setTaxType(nextType);
    clearFieldError('taxType');
    setFieldErrors((prev) => {
      const cleaned: FieldErrorMap = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.endsWith(':season')) cleaned[k] = v;
      }
      return cleaned;
    });
    setPendingTaxTypeSwitch(null);
  };

  const handleTaxTypeSelect = (rawVal: string) => {
    const nextType = rawVal as TaxType | '';
    if (!nextType) {
      applyTaxTypeSwitch('');
      return;
    }
    const nextConfig = getTaxTypeFormConfig(nextType);
    const willDropSeason = Boolean(
      activeConfig?.periodType === 'seasonal' &&
        nextConfig?.periodType === 'annual' &&
        (rows.some((r) => r.season !== '') || rows.length > 1),
    );
    const willDropCustomFields = Boolean(
      activeConfig &&
        nextConfig &&
        activeConfig.fields.some((f) => {
          const existsInNext = nextConfig.fields.some((nf) => nf.key === f.key);
          if (existsInNext) return false;
          return rows.some((r) => {
            const val = r.fieldInputs[f.key];
            return val !== '' && val !== String(f.defaultValue);
          });
        }),
    );

    if (willDropSeason || willDropCustomFields) {
      setPendingTaxTypeSwitch(nextType);
      return;
    }

    applyTaxTypeSwitch(nextType);
  };

  const handleAddSeasonalRow = () => {
    if (!isEditing || initialCase || !isSeasonalTax) return;
    if (rows.length >= TAX_SEASONS.length * 2) return;
    setRows((prev) => [...prev, createRowDraft()]);
  };

  const handleToggleRowEdit = (rowId: string) => {
    if (initialCase && !isEditing) {
      setIsEditing(true);
      setLockedRowIds((prev) => ({...prev, [rowId]: false}));
      return;
    }
    if (!isEditing) return;
    setLockedRowIds((prev) => ({...prev, [rowId]: !prev[rowId]}));
  };

  const handleDeleteOrResetSeasonalRow = (rowId: string) => {
    if (initialCase) {
      if (!deleteBlockedReason && onDelete) {
        setConfirmDelete(true);
      }
      return;
    }
    if (!isEditing) return;
    if (rows.length <= 1) {
      setRows([createRowDraft()]);
      setLockedRowIds({});
      setFieldErrors((prev) => {
        const cleaned: FieldErrorMap = {};
        for (const [k, v] of Object.entries(prev)) {
          if (!k.startsWith(`${rowId}:`)) cleaned[k] = v;
        }
        return cleaned;
      });
      return;
    }
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
    setLockedRowIds((prev) => {
      const next = {...prev};
      delete next[rowId];
      return next;
    });
    setFieldErrors((prev) => {
      const cleaned: FieldErrorMap = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(`${rowId}:`)) cleaned[k] = v;
      }
      return cleaned;
    });
  };

  const handleRowFileChange = (
    rowId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (!isEditing) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateAttachmentFile(file);
    if (err) {
      setFieldErrors((prev) => ({
        ...prev,
        [rowErrKey(rowId, 'attachment')]: err,
      }));
      e.target.value = '';
      return;
    }
    clearFieldError(rowErrKey(rowId, 'attachment'));
    updateRow(rowId, (r) => ({...r, selectedFile: file}));
  };

  const handleRowAuditReportFilesChange = (
    rowId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (!isEditing) return;
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    const validFiles: File[] = [];
    let firstError: string | null = null;
    for (const file of files) {
      const err = validateAttachmentFile(file);
      if (err) {
        if (!firstError) firstError = `${file.name}: ${err}`;
      } else {
        validFiles.push(file);
      }
    }
    if (firstError) {
      setFieldErrors((prev) => ({
        ...prev,
        [rowErrKey(rowId, 'auditReport')]: firstError,
      }));
    } else {
      clearFieldError(rowErrKey(rowId, 'auditReport'));
    }
    if (validFiles.length > 0) {
      updateRow(rowId, (r) => ({
        ...r,
        selectedAuditReportFiles: [...r.selectedAuditReportFiles, ...validFiles],
      }));
    }
  };

  const handleRemoveAuditReportExisting = (
    rowId: string,
    attachmentId: string,
  ) => {
    if (!isEditing) return;
    updateRow(rowId, (r) => ({
      ...r,
      existingAuditReportAttachments: r.existingAuditReportAttachments.filter(
        (att) => att.id !== attachmentId,
      ),
    }));
  };

  const handleRemoveAuditReportNew = (rowId: string, index: number) => {
    if (!isEditing) return;
    updateRow(rowId, (r) => ({
      ...r,
      selectedAuditReportFiles: r.selectedAuditReportFiles.filter(
        (_, i) => i !== index,
      ),
    }));
  };

  const openAuditReportEditor = (row: CaseRowDraft) => {
    setAuditReportEditorRowId(row.rowId);
    setAuditReportEditorDraft(row.auditReportText);
    setAuditReportEditorHadSavedText(row.auditReportText.trim().length > 0);
  };

  const saveAuditReportEditor = () => {
    if (!auditReportEditorRowId) return;
    const nextText = auditReportEditorDraft;
    updateRow(auditReportEditorRowId, (r) => ({
      ...r,
      auditReportText: nextText,
    }));
    setAuditReportEditorRowId(null);
  };

  const cancelAuditReportEditor = () => {
    setAuditReportEditorRowId(null);
  };

  const validateBasicStep = (): FieldErrorMap => {
    const errors: FieldErrorMap = {};
    if (
      fiscalYear === null ||
      fiscalYear < JALALI_YEAR_MIN ||
      fiscalYear > JALALI_YEAR_MAX
    ) {
      errors.fiscalYear = 'انتخاب سال مالی معتبر الزامی است.';
    }
    if (!taxType || !activeConfig) {
      errors.taxType = 'انتخاب نوع مالیات الزامی است.';
    }
    if (isFourSeasonTax) {
      // شماره برگه، تاریخ‌ها و نوع ابلاغ برای ارزش افزوده و پایانه فروشگاهی در مرحله ۲ وارد می‌شوند.
      return errors;
    }
    if (!notificationType) {
      errors.notificationType =
        'انتخاب نوع ابلاغ (واقعی یا قانونی) الزامی است.';
    }
    const row = rows[0];
    if (row) {
      if (!toEnglishDigits(row.documentNumber).trim()) {
        errors[rowErrKey(row.rowId, 'documentNumber')] =
          'وارد کردن شماره برگه الزامی است.';
      }
      if (!row.issueDate) {
        errors[rowErrKey(row.rowId, 'issueDate')] =
          'انتخاب تاریخ صدور الزامی است.';
      } else if (!parseJalaliString(row.issueDate)) {
        errors[rowErrKey(row.rowId, 'issueDate')] = 'تاریخ صدور معتبر نیست.';
      }
      const notifErr = validateNotificationDateValue(
        row.notificationDate,
        row.issueDate,
      );
      if (notifErr) {
        errors[rowErrKey(row.rowId, 'notificationDate')] = notifErr;
      }
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditing || saving || pendingSavePayload) return;

    // Step 1 of new-case registration: validate basic fields, then reveal step 2.
    if (!initialCase && formStep === 'basic') {
      const basicErrors = validateBasicStep();
      if (Object.keys(basicErrors).length > 0) {
        setFieldErrors(basicErrors);
        requestAnimationFrame(() => {
          const firstErr = formRef.current?.querySelector(
            '[data-field-error="true"]',
          );
          firstErr?.scrollIntoView({behavior: 'smooth', block: 'center'});
        });
        return;
      }
      setFieldErrors({});
      setFormStep('details');
      requestAnimationFrame(() => {
        formRef.current?.scrollTo({top: 0});
      });
      return;
    }

    const errors: FieldErrorMap = {};

    // Section 1 Row 1 common validations
    if (
      fiscalYear === null ||
      fiscalYear < JALALI_YEAR_MIN ||
      fiscalYear > JALALI_YEAR_MAX
    ) {
      errors.fiscalYear = 'انتخاب سال مالی معتبر الزامی است.';
    }
    if (!taxType || !activeConfig) {
      errors.taxType = 'انتخاب نوع مالیات الزامی است.';
    }
    if (!notificationType) {
      errors.notificationType =
        'انتخاب نوع ابلاغ (واقعی یا قانونی) الزامی است.';
    }

    const effectiveDocType: TaxDocumentType = isLegacyNonRegistrationDoc
      ? (initialCase!.documentType as TaxDocumentType)
      : ((documentType ||
          activeConfig?.defaultDocumentType ||
          REGISTRATION_DOCUMENT_TYPES[0]) as TaxDocumentType);

    // Per-row validations (Row 2 specs + Uniqueness/Supplementary + Row financials)
    const seenKeys = new Set<string>();
    const rowFinancialMaps: Record<
      string,
      Partial<Record<FinancialFieldKey, number>>
    > = {};

    const issuedRowsCount = rows.filter(
      (r) => !(isFourSeasonTax && !initialCase && r.notIssued),
    ).length;
    if (isFourSeasonTax && !initialCase && issuedRowsCount === 0) {
      errors.form =
        'حداقل یک فصل باید صادر شده باشد تا پرونده ثبت شود.';
    }

    for (const row of rows) {
      if (isFourSeasonTax && !initialCase && row.notIssued) {
        continue;
      }
      if (activeConfig?.periodType === 'seasonal') {
        if (!row.season) {
          errors[rowErrKey(row.rowId, 'season')] =
            'انتخاب فصل برای این سطر الزامی است.';
        } else {
          const batchKey = `${row.season}:${row.isSupplementary ? 'supp' : 'prim'}`;
          if (!row.isSupplementary && seenKeys.has(batchKey)) {
            errors[rowErrKey(row.rowId, 'season')] =
              'ثبت دو برگهٔ اصلی هم‌زمان برای یک فصل مجاز نیست.';
          } else {
            seenKeys.add(batchKey);
          }
        }
      }

      // Fiscal-year uniqueness & supplementary validation
      if (
        fiscalYear !== null &&
        taxType &&
        (!isSeasonalTax || row.season !== '') &&
        !initialCase?.parentCaseId
      ) {
        const uniq = getRowUniquenessState(row);
        if (uniq?.kind === 'duplicate_primary') {
          errors[rowErrKey(row.rowId, 'uniqueness')] =
            `برای سال مالی ${toPersianDigits(fiscalYear)} و «${formatTaxTypeLabel(taxType as TaxType, isSeasonalTax ? (row.season as TaxSeason) : undefined)}» قبلاً برگهٔ اصلی ثبت شده است؛ در صورت صدور برگه جدید، گزینه «برگ متمم» را فعال کنید.`;
        } else if (uniq?.kind === 'missing_primary') {
          errors[rowErrKey(row.rowId, 'uniqueness')] =
            `برای ثبت برگ متمم، ابتدا باید برگهٔ اصلی همان سال مالی${isSeasonalTax ? ' و فصل' : ''} ثبت شده باشد.`;
        }
      }

      if (!toEnglishDigits(row.documentNumber).trim()) {
        errors[rowErrKey(row.rowId, 'documentNumber')] =
          'وارد کردن شماره برگه الزامی است.';
      }

      const parsedIssue = parseJalaliString(row.issueDate);
      if (!row.issueDate) {
        errors[rowErrKey(row.rowId, 'issueDate')] =
          'انتخاب تاریخ صدور الزامی است.';
      } else if (!parsedIssue) {
        errors[rowErrKey(row.rowId, 'issueDate')] = 'تاریخ صدور معتبر نیست.';
      }

      const notifErr = validateNotificationDateValue(
        row.notificationDate,
        row.issueDate,
      );
      if (notifErr) {
        errors[rowErrKey(row.rowId, 'notificationDate')] = notifErr;
      }

      // Financial field validations
      const parsedFinancialValues: Partial<Record<FinancialFieldKey, number>> =
        {};
      if (activeConfig && (initialCase || fiscalYear !== null)) {
        if (isLegacySimpleDoc) {
          if (effectiveDocType !== 'دعوت‌نامه ارائه مدارک') {
            const val = parseGroupedNumber(row.legacyAmountInput);
            if (val === undefined) {
              errors[rowErrKey(row.rowId, 'legacyAmount')] =
                'وارد کردن مبلغ برگه الزامی است.';
            }
          }
        } else if (!isSeasonalTax || row.season !== '' || initialCase) {
          const hideMovedFields = activeConfig.periodType !== 'seasonal';
          if (isTerminalTax) {
            const rowTerminal = computeTerminalTotals(row.terminalInputs);
            parsedFinancialValues.taxableIncomeRials = rowTerminal.totalBases;
            parsedFinancialValues.article105IncentiveRials = 0;
            parsedFinancialValues.assessedTaxRials = 0;
            parsedFinancialValues.taxPenaltiesRials = rowTerminal.totalPayable;
            parsedFinancialValues.taxExemptionRials = 0;
            parsedFinancialValues.paidTaxRials = 0;
            parsedFinancialValues.goodComplianceRewardRials = 0;
          } else if (isVatTax) {
            const rowVat = computeVatTotals(row.vatInputs);
            const parsedPurchaseTax = parseGroupedNumber(
              row.vatInputs.purchaseTax,
            );
            if (parsedPurchaseTax === undefined) {
              errors[rowErrKey(row.rowId, 'paidTaxRials')] =
                'وارد کردن «جمع مالیات و عوارض پرداختی قابل کسر خرید» الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).';
            }
            parsedFinancialValues.taxableIncomeRials = rowVat.taxBase;
            parsedFinancialValues.article105IncentiveRials = 0;
            parsedFinancialValues.assessedTaxRials = rowVat.salesTax;
            parsedFinancialValues.taxPenaltiesRials = rowVat.totalPenalties;
            parsedFinancialValues.taxExemptionRials = 0;
            parsedFinancialValues.paidTaxRials = parsedPurchaseTax ?? 0;
            parsedFinancialValues.goodComplianceRewardRials = 0;
          } else if (isArticle169Tax) {
            parsedFinancialValues.taxableIncomeRials = article169Totals.amounts;
            parsedFinancialValues.article105IncentiveRials = 0;
            parsedFinancialValues.assessedTaxRials = 0;
            parsedFinancialValues.taxPenaltiesRials = article169Totals.penalties;
            parsedFinancialValues.taxExemptionRials = 0;
            parsedFinancialValues.paidTaxRials = 0;
            parsedFinancialValues.goodComplianceRewardRials = 0;
          } else if (isWithholdingTax) {
            const parsedWithholdingPaid = parseGroupedNumber(
              row.fieldInputs.paidTaxRials,
            );
            if (parsedWithholdingPaid === undefined) {
              errors[rowErrKey(row.rowId, 'paidTaxRials')] =
                'وارد کردن «مالیات پرداختی» الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).';
            }
            parsedFinancialValues.taxableIncomeRials = withholdingTotals.payments;
            parsedFinancialValues.article105IncentiveRials = 0;
            parsedFinancialValues.assessedTaxRials = withholdingTotals.tax;
            parsedFinancialValues.taxPenaltiesRials = withholdingTotals.penalties;
            parsedFinancialValues.taxExemptionRials = 0;
            parsedFinancialValues.paidTaxRials = parsedWithholdingPaid ?? 0;
            parsedFinancialValues.goodComplianceRewardRials = 0;
          } else {
          for (const f of activeConfig.fields) {
            const raw = row.fieldInputs[f.key];
            const parsed = parseGroupedNumber(raw);
            if (
              isSalaryTax &&
              (f.key === 'article105IncentiveRials' ||
                f.key === 'taxExemptionRials' ||
                f.key === 'goodComplianceRewardRials')
            ) {
              // این موارد در فرم مالیات بر حقوق وجود ندارند.
              parsedFinancialValues[f.key] = 0;
            } else if (hideMovedFields && QUICK_FORM_FIELD_KEYS.has(f.key)) {
              // Inputs live in the optional penalties/debt panel; never block submit.
              parsedFinancialValues[f.key] = parsed ?? f.defaultValue;
            } else if (f.required && parsed === undefined) {
              const requiredLabel =
                isSalaryTax && f.key === 'taxableIncomeRials'
                  ? 'ماخذ محاسبه مالیات'
                  : f.label;
              errors[rowErrKey(row.rowId, f.key)] =
                `وارد کردن «${requiredLabel}» الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).`;
            } else {
              parsedFinancialValues[f.key] = parsed ?? f.defaultValue;
            }
          }
          }
        }
      }
      rowFinancialMaps[row.rowId] = parsedFinancialValues;
    }

    // Advanced start validation (Feature 4)
    if (!initialCase && isAdvancedStart) {
      if (!parseJalaliString(advancedActionDate)) {
        errors.advancedActionDate =
          'لطفاً تاریخ ثبت / ابلاغ مرحلهٔ فعلی پرونده را انتخاب کنید.';
      }
      if (!parseJalaliString(advancedDueDate)) {
        errors.advancedDueDate =
          'لطفاً تاریخ مهلت / سررسید فعلی پرونده را مشخص کنید.';
      }
      if (
        selectedAdvancedMeta.needsRef &&
        !toEnglishDigits(advancedRefNumber).trim()
      ) {
        errors.advancedRefNumber = `وارد کردن ${selectedAdvancedMeta.refLabel || 'شماره ابلاغ / رای'} الزامی است.`;
      }
      if (selectedAdvancedMeta.needsInviteFields) {
        if (!parseJalaliString(advancedHearingDate)) {
          errors.advancedHearingDate = 'انتخاب تاریخ رسیدگی جلسه الزامی است.';
        }
        if (!toEnglishDigits(advancedHearingTime).trim()) {
          errors.advancedHearingTime = 'وارد کردن ساعت رسیدگی الزامی است.';
        }
      }
      if (
        selectedAdvancedMeta.needsExpertFields &&
        !advancedExpertName.trim()
      ) {
        errors.advancedExpertName = 'وارد کردن نام کارشناس الزامی است.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstErrRowId = Object.keys(errors)
        .find((k) => k.includes(':'))
        ?.split(':')[0];
      const errRow = firstErrRowId
        ? rows.find((r) => r.rowId === firstErrRowId)
        : undefined;
      if (errRow?.season) setActiveSeasonTab(errRow.season);
      requestAnimationFrame(() => {
        const firstErr = formRef.current?.querySelector(
          '[data-field-error="true"]',
        );
        firstErr?.scrollIntoView({behavior: 'smooth', block: 'center'});
      });
      return;
    }

    setFieldErrors({});
    setSaving(true);

    try {
      const nowIso = new Date().toISOString();
      const builtCases: TaxCase[] = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (isFourSeasonTax && !initialCase && row.notIssued) {
          continue;
        }
        let attachmentMeta = row.existingAttachment;
        if (row.selectedFile) {
          const attachmentId = createId('att');
          await saveAttachmentBlob(attachmentId, row.selectedFile);
          attachmentMeta = {
            id: attachmentId,
            fileName: row.selectedFile.name,
            mimeType: fileMimeFallback(row.selectedFile),
            size: row.selectedFile.size,
            uploadedAt: new Date().toISOString(),
          };
        }

        const savedAuditReportAttachments: AttachmentMeta[] = [
          ...row.existingAuditReportAttachments,
        ];
        for (const reportFile of row.selectedAuditReportFiles) {
          const attachmentId = createId('att');
          await saveAttachmentBlob(attachmentId, reportFile);
          savedAuditReportAttachments.push({
            id: attachmentId,
            fileName: reportFile.name,
            mimeType: fileMimeFallback(reportFile),
            size: reportFile.size,
            uploadedAt: new Date().toISOString(),
          });
        }

        const computedDue =
          computeDueDate(row.notificationDate, objectionDays) ||
          initialCase?.dueDate ||
          '';

        const defaultStatus =
          effectiveDocType === 'برگ مطالبه'
            ? 'برگ مطالبه اولیه'
            : effectiveDocType === 'برگ تشخیص'
              ? 'برگ تشخیص اولیه'
              : effectiveDocType === 'برگ قطعی'
                ? 'برگ قطعی صادره'
                : 'ثبت‌شده';

        const parsedFinancialValues = rowFinancialMaps[row.rowId] ?? {};
        const finalDebt = isLegacySimpleDoc
          ? (parseGroupedNumber(row.legacyAmountInput) ?? 0)
          : activeConfig!.calculateDebt(parsedFinancialValues).finalDebt;

        const matchingPrimaryForRow = row.isSupplementary
          ? (getRowPrimaryCases(row)[0] ??
            builtCases.find(
              (b) => !b.isSupplementary && (!isSeasonalTax || b.season === row.season),
            ))
          : undefined;

        // Compute workflow stage/status/meta (Feature 4: advanced-start override)
        let resolvedWorkflowStatus: TaxCaseWorkflowStatus | undefined =
          initialCase?.workflowStatus ??
          draftTemplate?.workflowStatus ??
          defaultStatus;
        let resolvedWorkflowStage: WorkflowStageId | undefined =
          initialCase?.workflowStage ??
          draftTemplate?.workflowStage ??
          (isAssessmentDocument(effectiveDocType)
            ? 'initial_assessment'
            : effectiveDocType === 'برگ قطعی'
              ? 'finalized'
              : undefined);
        let resolvedParallelOrigin =
          initialCase?.parallelOrigin ?? draftTemplate?.parallelOrigin;
        const resolvedArt238Date =
          initialCase?.article238ObjectionDate ??
          draftTemplate?.article238ObjectionDate;
        const resolvedBoardObjDate =
          initialCase?.boardObjectionDate ?? draftTemplate?.boardObjectionDate;
        const resolvedBoardInviteNum =
          initialCase?.boardInviteNumber ?? draftTemplate?.boardInviteNumber;
        const resolvedBoardInviteDate =
          initialCase?.boardInviteNotificationDate ??
          draftTemplate?.boardInviteNotificationDate;
        const resolvedHearingDate =
          initialCase?.boardHearingDate ?? draftTemplate?.boardHearingDate;
        const resolvedHearingTime =
          initialCase?.boardHearingTime ?? draftTemplate?.boardHearingTime;
        const resolvedHearingLocation =
          initialCase?.boardHearingLocation ??
          draftTemplate?.boardHearingLocation;
        const resolvedExpertNum =
          initialCase?.expertOrderNumber ?? draftTemplate?.expertOrderNumber;
        const resolvedExpertDate =
          initialCase?.expertOrderDate ?? draftTemplate?.expertOrderDate;
        const resolvedExpertName =
          initialCase?.expertName ?? draftTemplate?.expertName;
        const resolvedVerdictNum =
          initialCase?.boardVerdictNumber ?? draftTemplate?.boardVerdictNumber;
        const resolvedVerdictDate =
          initialCase?.boardVerdictDate ?? draftTemplate?.boardVerdictDate;
        let resolvedEvents: WorkflowEvent[] | undefined =
          initialCase?.workflowEvents ?? draftTemplate?.workflowEvents;

        let resolvedInitialEventsEngine: TaxCaseEvent[] | undefined =
          initialCase?.events;

        if (!initialCase && isAdvancedStart) {
          const cleanRef = toEnglishDigits(advancedRefNumber).trim();
          const baseTs = Date.now();
          const makeEvtId = (suffix: string) => `evt_adv_${baseTs}_${i}_${suffix}`;
          const advNote =
            'ثبت‌شده هنگام ایجاد پرونده با گزینه «این پرونده قبلاً پیش رفته است» (قابل ویرایش و تکمیل ارقام در خط زمانی)';
          const builtEvents: TaxCaseEvent[] = [];

          const pushObj238 = () => {
            builtEvents.push({
              id: makeEvtId('238'),
              type: 'objection_238',
              eventDate: advancedActionDate,
              description: advNote,
              createdAt: nowIso,
            });
          };
          const pushDisagree238 = () => {
            builtEvents.push({
              id: makeEvtId('238res'),
              type: 'art238_result',
              eventDate: advancedActionDate,
              art238Outcome: 'disagreement',
              description: 'عدم توافق ماده ۲۳۸ و ارجاع به هیأت بدوی',
              createdAt: nowIso,
            });
          };
          const pushPrimaryVerdict = (outcome: 'confirm_as_is' | 'adjust', ref?: string) => {
            builtEvents.push({
              id: makeEvtId('pv'),
              type: 'board_verdict',
              boardLevel: 'primary',
              eventDate: advancedActionDate,
              notificationDate: advancedActionDate,
              documentNumber: ref || undefined,
              verdictOutcome: outcome,
              description: advNote,
              createdAt: nowIso,
            });
          };
          const pushFinalSheet = (ref?: string) => {
            builtEvents.push({
              id: makeEvtId('fs'),
              type: 'final_sheet_issued',
              eventDate: advancedActionDate,
              issueDate: advancedActionDate,
              notificationDate: advancedActionDate,
              documentNumber: ref || undefined,
              description: advNote,
              createdAt: nowIso,
            });
          };

          switch (selectedAdvancedMeta.stage) {
            case 'art238_objected':
              pushObj238();
              break;
            case 'art238_expert_order':
              pushObj238();
              builtEvents.push({
                id: makeEvtId('238exp'),
                type: 'art238_expert_order',
                eventDate: advancedActionDate,
                expertOrderDate: advancedActionDate,
                documentNumber: cleanRef || undefined,
                expertName: advancedExpertName.trim() || undefined,
                description: advNote,
                createdAt: nowIso,
              });
              break;
            case 'board_primary_objected':
              pushObj238();
              pushDisagree238();
              break;
            case 'board_primary_invited':
              pushObj238();
              pushDisagree238();
              builtEvents.push({
                id: makeEvtId('pinv'),
                type: 'board_invite',
                boardLevel: 'primary',
                eventDate: advancedActionDate,
                notificationDate: advancedActionDate,
                documentNumber: cleanRef || undefined,
                hearingDate: advancedHearingDate || undefined,
                hearingTime: toEnglishDigits(advancedHearingTime).trim() || undefined,
                hearingLocation: advancedHearingLocation.trim() || undefined,
                description: advNote,
                createdAt: nowIso,
              });
              break;
            case 'board_primary_expert_order':
              pushObj238();
              pushDisagree238();
              builtEvents.push({
                id: makeEvtId('pexp'),
                type: 'board_expert_order',
                boardLevel: 'primary',
                eventDate: advancedActionDate,
                expertOrderDate: advancedActionDate,
                documentNumber: cleanRef || undefined,
                expertName: advancedExpertName.trim() || undefined,
                description: advNote,
                createdAt: nowIso,
              });
              break;
            case 'board_primary_verdict':
              pushObj238();
              pushDisagree238();
              pushPrimaryVerdict(
                advancedVerdictOutcome === 'adjust' ? 'adjust' : 'confirm_as_is',
                cleanRef,
              );
              break;
            case 'board_appeal_objected':
              pushObj238();
              pushDisagree238();
              pushPrimaryVerdict('confirm_as_is');
              builtEvents.push({
                id: makeEvtId('app'),
                type: 'board_primary_post_verdict',
                eventDate: advancedActionDate,
                primaryPostVerdictChoice: 'objection',
                description: advNote,
                createdAt: nowIso,
              });
              break;
            case 'board_appeal_invited':
              pushObj238();
              pushDisagree238();
              pushPrimaryVerdict('confirm_as_is');
              builtEvents.push({
                id: makeEvtId('app'),
                type: 'board_primary_post_verdict',
                eventDate: advancedActionDate,
                primaryPostVerdictChoice: 'objection',
                createdAt: nowIso,
              });
              builtEvents.push({
                id: makeEvtId('ainv'),
                type: 'board_invite',
                boardLevel: 'appeal',
                eventDate: advancedActionDate,
                notificationDate: advancedActionDate,
                documentNumber: cleanRef || undefined,
                hearingDate: advancedHearingDate || undefined,
                hearingTime: toEnglishDigits(advancedHearingTime).trim() || undefined,
                hearingLocation: advancedHearingLocation.trim() || undefined,
                description: advNote,
                createdAt: nowIso,
              });
              break;
            case 'finalized':
              pushFinalSheet(cleanRef);
              break;
            case 'supreme_council_objected':
              pushFinalSheet();
              builtEvents.push({
                id: makeEvtId('sup'),
                type: 'supreme_complaint',
                eventDate: advancedActionDate,
                description: advNote,
                createdAt: nowIso,
              });
              break;
            case 'board_parallel_objected':
              pushFinalSheet();
              if (advancedParallelOrigin === 'divan') {
                builtEvents.push({
                  id: makeEvtId('div'),
                  type: 'divan_complaint',
                  eventDate: advancedActionDate,
                  createdAt: nowIso,
                });
                builtEvents.push({
                  id: makeEvtId('divv'),
                  type: 'divan_verdict',
                  eventDate: advancedActionDate,
                  notificationDate: advancedActionDate,
                  divanOutcome: 'remand',
                  description: advNote,
                  createdAt: nowIso,
                });
              } else {
                builtEvents.push({
                  id: makeEvtId('sup'),
                  type: 'supreme_complaint',
                  eventDate: advancedActionDate,
                  createdAt: nowIso,
                });
                builtEvents.push({
                  id: makeEvtId('supv'),
                  type: 'supreme_verdict',
                  eventDate: advancedActionDate,
                  notificationDate: advancedActionDate,
                  supremeOutcome: 'remand',
                  description: advNote,
                  createdAt: nowIso,
                });
              }
              break;
            case 'divan_objected':
              pushFinalSheet();
              builtEvents.push({
                id: makeEvtId('div'),
                type: 'divan_complaint',
                eventDate: advancedActionDate,
                description: advNote,
                createdAt: nowIso,
              });
              break;
            case 'art251_objected':
              pushFinalSheet();
              builtEvents.push({
                id: makeEvtId('251'),
                type: 'art251_objection',
                eventDate: advancedActionDate,
                description: advNote,
                createdAt: nowIso,
              });
              break;
            default:
              break;
          }

          resolvedInitialEventsEngine = builtEvents;
          // Keep legacy workflow fields undefined so resolveCaseEngine() stays on 'events'
          resolvedWorkflowStage = undefined;
          resolvedWorkflowStatus = undefined;
          resolvedParallelOrigin = undefined;
          resolvedEvents = undefined;
        }

        builtCases.push({
          id:
            initialCase?.id ??
            createId('case'),
          businessId,
          fiscalYear: fiscalYear!,
          taxType: taxType as TaxType,
          season:
            activeConfig!.periodType === 'seasonal'
              ? (row.season as TaxSeason)
              : undefined,
          documentType: effectiveDocType,
          isSupplementary: row.isSupplementary || undefined,
          supplementaryOfCaseId: row.isSupplementary
            ? (matchingPrimaryForRow?.id ?? initialCase?.supplementaryOfCaseId)
            : undefined,
          documentNumber: toEnglishDigits(row.documentNumber).trim(),
          issueDate: row.issueDate,
          notificationDate: row.notificationDate,
          notificationType: notificationType as NotificationType,
          dueDate: computedDue,
          amountRials: finalDebt,
          taxableIncomeRials: isLegacySimpleDoc
            ? initialCase?.taxableIncomeRials
            : parsedFinancialValues.taxableIncomeRials,
          article105IncentiveRials: isSalaryTax
            ? 0
            : isLegacySimpleDoc
              ? initialCase?.article105IncentiveRials
              : parsedFinancialValues.article105IncentiveRials,
          assessedTaxRials: isLegacySimpleDoc
            ? initialCase?.assessedTaxRials
            : parsedFinancialValues.assessedTaxRials,
          taxPenaltiesRials: isLegacySimpleDoc
            ? parseGroupedNumber(row.fieldInputs.taxPenaltiesRials)
            : parsedFinancialValues.taxPenaltiesRials,
          article197PenaltyRials: isSalaryTax
            ? parseGroupedNumber(pen197Input)
            : initialCase?.article197PenaltyRials,
          article199PenaltyRials: isSalaryTax
            ? parseGroupedNumber(pen199Input)
            : initialCase?.article199PenaltyRials,
          withholdingBreakdown: isWithholdingTax
            ? {
                article53Note9: {
                  paymentsRials:
                    parseGroupedNumber(
                      withholdingInputs.article53Note9.payments,
                    ) ?? 0,
                  taxRials:
                    parseGroupedNumber(withholdingInputs.article53Note9.tax) ?? 0,
                  penaltiesRials:
                    parseGroupedNumber(
                      withholdingInputs.article53Note9.penalties,
                    ) ?? 0,
                },
                article104: {
                  paymentsRials:
                    parseGroupedNumber(withholdingInputs.article104.payments) ??
                    0,
                  taxRials:
                    parseGroupedNumber(withholdingInputs.article104.tax) ?? 0,
                  penaltiesRials:
                    parseGroupedNumber(withholdingInputs.article104.penalties) ??
                    0,
                },
                article107: {
                  paymentsRials:
                    parseGroupedNumber(withholdingInputs.article107.payments) ??
                    0,
                  taxRials:
                    parseGroupedNumber(withholdingInputs.article107.tax) ?? 0,
                  penaltiesRials:
                    parseGroupedNumber(withholdingInputs.article107.penalties) ??
                    0,
                },
                other: {
                  paymentsRials:
                    parseGroupedNumber(withholdingInputs.other.payments) ?? 0,
                  taxRials:
                    parseGroupedNumber(withholdingInputs.other.tax) ?? 0,
                  penaltiesRials:
                    parseGroupedNumber(withholdingInputs.other.penalties) ?? 0,
                },
              }
            : initialCase?.withholdingBreakdown,
          article169Breakdown: isArticle169Tax
            ? {
                noInvoiceIssued: {
                  invoicesCount:
                    parseGroupedNumber(
                      article169Inputs.noInvoiceIssued.invoicesCount,
                    ) ?? 0,
                  amountRials:
                    parseGroupedNumber(article169Inputs.noInvoiceIssued.amount) ??
                    0,
                },
                noEconomicCodeOnSaleInvoices: {
                  invoicesCount:
                    parseGroupedNumber(
                      article169Inputs.noEconomicCodeOnSaleInvoices
                        .invoicesCount,
                    ) ?? 0,
                  amountRials:
                    parseGroupedNumber(
                      article169Inputs.noEconomicCodeOnSaleInvoices.amount,
                    ) ?? 0,
                },
                noEconomicCodeOnPurchaseInvoices: {
                  invoicesCount:
                    parseGroupedNumber(
                      article169Inputs.noEconomicCodeOnPurchaseInvoices
                        .invoicesCount,
                    ) ?? 0,
                  amountRials:
                    parseGroupedNumber(
                      article169Inputs.noEconomicCodeOnPurchaseInvoices.amount,
                    ) ?? 0,
                },
                noEconomicCodeOnContracts: {
                  invoicesCount:
                    parseGroupedNumber(
                      article169Inputs.noEconomicCodeOnContracts.invoicesCount,
                    ) ?? 0,
                  amountRials:
                    parseGroupedNumber(
                      article169Inputs.noEconomicCodeOnContracts.amount,
                    ) ?? 0,
                },
                usingOthersEconomicCode: {
                  invoicesCount:
                    parseGroupedNumber(
                      article169Inputs.usingOthersEconomicCode.invoicesCount,
                    ) ?? 0,
                  amountRials:
                    parseGroupedNumber(
                      article169Inputs.usingOthersEconomicCode.amount,
                    ) ?? 0,
                },
                othersUsingOwnEconomicCode: {
                  invoicesCount:
                    parseGroupedNumber(
                      article169Inputs.othersUsingOwnEconomicCode
                        .invoicesCount,
                    ) ?? 0,
                  amountRials:
                    parseGroupedNumber(
                      article169Inputs.othersUsingOwnEconomicCode.amount,
                    ) ?? 0,
                },
                noTransactionListSubmitted: {
                  invoicesCount:
                    parseGroupedNumber(
                      article169Inputs.noTransactionListSubmitted
                        .invoicesCount,
                    ) ?? 0,
                  amountRials:
                    parseGroupedNumber(
                      article169Inputs.noTransactionListSubmitted.amount,
                    ) ?? 0,
                },
              }
            : initialCase?.article169Breakdown,
          vatBreakdown: isVatTax
            ? {
                penalty2636Rials:
                  parseGroupedNumber(row.vatInputs.penalty2636) ?? 0,
                penalty37Rials:
                  parseGroupedNumber(row.vatInputs.penalty37) ?? 0,
              }
            : initialCase?.vatBreakdown,
          terminalBreakdown: isTerminalTax
            ? {
                a: {
                  systemBaseRials:
                    parseGroupedNumber(row.terminalInputs.a.systemBase) ?? 0,
                  manualBaseRials:
                    parseGroupedNumber(row.terminalInputs.a.manualBase) ?? 0,
                  penaltyRials:
                    parseGroupedNumber(row.terminalInputs.a.penalty) ?? 0,
                  discountRials:
                    parseGroupedNumber(row.terminalInputs.a.discount) ?? 0,
                },
                b: {
                  systemBaseRials:
                    parseGroupedNumber(row.terminalInputs.b.systemBase) ?? 0,
                  manualBaseRials:
                    parseGroupedNumber(row.terminalInputs.b.manualBase) ?? 0,
                  penaltyRials:
                    parseGroupedNumber(row.terminalInputs.b.penalty) ?? 0,
                  discountRials:
                    parseGroupedNumber(row.terminalInputs.b.discount) ?? 0,
                },
                p: {
                  systemBaseRials:
                    parseGroupedNumber(row.terminalInputs.p.systemBase) ?? 0,
                  manualBaseRials:
                    parseGroupedNumber(row.terminalInputs.p.manualBase) ?? 0,
                  penaltyRials:
                    parseGroupedNumber(row.terminalInputs.p.penalty) ?? 0,
                  discountRials:
                    parseGroupedNumber(row.terminalInputs.p.discount) ?? 0,
                },
                t: {
                  systemBaseRials:
                    parseGroupedNumber(row.terminalInputs.t.systemBase) ?? 0,
                  manualBaseRials:
                    parseGroupedNumber(row.terminalInputs.t.manualBase) ?? 0,
                  penaltyRials:
                    parseGroupedNumber(row.terminalInputs.t.penalty) ?? 0,
                  discountRials:
                    parseGroupedNumber(row.terminalInputs.t.discount) ?? 0,
                },
                s: {
                  systemBaseRials:
                    parseGroupedNumber(row.terminalInputs.s.systemBase) ?? 0,
                  manualBaseRials:
                    parseGroupedNumber(row.terminalInputs.s.manualBase) ?? 0,
                  penaltyRials:
                    parseGroupedNumber(row.terminalInputs.s.penalty) ?? 0,
                  discountRials:
                    parseGroupedNumber(row.terminalInputs.s.discount) ?? 0,
                },
              }
            : initialCase?.terminalBreakdown,
          taxExemptionRials: isSalaryTax
            ? 0
            : isLegacySimpleDoc
              ? initialCase?.taxExemptionRials
              : parsedFinancialValues.taxExemptionRials,
          paidTaxRials: isLegacySimpleDoc
            ? initialCase?.paidTaxRials
            : parsedFinancialValues.paidTaxRials,
          goodComplianceRewardRials: isSalaryTax
            ? 0
            : isLegacySimpleDoc
              ? initialCase?.goodComplianceRewardRials
              : parsedFinancialValues.goodComplianceRewardRials,
          taxDebtRials: finalDebt,
          workflowStatus: resolvedWorkflowStatus,
          workflowStage: resolvedWorkflowStage,
          parallelOrigin: resolvedParallelOrigin,
          article238ObjectionDate: resolvedArt238Date,
          boardObjectionDate: resolvedBoardObjDate,
          boardInviteNumber: resolvedBoardInviteNum,
          boardInviteNotificationDate: resolvedBoardInviteDate,
          boardHearingDate: resolvedHearingDate,
          boardHearingTime: resolvedHearingTime,
          boardHearingLocation: resolvedHearingLocation,
          expertOrderNumber: resolvedExpertNum,
          expertOrderDate: resolvedExpertDate,
          expertName: resolvedExpertName,
          boardVerdictNumber: resolvedVerdictNum,
          boardVerdictDate: resolvedVerdictDate,
          workflowEvents: resolvedEvents,
          parentCaseId:
            initialCase?.parentCaseId ?? draftTemplate?.parentCaseId,
          previousAssessment,
          notes: row.notes.trim(),
          attachment: attachmentMeta,
          auditReportAttachments:
            savedAuditReportAttachments.length > 0
              ? savedAuditReportAttachments
              : undefined,
          auditReportText: row.auditReportText.trim()
            ? row.auditReportText
            : undefined,
          stageAttachments:
            initialCase?.stageAttachments ?? draftTemplate?.stageAttachments,
          engine:
            !initialCase && isAdvancedStart
              ? 'events'
              : initialCase?.engine,
          events: resolvedInitialEventsEngine,
          payments: initialCase?.payments,
          specialistReferrals: initialCase?.specialistReferrals,
          specialistReferralDeletionLog:
            initialCase?.specialistReferralDeletionLog,
          declarationFilingStatus: initialCase?.declarationFilingStatus,
          declarationDeadlineDate: initialCase?.declarationDeadlineDate,
          declaredTaxRials: initialCase?.declaredTaxRials,
          article192HasConcealment: initialCase?.article192HasConcealment,
          article192TaxpayerGroup: initialCase?.article192TaxpayerGroup,
          article192BaseMode: initialCase?.article192BaseMode,
          article192ConcealedIncomeRials:
            initialCase?.article192ConcealedIncomeRials,
          article192TaxRatePercent: initialCase?.article192TaxRatePercent,
          article192DirectTaxRials: initialCase?.article192DirectTaxRials,
          finalSheetPerformanceBreakdown: isPerformanceFinalDoc
            ? performanceFinalFormToBreakdown(performanceFinalState)
            : initialCase?.finalSheetPerformanceBreakdown,
          penaltyBreakdown: isPerformanceAssessmentDoc
            ? (() => {
                const bd: PerformancePenaltyBreakdown = {
                  article190Rials: parseGroupedNumber(pen190Input),
                  article192Rials: parseGroupedNumber(pen192Input),
                  article193BalanceSheetRials:
                    parseGroupedNumber(pen193BalanceInput),
                  article193BooksKind: pen193BooksKind,
                  article193BooksRials:
                    pen193BooksKind === 'none'
                      ? 0
                      : parseGroupedNumber(pen193BooksInput),
                  article272AuditRials: parseGroupedNumber(pen272Input),
                };
                return hasPenaltyBreakdownValues(bd) ||
                  pen193BooksKind !== 'none'
                  ? bd
                  : initialCase?.penaltyBreakdown;
              })()
            : initialCase?.penaltyBreakdown,
          createdAt: initialCase?.createdAt ?? nowIso,
          updatedAt: nowIso,
        });
      }

      // Link any supplementary row that appeared before its sibling primary row in the same batch
      for (const item of builtCases) {
        if (item.isSupplementary && !item.supplementaryOfCaseId) {
          const sibling = builtCases.find(
            (b) =>
              !b.isSupplementary &&
              (!isSeasonalTax || b.season === item.season),
          );
          if (sibling) {
            item.supplementaryOfCaseId = sibling.id;
          }
        }
      }

      hasCompletedSaveRef.current = false;
      setPendingSavePayload(builtCases);
    } catch {
      setFieldErrors((prev) => ({
        ...prev,
        form: 'ذخیره‌سازی فایل پیوست با خطا مواجه شد.',
      }));
    } finally {
      setSaving(false);
    }
  };

  const primaryFields =
    activeConfig?.fields.filter((f) => f.group === 'primary') ?? [];
  const deductionFields =
    activeConfig?.fields.filter((f) => f.group === 'deductions') ?? [];

  const renderFieldError = (key: string) => {
    const msg = fieldErrors[key];
    if (!msg) return null;
    return (
      <p
        data-field-error="true"
        className="mt-1 flex items-start gap-1 text-[11px] font-medium text-[var(--p-error-text)]"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>{msg}</span>
      </p>
    );
  };

  const renderSeasonalTableSection = () => (
    <div className="overflow-x-auto rounded-xl border border-[var(--p-border)]">
      <table className="w-full text-right border-collapse">
        <thead>
          <tr className="border-b border-[var(--p-border)] bg-[var(--p-surface-low)] text-[11px] font-bold text-[var(--p-text-muted)]">
            <th className="py-2.5 px-2.5 whitespace-nowrap min-w-[92px]">فصل</th>
            {primaryFields.map((field) => (
              <th
                key={field.key}
                className="py-2.5 px-2 min-w-[126px] leading-snug"
              >
                <span>{field.label}</span>{' '}
                {field.required && <span className="text-[var(--p-error)]">*</span>}
              </th>
            ))}
            <th className="py-2.5 px-2 whitespace-nowrap min-w-[132px]">
              کسورات (اختیاری)
            </th>
            <th className="py-2.5 px-2 whitespace-nowrap min-w-[148px] text-[var(--p-primary-text)]">
              بدهی مالیاتی (خودکار)
            </th>
            <th className="py-2.5 px-2 whitespace-nowrap min-w-[130px]">
              توضیحات (اختیاری)
            </th>
            <th className="py-2.5 px-2 whitespace-nowrap min-w-[118px]">
              پیوست (اختیاری)
            </th>
            <th className="py-2.5 px-2 text-center whitespace-nowrap min-w-[92px]">
              عملیات
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--p-border)]/60 text-xs">
          {rows.map((row, idx) => {
            const debtCalculation = rowDebtMap[row.rowId] ?? {
              grossLiability: 0,
              totalDeductions: 0,
              rawDebt: 0,
              finalDebt: 0,
              deductionsExceedDebt: false,
            };
            const rowHasSeason = row.season !== '';
            const rowLocked = Boolean(lockedRowIds[row.rowId]);
            const rowActivelyEditing = isEditing && !rowLocked;
            const inputsDisabled = !rowActivelyEditing || !rowHasSeason;

            return (
              <React.Fragment key={`tbl-${row.rowId}`}>
                <tr className="align-top bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)]/70 transition-colors">
                  {/* Season Label Cell */}
                  <td className="py-2.5 px-2.5 whitespace-nowrap">
                    {rowHasSeason ? (
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-surface-container)] border border-[var(--p-primary)]/25 px-2 py-1 text-[11px] font-extrabold text-[var(--p-primary-text)]">
                          <span>فصل {row.season}</span>
                          {row.isSupplementary && (
                            <span className="text-[var(--p-warning-text)]">
                              · متمم
                            </span>
                          )}
                        </span>
                        {row.documentNumber && (
                          <div className="text-[10px] text-[var(--p-text-muted)] font-mono-num">
                            {toPersianDigits(row.documentNumber)}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[11px] font-semibold text-[var(--p-warning-text)] leading-snug">
                        سطر {toPersianDigits(idx + 1)}
                        <div className="text-[10px] font-normal">
                          فصل را انتخاب کنید
                        </div>
                      </div>
                    )}
                  </td>

                  {/* Primary Financial Columns */}
                  {primaryFields.map((field) => {
                    const errKey = rowErrKey(row.rowId, field.key);
                    return (
                      <td key={field.key} className="py-2 px-1.5">
                        <FormattedNumberInput
                          compact
                          unitLabel=""
                          value={row.fieldInputs[field.key]}
                          onChange={(val) => {
                            updateRow(row.rowId, (r) => ({
                              ...r,
                              fieldInputs: {
                                ...r.fieldInputs,
                                [field.key]: val,
                              },
                            }));
                            clearFieldError(errKey);
                          }}
                          disabled={inputsDisabled}
                          ariaLabel={`${field.label} - سطر ${toPersianDigits(idx + 1)}`}
                          className={
                            fieldErrors[errKey] ? 'border-rose-500' : ''
                          }
                        />
                        {renderFieldError(errKey)}
                      </td>
                    );
                  })}

                  {/* Deductions Summary Cell */}
                  <td className="py-2 px-1.5">
                    <div className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 min-h-[36px] flex items-center justify-between gap-1.5 text-[11px] font-semibold text-[var(--p-text)]">
                      <span className="truncate tabular-nums">
                        {rowHasSeason
                          ? formatRials(debtCalculation.totalDeductions)
                          : '—'}
                      </span>
                    </div>
                  </td>

                  {/* Read-only Auto Tax Debt Cell */}
                  <td className="py-2 px-1.5">
                    <div className="rounded-xl border border-[var(--p-primary)]/35 bg-[var(--p-surface-container)] px-2.5 py-1.5 min-h-[36px] flex items-center justify-between gap-1.5">
                      <span className="text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                        {formatRials(debtCalculation.finalDebt)}
                      </span>
                      <Lock
                        className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    {debtCalculation.deductionsExceedDebt && (
                      <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-[var(--p-warning-text)]">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>کسورات بیشتر از بدهی است</span>
                      </p>
                    )}
                  </td>

                  {/* Optional Notes Cell */}
                  <td className="py-2 px-1.5">
                    <input
                      type="text"
                      disabled={inputsDisabled}
                      value={row.notes}
                      onChange={(e) =>
                        updateRow(row.rowId, (r) => ({
                          ...r,
                          notes: e.target.value,
                        }))
                      }
                      placeholder="توضیحات..."
                      aria-label={`توضیحات سطر ${toPersianDigits(idx + 1)}`}
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 min-h-[36px] text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 disabled:opacity-60"
                    />
                  </td>

                  {/* Optional Attachment Cell */}
                  <td className="py-2 px-1.5">
                    {row.selectedFile || row.existingAttachment ? (
                      <div className="rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2 py-1 min-h-[36px] flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-[var(--p-text)] truncate max-w-[70px]">
                          {row.selectedFile
                            ? row.selectedFile.name
                            : row.existingAttachment?.fileName}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {row.existingAttachment &&
                            !row.selectedFile &&
                            onPreviewAttachment && (
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewAttachment(row.existingAttachment!)
                                }
                                className="p-0.5 rounded text-[var(--p-primary-text)] hover:bg-[var(--p-surface-card)]"
                                aria-label="مشاهده فایل پیوست"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}
                          {rowActivelyEditing && (
                            <button
                              type="button"
                              onClick={() =>
                                updateRow(row.rowId, (r) => ({
                                  ...r,
                                  selectedFile: null,
                                  existingAttachment: undefined,
                                }))
                              }
                              className="p-0.5 rounded text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] shrink-0"
                              aria-label="حذف فایل پیوست"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <label
                        className={`w-full rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)] px-2 py-1.5 min-h-[36px] flex items-center justify-center gap-1 text-[11px] font-medium text-[var(--p-text-muted)] ${
                          !inputsDisabled
                            ? 'cursor-pointer hover:border-[var(--p-primary)] hover:text-[var(--p-text)]'
                            : 'opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>انتخاب فایل</span>
                        <input
                          type="file"
                          disabled={inputsDisabled}
                          accept="image/*,.pdf,.doc,.docx"
                          onChange={(e) => handleRowFileChange(row.rowId, e)}
                          className="sr-only"
                        />
                      </label>
                    )}
                    {renderFieldError(rowErrKey(row.rowId, 'attachment'))}
                  </td>

                  {/* Row Actions: Edit / Lock + Delete / Clear */}
                  <td className="py-2 px-1.5 whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleRowEdit(row.rowId)}
                        title={
                          rowActivelyEditing
                            ? 'تأیید و قفل موقت سطر'
                            : 'ویرایش سطر'
                        }
                        aria-label={
                          rowActivelyEditing
                            ? `تأیید سطر ${toPersianDigits(idx + 1)}`
                            : `ویرایش سطر ${toPersianDigits(idx + 1)}`
                        }
                        className={`inline-flex items-center justify-center rounded-lg border px-2 py-1.5 min-h-[36px] text-[11px] font-semibold transition-colors ${
                          rowActivelyEditing
                            ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                            : 'border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] hover:border-[var(--p-primary)]'
                        }`}
                      >
                        {rowActivelyEditing ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Edit3 className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={
                          initialCase
                            ? Boolean(deleteBlockedReason) || !onDelete
                            : !isEditing
                        }
                        onClick={() =>
                          handleDeleteOrResetSeasonalRow(row.rowId)
                        }
                        title={
                          initialCase && deleteBlockedReason
                            ? deleteBlockedReason
                            : !initialCase && rows.length === 1
                              ? 'پاک کردن سطر'
                              : 'حذف سطر'
                        }
                        aria-label={`حذف سطر ${toPersianDigits(idx + 1)}`}
                        className="inline-flex items-center justify-center rounded-lg border border-[var(--p-error)]/30 bg-[var(--p-surface-card)] px-2 py-1.5 min-h-[36px] text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>

                {/* Always-Visible Inline Deductions Sub-row */}
                {rowHasSeason && (
                  <tr className="bg-[var(--p-surface-low)]/60">
                    <td
                      colSpan={primaryFields.length + 6}
                      className="px-3 py-2.5 border-t border-dashed border-[var(--p-border)]/70"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-[11px] font-extrabold text-[var(--p-text)] shrink-0">
                          کسورات فصل {row.season} (در صورت وجود — پیش‌فرض صفر):
                        </span>
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-[260px]">
                          {deductionFields.map((field) => {
                            const errKey = rowErrKey(row.rowId, field.key);
                            return (
                              <div key={field.key} className="min-w-0">
                                <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
                                  {field.label}
                                </label>
                                <FormattedNumberInput
                                  compact
                                  unitLabel="ریال"
                                  value={row.fieldInputs[field.key]}
                                  onChange={(val) => {
                                    updateRow(row.rowId, (r) => ({
                                      ...r,
                                      fieldInputs: {
                                        ...r.fieldInputs,
                                        [field.key]: val === '' ? '0' : val,
                                      },
                                    }));
                                    clearFieldError(errKey);
                                  }}
                                  disabled={inputsDisabled}
                                  ariaLabel={`${field.label} - فصل ${row.season}`}
                                />
                                {renderFieldError(errKey)}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const setWithholdingField = (
    category: WithholdingCategoryKey,
    field: WithholdingFieldKey,
    value: string,
  ) => {
    const next: WithholdingInputsState = {
      ...withholdingInputs,
      [category]: {...withholdingInputs[category], [field]: value},
    };
    setWithholdingInputs(next);
    let payments = 0;
    let tax = 0;
    let penalties = 0;
    for (const key of WITHHOLDING_CATEGORY_KEYS) {
      payments += parseGroupedNumber(next[key].payments) ?? 0;
      tax += parseGroupedNumber(next[key].tax) ?? 0;
      penalties += parseGroupedNumber(next[key].penalties) ?? 0;
    }
    const firstRow = rows[0];
    if (firstRow) {
      updateRow(firstRow.rowId, (r) => ({
        ...r,
        fieldInputs: {
          ...r.fieldInputs,
          taxableIncomeRials: String(payments),
          assessedTaxRials: String(tax),
          taxPenaltiesRials: String(penalties),
        },
      }));
    }
  };

  const setVatField = (rowId: string, field: VatFieldKey, value: string) => {
    if (field === 'purchaseTax') {
      clearFieldError(rowErrKey(rowId, 'paidTaxRials'));
    } else if (field === 'salesTax') {
      clearFieldError(rowErrKey(rowId, 'assessedTaxRials'));
    } else if (field === 'taxBase') {
      clearFieldError(rowErrKey(rowId, 'taxableIncomeRials'));
    }
    updateRow(rowId, (r) => {
      const next: VatInputsState = {
        ...(r.vatInputs ?? buildVatInputs(null)),
        [field]: value,
      };
      const taxBase = parseGroupedNumber(next.taxBase) ?? 0;
      const salesTax = parseGroupedNumber(next.salesTax) ?? 0;
      const penalties =
        (parseGroupedNumber(next.penalty2636) ?? 0) +
        (parseGroupedNumber(next.penalty37) ?? 0);
      return {
        ...r,
        vatInputs: next,
        fieldInputs: {
          ...r.fieldInputs,
          taxableIncomeRials: String(taxBase),
          assessedTaxRials: String(salesTax),
          taxPenaltiesRials: String(penalties),
          paidTaxRials: next.purchaseTax,
        },
      };
    });
  };

  const renderVatFinancialSection = (row: CaseRowDraft) => {
    const rowVatInputs = row.vatInputs ?? buildVatInputs(null);
    const rowVatTotals = computeVatTotals(rowVatInputs);
    const purchaseErrKey = rowErrKey(row.rowId, 'paidTaxRials');
    const readOnlyBoxClass =
      'w-full min-h-[42px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2';
    const creditBadge = (
      <span className="px-1.5 py-0.5 rounded-md bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] text-[10px] font-bold shrink-0">
        اعتبار
      </span>
    );
    const renderVatInput = (
      field: VatFieldKey,
      label: string,
      required = false,
      errKey?: string,
    ) => (
      <div className="min-w-0">
        <label className="block text-xs font-semibold text-[var(--p-text)] mb-1 leading-snug">
          {label}{' '}
          {required && <span className="text-[var(--p-error)]">*</span>}
        </label>
        <FormattedNumberInput
          compact
          unitLabel=""
          value={rowVatInputs[field]}
          disabled={!isEditing}
          onChange={(val) => setVatField(row.rowId, field, val)}
          ariaLabel={label}
          className={errKey && fieldErrors[errKey] ? 'border-[var(--p-error)]' : ''}
        />
        {errKey && renderFieldError(errKey)}
      </div>
    );
    return (
      <div className="w-full max-w-5xl mx-auto flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 items-start">
          {renderVatInput('taxBase', 'مأخذ مشمول مالیات و عوارض / فروش', true)}
          {renderVatInput('salesTax', 'جمع مالیات و عوارض فروش', true)}
          {renderVatInput(
            'purchaseTax',
            'جمع مالیات و عوارض پرداختی قابل کسر خرید',
            true,
            purchaseErrKey,
          )}
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1 leading-snug">
              مانده اصل مالیات
            </label>
            <div className={readOnlyBoxClass}>
              <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                {formatRials(Math.abs(rowVatTotals.difference))}
              </span>
              {rowVatTotals.difference < 0 ? (
                creditBadge
              ) : (
                <Lock
                  className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>
          {renderVatInput('penalty2636', 'اضافه می‌شود جریمه موضوع ماده ۲۶ و ۳۶')}
          {renderVatInput('penalty37', 'اضافه می‌شود جرایم موضوع ماده ۳۷')}
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            جمع کل بدهی/اعتبار
          </label>
          <div className="w-full min-h-[46px] rounded-xl border border-[var(--p-primary)]/35 bg-[var(--p-surface-container)] px-3 flex items-center justify-between gap-2">
            <span className="font-mono-num text-sm font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
              {formatRials(Math.abs(rowVatTotals.total))}
            </span>
            {rowVatTotals.total < 0 ? (
              creditBadge
            ) : (
              <span className="px-1.5 py-0.5 rounded-md bg-[var(--p-surface-low)] text-[var(--p-text-muted)] text-[10px] font-bold shrink-0">
                بدهی
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const setTerminalField = (
    rowId: string,
    rowKey: TerminalRowKey,
    field: TerminalRowFieldKey,
    value: string,
  ) => {
    updateRow(rowId, (r) => {
      const prevInputs = r.terminalInputs ?? buildTerminalInputs(null);
      const next: TerminalInputsState = {
        ...prevInputs,
        [rowKey]: {...prevInputs[rowKey], [field]: value},
      };
      const totals = computeTerminalTotals(next);
      return {
        ...r,
        terminalInputs: next,
        fieldInputs: {
          ...r.fieldInputs,
          taxableIncomeRials: String(totals.totalBases),
          assessedTaxRials: '0',
          taxPenaltiesRials: String(totals.totalPayable),
        },
      };
    });
  };

  const renderTerminalFinancialSection = (row: CaseRowDraft) => {
    const rowInputs = row.terminalInputs ?? buildTerminalInputs(null);
    const totals = computeTerminalTotals(rowInputs);
    const readOnlyCellClass =
      'min-h-[32px] rounded-lg border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2 flex items-center justify-between gap-1';
    const renderCellInput = (
      rowKey: TerminalRowKey,
      field: TerminalRowFieldKey,
      ariaLabel: string,
    ) => (
      <FormattedNumberInput
        compact
        unitLabel=""
        value={rowInputs[rowKey][field]}
        disabled={!isEditing}
        onChange={(val) => setTerminalField(row.rowId, rowKey, field, val)}
        ariaLabel={ariaLabel}
      />
    );
    return (
      <div className="w-full max-w-5xl mx-auto flex flex-col gap-2">
        <div className="overflow-x-auto rounded-xl border border-[var(--p-border)]">
          <table className="w-full text-right border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-[var(--p-surface-low)] border-b border-[var(--p-border)] text-[11px] font-bold text-[var(--p-text)]">
                <th className="py-2 px-2 whitespace-nowrap w-[1%]">
                  موضوع جریمه
                </th>
                <th className="py-2 px-2 leading-snug min-w-[150px]">
                  مأخذ مشمول جریمه (مجموع فروش/ صورتحساب) - سیستمی
                </th>
                <th className="py-2 px-2 leading-snug min-w-[150px]">
                  مأخذ مشمول جریمه (مجموع فروش/ صورتحساب) - دستی
                </th>
                <th className="py-2 px-2 whitespace-nowrap min-w-[120px]">
                  جریمه
                </th>
                <th className="py-2 px-2 whitespace-nowrap min-w-[110px]">
                  میزان بخشودگی
                </th>
                <th className="py-2 px-2 whitespace-nowrap min-w-[140px] text-[var(--p-primary-text)]">
                  جریمه قابل پرداخت
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--p-border)]/60 text-xs">
              {TERMINAL_ROWS.map((def) => {
                const calc = totals.rows[def.key];
                return (
                  <tr key={def.key} className="align-middle">
                    <td className="py-1 px-2 text-[11px] font-bold text-[var(--p-text)] whitespace-nowrap">
                      {def.label}
                    </td>
                    <td className="py-1 px-1.5">
                      {renderCellInput(
                        def.key,
                        'systemBase',
                        `مأخذ سیستمی - ${def.label}`,
                      )}
                    </td>
                    <td className="py-1 px-1.5">
                      {renderCellInput(
                        def.key,
                        'manualBase',
                        `مأخذ دستی - ${def.label}`,
                      )}
                    </td>
                    <td className="py-1 px-1.5">
                      {renderCellInput(
                        def.key,
                        'penalty',
                        `جریمه - ${def.label}`,
                      )}
                    </td>
                    <td className="py-1 px-1.5">
                      {renderCellInput(
                        def.key,
                        'discount',
                        `میزان بخشودگی - ${def.label}`,
                      )}
                    </td>
                    <td className="py-1 px-2">
                      <div className={readOnlyCellClass}>
                        <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                          {formatRials(calc.payable)}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[var(--p-surface-low)]/70">
                <td
                  colSpan={3}
                  className="py-1.5 px-2 text-xs font-extrabold text-[var(--p-text)]"
                >
                  مجموع
                </td>
                <td className="py-1.5 px-2">
                  <div className={readOnlyCellClass}>
                    <span className="font-mono-num text-xs font-extrabold text-[var(--p-text)] tabular-nums truncate">
                      {formatRials(totals.totalPenalty)}
                    </span>
                  </div>
                </td>
                <td className="py-1.5 px-2">
                  <div className={readOnlyCellClass}>
                    <span className="font-mono-num text-xs font-extrabold text-[var(--p-text)] tabular-nums truncate">
                      {formatRials(totals.totalDiscount)}
                    </span>
                  </div>
                </td>
                <td className="py-1.5 px-2">
                  <div className={readOnlyCellClass}>
                    <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                      {formatRials(totals.totalPayable)}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const setArticle169Field = (
    category: Article169CategoryKey,
    field: Article169FieldKey,
    value: string,
  ) => {
    const next: Article169InputsState = {
      ...article169Inputs,
      [category]: {...article169Inputs[category], [field]: value},
    };
    setArticle169Inputs(next);
    let amounts = 0;
    let penalties = 0;
    for (const def of ARTICLE169_CATEGORIES) {
      const amount = parseGroupedNumber(next[def.key].amount) ?? 0;
      amounts += amount;
      penalties += Math.round((amount * def.percent) / 100);
    }
    const firstRow = rows[0];
    if (firstRow) {
      updateRow(firstRow.rowId, (r) => ({
        ...r,
        fieldInputs: {
          ...r.fieldInputs,
          taxableIncomeRials: String(amounts),
          assessedTaxRials: '0',
          taxPenaltiesRials: String(penalties),
        },
      }));
    }
  };

  const renderArticle169FinancialSection = () => {
    const totalPenalties = article169Totals.penalties;
    const readOnlyBoxClass =
      'w-full min-h-[42px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2';
    return (
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-2.5">
        <div className="overflow-x-auto rounded-xl border border-[var(--p-border)]">
          <table className="w-full text-right border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-[var(--p-surface-low)] border-b border-[var(--p-border)] text-[11px] font-bold text-[var(--p-text)]">
                <th className="py-2 px-2 whitespace-nowrap w-12">ردیف</th>
                <th className="py-2 px-2 min-w-[220px]">
                  مصادیق عدم رعایت ضوابط
                </th>
                <th className="py-2 px-2 whitespace-nowrap w-[1%]">
                  تعداد صورتحساب
                </th>
                <th className="py-2 px-2 min-w-[180px]">
                  مبلغ مورد معامله / صورتحساب مشمول جریمه
                </th>
                <th className="py-2 px-2 whitespace-nowrap w-[1%]">
                  درصد جریمه
                </th>
                <th className="py-2 px-2 whitespace-nowrap w-[24%] min-w-[180px]">
                  مبلغ جریمه
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--p-border)]/60 text-xs">
              {ARTICLE169_CATEGORIES.map((cat, idx) => {
                const inputs = article169Inputs[cat.key];
                const amount = parseGroupedNumber(inputs.amount) ?? 0;
                const penalty = Math.round((amount * cat.percent) / 100);
                return (
                  <tr key={cat.key} className="align-middle">
                    <td className="py-1.5 px-2 text-center font-mono-num font-bold text-[var(--p-text-muted)] tabular-nums">
                      {toPersianDigits(idx + 1)}
                    </td>
                    <td className="py-1.5 px-2 text-[11px] font-semibold text-[var(--p-text)] leading-snug">
                      {cat.title}
                    </td>
                    <td className="py-1.5 px-1.5 w-[1%]">
                      <div className="w-[96px]">
                        <FormattedNumberInput
                          compact
                          unitLabel=""
                          value={inputs.invoicesCount}
                          disabled={!isEditing}
                          onChange={(val) =>
                            setArticle169Field(cat.key, 'invoicesCount', val)
                          }
                          ariaLabel={`تعداد صورتحساب - ${cat.title}`}
                        />
                      </div>
                    </td>
                    <td className="py-1.5 px-1.5">
                      <FormattedNumberInput
                        compact
                        unitLabel=""
                        value={inputs.amount}
                        disabled={!isEditing}
                        onChange={(val) =>
                          setArticle169Field(cat.key, 'amount', val)
                        }
                        ariaLabel={`مبلغ مورد معامله - ${cat.title}`}
                      />
                    </td>
                    <td className="py-1.5 px-2 w-[1%] text-center font-mono-num text-xs font-bold text-[var(--p-text)] tabular-nums whitespace-nowrap">
                      {toPersianDigits(cat.percent)}٪
                    </td>
                    <td className="py-1.5 px-2">
                      <div className="min-h-[36px] rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2 flex items-center justify-between gap-1">
                        <span className="font-mono-num text-xs font-bold text-[var(--p-text)] tabular-nums truncate">
                          {formatRials(penalty)}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              جمع کل جرائم (عدد)
            </label>
            <div className={readOnlyBoxClass}>
              <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                {formatRials(totalPenalties)}
              </span>
              <Lock
                className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
                aria-hidden="true"
              />
            </div>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              جمع (بحروف)
            </label>
            <div className={readOnlyBoxClass}>
              <span className="text-xs font-bold text-[var(--p-primary-text)] leading-snug">
                {formatRialsInWords(totalPenalties)}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderWithholdingFinancialSection = (row: CaseRowDraft) => {
    const paidKey = rowErrKey(row.rowId, 'paidTaxRials');
    const paidTax = parseGroupedNumber(row.fieldInputs.paidTaxRials) ?? 0;
    const remainingPrincipal = computeRemainingTaxPrincipalRials(
      withholdingTotals.tax,
      paidTax,
    );
    const total = remainingPrincipal + withholdingTotals.penalties;
    const readOnlyBoxClass =
      'w-full min-h-[42px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2';
    return (
      <div className="w-full max-w-5xl mx-auto flex flex-col gap-2.5">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
          {WITHHOLDING_CATEGORIES.map((cat) => (
            <div
              key={cat.key}
              className="rounded-xl border border-[var(--p-border)] overflow-hidden"
            >
              <div className="bg-[var(--p-surface-low)] px-3 py-1.5 border-b border-[var(--p-border)] text-xs font-bold text-[var(--p-text)]">
                {cat.title}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-2.5 items-start">
                {(
                  [
                    {field: 'payments', label: 'پرداخت های مشمول'},
                    {field: 'tax', label: 'مالیات تکلیفی'},
                    {field: 'penalties', label: 'جمع جرائم متعلقه'},
                  ] as const
                ).map((col) => (
                  <div key={col.field} className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1 truncate">
                      {col.label}
                    </label>
                    <FormattedNumberInput
                      compact
                      unitLabel=""
                      value={withholdingInputs[cat.key][col.field]}
                      disabled={!isEditing}
                      onChange={(val) =>
                        setWithholdingField(cat.key, col.field, val)
                      }
                      ariaLabel={`${col.label} - ${cat.title}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start pt-2 border-t border-[var(--p-border)]/60">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              مالیات پرداختی <span className="text-[var(--p-error)]">*</span>
            </label>
            <FormattedNumberInput
              compact
              unitLabel=""
              value={row.fieldInputs.paidTaxRials}
              disabled={!isEditing}
              onChange={(val) => {
                updateRow(row.rowId, (r) => ({
                  ...r,
                  fieldInputs: {...r.fieldInputs, paidTaxRials: val},
                }));
                clearFieldError(paidKey);
              }}
              ariaLabel="مالیات پرداختی"
              className={fieldErrors[paidKey] ? 'border-[var(--p-error)]' : ''}
            />
            {renderFieldError(paidKey)}
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              مانده اصل مالیات
            </label>
            <div className={readOnlyBoxClass}>
              <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                {formatRials(remainingPrincipal)}
              </span>
              <Lock
                className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start pt-1">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              مالیات کل
            </label>
            <div className={readOnlyBoxClass}>
              <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                {formatRials(total)}
              </span>
              <Lock
                className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
                aria-hidden="true"
              />
            </div>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              مالیات کل (بحروف)
            </label>
            <div className={readOnlyBoxClass}>
              <span className="text-xs font-bold text-[var(--p-primary-text)] leading-snug">
                {formatRialsInWords(total)}
              </span>
            </div>
          </div>
        </div>

        {isNewCaseDetailsStep && (
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              توضیحات:
            </label>
            <textarea
              rows={2}
              disabled={!isEditing}
              value={row.notes}
              onChange={(e) =>
                updateRow(row.rowId, (r) => ({
                  ...r,
                  notes: e.target.value,
                }))
              }
              placeholder="توضیحات تکمیلی..."
              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 disabled:opacity-60 resize-none"
            />
          </div>
        )}
      </div>
    );
  };

  const renderSalaryFinancialSection = (row: CaseRowDraft) => {
    const baseKey = rowErrKey(row.rowId, 'taxableIncomeRials');
    const taxKey = rowErrKey(row.rowId, 'assessedTaxRials');
    const paidKey = rowErrKey(row.rowId, 'paidTaxRials');
    const assessedTax = parseGroupedNumber(row.fieldInputs.assessedTaxRials) ?? 0;
    const paidTax = parseGroupedNumber(row.fieldInputs.paidTaxRials) ?? 0;
    const remainingPrincipal = computeRemainingTaxPrincipalRials(
      assessedTax,
      paidTax,
    );
    const pen197 = parseGroupedNumber(pen197Input) ?? 0;
    const pen199 = parseGroupedNumber(pen199Input) ?? 0;
    const totalDebt = remainingPrincipal + pen197 + pen199;
    const syncSalaryPenalties = (next197: string, next199: string) => {
      const total =
        (parseGroupedNumber(next197) ?? 0) + (parseGroupedNumber(next199) ?? 0);
      updateRow(row.rowId, (r) => ({
        ...r,
        fieldInputs: {...r.fieldInputs, taxPenaltiesRials: String(total)},
      }));
    };
    const readOnlyBoxClass =
      'w-full min-h-[42px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2';

    return (
      <div className="w-full max-w-3xl mx-auto flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              ماخذ محاسبه مالیات{' '}
              <span className="text-[var(--p-error)]">*</span>
            </label>
            <FormattedNumberInput
              compact
              unitLabel=""
              value={row.fieldInputs.taxableIncomeRials}
              disabled={!isEditing}
              onChange={(val) => {
                updateRow(row.rowId, (r) => ({
                  ...r,
                  fieldInputs: {...r.fieldInputs, taxableIncomeRials: val},
                }));
                clearFieldError(baseKey);
              }}
              ariaLabel="ماخذ محاسبه مالیات"
              className={fieldErrors[baseKey] ? 'border-[var(--p-error)]' : ''}
            />
            {renderFieldError(baseKey)}
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              مالیات متعلق <span className="text-[var(--p-error)]">*</span>
            </label>
            <FormattedNumberInput
              compact
              unitLabel=""
              value={row.fieldInputs.assessedTaxRials}
              disabled={!isEditing}
              onChange={(val) => {
                updateRow(row.rowId, (r) => ({
                  ...r,
                  fieldInputs: {...r.fieldInputs, assessedTaxRials: val},
                }));
                clearFieldError(taxKey);
              }}
              ariaLabel="مالیات متعلق"
              className={fieldErrors[taxKey] ? 'border-[var(--p-error)]' : ''}
            />
            {renderFieldError(taxKey)}
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--p-border)]/60">
          <p className="text-xs font-bold text-[var(--p-text-muted)] mb-2">
            کسر می‌شود:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                مالیات پرداخت شده{' '}
                <span className="text-[var(--p-error)]">*</span>
              </label>
              <FormattedNumberInput
                compact
                unitLabel=""
                value={row.fieldInputs.paidTaxRials}
                disabled={!isEditing}
                onChange={(val) => {
                  updateRow(row.rowId, (r) => ({
                    ...r,
                    fieldInputs: {...r.fieldInputs, paidTaxRials: val},
                  }));
                  clearFieldError(paidKey);
                }}
                ariaLabel="مالیات پرداخت شده"
                className={fieldErrors[paidKey] ? 'border-[var(--p-error)]' : ''}
              />
              {renderFieldError(paidKey)}
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                مانده اصل مالیات
              </label>
              <div className={readOnlyBoxClass}>
                <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                  {formatRials(remainingPrincipal)}
                </span>
                <Lock
                  className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--p-border)]/60 grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              جریمه موضوع ماده ۱۹۷
            </label>
            <FormattedNumberInput
              compact
              unitLabel=""
              value={pen197Input}
              disabled={!isEditing}
              onChange={(val) => {
                setPen197Input(val);
                syncSalaryPenalties(val, pen199Input);
              }}
              ariaLabel="جریمه موضوع ماده ۱۹۷"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              جریمه موضوع ماده ۱۹۹
            </label>
            <FormattedNumberInput
              compact
              unitLabel=""
              value={pen199Input}
              disabled={!isEditing}
              onChange={(val) => {
                setPen199Input(val);
                syncSalaryPenalties(pen197Input, val);
              }}
              ariaLabel="جریمه موضوع ماده ۱۹۹"
            />
          </div>
        </div>

        <div className="rounded-xl bg-[var(--p-surface-container)] border border-[var(--p-primary)]/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--p-text)]">
            مجموع بدهی
          </span>
          <span className="font-mono-num text-lg font-extrabold text-[var(--p-primary-text)] tabular-nums">
            {formatRials(totalDebt)}
          </span>
        </div>
      </div>
    );
  };

  const renderSingleRowFinancialSection = (row: CaseRowDraft) => {
    const primaryOrder: readonly {
      key: FinancialFieldKey;
      label: string;
      required: boolean;
    }[] = [
      {
        key: 'taxableIncomeRials',
        label: 'درآمد مشمول مالیات',
        required: true,
      },
      {
        key: 'assessedTaxRials',
        label: 'مالیات متعلق',
        required: true,
      },
      {
        key: 'taxPenaltiesRials',
        label: 'جرائم مالیاتی تا تاریخ صدور برگه تشخیص',
        required: false,
      },
      {
        key: 'article105IncentiveRials',
        label: 'مشوق ماده ۱۰۵',
        required: false,
      },
    ];
    const secondaryOrder: readonly {
      key: FinancialFieldKey;
      label: string;
      required?: boolean;
    }[] = [
      {
        key: 'taxExemptionRials',
        label: 'بخشودگی مالیاتی',
      },
      {
        key: 'paidTaxRials',
        label: 'مالیات پرداختی',
        required: true,
      },
      {
        key: 'goodComplianceRewardRials',
        label: 'جوائز خوش‌حسابی',
      },
    ];
    const assessedTaxNum =
      parseGroupedNumber(row.fieldInputs.assessedTaxRials) ?? 0;
    const paidTaxNum = parseGroupedNumber(row.fieldInputs.paidTaxRials) ?? 0;
    const remainingPrincipal = computeRemainingTaxPrincipalRials(
      assessedTaxNum,
      paidTaxNum,
    );

    if (isLegacySimpleDoc) {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
              مبلغ برگه ({documentType}) (ریال){' '}
              {documentType !== 'دعوت‌نامه ارائه مدارک' && (
                <span className="text-[var(--p-error)]">*</span>
              )}
            </label>
            <FormattedNumberInput
              compact
              value={row.legacyAmountInput}
              onChange={(val) => {
                updateRow(row.rowId, (r) => ({
                  ...r,
                  legacyAmountInput: val,
                }));
                clearFieldError(rowErrKey(row.rowId, 'legacyAmount'));
              }}
              disabled={!isEditing}
              ariaLabel="مبلغ برگه"
            />
            {renderFieldError(rowErrKey(row.rowId, 'legacyAmount'))}
          </div>
        </div>
      );
    }

    if (isVatTax) {
      return renderVatFinancialSection(row);
    }

    if (isArticle169Tax) {
      return renderArticle169FinancialSection();
    }

    if (isWithholdingTax) {
      return renderWithholdingFinancialSection(row);
    }

    if (isSalaryTax) {
      return renderSalaryFinancialSection(row);
    }

    if (isPerformanceFinalDoc) {
      return (
        <PerformanceFinalSheetForm
          value={performanceFinalState}
          onChange={handlePerformanceFinalStateChange}
          disabled={!isEditing}
          showKpiBanner
          taxPaidRequired
          taxPaidError={fieldErrors[rowErrKey(row.rowId, 'paidTaxRials')]}
        />
      );
    }

    return (
      <div className="space-y-3">
        {/* Row 1: 4 columns — درآمد مشمول، مالیات متعلق، جرائم تا صدور برگه تشخیص، مشوق ماده ۱۰۵ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-start">
          {primaryOrder.map((item) => {
            const errKey = rowErrKey(row.rowId, item.key);
            return (
              <div key={item.key} className="min-w-0">
                <label
                  className="block text-xs font-semibold text-[var(--p-text)] mb-1 truncate"
                  title={item.label}
                >
                  {item.label}{' '}
                  {item.required && (
                    <span className="text-[var(--p-error)]">*</span>
                  )}
                </label>
                <FormattedNumberInput
                  compact
                  unitLabel=""
                  value={row.fieldInputs[item.key]}
                  onChange={(val) => {
                    updateRow(row.rowId, (r) => ({
                      ...r,
                      fieldInputs: {
                        ...r.fieldInputs,
                        [item.key]: val,
                      },
                    }));
                    clearFieldError(errKey);
                  }}
                  disabled={!isEditing}
                  ariaLabel={item.label}
                  className={
                    fieldErrors[errKey] ? 'border-[var(--p-error)]' : ''
                  }
                />
                {renderFieldError(errKey)}
              </div>
            );
          })}
        </div>

        {/* Row 2: 4 columns — بخشودگی، مالیات پرداختی، مانده اصل مالیات، جوائز خوش‌حسابی */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-start">
          {secondaryOrder.map((item) => {
            const errKey = rowErrKey(row.rowId, item.key);
            return (
              <React.Fragment key={item.key}>
                <div className="min-w-0">
                  <label
                    className="block text-xs font-semibold text-[var(--p-text)] mb-1 truncate"
                    title={item.label}
                  >
                    {item.label}{' '}
                    {item.required && (
                      <span className="text-[var(--p-error)]">*</span>
                    )}
                  </label>
                  <FormattedNumberInput
                    compact
                    unitLabel=""
                    value={row.fieldInputs[item.key]}
                    onChange={(val) => {
                      updateRow(row.rowId, (r) => ({
                        ...r,
                        fieldInputs: {
                          ...r.fieldInputs,
                          [item.key]: item.required
                            ? val
                            : val === ''
                              ? '0'
                              : val,
                        },
                      }));
                      clearFieldError(errKey);
                    }}
                    disabled={!isEditing}
                    ariaLabel={item.label}
                    className={
                      fieldErrors[errKey] ? 'border-[var(--p-error)]' : ''
                    }
                  />
                  {renderFieldError(errKey)}
                </div>
                {item.key === 'paidTaxRials' && (
                  <div className="min-w-0">
                    <label
                      className="block text-xs font-semibold text-[var(--p-text)] mb-1 truncate"
                      title="مانده اصل مالیات"
                    >
                      مانده اصل مالیات
                    </label>
                    <div className="w-full min-h-[38px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
                        {formatRials(remainingPrincipal)}
                      </span>
                      <Lock
                        className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Optional collapsible statutory penalty breakdown (Articles 190, 192, 193, 272) */}
        {isPerformanceAssessmentDoc && (
          <div className="pt-2 border-t border-[var(--p-border)]/60">
            <button
              type="button"
              onClick={() => setIsPenaltyBreakdownOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)] px-3 py-2 text-xs font-bold text-[var(--p-text)] transition-colors"
              aria-expanded={isPenaltyBreakdownOpen}
            >
              <span>
                تفکیک جرائم قانونی مواد ۱۹۰، ۱۹۲، ۱۹۳ و ۲۷۲ (اختیاری)
              </span>
              {isPenaltyBreakdownOpen ? (
                <ChevronUp className="w-4 h-4 text-[var(--p-text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--p-text-muted)] shrink-0" />
              )}
            </button>

            {isPenaltyBreakdownOpen && (
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-xl border border-[var(--p-border)]/80 bg-[var(--p-surface-low)]/60 p-3">
                {/* ماده ۱۹۰ */}
                <div className="min-w-0">
                  <PenaltyHintLabel
                    label="ماده ۱۹۰ (۲.۵٪ ماهانه)"
                    hint="جریمه تأخیر پرداخت مالیات"
                  />
                  <FormattedNumberInput
                    compact
                    unitLabel=""
                    value={pen190Input}
                    disabled={!isEditing}
                    onChange={(val) => {
                      setPen190Input(val);
                      syncPenaltyTotal({p190: val});
                    }}
                    ariaLabel="جریمه ماده ۱۹۰"
                  />
                </div>

                {/* ماده ۱۹۲ */}
                <div className="min-w-0">
                  <PenaltyHintLabel
                    label={`ماده ۱۹۲ (${fiscalYear && fiscalYear <= 1394 ? '۴۰٪' : '۳۰٪ / ۱۰٪'})`}
                    hint="جریمه کتمان درآمد و هزینه"
                  />
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 min-w-0">
                      <FormattedNumberInput
                        compact
                        unitLabel=""
                        value={pen192Input}
                        disabled={!isEditing}
                        onChange={(val) => {
                          setPen192Input(val);
                          syncPenaltyTotal({p192: val});
                        }}
                        ariaLabel="جریمه ماده ۱۹۲"
                      />
                    </div>
                    {isEditing &&
                      (parseGroupedNumber(row.fieldInputs.assessedTaxRials) ??
                        0) > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const rate =
                              fiscalYear && fiscalYear <= 1394 ? 40 : 30;
                            const v = String(
                              computeFlatPercentOfTax(
                                parseGroupedNumber(
                                  row.fieldInputs.assessedTaxRials,
                                ) ?? 0,
                                rate,
                              ),
                            );
                            setPen192Input(v);
                            syncPenaltyTotal({p192: v});
                          }}
                          className="shrink-0 h-9 rounded-lg border border-[var(--p-error)]/35 bg-[var(--p-error-bg)] px-2 text-[10px] font-bold text-[var(--p-error-text)] whitespace-nowrap hover:opacity-90 transition-colors"
                        >
                          {fiscalYear && fiscalYear <= 1394 ? '۴۰٪' : '۳۰٪'}
                        </button>
                      )}
                  </div>
                </div>

                {/* ماده ۱۹۳ ترازنامه */}
                <div className="min-w-0">
                  <PenaltyHintLabel
                    label="ماده ۱۹۳ ترازنامه (۲۰٪)"
                    hint="جریمه عدم تسلیم ترازنامه"
                  />
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 min-w-0">
                      <FormattedNumberInput
                        compact
                        unitLabel=""
                        value={pen193BalanceInput}
                        disabled={!isEditing}
                        onChange={(val) => {
                          setPen193BalanceInput(val);
                          syncPenaltyTotal({p193Bal: val});
                        }}
                        ariaLabel="جریمه ترازنامه ماده ۱۹۳"
                      />
                    </div>
                    {isEditing &&
                      (parseGroupedNumber(row.fieldInputs.assessedTaxRials) ??
                        0) > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const v = String(
                              computeFlatPercentOfTax(
                                parseGroupedNumber(
                                  row.fieldInputs.assessedTaxRials,
                                ) ?? 0,
                                20,
                              ),
                            );
                            setPen193BalanceInput(v);
                            syncPenaltyTotal({p193Bal: v});
                          }}
                          className="shrink-0 h-9 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-container)] px-2 text-[10px] font-bold text-[var(--p-text)] whitespace-nowrap transition-colors"
                        >
                          ۲۰٪
                        </button>
                      )}
                  </div>
                </div>

                {/* ماده ۲۷۲ */}
                <div className="min-w-0">
                  <PenaltyHintLabel
                    label="ماده ۲۷۲ (۲۰٪)"
                    hint="عدم ارائه گزارش حسابرسی در مهلت"
                  />
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 min-w-0">
                      <FormattedNumberInput
                        compact
                        unitLabel=""
                        value={pen272Input}
                        disabled={!isEditing}
                        onChange={(val) => {
                          setPen272Input(val);
                          syncPenaltyTotal({p272: val});
                        }}
                        ariaLabel="جریمه ماده ۲۷۲"
                      />
                    </div>
                    {isEditing &&
                      (parseGroupedNumber(row.fieldInputs.assessedTaxRials) ??
                        0) > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const v = String(
                              computeFlatPercentOfTax(
                                parseGroupedNumber(
                                  row.fieldInputs.assessedTaxRials,
                                ) ?? 0,
                                20,
                              ),
                            );
                            setPen272Input(v);
                            syncPenaltyTotal({p272: v});
                          }}
                          className="shrink-0 h-9 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-container)] px-2 text-[10px] font-bold text-[var(--p-text)] whitespace-nowrap transition-colors"
                        >
                          ۲۰٪
                        </button>
                      )}
                  </div>
                </div>

                {/* ماده ۱۹۳ دفاتر */}
                <div className="min-w-0 sm:col-span-2 lg:col-span-4">
                  <PenaltyHintLabel
                    label="ماده ۱۹۳ دفاتر قانونی (۲۰٪ یا ۱۰٪)"
                    hint="جریمه عدم ارائه یا رد دفاتر"
                  />
                  <div className="flex items-center gap-2 max-w-md">
                    <select
                      disabled={!isEditing}
                      value={pen193BooksKind}
                      onChange={(e) => {
                        const nextKind = e.target
                          .value as Article193BooksPenaltyKind;
                        setPen193BooksKind(nextKind);
                        const nextBooksVal =
                          nextKind === 'none' ? '' : pen193BooksInput;
                        if (nextKind === 'none') {
                          setPen193BooksInput('');
                        }
                        syncPenaltyTotal({
                          p193Kind: nextKind,
                          p193Books: nextBooksVal,
                        });
                      }}
                      className={`h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 disabled:opacity-60 ${
                        pen193BooksKind === 'none'
                          ? 'flex-1 min-w-0'
                          : 'w-[140px] shrink-0'
                      }`}
                      aria-label="نوع جریمه دفاتر ماده ۱۹۳"
                    >
                      <option value="none">بدون جریمه</option>
                      <option value="not_provided_20">عدم ارائه (۲۰٪)</option>
                      <option value="rejected_10">رد دفاتر (۱۰٪)</option>
                    </select>
                    {pen193BooksKind !== 'none' && (
                      <>
                        <div className="flex-1 min-w-0">
                          <FormattedNumberInput
                            compact
                            unitLabel=""
                            value={pen193BooksInput}
                            disabled={!isEditing}
                            onChange={(val) => {
                              setPen193BooksInput(val);
                              syncPenaltyTotal({p193Books: val});
                            }}
                            ariaLabel="جریمه دفاتر ماده ۱۹۳"
                          />
                        </div>
                        {isEditing &&
                          (parseGroupedNumber(
                            row.fieldInputs.assessedTaxRials,
                          ) ?? 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const v = String(
                                  computeFlatPercentOfTax(
                                    parseGroupedNumber(
                                      row.fieldInputs.assessedTaxRials,
                                    ) ?? 0,
                                    getArticle193BooksRate(pen193BooksKind),
                                  ),
                                );
                                setPen193BooksInput(v);
                                syncPenaltyTotal({p193Books: v});
                              }}
                              className="shrink-0 h-9 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-container)] px-2.5 text-[10px] font-bold text-[var(--p-text)] whitespace-nowrap transition-colors"
                            >
                              {toPersianDigits(
                                getArticle193BooksRate(pen193BooksKind),
                              )}
                              ٪
                            </button>
                          )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const isNewCaseDetailsStep = !initialCase && formStep === 'details';

  const renderUniquenessFeedback = (row: CaseRowDraft) => {
    const uniq = getRowUniquenessState(row);
    const uniqErrKey = rowErrKey(row.rowId, 'uniqueness');
    if (!uniq && !fieldErrors[uniqErrKey]) return null;

    if (uniq?.kind === 'duplicate_primary') {
      return (
        <div
          data-field-error="true"
          className="mt-2 rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--p-error-text)]"
        >
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-4 h-4 text-[var(--p-error)] shrink-0 mt-0.5" />
            <span>
              برای سال مالی {toPersianDigits(fiscalYear!)} و «
              {formatTaxTypeLabel(
                taxType as TaxType,
                isSeasonalTax ? (row.season as TaxSeason) : undefined,
              )}
              » قبلاً برگهٔ اصلی ثبت شده است (شماره{' '}
              <span className="font-mono-num font-bold">
                {uniq.primaryCase.documentNumber
                  ? toPersianDigits(uniq.primaryCase.documentNumber)
                  : '—'}
              </span>
              ).
            </span>
          </div>
          {isEditing && !initialCase?.parentCaseId && (
            <button
              type="button"
              onClick={() => {
                updateRow(row.rowId, (r) => ({
                  ...r,
                  isSupplementary: true,
                }));
                clearFieldError(uniqErrKey);
              }}
              className="rounded-lg bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-2.5 py-1 text-[11px] font-bold shrink-0"
            >
              تبدیل به برگ متمم
            </button>
          )}
        </div>
      );
    }

    if (uniq?.kind === 'missing_primary') {
      return (
        <div
          data-field-error="true"
          className="mt-2 rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--p-error-text)]"
        >
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-4 h-4 text-[var(--p-error)] shrink-0 mt-0.5" />
            <span>
              برای ثبت برگ متمم، ابتدا باید برگهٔ اصلی همین سال مالی
              {isSeasonalTax ? ' و فصل' : ''} ثبت شده باشد.
            </span>
          </div>
          {isEditing && (
            <button
              type="button"
              onClick={() => {
                updateRow(row.rowId, (r) => ({
                  ...r,
                  isSupplementary: false,
                }));
                clearFieldError(uniqErrKey);
              }}
              className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] shrink-0"
            >
              تغییر به برگه اصلی
            </button>
          )}
        </div>
      );
    }

    if (uniq?.kind === 'linked_primary') {
      return (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[var(--p-tertiary-text)]">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>
            این برگه به‌عنوان <strong>متمم</strong> به برگهٔ اصلی شماره{' '}
            <span className="font-mono-num font-bold">
              {uniq.primaryCase.documentNumber
                ? toPersianDigits(uniq.primaryCase.documentNumber)
                : '—'}
            </span>{' '}
            متصل می‌شود.
          </span>
        </p>
      );
    }

    return renderFieldError(uniqErrKey);
  };

  const renderFourSeasonTabsSection = () => {
    const activeRow =
      rows.find((r) => r.season === activeSeasonTab) ?? rows[0];
    if (!activeRow) return null;
    const docNumErrKey = rowErrKey(activeRow.rowId, 'documentNumber');
    const issueErrKey = rowErrKey(activeRow.rowId, 'issueDate');
    const notifErrKey = rowErrKey(activeRow.rowId, 'notificationDate');
    const isDupDoc = getRowDuplicateDocWarning(activeRow);
    const rowHasError = (row: CaseRowDraft) =>
      !row.notIssued &&
      Object.keys(fieldErrors).some((k) => k.startsWith(`${row.rowId}:`));
    const isActiveNotIssued = Boolean(activeRow.notIssued);
    const toggleActiveSeasonNotIssued = () => {
      const nextNotIssued = !isActiveNotIssued;
      updateRow(activeRow.rowId, (r) => ({
        ...r,
        notIssued: nextNotIssued,
      }));
      if (nextNotIssued) {
        setFieldErrors((prev) => {
          const cleaned: FieldErrorMap = {};
          for (const [k, v] of Object.entries(prev)) {
            if (k.startsWith(`${activeRow.rowId}:`)) continue;
            if (k === 'form') continue;
            cleaned[k] = v;
          }
          return cleaned;
        });
      } else {
        clearFieldError('form');
      }
    };
    return (
      <div className="w-full max-w-5xl mx-auto flex flex-col gap-3">
        {/* نوع ابلاغ (مشترک بین چهار فصل) */}
        <div className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
          <label className="text-xs font-semibold text-[var(--p-text)] shrink-0">
            نوع ابلاغ <span className="text-[var(--p-error)]">*</span>
          </label>
          <div className="grid grid-cols-2 gap-2 flex-1 max-w-md">
            {NOTIFICATION_TYPES.map((nt) => {
              const active = notificationType === nt;
              const label =
                nt === 'واقعی'
                  ? 'ابلاغ واقعی / الکترونیک'
                  : 'ابلاغ قانونی';
              return (
                <button
                  key={nt}
                  type="button"
                  onClick={() => {
                    setNotificationType(nt);
                    clearFieldError('notificationType');
                  }}
                  className={`rounded-xl border px-2.5 h-9 text-xs font-bold transition-colors ${
                    active
                      ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                      : 'border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] hover:bg-[var(--p-surface-container)]/70'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {renderFieldError('notificationType')}
        </div>

        {/* چهار تب فصل */}
        <div
          role="tablist"
          aria-label="فصل‌ها"
          className="grid grid-cols-4 gap-1.5 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-1.5"
        >
          {TAX_SEASONS.map((s) => {
            const isActive = s === activeSeasonTab;
            const row = rows.find((r) => r.season === s);
            const hasErr = row ? rowHasError(row) : false;
            const isNotIssued = Boolean(row?.notIssued);
            return (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSeasonTab(s)}
                className={`relative rounded-lg px-2 py-1.5 text-xs font-bold transition-colors flex flex-col items-center justify-center gap-0.5 ${
                  isActive
                    ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] shadow-sm'
                    : isNotIssued
                      ? 'bg-[var(--p-surface-card)]/60 text-[var(--p-text-muted)] border border-dashed border-[var(--p-border)] hover:text-[var(--p-text)]'
                      : 'bg-[var(--p-surface-card)] text-[var(--p-text-muted)] border border-[var(--p-border)] hover:text-[var(--p-text)]'
                }`}
              >
                <span className={isNotIssued && !isActive ? 'opacity-75' : ''}>
                  {s}
                </span>
                {isNotIssued && (
                  <span
                    className={`text-[9px] font-semibold leading-none ${
                      isActive ? 'opacity-90' : 'text-[var(--p-warning-text)]'
                    }`}
                  >
                    صادر نشده
                  </span>
                )}
                {hasErr && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full ${
                      isActive ? 'bg-white' : 'bg-[var(--p-error)]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" className="flex flex-col gap-3">
          {/* دکمه بولت «هنوز صادر نشده» برای همین فصل */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={isActiveNotIssued}
              onClick={toggleActiveSeasonNotIssued}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer select-none ${
                isActiveNotIssued
                  ? 'border-[var(--p-warning)] bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] shadow-xs'
                  : 'border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] hover:border-[var(--p-primary)]/50 hover:text-[var(--p-text)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                  isActiveNotIssued
                    ? 'border-[var(--p-warning)] bg-[var(--p-warning)]'
                    : 'border-[var(--p-border)] bg-[var(--p-surface-low)]'
                }`}
              >
                {isActiveNotIssued && (
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                )}
              </span>
              <span>هنوز صادر نشده</span>
            </button>
            {isActiveNotIssued && (
              <span className="text-[11px] font-medium text-[var(--p-warning-text)]">
                فیلدهای فصل {activeRow.season} اجباری نیستند و فعلاً ثبت نمی‌شوند.
              </span>
            )}
          </div>

          <fieldset
            disabled={isActiveNotIssued}
            className={`flex flex-col gap-3 min-w-0 border-0 p-0 m-0 transition-opacity ${
              isActiveNotIssued ? 'opacity-50 pointer-events-none select-none' : ''
            }`}
          >
            {/* مشخصات برگ همین فصل */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-start">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                  شماره برگه{' '}
                  {!isActiveNotIssued && (
                    <span className="text-[var(--p-error)]">*</span>
                  )}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={activeRow.documentNumber}
                  onChange={(e) => {
                    updateRow(activeRow.rowId, (r) => ({
                      ...r,
                      documentNumber: e.target.value,
                    }));
                    clearFieldError(docNumErrKey);
                  }}
                  placeholder="402/9814"
                  aria-label="شماره برگه"
                  className={`w-full h-9 rounded-xl border bg-[var(--p-surface-low)] px-2.5 text-xs font-mono-num text-left text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] ${
                    fieldErrors[docNumErrKey]
                      ? 'border-[var(--p-error)]'
                      : isDupDoc
                        ? 'border-[var(--p-warning)]'
                        : 'border-[var(--p-border)]'
                  }`}
                />
                {!isActiveNotIssued && renderFieldError(docNumErrKey)}
                {!isActiveNotIssued && isDupDoc && (
                  <p className="mt-1 flex items-start gap-1 text-[10px] font-medium text-[var(--p-warning-text)]">
                    <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                    <span>شماره برگ تکراری است.</span>
                  </p>
                )}
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                  تاریخ صدور{' '}
                  {!isActiveNotIssued && (
                    <span className="text-[var(--p-error)]">*</span>
                  )}
                </label>
                <JalaliDatePicker
                  compact
                  value={activeRow.issueDate}
                  placeholder="1403/08/25"
                  onChange={(nextIssue) => {
                    updateRow(activeRow.rowId, (r) => ({
                      ...r,
                      issueDate: nextIssue,
                    }));
                    clearFieldError(issueErrKey);
                    if (activeRow.notificationDate) {
                      const err = validateNotificationDateValue(
                        activeRow.notificationDate,
                        nextIssue,
                      );
                      setFieldErrors((prev) => {
                        const next = {...prev};
                        if (err) next[notifErrKey] = err;
                        else delete next[notifErrKey];
                        return next;
                      });
                    }
                  }}
                  ariaLabel="انتخاب تاریخ صدور شمسی"
                />
                {!isActiveNotIssued && renderFieldError(issueErrKey)}
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                  تاریخ ابلاغ{' '}
                  {!isActiveNotIssued && (
                    <span className="text-[var(--p-error)]">*</span>
                  )}
                </label>
                <JalaliDatePicker
                  compact
                  value={activeRow.notificationDate}
                  placeholder="1403/08/28"
                  onChange={(nextNotif) => {
                    updateRow(activeRow.rowId, (r) => ({
                      ...r,
                      notificationDate: nextNotif,
                    }));
                    const err = validateNotificationDateValue(
                      nextNotif,
                      activeRow.issueDate,
                    );
                    setFieldErrors((prev) => {
                      const next = {...prev};
                      if (err) next[notifErrKey] = err;
                      else delete next[notifErrKey];
                      return next;
                    });
                  }}
                  ariaLabel="انتخاب تاریخ ابلاغ شمسی"
                />
                {!isActiveNotIssued && renderFieldError(notifErrKey)}
              </div>
            </div>

            {isVatTax
              ? renderVatFinancialSection(activeRow)
              : renderTerminalFinancialSection(activeRow)}
          </fieldset>
        </div>
      </div>
    );
  };

  const renderBasicStep = () => {
    const row = rows[0];
    if (!row) return null;
    const docNumErrKey = rowErrKey(row.rowId, 'documentNumber');
    const issueErrKey = rowErrKey(row.rowId, 'issueDate');
    const notifErrKey = rowErrKey(row.rowId, 'notificationDate');
    const isDupDoc = getRowDuplicateDocWarning(row);

    return (
      <div className="max-w-3xl w-full mx-auto px-4 lg:px-6 py-5 flex flex-col gap-4">
        {Object.keys(fieldErrors).length > 0 && (
          <div className="rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/25 px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[var(--p-error-text)]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {fieldErrors.form ||
                'لطفاً خطاهای مشخص‌شده در فرم را بررسی و برطرف کنید.'}
            </span>
          </div>
        )}

        {pendingTaxTypeSwitch && (
          <div className="rounded-2xl bg-[var(--p-warning-bg)] border border-[var(--p-warning)]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--p-warning-text)]">
              تغییر نوع مالیات به «{pendingTaxTypeSwitch}»؛ اطلاعات فصل و
              فیلدهای ناسازگار پاک می‌شود. ادامه می‌دهید؟
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyTaxTypeSwitch(pendingTaxTypeSwitch)}
                className="rounded-lg bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3 py-1.5 text-xs font-bold"
              >
                تأیید و تغییر نوع
              </button>
              <button
                type="button"
                onClick={() => setPendingTaxTypeSwitch(null)}
                className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)]"
              >
                انصراف
              </button>
            </div>
          </div>
        )}

        <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--p-border)]/70">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-md bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-xs font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                ۱
              </span>
              <h2 className="text-[15px] font-bold text-[var(--p-text)] truncate">
                مشخصات پایه برگ مالیاتی
              </h2>
            </div>
            <span className="px-2 py-0.5 rounded-lg bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-[11px] font-bold shrink-0">
              مرحله ۱ از ۲
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            {/* نوع مالیات */}
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                نوع مالیات <span className="text-[var(--p-error)]">*</span>
              </label>
              <select
                value={taxType}
                onChange={(e) => handleTaxTypeSelect(e.target.value)}
                className={`w-full h-9 rounded-xl border bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] ${
                  fieldErrors.taxType
                    ? 'border-[var(--p-error)]'
                    : 'border-[var(--p-border)]'
                }`}
              >
                <option value="">انتخاب نوع مالیات...</option>
                {TAX_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {renderFieldError('taxType')}
            </div>

            {/* سال مالی */}
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                سال مالی <span className="text-[var(--p-error)]">*</span>
              </label>
              <FiscalYearCombobox
                compact
                value={fiscalYear}
                placeholder="انتخاب سال مالی..."
                onChange={(yr) => {
                  setFiscalYear(yr);
                  clearFieldError('fiscalYear');
                }}
              />
              {renderFieldError('fiscalYear')}
            </div>

            {!isFourSeasonTax && (
              <>
            {/* شماره برگ */}
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                شماره برگه <span className="text-[var(--p-error)]">*</span>
              </label>
              <input
                type="text"
                dir="ltr"
                value={row.documentNumber}
                onChange={(e) => {
                  updateRow(row.rowId, (r) => ({
                    ...r,
                    documentNumber: e.target.value,
                  }));
                  clearFieldError(docNumErrKey);
                }}
                placeholder="402/9814"
                aria-label="شماره برگه"
                className={`w-full h-9 rounded-xl border bg-[var(--p-surface-low)] px-2.5 text-xs font-mono-num text-left text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] ${
                  fieldErrors[docNumErrKey]
                    ? 'border-[var(--p-error)]'
                    : isDupDoc
                      ? 'border-[var(--p-warning)]'
                      : 'border-[var(--p-border)]'
                }`}
              />
              {renderFieldError(docNumErrKey)}
              {isDupDoc && (
                <p className="mt-1 flex items-start gap-1 text-[10px] font-medium text-[var(--p-warning-text)]">
                  <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                  <span>شماره برگ تکراری است.</span>
                </p>
              )}
            </div>

            {/* تاریخ صدور */}
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                تاریخ صدور <span className="text-[var(--p-error)]">*</span>
              </label>
              <JalaliDatePicker
                compact
                value={row.issueDate}
                placeholder="1403/08/25"
                onChange={(nextIssue) => {
                  updateRow(row.rowId, (r) => ({
                    ...r,
                    issueDate: nextIssue,
                  }));
                  clearFieldError(issueErrKey);
                  if (row.notificationDate) {
                    const err = validateNotificationDateValue(
                      row.notificationDate,
                      nextIssue,
                    );
                    setFieldErrors((prev) => {
                      const next = {...prev};
                      if (err) next[notifErrKey] = err;
                      else delete next[notifErrKey];
                      return next;
                    });
                  }
                }}
                ariaLabel="انتخاب تاریخ صدور شمسی"
              />
              {renderFieldError(issueErrKey)}
            </div>

            {/* تاریخ ابلاغ */}
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                تاریخ ابلاغ <span className="text-[var(--p-error)]">*</span>
              </label>
              <JalaliDatePicker
                compact
                value={row.notificationDate}
                placeholder="1403/08/28"
                onChange={(nextNotif) => {
                  updateRow(row.rowId, (r) => ({
                    ...r,
                    notificationDate: nextNotif,
                  }));
                  const err = validateNotificationDateValue(
                    nextNotif,
                    row.issueDate,
                  );
                  setFieldErrors((prev) => {
                    const next = {...prev};
                    if (err) next[notifErrKey] = err;
                    else delete next[notifErrKey];
                    return next;
                  });
                }}
                ariaLabel="انتخاب تاریخ ابلاغ شمسی"
              />
              {renderFieldError(notifErrKey)}
            </div>

            {/* نوع ابلاغ */}
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                نوع ابلاغ <span className="text-[var(--p-error)]">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {NOTIFICATION_TYPES.map((nt) => {
                  const active = notificationType === nt;
                  const label =
                    nt === 'واقعی'
                      ? 'ابلاغ واقعی / الکترونیک'
                      : 'ابلاغ قانونی';
                  return (
                    <button
                      key={nt}
                      type="button"
                      onClick={() => {
                        setNotificationType(nt);
                        clearFieldError('notificationType');
                      }}
                      className={`rounded-xl border px-2.5 h-9 text-xs font-bold transition-colors ${
                        active
                          ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                          : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text-muted)] hover:bg-[var(--p-surface-container)]/70'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {renderFieldError('notificationType')}
            </div>
              </>
            )}
          </div>

          {isFourSeasonTax && (
            <p className="text-[11px] font-medium text-[var(--p-text-muted)]">
              شماره برگه، تاریخ صدور، تاریخ ابلاغ و نوع ابلاغ در مرحله ۲ (کنار
              تب‌های چهار فصل) وارد می‌شوند.
            </p>
          )}

          {notificationType === 'قانونی' && (
            <p className="flex items-center gap-1 text-[11px] font-medium text-[var(--p-warning-text)]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>آثار ابلاغ قانونی بر مهلت و قطعیت بررسی شود.</span>
            </p>
          )}

          <p className="text-[11px] text-[var(--p-text-muted)]">
            با زدن دکمه «ثبت»، فرم ارقام مالیاتی و بقیه موارد نمایش داده
            می‌شود.
          </p>

          <div className="flex items-center justify-end gap-2 pt-1 border-t border-[var(--p-border)]/60">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3.5 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors mt-2"
            >
              انصراف
            </button>
            <button
              type="submit"
              form="full-screen-tax-case-form"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs sm:text-[13px] font-bold transition-colors mt-2"
            >
              <Check className="w-4 h-4" />
              <span>ثبت</span>
            </button>
          </div>
        </section>
      </div>
    );
  };

  const singleRowForChrome = rows[0];
  const headerSingleDue = singleRowForChrome
    ? computeDueDate(singleRowForChrome.notificationDate, objectionDays) ||
      (initialCase ? initialCase.dueDate : '')
    : '';

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      dir="rtl"
      className="fixed inset-0 z-[55] w-screen h-dvh bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label={initialCase ? 'مدیریت پرونده مالیاتی' : 'ثبت پرونده مالیاتی جدید'}
    >
      {/* Contextual Task Flow Header (Zero-Scroll Stitch Pattern) */}
      <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)]">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="بازگشت به داشبورد"
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] hover:bg-[var(--p-surface-low)] shrink-0 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="min-w-0 flex items-center gap-2">
              <h1 className="text-sm sm:text-[15px] font-extrabold text-[var(--p-text)] truncate">
                {initialCase
                  ? 'مشاهده و ویرایش پرونده مالیاتی'
                  : 'ثبت پرونده مالیاتی جدید'}
              </h1>
              <span className="hidden sm:inline text-[var(--p-border)]" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline text-xs font-semibold text-[var(--p-text-muted)] truncate">
                {businessName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isSeasonalTax && headerSingleDue && (
              <div className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-warning-bg)]/70 border border-[var(--p-warning)]/40 px-2.5 py-1">
                <CalendarClock className="w-3.5 h-3.5 text-[var(--p-warning-text)] shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold text-[var(--p-warning-text)] font-mono-num tabular-nums">
                  مهلت اعتراض: {toPersianDigits(headerSingleDue)} ({toPersianDigits(objectionDays)} روز)
                </span>
              </div>
            )}

            {initialCase && !isEditing ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3.5 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                >
                  بستن
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs sm:text-[13px] font-bold transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>ویرایش پرونده</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={initialCase ? () => setIsEditing(false) : onClose}
                  className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3.5 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                >
                  {initialCase ? 'حالت مشاهده' : 'انصراف'}
                </button>
                <div className="relative inline-flex items-center">
                  <AnimatePresence>
                    {pendingSavePayload && (
                      <motion.div
                        key="save-logo-flight"
                        aria-hidden="true"
                        initial={{opacity: 0, scale: 0.45, y: 12, x: 0}}
                        animate={{
                          opacity: [0, 1, 1, 0],
                          scale: [0.45, 0.95, 0.95, 0.6],
                          y: [12, 48, 54, 420],
                          x: [0, 0, 0, 180],
                        }}
                        transition={{
                          duration: 1.85,
                          times: [0, 0.14, 0.68, 1],
                          ease: 'easeInOut',
                        }}
                        onAnimationComplete={() => {
                          if (
                            !hasCompletedSaveRef.current &&
                            pendingSavePayload
                          ) {
                            hasCompletedSaveRef.current = true;
                            onSave(
                              pendingSavePayload.length === 1
                                ? pendingSavePayload[0]
                                : pendingSavePayload,
                            );
                          }
                        }}
                        className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[var(--p-sidebar-bg)] border border-[var(--p-sidebar-border)] px-4 py-2.5 shadow-2xl flex items-center gap-2.5"
                      >
                        <img
                          src="/assets/aistudio/download_4bf2ed15.png"
                          alt="آگاهیم"
                          className="h-8 w-auto object-contain rounded"
                        />
                        <span className="text-xs font-bold text-[var(--p-sidebar-text)] whitespace-nowrap">
                          {pendingSavePayload.length > 1
                            ? `تعداد ${toPersianDigits(pendingSavePayload.length)} پرونده با موفقیت ثبت شد`
                            : 'پرونده با موفقیت ثبت شد'}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <button
                    type="submit"
                    form="full-screen-tax-case-form"
                    disabled={saving || !!pendingSavePayload}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] disabled:opacity-60 px-4 h-9 text-xs sm:text-[13px] font-bold transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {saving || pendingSavePayload
                        ? 'در حال ذخیره...'
                        : initialCase
                          ? 'ذخیره تغییرات'
                          : formStep === 'basic'
                            ? 'ثبت'
                            : rows.length > 1
                              ? `ذخیره ${toPersianDigits(rows.length)} پرونده`
                              : 'ذخیره پرونده'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Zero-Scroll 12-Column RTL Workspace */}
      <form
        ref={formRef}
        id="full-screen-tax-case-form"
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
      >
        {!initialCase && formStep === 'basic' ? renderBasicStep() : (() => {
          const singleRow = rows[0];
          return (
            <div
              className={`max-w-7xl w-full mx-auto px-4 lg:px-6 py-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch ${
                !isEditing ? 'opacity-95' : ''
              }`}
            >
              {isNewCaseDetailsStep && (
                <div className="lg:col-span-12 flex items-center justify-between gap-2 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-3 py-1.5">
                  <div className="flex items-center gap-2 min-w-0 text-xs">
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-[11px] font-bold shrink-0">
                      مرحله ۲ از ۲
                    </span>
                    <span className="font-semibold text-[var(--p-text-muted)] truncate">
                      ارقام مالیاتی و اطلاعات تکمیلی
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormStep('basic')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-container)] px-3 h-8 text-xs font-bold text-[var(--p-primary-text)] shrink-0 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>ویرایش</span>
                  </button>
                </div>
              )}

              {/* ==================== RIGHT COLUMN (8 cols): Identity, Deadlines & Financial Inputs ==================== */}
              <div
                className={`${
                  isNewCaseDetailsStep && isCompactDetailsTax
                    ? 'lg:col-span-12'
                    : 'lg:col-span-8'
                } min-w-0 flex flex-col gap-3`}
              >
                {/* Inline Form Validation Banner */}
                {Object.keys(fieldErrors).length > 0 && (
                  <div className="rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/25 px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[var(--p-error-text)]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {fieldErrors.form ||
                        'لطفاً خطاهای مشخص‌شده در فرم را بررسی و برطرف کنید.'}
                    </span>
                  </div>
                )}

                {/* Preserved Previous Assessment Snapshot */}
                {previousAssessment && (
                  <div className="rounded-2xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--p-text)]">
                      <History className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
                      <span className="font-bold">
                        ارقام برگه قبلی (شماره:{' '}
                        {previousAssessment.documentNumber
                          ? toPersianDigits(previousAssessment.documentNumber)
                          : '—'}
                        {' · '}صدور: {toPersianDigits(previousAssessment.issueDate)})
                      </span>
                      <span className="font-mono-num text-[var(--p-warning-text)] font-bold">
                        {formatRials(
                          previousAssessment.taxDebtRials ??
                            previousAssessment.amountRials,
                        )}
                      </span>
                    </div>
                    {isEditing && !initialCase && (
                      <button
                        type="button"
                        onClick={() => {
                          const firstRow = rows[0];
                          if (!firstRow) return;
                          updateRow(firstRow.rowId, (r) => ({
                            ...r,
                            fieldInputs: {
                              ...r.fieldInputs,
                              taxableIncomeRials:
                                previousAssessment.taxableIncomeRials !==
                                undefined
                                  ? String(previousAssessment.taxableIncomeRials)
                                  : r.fieldInputs.taxableIncomeRials,
                              article105IncentiveRials:
                                previousAssessment.article105IncentiveRials !==
                                undefined
                                  ? String(
                                      previousAssessment.article105IncentiveRials,
                                    )
                                  : r.fieldInputs.article105IncentiveRials,
                              assessedTaxRials:
                                previousAssessment.assessedTaxRials !== undefined
                                  ? String(previousAssessment.assessedTaxRials)
                                  : r.fieldInputs.assessedTaxRials,
                              taxPenaltiesRials:
                                previousAssessment.taxPenaltiesRials !==
                                undefined
                                  ? String(previousAssessment.taxPenaltiesRials)
                                  : r.fieldInputs.taxPenaltiesRials,
                              taxExemptionRials:
                                previousAssessment.taxExemptionRials !==
                                undefined
                                  ? String(previousAssessment.taxExemptionRials)
                                  : r.fieldInputs.taxExemptionRials,
                              paidTaxRials:
                                previousAssessment.paidTaxRials !== undefined
                                  ? String(previousAssessment.paidTaxRials)
                                  : r.fieldInputs.paidTaxRials,
                              goodComplianceRewardRials:
                                previousAssessment.goodComplianceRewardRials !==
                                undefined
                                  ? String(
                                      previousAssessment.goodComplianceRewardRials,
                                    )
                                  : r.fieldInputs.goodComplianceRewardRials,
                            },
                          }));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-warning)]/40 px-2.5 py-1 text-[11px] font-bold text-[var(--p-warning-text)] hover:bg-[var(--p-warning-bg)]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>کپی ارقام قبلی</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Tax-Type Switch Confirmation Prompt */}
                {pendingTaxTypeSwitch && (
                  <div className="rounded-2xl bg-[var(--p-warning-bg)] border border-[var(--p-warning)]/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2 text-xs text-[var(--p-warning-text)]">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          تغییر نوع مالیات به «{pendingTaxTypeSwitch}»
                        </p>
                        <p className="text-[11px] mt-0.5 opacity-90">
                          {rows.length > 1
                            ? 'نوع مالیات جدید سالانه است؛ سطرهای فصلی اضافی و انتخاب فصل پاک می‌شوند و اطلاعات سطر اول بدون تغییر حفظ می‌گردد. ادامه می‌دهید؟'
                            : 'فیلد «فصل» در نوع مالیات جدید وجود ندارد و مقدار انتخاب‌شدهٔ آن پاک می‌شود؛ سایر فیلدهای مشترک بدون تغییر حفظ می‌شوند. ادامه می‌دهید؟'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => applyTaxTypeSwitch(pendingTaxTypeSwitch)}
                        className="rounded-lg bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3 py-1.5 text-xs font-bold"
                      >
                        تأیید و تغییر نوع
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingTaxTypeSwitch(null)}
                        className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)]"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {isNewCaseDetailsStep &&
                  !isSeasonalTax &&
                  rows[0] &&
                  renderUniquenessFeedback(rows[0])}

                {/* ==================== CARD 1: مشخصات پایه و تاریخ‌های ابلاغ (edit/view; new-case seasonal keeps فصل‌بندی) ==================== */}
                {(!isNewCaseDetailsStep || (isSeasonalTax && !isFourSeasonTax)) && (
                <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--p-border)]/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-md bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-xs font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                        ۱
                      </span>
                      <h2 className="text-[15px] font-bold text-[var(--p-text)] truncate">
                        {isNewCaseDetailsStep
                          ? 'فصل‌بندی برگ‌ها'
                          : 'مشخصات پایه و تاریخ‌های ابلاغ'}
                      </h2>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-[11px] font-bold shrink-0">
                      الزامی
                    </span>
                  </div>

                  {/* 3-Column Core Identity Row: نوع مالیات | سال مالی | نوع برگ مالیاتی */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-start">
                    {!isNewCaseDetailsStep && (
                      <>
                    {/* 1) Tax Type */}
                    <div className="min-w-0">
                      <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                        نوع مالیات <span className="text-[var(--p-error)]">*</span>
                      </label>
                      <select
                        disabled={!isEditing}
                        value={taxType}
                        onChange={(e) => handleTaxTypeSelect(e.target.value)}
                        className={`w-full h-9 rounded-xl border bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] disabled:opacity-60 ${
                          fieldErrors.taxType
                            ? 'border-[var(--p-error)]'
                            : 'border-[var(--p-border)]'
                        }`}
                      >
                        <option value="">انتخاب نوع مالیات...</option>
                        {TAX_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      {renderFieldError('taxType')}
                    </div>

                    {/* 2) Fiscal Year */}
                    <div
                      className={`min-w-0 ${!isEditing ? 'pointer-events-none opacity-80' : ''}`}
                    >
                      <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                        سال مالی <span className="text-[var(--p-error)]">*</span>
                      </label>
                      <FiscalYearCombobox
                        compact
                        value={fiscalYear}
                        placeholder="انتخاب سال مالی..."
                        onChange={(yr) => {
                          setFiscalYear(yr);
                          clearFieldError('fiscalYear');
                        }}
                      />
                      {renderFieldError('fiscalYear')}
                    </div>
                      </>
                    )}

                    {/* 3) Document Type (read-only derived from tax type) */}
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="block text-xs font-semibold text-[var(--p-text)] truncate">
                          نوع برگ مالیاتی{' '}
                          <span className="text-[var(--p-error)]">*</span>
                        </label>
                        {!isSeasonalTax &&
                          !isLegacySimpleDoc &&
                          rows[0] &&
                          documentType &&
                          !initialCase?.parentCaseId && (
                            <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--p-text-muted)] cursor-pointer select-none shrink-0">
                              <input
                                type="checkbox"
                                disabled={!isEditing}
                                checked={rows[0].isSupplementary}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  updateRow(rows[0].rowId, (r) => ({
                                    ...r,
                                    isSupplementary: checked,
                                  }));
                                  clearFieldError(
                                    rowErrKey(rows[0].rowId, 'uniqueness'),
                                  );
                                }}
                                className="rounded border-[var(--p-border)] bg-[var(--p-surface-card)] accent-[var(--p-primary)]"
                              />
                              <span>متمم</span>
                            </label>
                          )}
                      </div>
                      <input
                        type="text"
                        readOnly
                        value={
                          documentType
                            ? !isSeasonalTax && rows[0]?.isSupplementary
                              ? `${documentType} متمم`
                              : isSeasonalTax &&
                                  rows.length > 0 &&
                                  rows.every((r) => r.isSupplementary)
                                ? `${documentType} متمم`
                                : documentType
                            : 'بر اساس نوع مالیات'
                        }
                        className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-container)] px-2.5 text-xs font-semibold text-[var(--p-text-muted)] focus:outline-none"
                      />
                      {isLegacyNonRegistrationDoc && (
                        <p className="mt-0.5 text-[10px] text-[var(--p-text-muted)]">
                          نوع برگهٔ پروندهٔ قدیمی حفظ شده است.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Document Number & Dates (3-column compact row for annual; multi-row for seasonal) */}
                  {isSeasonalTax && !initialCase && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-bold text-[var(--p-text)]">
                        سطرهای فصلی برگه ({toPersianDigits(rows.length)})
                      </span>
                      <button
                        type="button"
                        disabled={
                          !isEditing || rows.length >= TAX_SEASONS.length * 2
                        }
                        onClick={handleAddSeasonalRow}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--p-tertiary)]/45 bg-[var(--p-tertiary-bg)] hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed px-2.5 h-8 text-xs font-semibold text-[var(--p-tertiary-text)] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>افزودن سطر فصل</span>
                      </button>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {rows.map((row, idx) => {
                      const rowDue =
                        computeDueDate(row.notificationDate, objectionDays) ||
                        (initialCase && idx === 0 ? initialCase.dueDate : '');
                      const isDupDoc = getRowDuplicateDocWarning(row);
                      const seasonErrKey = rowErrKey(row.rowId, 'season');
                      const docNumErrKey = rowErrKey(
                        row.rowId,
                        'documentNumber',
                      );
                      const issueErrKey = rowErrKey(row.rowId, 'issueDate');
                      const notifErrKey = rowErrKey(
                        row.rowId,
                        'notificationDate',
                      );
                      const rowLocked = Boolean(lockedRowIds[row.rowId]);
                      const rowActivelyEditing = isEditing && !rowLocked;
                      const hideRowBasicFields = isNewCaseDetailsStep && idx === 0;

                      return (
                        <div
                          key={row.rowId}
                          className={
                            isSeasonalTax
                              ? 'rounded-xl border border-[var(--p-border)]/70 bg-[var(--p-surface-low)]/75 p-2.5'
                              : ''
                          }
                        >
                          <div
                            className={`grid grid-cols-1 sm:grid-cols-3 ${
                              isSeasonalTax ? 'lg:grid-cols-12' : ''
                            } gap-2.5 items-start`}
                          >
                            {/* Season Dropdown (ONLY seasonal) */}
                            {isSeasonalTax && (
                              <div className="min-w-0 lg:col-span-2">
                                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                  فصل{' '}
                                  <span className="text-[var(--p-error)]">*</span>
                                </label>
                                <select
                                  disabled={!rowActivelyEditing}
                                  value={row.season}
                                  onChange={(e) => {
                                    const nextSeason = e.target.value as
                                      | TaxSeason
                                      | '';
                                    updateRow(row.rowId, (r) => ({
                                      ...r,
                                      season: nextSeason,
                                    }));
                                    clearFieldError(seasonErrKey);
                                  }}
                                  aria-label={`فصل سطر ${toPersianDigits(idx + 1)}`}
                                  className={`w-full h-9 rounded-xl border bg-[var(--p-surface-card)] px-2 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 disabled:opacity-60 ${
                                    fieldErrors[seasonErrKey]
                                      ? 'border-[var(--p-error)]'
                                      : 'border-[var(--p-border)]'
                                  }`}
                                >
                                  <option value="">انتخاب فصل...</option>
                                  {TAX_SEASONS.map((s) => {
                                    const usedByOther = rows.some(
                                      (other) =>
                                        other.rowId !== row.rowId &&
                                        other.season === s &&
                                        other.isSupplementary ===
                                          row.isSupplementary,
                                    );
                                    return (
                                      <option
                                        key={s}
                                        value={s}
                                        disabled={usedByOther}
                                      >
                                        {usedByOther
                                          ? `${s} (انتخاب‌شده)`
                                          : s}
                                      </option>
                                    );
                                  })}
                                </select>
                                {!initialCase?.parentCaseId && (
                                  <label className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--p-text)] cursor-pointer select-none">
                                    <input
                                      type="checkbox"
                                      disabled={!rowActivelyEditing}
                                      checked={row.isSupplementary}
                                      onChange={(e) => {
                                        const checked = e.target.checked;
                                        updateRow(row.rowId, (r) => ({
                                          ...r,
                                          isSupplementary: checked,
                                        }));
                                        clearFieldError(
                                          rowErrKey(row.rowId, 'uniqueness'),
                                        );
                                        clearFieldError(seasonErrKey);
                                      }}
                                      className="rounded border-[var(--p-border)] accent-[var(--p-primary)]"
                                    />
                                    <span>متمم</span>
                                  </label>
                                )}
                                {renderFieldError(seasonErrKey)}
                              </div>
                            )}

                            {/* Document Number */}
                            {!hideRowBasicFields && (
                              <>
                            <div
                              className={`min-w-0 ${isSeasonalTax ? 'lg:col-span-3' : ''}`}
                            >
                              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                شماره برگ{' '}
                                <span className="text-[var(--p-error)]">*</span>
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                disabled={!rowActivelyEditing}
                                value={row.documentNumber}
                                onChange={(e) => {
                                  updateRow(row.rowId, (r) => ({
                                    ...r,
                                    documentNumber: e.target.value,
                                  }));
                                  clearFieldError(docNumErrKey);
                                }}
                                placeholder="402/9814"
                                className={`w-full h-9 rounded-xl border bg-[var(--p-surface-low)] px-2.5 text-xs font-mono-num text-left text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] disabled:opacity-60 ${
                                  fieldErrors[docNumErrKey]
                                    ? 'border-[var(--p-error)]'
                                    : isDupDoc
                                      ? 'border-[var(--p-warning)]'
                                      : 'border-[var(--p-border)]'
                                }`}
                              />
                              {renderFieldError(docNumErrKey)}
                              {isDupDoc && (
                                <p className="mt-1 flex items-start gap-1 text-[10px] font-medium text-[var(--p-warning-text)]">
                                  <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                                  <span>شماره برگ تکراری است.</span>
                                </p>
                              )}
                            </div>

                            {/* Issue Date */}
                            <div
                              className={`min-w-0 ${isSeasonalTax ? 'lg:col-span-2' : ''} ${!rowActivelyEditing ? 'pointer-events-none opacity-80' : ''}`}
                            >
                              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                تاریخ صدور{' '}
                                <span className="text-[var(--p-error)]">*</span>
                              </label>
                              <JalaliDatePicker
                                compact
                                value={row.issueDate}
                                placeholder="1403/08/25"
                                onChange={(nextIssue) => {
                                  updateRow(row.rowId, (r) => ({
                                    ...r,
                                    issueDate: nextIssue,
                                  }));
                                  clearFieldError(issueErrKey);
                                  if (row.notificationDate) {
                                    const err = validateNotificationDateValue(
                                      row.notificationDate,
                                      nextIssue,
                                    );
                                    setFieldErrors((prev) => {
                                      const next = {...prev};
                                      if (err) next[notifErrKey] = err;
                                      else delete next[notifErrKey];
                                      return next;
                                    });
                                  }
                                }}
                                ariaLabel="انتخاب تاریخ صدور شمسی"
                              />
                              {renderFieldError(issueErrKey)}
                            </div>

                            {/* Notification Date */}
                            <div
                              className={`min-w-0 ${isSeasonalTax ? 'lg:col-span-2' : ''} ${!rowActivelyEditing ? 'pointer-events-none opacity-80' : ''}`}
                            >
                              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                تاریخ ابلاغ{' '}
                                <span className="text-[var(--p-error)]">*</span>
                              </label>
                              <JalaliDatePicker
                                compact
                                value={row.notificationDate}
                                placeholder="1403/08/28"
                                onChange={(nextNotif) => {
                                  updateRow(row.rowId, (r) => ({
                                    ...r,
                                    notificationDate: nextNotif,
                                  }));
                                  const err = validateNotificationDateValue(
                                    nextNotif,
                                    row.issueDate,
                                  );
                                  setFieldErrors((prev) => {
                                    const next = {...prev};
                                    if (err) next[notifErrKey] = err;
                                    else delete next[notifErrKey];
                                    return next;
                                  });
                                }}
                                ariaLabel="انتخاب تاریخ ابلاغ شمسی"
                              />
                              {renderFieldError(notifErrKey)}
                            </div>
                              </>
                            )}

                            {/* Seasonal Row Due Date & Controls */}
                            {isSeasonalTax && (
                              <>
                                <div className="min-w-0 lg:col-span-2">
                                  <label className="block text-xs font-semibold text-[var(--p-warning-text)] mb-1">
                                    مهلت ({toPersianDigits(objectionDays)} روز)
                                  </label>
                                  <div className="w-full h-9 rounded-xl bg-[var(--p-warning-bg)]/70 border border-[var(--p-warning)]/35 px-2 flex items-center justify-between gap-1">
                                    <span className="font-mono-num text-[11px] font-bold text-[var(--p-warning-text)] tabular-nums truncate">
                                      {rowDue ? toPersianDigits(rowDue) : '—'}
                                    </span>
                                    <Lock
                                      className="w-3 h-3 text-[var(--p-warning-text)] shrink-0"
                                      aria-hidden="true"
                                    />
                                  </div>
                                  {rowDue && getMissingHolidayWarning(rowDue) && (
                                    <p className="text-[10px] text-[var(--p-warning-text)] mt-0.5 leading-snug">
                                      {getMissingHolidayWarning(rowDue)}
                                    </p>
                                  )}
                                </div>
                                <div className="min-w-0 lg:col-span-1 flex items-end justify-center gap-1 pt-5">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleRowEdit(row.rowId)}
                                    aria-label={
                                      rowActivelyEditing
                                        ? `تأیید سطر ${toPersianDigits(idx + 1)}`
                                        : `ویرایش سطر ${toPersianDigits(idx + 1)}`
                                    }
                                    className={`inline-flex items-center justify-center rounded-xl border px-1.5 h-9 text-xs font-semibold transition-colors ${
                                      rowActivelyEditing
                                        ? 'border-[var(--p-tertiary)]/50 bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)]'
                                        : 'border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)]'
                                    }`}
                                  >
                                    {rowActivelyEditing ? (
                                      <Check className="w-3.5 h-3.5" />
                                    ) : (
                                      <Edit3 className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      initialCase
                                        ? Boolean(deleteBlockedReason) ||
                                          !onDelete
                                        : !isEditing
                                    }
                                    onClick={() =>
                                      handleDeleteOrResetSeasonalRow(row.rowId)
                                    }
                                    aria-label={`حذف سطر ${toPersianDigits(idx + 1)}`}
                                    className="inline-flex items-center justify-center rounded-xl border border-[var(--p-error)]/30 bg-[var(--p-surface-card)] px-1.5 h-9 text-xs text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] disabled:opacity-40"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>

                                                    {/* Uniqueness & Supplementary Live Feedback Per Row */}
                          {renderUniquenessFeedback(row)}
                        </div>
                      );
                    })}
                  </div>

                  {/* Compact Notification Type Segmented Toggle Row */}
                  {!isNewCaseDetailsStep && (
                    <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1.5">
                    <span className="text-xs font-semibold text-[var(--p-text-muted)]">
                      نحوه ابلاغ برگ مالیاتی:
                    </span>
                    <div className="grid grid-cols-2 gap-2 sm:w-80">
                      {NOTIFICATION_TYPES.map((nt) => {
                        const active = notificationType === nt;
                        const label =
                          nt === 'واقعی'
                            ? 'ابلاغ واقعی / الکترونیک'
                            : 'ابلاغ قانونی';
                        return (
                          <button
                            key={nt}
                            type="button"
                            disabled={!isEditing}
                            onClick={() => {
                              setNotificationType(nt);
                              clearFieldError('notificationType');
                            }}
                            className={`rounded-xl border px-2.5 h-9 text-xs font-bold transition-colors disabled:opacity-60 ${
                              active
                                ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                                : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text-muted)] hover:bg-[var(--p-surface-container)]/70'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {renderFieldError('notificationType')}
                  {notificationType === 'قانونی' && (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-[var(--p-warning-text)]">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>آثار ابلاغ قانونی بر مهلت و قطعیت بررسی شود.</span>
                    </p>
                  )}
                    </>
                  )}

                </section>
                )}

                {/* ==================== CARD 2: ارقام مالیاتی (ریال) ==================== */}
                <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--p-border)]/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-md bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-xs font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                        ۲
                      </span>
                      <h2 className="text-[15px] font-bold text-[var(--p-text)]">
                        ارقام مالیاتی (ریال)
                      </h2>
                    </div>
                    <span className="text-[11px] font-medium text-[var(--p-text-muted)]">
                      {isSalaryTax
                        ? 'مالیات متعلق − مالیات پرداخت شده + جریمه‌های مواد ۱۹۷ و ۱۹۹'
                        : isVatTax
                          ? 'جمع کل = مانده اصل مالیات (فروش − خرید) + جریمه‌های مواد ۲۶، ۳۶ و ۳۷'
                          : isTerminalTax
                            ? 'جریمه قابل پرداخت = جریمه − میزان بخشودگی'
                            : isWithholdingTax
                              ? 'مالیات کل = مانده اصل مالیات (تکلیفی − پرداختی) + جمع جرائم متعلقه'
                              : isArticle169Tax
                                ? 'مبلغ جریمه = مبلغ مورد معامله × درصد جریمه'
                                : (activeConfig?.formulaDescription ??
                                  'مالیات متعلق + جرائم − (مشوق ۱۰۵ + بخشودگی + پرداختی + جوائز)')}
                    </span>
                  </div>

                  {!isSection2Visible && !taxType ? (
                    <p className="text-xs text-[var(--p-text-muted)] py-2">
                      پس از انتخاب نوع مالیات و سال مالی، محاسبهٔ زنده بدهی و ذخیره پرونده فعال می‌شود.
                    </p>
                  ) : !initialCase && isFourSeasonTax ? (
                    renderFourSeasonTabsSection()
                  ) : isVatTax && !isLegacySimpleDoc ? (
                    renderVatFinancialSection(rows[0])
                  ) : isTerminalTax && !isLegacySimpleDoc ? (
                    renderTerminalFinancialSection(rows[0])
                  ) : isSeasonalTax && !isLegacySimpleDoc ? (
                    renderSeasonalTableSection()
                  ) : (
                    renderSingleRowFinancialSection(rows[0])
                  )}
                </section>

                {/* ==================== Optional Advanced Start (Collapsible) ==================== */}
                {isSection2Visible &&
                  !initialCase &&
                  !isLegacySimpleDoc &&
                  !isCompactDetailsTax && (
                  <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-4 py-2.5 space-y-3">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--p-text)] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isAdvancedStart}
                        onChange={(e) => setIsAdvancedStart(e.target.checked)}
                        className="rounded border-[var(--p-border)] bg-[var(--p-surface-card)] accent-[var(--p-primary)] focus:ring-[var(--p-primary)]/40"
                      />
                      <span>
                        این پرونده قبلاً از مرحلهٔ برگ تشخیص / مطالبه جلوتر رفته است (اختیاری)
                      </span>
                    </label>

                    {isAdvancedStart && (
                      <div className="space-y-3 pt-1">
                        <p className="text-[11px] leading-relaxed text-[var(--p-text-muted)]">
                          مشخصات و ارقام برگ اولیه حفظ می‌شود و پرونده در مسیر رویدادمحور جدید از مرحلهٔ انتخاب‌شده ادامه می‌یابد.
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
                          <div className="md:col-span-2 xl:col-span-1">
                            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                              مرحلهٔ فعلی پرونده{' '}
                              <span className="text-[var(--p-error)]">*</span>
                            </label>
                            <select
                              value={advancedStage}
                              onChange={(e) => {
                                const nextStage = e.target
                                  .value as WorkflowStageId;
                                setAdvancedStage(nextStage);
                                const meta = ADVANCED_STAGE_OPTIONS.find(
                                  (o) => o.stage === nextStage,
                                );
                                if (meta && parseJalaliString(advancedActionDate)) {
                                  const nextDue = addDeadlineDays(
                                    advancedActionDate,
                                    meta.defaultDueDays,
                                  );
                                  if (nextDue) {
                                    setAdvancedDueDate(nextDue);
                                  }
                                }
                              }}
                              className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                            >
                              {ADVANCED_STAGE_OPTIONS.map((opt) => (
                                <option key={opt.stage} value={opt.stage}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                              تاریخ ثبت / ابلاغ مرحلهٔ فعلی{' '}
                              <span className="text-[var(--p-error)]">*</span>
                            </label>
                            <JalaliDatePicker
                              compact
                              value={advancedActionDate}
                              placeholder="تاریخ مرحله..."
                              onChange={(nextDate) => {
                                setAdvancedActionDate(nextDate);
                                clearFieldError('advancedActionDate');
                                if (parseJalaliString(nextDate) && !selectedAdvancedMeta.needsInviteFields) {
                                  const nextDue = addDeadlineDays(
                                    nextDate,
                                    selectedAdvancedMeta.defaultDueDays,
                                  );
                                  if (nextDue) {
                                    setAdvancedDueDate(nextDue);
                                    clearFieldError('advancedDueDate');
                                  }
                                }
                              }}
                              ariaLabel="تاریخ ثبت یا ابلاغ مرحله فعلی"
                            />
                            {renderFieldError('advancedActionDate')}
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                              مهلت اقدام / سررسید فعلی{' '}
                              <span className="text-[var(--p-error)]">*</span>
                            </label>
                            <JalaliDatePicker
                              compact
                              value={advancedDueDate}
                              placeholder="تاریخ مهلت فعلی..."
                              onChange={(nextDue) => {
                                setAdvancedDueDate(nextDue);
                                clearFieldError('advancedDueDate');
                              }}
                              ariaLabel="تاریخ مهلت فعلی پرونده"
                            />
                            {renderFieldError('advancedDueDate')}
                          </div>

                          {selectedAdvancedMeta.needsRef && (
                            <div>
                              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                {selectedAdvancedMeta.refLabel || 'شماره ابلاغ / رای'}{' '}
                                <span className="text-[var(--p-error)]">*</span>
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={advancedRefNumber}
                                onChange={(e) => {
                                  setAdvancedRefNumber(e.target.value);
                                  clearFieldError('advancedRefNumber');
                                }}
                                placeholder="شماره ابلاغیه..."
                                className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] px-2.5 text-xs font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                              />
                              {renderFieldError('advancedRefNumber')}
                            </div>
                          )}

                          {selectedAdvancedMeta.needsExpertFields && (
                            <div>
                              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                نام کارشناس{' '}
                                <span className="text-[var(--p-error)]">*</span>
                              </label>
                              <input
                                type="text"
                                value={advancedExpertName}
                                onChange={(e) => {
                                  setAdvancedExpertName(e.target.value);
                                  clearFieldError('advancedExpertName');
                                }}
                                placeholder="نام کارشناس..."
                                className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                              />
                              {renderFieldError('advancedExpertName')}
                            </div>
                          )}

                          {selectedAdvancedMeta.needsInviteFields && (
                            <>
                              <div>
                                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                  تاریخ جلسه رسیدگی{' '}
                                  <span className="text-[var(--p-error)]">*</span>
                                </label>
                                <JalaliDatePicker
                                  compact
                                  value={advancedHearingDate}
                                  placeholder="تاریخ جلسه..."
                                  onChange={(d) => {
                                    setAdvancedHearingDate(d);
                                    clearFieldError('advancedHearingDate');
                                    if (parseJalaliString(d)) {
                                      setAdvancedDueDate(d);
                                      clearFieldError('advancedDueDate');
                                    }
                                  }}
                                  ariaLabel="تاریخ جلسه رسیدگی هیأت"
                                />
                                {renderFieldError('advancedHearingDate')}
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                  ساعت رسیدگی{' '}
                                  <span className="text-[var(--p-error)]">*</span>
                                </label>
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={advancedHearingTime}
                                  onChange={(e) => {
                                    setAdvancedHearingTime(e.target.value);
                                    clearFieldError('advancedHearingTime');
                                  }}
                                  placeholder="10:00"
                                  className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] px-2.5 text-xs font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                                />
                                {renderFieldError('advancedHearingTime')}
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                  محل تشکیل جلسه (اختیاری)
                                </label>
                                <input
                                  type="text"
                                  value={advancedHearingLocation}
                                  onChange={(e) =>
                                    setAdvancedHearingLocation(e.target.value)
                                  }
                                  placeholder="مثلاً هیأت بدوی شماره ۳"
                                  className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                                />
                              </div>
                            </>
                          )}

                          {selectedAdvancedMeta.needsVerdictOutcome && (
                            <div>
                              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                نتیجه رای هیأت بدوی
                              </label>
                              <select
                                value={advancedVerdictOutcome}
                                onChange={(e) =>
                                  setAdvancedVerdictOutcome(
                                    e.target.value as 'confirm' | 'adjust',
                                  )
                                }
                                className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                              >
                                <option value="confirm">
                                  تایید عینی برگ تشخیص/مطالبه
                                </option>
                                <option value="adjust">
                                  تعدیل ارقام برگ تشخیص/مطالبه
                                </option>
                              </select>
                            </div>
                          )}

                          {selectedAdvancedMeta.needsParallelOrigin && (
                            <div>
                              <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                                مرجع نقض‌کننده
                              </label>
                              <select
                                value={advancedParallelOrigin}
                                onChange={(e) =>
                                  setAdvancedParallelOrigin(
                                    e.target.value as
                                      | 'supreme_council'
                                      | 'divan',
                                  )
                                }
                                className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                              >
                                <option value="supreme_council">
                                  شورای عالی مالیاتی
                                </option>
                                <option value="divan">دیوان عدالت اداری</option>
                              </select>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                )}
              </div>

              {/* ==================== LEFT COLUMN (4 cols): Attachment & Notes ==================== */}
              {!(isNewCaseDetailsStep && isCompactDetailsTax) && (
              <aside
                aria-label="پیوست و یادداشت"
                className="lg:col-span-4 min-w-0 flex flex-col gap-3"
              >
                {/* Card 3: Compact Attachment & Notes */}
                <section className="flex-1 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-[var(--p-border)]/70">
                    <span className="w-6 h-6 rounded-md bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-xs font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                      ۳
                    </span>
                    <h2 className="text-[15px] font-bold text-[var(--p-text)]">
                      پیوست برگ و یادداشت
                    </h2>
                  </div>

                  {/* Compact Horizontal Upload Strip */}
                  {singleRow && (
                    <>
                      {singleRow.selectedFile || singleRow.existingAttachment ? (
                        <div className="rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-3 py-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Paperclip className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[var(--p-text)] truncate">
                                {singleRow.selectedFile
                                  ? singleRow.selectedFile.name
                                  : singleRow.existingAttachment?.fileName}
                              </p>
                              <p className="text-[11px] text-[var(--p-text-muted)] font-mono-num">
                                {toPersianDigits(
                                  (
                                    (singleRow.selectedFile?.size ??
                                      singleRow.existingAttachment?.size ??
                                      0) / 1024
                                  ).toFixed(1),
                                )}{' '}
                                کیلوبایت
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {singleRow.existingAttachment &&
                              !singleRow.selectedFile &&
                              onPreviewAttachment && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onPreviewAttachment(
                                      singleRow.existingAttachment!,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] px-2 py-1 text-[11px] font-semibold text-[var(--p-primary-text)] hover:opacity-90"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>مشاهده</span>
                                </button>
                              )}
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateRow(singleRow.rowId, (r) => ({
                                    ...r,
                                    selectedFile: null,
                                    existingAttachment: undefined,
                                  }))
                                }
                                className="p-1.5 rounded-lg text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
                                aria-label="حذف فایل پیوست"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Upload className="w-5 h-5 text-[var(--p-primary-text)] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[var(--p-text)] truncate">
                                تصویر یا PDF {documentType || 'برگ تشخیص'}
                              </p>
                              <p className="text-[11px] text-[var(--p-text-muted)]">
                                حداکثر ۱۵ مگابایت
                              </p>
                            </div>
                          </div>
                          <label
                            className={`shrink-0 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-bold text-[var(--p-primary-text)] transition-colors ${
                              isEditing
                                ? 'cursor-pointer hover:bg-[var(--p-surface-container)]'
                                : 'opacity-60 cursor-not-allowed'
                            }`}
                          >
                            انتخاب فایل
                            <input
                              type="file"
                              disabled={!isEditing}
                              accept="image/*,.pdf,.doc,.docx"
                              onChange={(e) =>
                                handleRowFileChange(singleRow.rowId, e)
                              }
                              className="sr-only"
                            />
                          </label>
                        </div>
                      )}
                      {renderFieldError(
                        rowErrKey(singleRow.rowId, 'attachment'),
                      )}

                      {/* Audit Report Multi-File Attachments & Full-Screen Text Editor */}
                      <div className="pt-2 border-t border-[var(--p-border)]/70 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-[var(--p-text)] flex items-center gap-1.5">
                            <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
                            <span>گزارش رسیدگی</span>
                            {singleRow.existingAuditReportAttachments.length +
                              singleRow.selectedAuditReportFiles.length >
                              0 && (
                              <span className="rounded-md bg-[var(--p-surface-container)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--p-primary-text)] font-mono-num">
                                {toPersianDigits(
                                  singleRow.existingAuditReportAttachments
                                    .length +
                                    singleRow.selectedAuditReportFiles.length,
                                )}{' '}
                                فایل
                              </span>
                            )}
                          </label>
                          <label
                            className={`shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2 py-1 text-[11px] font-bold text-[var(--p-primary-text)] transition-colors ${
                              isEditing
                                ? 'cursor-pointer hover:bg-[var(--p-surface-container)]'
                                : 'opacity-60 cursor-not-allowed'
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>افزودن فایل</span>
                            <input
                              type="file"
                              multiple
                              disabled={!isEditing}
                              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                              onChange={(e) =>
                                handleRowAuditReportFilesChange(
                                  singleRow.rowId,
                                  e,
                                )
                              }
                              className="sr-only"
                            />
                          </label>
                        </div>

                        {singleRow.existingAuditReportAttachments.length ===
                          0 &&
                        singleRow.selectedAuditReportFiles.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 flex items-center gap-2 text-[11px] text-[var(--p-text-muted)]">
                            <Upload className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
                            <span>
                              امکان ضمیمه چندتایی عکس، PDF و فایل (حداکثر ۱۵
                              مگابایت برای هر فایل)
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                            {singleRow.existingAuditReportAttachments.map(
                              (att) => (
                                <div
                                  key={att.id}
                                  className="rounded-xl border border-[var(--p-primary)]/25 bg-[var(--p-surface-container)] px-2.5 py-1.5 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-bold text-[var(--p-text)] truncate">
                                        {att.fileName}
                                      </p>
                                      <p className="text-[10px] text-[var(--p-text-muted)] font-mono-num">
                                        {toPersianDigits(
                                          (att.size / 1024).toFixed(1),
                                        )}{' '}
                                        کیلوبایت
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {onPreviewAttachment && (
                                      <button
                                        type="button"
                                        onClick={() => onPreviewAttachment(att)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] px-1.5 py-1 text-[10px] font-semibold text-[var(--p-primary-text)] hover:opacity-90"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>مشاهده</span>
                                      </button>
                                    )}
                                    {isEditing && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveAuditReportExisting(
                                            singleRow.rowId,
                                            att.id,
                                          )
                                        }
                                        className="p-1 rounded-lg text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
                                        aria-label={`حذف ${att.fileName}`}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ),
                            )}
                            {singleRow.selectedAuditReportFiles.map(
                              (file, fileIdx) => (
                                <div
                                  key={`${file.name}-${file.size}-${fileIdx}`}
                                  className="rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-low)] px-2.5 py-1.5 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-bold text-[var(--p-text)] truncate">
                                        {file.name}
                                      </p>
                                      <p className="text-[10px] text-[var(--p-text-muted)] font-mono-num">
                                        {toPersianDigits(
                                          (file.size / 1024).toFixed(1),
                                        )}{' '}
                                        کیلوبایت · آماده ذخیره
                                      </p>
                                    </div>
                                  </div>
                                  {isEditing && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveAuditReportNew(
                                          singleRow.rowId,
                                          fileIdx,
                                        )
                                      }
                                      className="p-1 rounded-lg text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] shrink-0"
                                      aria-label={`حذف ${file.name}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              ),
                            )}
                          </div>
                        )}
                        {renderFieldError(
                          rowErrKey(singleRow.rowId, 'auditReport'),
                        )}

                        <button
                          type="button"
                          onClick={() => openAuditReportEditor(singleRow)}
                          className="w-full rounded-xl border border-[var(--p-primary)]/35 bg-[var(--p-surface-container)] hover:border-[var(--p-primary)] px-3 py-2 flex items-center justify-between gap-2 text-right transition-colors"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
                            <span className="text-[11px] font-bold text-[var(--p-primary-text)] leading-snug">
                              متن گزارش رسیدگی (میتوانید فایل متنی را در اینجا
                              ذخیره کنید)
                            </span>
                          </span>
                          <span className="shrink-0 rounded-md bg-[var(--p-surface-card)] border border-[var(--p-border)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--p-text-muted)]">
                            {singleRow.auditReportText.trim().length > 0
                              ? isEditing
                                ? 'ویرایش متن'
                                : 'مشاهده متن'
                              : isEditing
                                ? 'ثبت متن'
                                : 'خالی'}
                          </span>
                        </button>
                      </div>

                      <div className="flex-1 flex flex-col min-h-[88px]">
                        <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                          یادداشت و توضیحات پرونده
                        </label>
                        <textarea
                          rows={3}
                          disabled={!isEditing}
                          value={singleRow.notes}
                          onChange={(e) =>
                            updateRow(singleRow.rowId, (r) => ({
                              ...r,
                              notes: e.target.value,
                            }))
                          }
                          placeholder="توضیحات تکمیلی، شماره پرونده ممیزی یا نکات جلسه..."
                          className="w-full flex-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] disabled:opacity-60 resize-none"
                        />
                      </div>
                    </>
                  )}
                </section>
              </aside>
              )}
            </div>
          );
        })()}
      </form>

      {/* Compact Delete Action Bar (shown ONLY when viewing/editing an existing case) */}
      {initialCase && (deleteBlockedReason || onDelete) && (
        <footer className="shrink-0 bg-[var(--p-surface-card)] border-t border-[var(--p-border)] px-4 lg:px-6 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            {deleteBlockedReason ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-1 text-xs text-[var(--p-text-muted)]">
                <Lock className="w-3.5 h-3.5 text-[var(--p-warning)] shrink-0" />
                <span>{deleteBlockedReason}</span>
              </div>
            ) : (
              onDelete &&
              (confirmDelete ? (
                <div className="flex items-center gap-2 rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/30 px-3 py-1">
                  <span className="text-xs font-semibold text-[var(--p-error-text)]">
                    حذف قطعی پرونده؟
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(initialCase.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-error)] hover:opacity-90 text-white px-2.5 py-1 text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تأیید حذف</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2 py-1 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)]"
                  >
                    لغو
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-error)]/30 text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] px-3 py-1.5 text-xs font-semibold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف پرونده</span>
                </button>
              ))
            )}
          </div>
        </footer>
      )}

      {/* Full-Screen Audit Report Text Editor */}
      {auditReportEditorRowId !== null && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="متن گزارش رسیدگی"
          className="fixed inset-0 z-[70] w-screen h-dvh bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col overflow-hidden"
        >
          <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[var(--p-surface-container)] text-[var(--p-primary-text)] inline-flex items-center justify-center shrink-0">
                <FileText className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
                  متن گزارش رسیدگی
                </h2>
                <p className="text-[11px] text-[var(--p-text-muted)] truncate">
                  میتوانید متن بلند گزارش رسیدگی را در اینجا تایپ یا پیست کنید.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={cancelAuditReportEditor}
                    className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                  >
                    انصراف
                  </button>
                  <button
                    type="button"
                    onClick={saveAuditReportEditor}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs font-bold transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {auditReportEditorHadSavedText ? 'ثبت تغییرات' : 'ثبت'}
                    </span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={cancelAuditReportEditor}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                >
                  <X className="w-4 h-4" />
                  <span>بستن</span>
                </button>
              )}
            </div>
          </header>

          <div className="flex-1 min-h-0 flex flex-col p-4 sm:p-6">
            <textarea
              dir="rtl"
              autoFocus={isEditing}
              readOnly={!isEditing}
              value={auditReportEditorDraft}
              onChange={(e) => setAuditReportEditorDraft(e.target.value)}
              placeholder="متن کامل گزارش رسیدگی را اینجا تایپ یا پیست کنید..."
              className="flex-1 w-full min-h-0 rounded-2xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-4 sm:p-6 text-sm leading-8 text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] resize-none overflow-y-auto"
            />
          </div>

          <footer className="shrink-0 bg-[var(--p-surface-card)] border-t border-[var(--p-border)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--p-text-muted)] font-mono-num">
              {toPersianDigits(auditReportEditorDraft.length)} نویسه
            </span>
            <div className="flex items-center gap-2">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={cancelAuditReportEditor}
                    className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                  >
                    انصراف
                  </button>
                  <button
                    type="button"
                    onClick={saveAuditReportEditor}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs font-bold transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {auditReportEditorHadSavedText ? 'ثبت تغییرات' : 'ثبت'}
                    </span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={cancelAuditReportEditor}
                  className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                >
                  بستن
                </button>
              )}
            </div>
          </footer>
        </div>
      )}
    </div>
  );
};
