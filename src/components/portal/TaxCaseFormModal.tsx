import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  Check,
  Copy,
  Edit3,
  Eye,
  FileText,
  FolderOpen,
  History,
  Info,
  Lock,
  Paperclip,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DebtCalculationResult,
  DEFAULT_OBJECTION_DEADLINE_DAYS,
  FinancialFieldKey,
  getTaxTypeFormConfig,
} from '../../config/taxCaseFormConfig';
import {
  AttachmentMeta,
  Article193BooksPenaltyKind,
  DECLARATION_FILING_STATUS_OPTIONS,
  DeclarationFilingStatus,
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
import {getDefaultDeclarationDeadline} from '../../utils/article190';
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
  addDaysToJalali,
  compareJalaliDates,
  formatRials,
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

// Fields moved to the separate quick "penalties & debt" form (TaxCaseQuickItemsModal).
// They stay in form state and are saved unchanged; only their inputs moved.
const QUICK_ITEMS_TEXT =
  'می‌توانید با ثبت جرائم و سایر موارد درج شده در برگ تشخیص، جرائم بروز و مبلغ کلی بدهی خود را به صورت لحظه‌ای داشته باشید';

const QUICK_FORM_FIELD_KEYS: ReadonlySet<FinancialFieldKey> = new Set([
  'article105IncentiveRials',
  'taxPenaltiesRials',
  'taxExemptionRials',
  'paidTaxRials',
  'goodComplianceRewardRials',
]);

interface CaseRowDraft {
  rowId: string;
  season: TaxSeason | '';
  isSupplementary: boolean;
  documentNumber: string;
  issueDate: string;
  notificationDate: string;
  fieldInputs: Record<FinancialFieldKey, string>;
  legacyAmountInput: string;
  notes: string;
  selectedFile: File | null;
  existingAttachment?: AttachmentMeta;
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
  const parsed = parseJalaliString(notificationStr);
  if (!parsed) return '';
  return addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, deadlineDays);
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
    paidTaxRials: strOrEmpty(source?.paidTaxRials, '0'),
    goodComplianceRewardRials: strOrEmpty(source?.goodComplianceRewardRials, '0'),
  };
}

function createRowDraft(source?: Partial<TaxCase> | null): CaseRowDraft {
  return {
    rowId: createRowId(),
    season: source?.season ?? '',
    isSupplementary: Boolean(source?.isSupplementary),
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
  };
}

// Short hover hint for each penalty item (max 6 words).
const PenaltyHintLabel: React.FC<{label: string; hint: string}> = ({
  label,
  hint,
}) => (
  <span className="relative inline-flex max-w-full align-top">
    <label className="block text-[10px] font-semibold text-[#F4EAD5]/80 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1 truncate cursor-help">
      {label}
    </label>
    <span
      role="tooltip"
      className="pointer-events-none absolute bottom-full right-0 z-50 mb-0.5 hidden group-hover:block whitespace-nowrap rounded-lg bg-[#0B1226] px-2 py-1 text-[10px] font-medium text-white shadow-lg ring-1 ring-white/20 aizome:bg-[#16203B]"
    >
      {hint}
    </span>
  </span>
);

export const TaxCaseFormModal: React.FC<TaxCaseFormModalProps> = ({
  businessId,
  businessName,
  businessEntityType,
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
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, onClose);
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

  // Article 190 QMM declaration filing fields (shown for مالیات بر عملکرد برگ تشخیص / برگ مطالبه)
  const [declarationFilingStatus, setDeclarationFilingStatus] = useState<
    DeclarationFilingStatus | ''
  >(
    initialCase?.declarationFilingStatus ??
      draftTemplate?.declarationFilingStatus ??
      'timely',
  );
  const [declarationDeadlineDate, setDeclarationDeadlineDate] = useState<string>(
    initialCase?.declarationDeadlineDate ??
      draftTemplate?.declarationDeadlineDate ??
      getDefaultDeclarationDeadline(
        initialCase?.fiscalYear ?? draftTemplate?.fiscalYear ?? null,
        businessEntityType,
      ),
  );
  const [deadlineManuallyEdited, setDeadlineManuallyEdited] = useState<boolean>(
    Boolean(
      initialCase?.declarationDeadlineDate ??
        draftTemplate?.declarationDeadlineDate,
    ),
  );
  const [declaredTaxInput, setDeclaredTaxInput] = useState<string>(
    initialCase?.declaredTaxRials !== undefined
      ? String(initialCase.declaredTaxRials)
      : draftTemplate?.declaredTaxRials !== undefined
        ? String(draftTemplate.declaredTaxRials)
        : '',
  );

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

  const [isQuickItemsOpen, setIsQuickItemsOpen] = useState<boolean>(true);

  // Section 1 - Row 2 & Row-level details (1 row for annual / edit; multi-row for seasonal new registration)
  const [rows, setRows] = useState<CaseRowDraft[]>(() => [
    createRowDraft(initialCase ?? draftTemplate),
  ]);
  const [lockedRowIds, setLockedRowIds] = useState<Record<string, boolean>>({});

  // Active config per selected tax type
  const activeConfig = useMemo(() => getTaxTypeFormConfig(taxType), [taxType]);
  const isSeasonalTax = activeConfig?.periodType === 'seasonal';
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
        let baseRows =
          nextConfig.periodType === 'annual' ? [prev[0]] : [...prev];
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditing || saving || pendingSavePayload) return;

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

    if (
      taxType === 'مالیات بر عملکرد' &&
      isAssessmentDocument(effectiveDocType)
    ) {
      if (!initialCase && !declarationFilingStatus) {
        errors.declarationFilingStatus =
          'لطفاً وضعیت تسلیم اظهارنامه (به‌موقع، خارج از موعد یا عدم تسلیم) را مشخص کنید.';
      }
      if (declarationFilingStatus && !parseJalaliString(declarationDeadlineDate)) {
        errors.declarationDeadlineDate =
          'تاریخ انقضای مهلت تسلیم اظهارنامه معتبر نیست.';
      }
    }

    // Per-row validations (Row 2 specs + Uniqueness/Supplementary + Row financials)
    const seenKeys = new Set<string>();
    const rowFinancialMaps: Record<
      string,
      Partial<Record<FinancialFieldKey, number>>
    > = {};

    for (const row of rows) {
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
          for (const f of activeConfig.fields) {
            const raw = row.fieldInputs[f.key];
            const parsed = parseGroupedNumber(raw);
            if (hideMovedFields && QUICK_FORM_FIELD_KEYS.has(f.key)) {
              // Inputs live in the optional penalties/debt panel; never block submit.
              parsedFinancialValues[f.key] = parsed ?? f.defaultValue;
            } else if (f.required && parsed === undefined) {
              errors[rowErrKey(row.rowId, f.key)] =
                `وارد کردن «${f.label}» الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).`;
            } else {
              parsedFinancialValues[f.key] = parsed ?? f.defaultValue;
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
          article105IncentiveRials: isLegacySimpleDoc
            ? initialCase?.article105IncentiveRials
            : parsedFinancialValues.article105IncentiveRials,
          assessedTaxRials: isLegacySimpleDoc
            ? initialCase?.assessedTaxRials
            : parsedFinancialValues.assessedTaxRials,
          taxPenaltiesRials: isLegacySimpleDoc
            ? parseGroupedNumber(row.fieldInputs.taxPenaltiesRials)
            : parsedFinancialValues.taxPenaltiesRials,
          taxExemptionRials: isLegacySimpleDoc
            ? initialCase?.taxExemptionRials
            : parsedFinancialValues.taxExemptionRials,
          paidTaxRials: isLegacySimpleDoc
            ? initialCase?.paidTaxRials
            : parsedFinancialValues.paidTaxRials,
          goodComplianceRewardRials: isLegacySimpleDoc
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
          stageAttachments:
            initialCase?.stageAttachments ?? draftTemplate?.stageAttachments,
          engine:
            !initialCase && isAdvancedStart
              ? 'events'
              : initialCase?.engine,
          events: resolvedInitialEventsEngine,
          payments: initialCase?.payments,
          specialistReferrals: initialCase?.specialistReferrals,
          declarationFilingStatus:
            taxType === 'مالیات بر عملکرد' && declarationFilingStatus
              ? declarationFilingStatus
              : initialCase?.declarationFilingStatus,
          declarationDeadlineDate:
            taxType === 'مالیات بر عملکرد' &&
            parseJalaliString(declarationDeadlineDate)
              ? declarationDeadlineDate
              : initialCase?.declarationDeadlineDate,
          declaredTaxRials:
            taxType === 'مالیات بر عملکرد' &&
            declarationFilingStatus === 'timely'
              ? parseGroupedNumber(declaredTaxInput)
              : taxType === 'مالیات بر عملکرد' &&
                  (declarationFilingStatus === 'late' ||
                    declarationFilingStatus === 'not_filed')
                ? 0
                : initialCase?.declaredTaxRials,
          article192HasConcealment: initialCase?.article192HasConcealment,
          article192TaxpayerGroup: initialCase?.article192TaxpayerGroup,
          article192BaseMode: initialCase?.article192BaseMode,
          article192ConcealedIncomeRials:
            initialCase?.article192ConcealedIncomeRials,
          article192TaxRatePercent: initialCase?.article192TaxRatePercent,
          article192DirectTaxRials: initialCase?.article192DirectTaxRials,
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

  const hideMovedFields = activeConfig?.periodType !== 'seasonal';
  const primaryFields =
    activeConfig?.fields.filter(
      (f) =>
        f.group === 'primary' &&
        !(hideMovedFields && QUICK_FORM_FIELD_KEYS.has(f.key)),
    ) ?? [];
  const deductionFields =
    activeConfig?.fields.filter(
      (f) =>
        f.group === 'deductions' &&
        !(hideMovedFields && QUICK_FORM_FIELD_KEYS.has(f.key)) &&
        !(taxType === 'مالیات بر عملکرد'),
    ) ?? [];

  const renderFieldError = (key: string) => {
    const msg = fieldErrors[key];
    if (!msg) return null;
    return (
      <p
        data-field-error="true"
        className="mt-1 flex items-start gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 aizome:text-rose-400"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>{msg}</span>
      </p>
    );
  };

  const renderSeasonalTableSection = () => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20">
      <table className="w-full text-right border-collapse">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 bg-slate-50 dark:bg-slate-950/70 aizome:bg-[#151E3A] text-[11px] font-bold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]">
            <th className="py-2 px-2.5 whitespace-nowrap min-w-[92px]">فصل</th>
            {primaryFields.map((field) => (
              <th
                key={field.key}
                className="py-2 px-2 min-w-[126px] leading-snug"
              >
                <span>{field.label}</span>{' '}
                {field.required && <span className="text-rose-600 aizome:text-rose-400">*</span>}
              </th>
            ))}
            <th className="py-2 px-2 whitespace-nowrap min-w-[132px]">
              کسورات (اختیاری)
            </th>
            <th className="py-2 px-2 whitespace-nowrap min-w-[148px] text-teal-800 dark:text-teal-300 aizome:text-[#FF7A40]">
              بدهی مالیاتی (خودکار)
            </th>
            <th className="py-2 px-2 whitespace-nowrap min-w-[130px]">
              توضیحات (اختیاری)
            </th>
            <th className="py-2 px-2 whitespace-nowrap min-w-[118px]">
              پیوست (اختیاری)
            </th>
            <th className="py-2 px-2 text-center whitespace-nowrap min-w-[92px]">
              عملیات
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 aizome:divide-[#DCDFE0]/15 text-xs">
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
                <tr className="align-top bg-[#FAF4E6] dark:bg-[#0E1630] hover:bg-[#F4EAD5]/70 dark:hover:bg-[#111B3D]/50 aizome:bg-[#222F55] aizome:hover:bg-[#273661]">
                  {/* Season Label Cell */}
                  <td className="py-2.5 px-2.5 whitespace-nowrap">
                    {rowHasSeason ? (
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#273661] border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 px-2 py-1 text-[11px] font-extrabold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#DCDFE0]">
                          <span>فصل {row.season}</span>
                          {row.isSupplementary && (
                            <span className="text-[#1E3B2F]/80 dark:text-[#FF9240] aizome:text-[#FF7A40]">
                              · متمم
                            </span>
                          )}
                        </span>
                        {row.documentNumber && (
                          <div className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65 font-mono-num">
                            {toPersianDigits(row.documentNumber)}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 aizome:text-amber-300 leading-snug">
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
                    <div className="w-full rounded-xl border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/20 bg-slate-50/80 dark:bg-slate-950/70 aizome:bg-[#151E3A] px-2.5 py-1.5 min-h-[36px] flex items-center justify-between gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]">
                      <span className="truncate tabular-nums">
                        {rowHasSeason
                          ? formatRials(debtCalculation.totalDeductions)
                          : '—'}
                      </span>
                    </div>
                  </td>

                  {/* Read-only Auto Tax Debt Cell */}
                  <td className="py-2 px-1.5">
                    <div className="rounded-xl border border-teal-200 dark:border-teal-800 aizome:border-[#FF5B14]/45 bg-teal-50/75 dark:bg-teal-950/35 aizome:bg-[#273661] px-2.5 py-1.5 min-h-[36px] flex items-center justify-between gap-1.5">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0] tabular-nums truncate">
                        {formatRials(debtCalculation.finalDebt)}
                      </span>
                      <Lock
                        className="w-3 h-3 text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    {debtCalculation.deductionsExceedDebt && (
                      <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 aizome:text-amber-300">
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
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-2.5 py-1.5 min-h-[36px] text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] disabled:bg-slate-100 dark:disabled:bg-slate-900 aizome:disabled:bg-[#16203B]"
                    />
                  </td>

                  {/* Optional Attachment Cell */}
                  <td className="py-2 px-1.5">
                    {row.selectedFile || row.existingAttachment ? (
                      <div className="rounded-xl border border-teal-200 dark:border-teal-800 aizome:border-[#DCDFE0]/25 bg-teal-50/60 dark:bg-teal-950/30 aizome:bg-[#16203B] px-2 py-1 min-h-[36px] flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-teal-900 dark:text-teal-200 aizome:text-[#DCDFE0] truncate max-w-[70px]">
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
                                className="p-0.5 rounded text-teal-700 dark:text-teal-300 aizome:text-[#FF7A40] hover:bg-teal-100 dark:hover:bg-teal-900/40 aizome:hover:bg-[#273661]"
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
                              className="p-0.5 rounded text-rose-600 aizome:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/40 aizome:hover:bg-rose-950/40 shrink-0"
                              aria-label="حذف فایل پیوست"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <label
                        className={`w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 bg-slate-50 dark:bg-slate-950/60 aizome:bg-[#151E3A] px-2 py-1.5 min-h-[36px] flex items-center justify-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 ${
                          !inputsDisabled
                            ? 'cursor-pointer hover:border-teal-600 aizome:hover:border-[#FF5B14]'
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
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 hover:bg-teal-100 aizome:border-[#FF5B14] aizome:bg-[#273661] aizome:text-[#FF7A40] aizome:hover:bg-[#2C3C69]'
                            : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:border-teal-600 hover:text-teal-700 aizome:hover:border-[#FF5B14] aizome:hover:text-[#FF7A40]'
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
                        className="inline-flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 aizome:border-rose-500/40 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-2 py-1.5 min-h-[36px] text-rose-600 aizome:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 aizome:hover:bg-rose-950/35 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>

                {/* Always-Visible Inline Deductions Sub-row */}
                {rowHasSeason && (
                  <tr className="bg-slate-50/90 dark:bg-slate-950/60 aizome:bg-[#16203B]">
                    <td
                      colSpan={primaryFields.length + 6}
                      className="px-3 py-2.5 border-t border-dashed border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/15"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] shrink-0">
                          کسورات فصل {row.season} (در صورت وجود — پیش‌فرض صفر):
                        </span>
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-[260px]">
                          {deductionFields.map((field) => {
                            const errKey = rowErrKey(row.rowId, field.key);
                            return (
                              <div key={field.key} className="min-w-0">
                                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1">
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

  const renderSingleRowFinancialSection = (row: CaseRowDraft) => {
    const debtCalculation = rowDebtMap[row.rowId] ?? {
      grossLiability: 0,
      totalDeductions: 0,
      rawDebt: 0,
      finalDebt: 0,
      deductionsExceedDebt: false,
    };

    const visiblePrimaryFields =
      taxType === 'مالیات بر عملکرد'
        ? primaryFields.filter((f) => f.key !== 'article105IncentiveRials')
        : primaryFields;

    return (
      <div className="space-y-5">
        {isLegacySimpleDoc ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                مبلغ برگه ({documentType}) (ریال){' '}
                {documentType !== 'دعوت‌نامه ارائه مدارک' && (
                  <span className="text-rose-600 aizome:text-rose-400">*</span>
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
        ) : (
          <>
            {/* Config-Driven Primary Financial Fields (clean compact grid) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
              {visiblePrimaryFields.map((field) => {
                const errKey = rowErrKey(row.rowId, field.key);
                return (
                  <div key={field.key} className="min-w-0">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5 truncate">
                      {(taxType === 'مالیات بر عملکرد' && field.key === 'taxPenaltiesRials'
                        ? 'جرایم مالیاتی تا تاریخ صدور برگ تشخیص'
                        : field.label)}{' '}
                      {field.required && (
                        <span className="text-rose-600 aizome:text-rose-400">*</span>
                      )}
                    </label>
                    {taxType === 'مالیات بر عملکرد' &&
                      field.key === 'taxPenaltiesRials' && (
                        <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60">
                          جمع کل جرائم مالیاتی برگ تشخیص را یکجا وارد کنید.
                        </p>
                      )}
                    <FormattedNumberInput
                      compact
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
                      disabled={!isEditing}
                      ariaLabel={field.label}
                      className={fieldErrors[errKey] ? 'border-rose-500' : ''}
                    />
                    {renderFieldError(errKey)}
                  </div>
                );
              })}
            </div>

            {taxType === 'مالیات بر عملکرد' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
                {/* سایر کسورات (combined) */}
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5 truncate">
                    سایر کسورات (ریال)
                  </label>
                  <FormattedNumberInput
                    compact
                    value={(() => {
                      const a =
                        parseGroupedNumber(
                          row.fieldInputs.article105IncentiveRials,
                        ) ?? 0;
                      const e =
                        parseGroupedNumber(
                          row.fieldInputs.taxExemptionRials,
                        ) ?? 0;
                      const g =
                        parseGroupedNumber(
                          row.fieldInputs.goodComplianceRewardRials,
                        ) ?? 0;
                      const sum = a + e + g;
                      return sum === 0 ? '' : String(sum);
                    })()}
                    onChange={(val) => {
                      updateRow(row.rowId, (r) => ({
                        ...r,
                        fieldInputs: {
                          ...r.fieldInputs,
                          taxExemptionRials: val === '' ? '0' : val,
                          article105IncentiveRials: '0',
                          goodComplianceRewardRials: '0',
                        },
                      }));
                      clearFieldError(
                        rowErrKey(row.rowId, 'taxExemptionRials'),
                      );
                    }}
                    disabled={!isEditing}
                    ariaLabel="سایر کسورات"
                    className={
                      fieldErrors[
                        rowErrKey(row.rowId, 'taxExemptionRials')
                      ]
                        ? 'border-rose-500'
                        : ''
                    }
                  />
                  <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60">
                    بخشودگی مالیاتی، جایزه خوش‌حسابی و سایر کسورات برگ تشخیص را اینجا با هم جمع کنید و وارد کنید.
                  </p>
                  {renderFieldError(
                    rowErrKey(row.rowId, 'taxExemptionRials'),
                  )}
                </div>

                {/* مالیات پرداختی با اظهارنامه */}
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5 truncate">
                    مالیات پرداختی با اظهارنامه (ریال)
                  </label>
                  <FormattedNumberInput
                    compact
                    value={row.fieldInputs.paidTaxRials}
                    onChange={(val) => {
                      updateRow(row.rowId, (r) => ({
                        ...r,
                        fieldInputs: {
                          ...r.fieldInputs,
                          paidTaxRials: val,
                        },
                      }));
                      clearFieldError(
                        rowErrKey(row.rowId, 'paidTaxRials'),
                      );
                    }}
                    disabled={!isEditing}
                    ariaLabel="مالیات پرداختی با اظهارنامه"
                    className={
                      fieldErrors[rowErrKey(row.rowId, 'paidTaxRials')]
                        ? 'border-rose-500'
                        : ''
                    }
                  />
                  {renderFieldError(
                    rowErrKey(row.rowId, 'paidTaxRials'),
                  )}
                </div>

                {/* بدهی مالیاتی read-only */}
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5 truncate">
                    بدهی مالیاتی (محاسبه خودکار)
                  </label>
                  <div className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-slate-100 dark:bg-slate-800/60 aizome:bg-[#151E3A] px-3 py-2 text-xs font-mono-num text-left text-slate-900 dark:text-white aizome:text-[#DCDFE0] min-h-[38px] flex items-center">
                    {formatRials(debtCalculation.finalDebt)}
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60">
                    این عدد به صورت خودکار محاسبه شده است. لطفاً با بدهی مالیاتی برگ تشخیص مطابقت دهید.
                  </p>
                </div>
              </div>
            )}

            {/* Deductions (flat 3-column grid, hairline separator) */}
            {deductionFields.length > 0 && (
              <div className="pt-3 border-t border-slate-200/80 dark:border-[#2F6BFF]/20 aizome:border-[#DCDFE0]/15 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <h4 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                      کسورات (در صورت وجود)
                    </h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60">
                      اختیاری · پیش‌فرض صفر
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 tabular-nums">
                    جمع: {formatRials(debtCalculation.totalDeductions)}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                  {deductionFields.map((field) => {
                    const errKey = rowErrKey(row.rowId, field.key);
                    return (
                      <div key={field.key} className="min-w-0">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5 truncate">
                          {field.label}
                        </label>
                        <FormattedNumberInput
                          compact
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
                          disabled={!isEditing}
                          ariaLabel={field.label}
                        />
                        {renderFieldError(errKey)}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* Notes & Attachment (balanced 2-column row) */}
        <div className="pt-3 border-t border-slate-200/80 dark:border-[#2F6BFF]/20 aizome:border-[#DCDFE0]/15 grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
          <div className="flex flex-col min-w-0">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
              توضیحات{' '}
              <span className="text-[11px] font-normal text-slate-400 aizome:text-[#DCDFE0]/55">
                (اختیاری)
              </span>
            </label>
            <textarea
              rows={2}
              disabled={!isEditing}
              value={row.notes}
              onChange={(e) =>
                updateRow(row.rowId, (r) => ({...r, notes: e.target.value}))
              }
              placeholder="نام ممیز، شماره کلاسه یا توضیحات تکمیلی..."
              className="w-full flex-1 min-h-[56px] rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 py-2 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] disabled:bg-slate-100 dark:disabled:bg-slate-900 aizome:disabled:bg-[#16203B] resize-none"
            />
          </div>

          <div className="flex flex-col min-w-0">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
              تصویر یا فایل برگه{' '}
              <span className="text-[11px] font-normal text-slate-400 aizome:text-[#DCDFE0]/55">
                (اختیاری)
              </span>
            </label>

            {row.selectedFile || row.existingAttachment ? (
              <div className="flex-1 min-h-[56px] flex items-center justify-between gap-2 rounded-xl border border-teal-200 dark:border-teal-800 aizome:border-[#DCDFE0]/25 bg-teal-50/50 dark:bg-teal-950/25 aizome:bg-[#16203B] px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Paperclip className="w-4 h-4 text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white aizome:text-[#DCDFE0] truncate">
                      {row.selectedFile
                        ? row.selectedFile.name
                        : row.existingAttachment?.fileName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 font-mono-num">
                      {toPersianDigits(
                        (
                          (row.selectedFile?.size ??
                            row.existingAttachment?.size ??
                            0) / 1024
                        ).toFixed(1),
                      )}{' '}
                      کیلوبایت
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {row.existingAttachment &&
                    !row.selectedFile &&
                    onPreviewAttachment && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewAttachment(row.existingAttachment!)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 aizome:bg-[#222F55] border border-teal-200 dark:border-teal-800 aizome:border-[#DCDFE0]/25 px-2.5 py-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] hover:bg-teal-50 aizome:hover:bg-[#273661]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>مشاهده</span>
                      </button>
                    )}
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() =>
                        updateRow(row.rowId, (r) => ({
                          ...r,
                          selectedFile: null,
                          existingAttachment: undefined,
                        }))
                      }
                      className="p-1.5 rounded-lg text-rose-600 aizome:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/40 aizome:hover:bg-rose-950/40"
                      aria-label="حذف فایل پیوست"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <label
                className={`flex-1 min-h-[56px] flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 bg-slate-50/70 dark:bg-slate-950/50 aizome:bg-[#151E3A] px-3 py-2 transition-colors ${
                  isEditing
                    ? 'cursor-pointer hover:border-teal-600 aizome:hover:border-[#FF5B14]'
                    : 'opacity-70 cursor-not-allowed'
                }`}
              >
                <Upload className="w-4 h-4 text-slate-400 aizome:text-[#DCDFE0]/60 shrink-0" />
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]">
                    {isEditing
                      ? 'انتخاب تصویر یا PDF (اختیاری)'
                      : 'فایلی ضمیمه نشده'}
                  </p>
                  {isEditing && (
                    <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/60">
                      حداکثر ۱۵ مگابایت
                    </p>
                  )}
                </div>
                <input
                  type="file"
                  disabled={!isEditing}
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={(e) => handleRowFileChange(row.rowId, e)}
                  className="sr-only"
                />
              </label>
            )}
            {renderFieldError(rowErrKey(row.rowId, 'attachment'))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      dir="rtl"
      className="fixed inset-0 z-[55] w-screen h-dvh bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#1C2747] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label={initialCase ? 'مدیریت پرونده مالیاتی' : 'ثبت پرونده مالیاتی جدید'}
    >
      {/* Header */}
      <header className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#16203B] border-b border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-3 sm:px-5 h-11 flex items-center justify-between gap-3">
        <div className="w-full flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 aizome:bg-[#222F55] border border-[#1E3B2F] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#FF7A40]" />
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2 min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
                {initialCase
                  ? 'مشاهده و ویرایش پرونده مالیاتی'
                  : 'ثبت پرونده مالیاتی جدید'}
              </h2>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/25">
                |
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 truncate">
                {businessName} ·{' '}
                <span className="font-semibold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40]">
                  {initialCase
                    ? isEditing
                      ? 'در حال ویرایش'
                      : 'حالت مشاهده'
                    : 'پرونده مستقل جدید'}
                </span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#222F55] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] h-8 shrink-0"
            aria-label="بستن صفحه ثبت پرونده"
          >
            <X className="w-3.5 h-3.5" />
            <span>بستن</span>
          </button>
        </div>
      </header>

      {/* Main Form Body - Full Viewport Width */}
      <form
        ref={formRef}
        id="full-screen-tax-case-form"
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
      >
        {(() => {
          const singleRow = rows[0];
          const singleDebt = singleRow
            ? (rowDebtMap[singleRow.rowId] ?? {
                grossLiability: 0,
                totalDeductions: 0,
                rawDebt: 0,
                finalDebt: 0,
                deductionsExceedDebt: false,
              })
            : {
                grossLiability: 0,
                totalDeductions: 0,
                rawDebt: 0,
                finalDebt: 0,
                deductionsExceedDebt: false,
              };
          const singleDue = singleRow
            ? computeDueDate(singleRow.notificationDate, objectionDays) ||
              (initialCase ? initialCase.dueDate : '')
            : '';
          const totalSeasonalGross = rows.reduce(
            (acc, r) => acc + (rowDebtMap[r.rowId]?.grossLiability ?? 0),
            0,
          );
          const totalSeasonalDeductions = rows.reduce(
            (acc, r) => acc + (rowDebtMap[r.rowId]?.totalDeductions ?? 0),
            0,
          );
          const totalSeasonalDebt = rows.reduce(
            (acc, r) => acc + (rowDebtMap[r.rowId]?.finalDebt ?? 0),
            0,
          );
          const p190Val = parseGroupedNumber(pen190Input) ?? 0;
          const p192Val = parseGroupedNumber(pen192Input) ?? 0;
          const p193BalVal = parseGroupedNumber(pen193BalanceInput) ?? 0;
          const p193BooksVal =
            pen193BooksKind === 'none'
              ? 0
              : (parseGroupedNumber(pen193BooksInput) ?? 0);
          const p193SumVal = p193BalVal + p193BooksVal;
          const p272Val = parseGroupedNumber(pen272Input) ?? 0;
          const breakdownTotalVal = p190Val + p192Val + p193SumVal + p272Val;
          const displayedPenaltyTotal = isPerformanceAssessmentDoc
            ? breakdownTotalVal ||
              (singleRow
                ? (parseGroupedNumber(singleRow.fieldInputs.taxPenaltiesRials) ??
                  0)
                : 0)
            : singleRow
              ? (parseGroupedNumber(singleRow.fieldInputs.taxPenaltiesRials) ?? 0)
              : 0;
          const principalOnlyVal =
            singleRow && isPerformanceAssessmentDoc
              ? (parseGroupedNumber(singleRow.fieldInputs.assessedTaxRials) ?? 0)
              : singleDebt.grossLiability;

          return (
            <div
              className={`w-full px-3 sm:px-5 py-3 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start ${
                !isEditing ? 'opacity-95' : ''
              }`}
            >
              {/* ==================== MAIN FORM COLUMN ==================== */}
              <div className={taxType === 'مالیات بر عملکرد' ? 'lg:col-span-12 xl:col-span-12 min-w-0 rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15 divide-y divide-slate-200/80 dark:divide-[#2F6BFF]/20 aizome:divide-[#DCDFE0]/15' : 'lg:col-span-7 xl:col-span-8 min-w-0 rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15 divide-y divide-slate-200/80 dark:divide-[#2F6BFF]/20 aizome:divide-[#DCDFE0]/15'}>
                {/* Preserved Previous Assessment Snapshot */}
                {previousAssessment && (
                  <div className="px-4 sm:px-6 py-3 bg-[#EDE0C6]/70 dark:bg-[#111B3D] aizome:bg-[#273661] rounded-t-2xl flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                      <History className="w-4 h-4 text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] shrink-0" />
                      <span className="font-bold">
                        ارقام برگه قبلی (شماره:{' '}
                        {previousAssessment.documentNumber
                          ? toPersianDigits(previousAssessment.documentNumber)
                          : '—'}
                        {' · '}صدور: {toPersianDigits(previousAssessment.issueDate)})
                      </span>
                      <span className="font-mono-num text-amber-800 dark:text-amber-300 aizome:text-[#FF7A40] font-bold">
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
                        className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 aizome:bg-[#16203B] border border-amber-300 dark:border-amber-700 aizome:border-[#FF5B14]/45 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 aizome:text-[#FF7A40] hover:bg-amber-50 aizome:hover:bg-[#1C2747]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>کپی ارقام قبلی</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Tax-Type Switch Confirmation Prompt */}
                {pendingTaxTypeSwitch && (
                  <div className="px-4 sm:px-6 py-3 bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#273661] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2 text-xs text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                      <AlertTriangle className="w-4 h-4 text-[#1E3B2F] dark:text-[#FF9240] aizome:text-[#FF7A40] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          تغییر نوع مالیات به «{pendingTaxTypeSwitch}»
                        </p>
                        <p className="text-[11px] mt-0.5 text-[#1E3B2F]/80 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/80">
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
                        className="rounded-lg bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-3 py-1.5 text-xs font-bold shadow-sm"
                      >
                        تأیید و تغییر نوع
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingTaxTypeSwitch(null)}
                        className="rounded-lg border border-slate-300 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25 bg-[#FAF4E6] dark:bg-[#090A10] aizome:bg-[#16203B] px-3 py-1.5 text-xs font-semibold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {/* ==================== SECTION 1: مشخصات پرونده ==================== */}
                <section className="px-4 py-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-[#1E3B2F] dark:text-[#2F6BFF] aizome:text-[#FF7A40] shrink-0" />
                      <h3 className="text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                        مشخصات پرونده
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60">
                      فیلدهای ستاره‌دار (<span className="text-rose-600 aizome:text-rose-400">*</span>) الزامی هستند
                    </span>
                  </div>

                  {/* Row A: سال مالی | نوع مالیات (با نمایش نوع برگه زیر آن) | نوع ابلاغ (کشویی با پیش‌فرض قانونی) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                    {/* 1) Fiscal Year */}
                    <div
                      className={`min-w-0 ${!isEditing ? 'pointer-events-none opacity-80' : ''}`}
                    >
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                        سال مالی <span className="text-rose-600 aizome:text-rose-400">*</span>
                      </label>
                      <FiscalYearCombobox
                        compact
                        value={fiscalYear}
                        placeholder="انتخاب سال مالی..."
                        onChange={(yr) => {
                          setFiscalYear(yr);
                          clearFieldError('fiscalYear');
                          if (!deadlineManuallyEdited) {
                            setDeclarationDeadlineDate(
                              getDefaultDeclarationDeadline(
                                yr,
                                businessEntityType,
                              ),
                            );
                          }
                        }}
                      />
                      {renderFieldError('fiscalYear')}
                    </div>

                    {/* 2) Tax Type (with Document Type shown right beneath it) */}
                    <div className="min-w-0">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                        نوع مالیات <span className="text-rose-600 aizome:text-rose-400">*</span>
                      </label>
                      <select
                        disabled={!isEditing}
                        value={taxType}
                        onChange={(e) => handleTaxTypeSelect(e.target.value)}
                        className={`w-full h-9 rounded-xl border bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] disabled:bg-slate-100 dark:disabled:bg-slate-900 aizome:disabled:bg-[#16203B] ${
                          fieldErrors.taxType
                            ? 'border-rose-500'
                            : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25'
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

                      {documentType && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                            نوع برگه:{' '}
                            <strong className="font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                              {!isSeasonalTax && rows[0]?.isSupplementary
                                ? `${documentType} متمم`
                                : isSeasonalTax &&
                                    rows.length > 0 &&
                                    rows.every((r) => r.isSupplementary)
                                  ? `${documentType} متمم`
                                  : documentType}
                            </strong>
                          </span>

                          {!isSeasonalTax &&
                            !isLegacySimpleDoc &&
                            rows[0] &&
                            !initialCase?.parentCaseId && (
                              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 cursor-pointer select-none">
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
                                  className="rounded border-slate-300 aizome:border-[#DCDFE0]/35 aizome:bg-[#151E3A] text-teal-700 aizome:accent-[#FF5B14] focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                                />
                                <span>برگ متمم</span>
                              </label>
                            )}
                        </div>
                      )}
                      {isLegacyNonRegistrationDoc && (
                        <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60">
                          نوع برگهٔ پروندهٔ قدیمی حفظ شده است.
                        </p>
                      )}
                    </div>

                    {/* 3) Notification Type Dropdown (default: قانونی) */}
                    <div className="min-w-0">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                        نوع ابلاغ <span className="text-rose-600 aizome:text-rose-400">*</span>
                      </label>
                      <select
                        disabled={!isEditing}
                        value={notificationType}
                        onChange={(e) => {
                          setNotificationType(
                            e.target.value as NotificationType | '',
                          );
                          clearFieldError('notificationType');
                        }}
                        className={`w-full h-9 rounded-xl border bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] disabled:bg-slate-100 dark:disabled:bg-slate-900 aizome:disabled:bg-[#16203B] ${
                          fieldErrors.notificationType
                            ? 'border-rose-500'
                            : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25'
                        }`}
                      >
                        {NOTIFICATION_TYPES.map((nt) => (
                          <option key={nt} value={nt}>
                            ابلاغ {nt}
                          </option>
                        ))}
                      </select>
                      {renderFieldError('notificationType')}
                      {notificationType === 'قانونی' && (
                        <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 aizome:text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>آثار ابلاغ قانونی بر مهلت و قطعیت بررسی شود</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row B (Conditional): Declaration Filing Status Dropdown (Article 190 QMM) */}
                  {isPerformanceAssessmentDoc && (
                    <div className="pt-3 border-t border-slate-200/80 dark:border-[#2F6BFF]/20 aizome:border-[#DCDFE0]/15 space-y-2">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                        <div className="min-w-0">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                            وضعیت تسلیم اظهارنامه عملکرد{' '}
                            {!initialCase && (
                              <span className="text-rose-600 aizome:text-rose-400">*</span>
                            )}
                          </label>
                          <select
                            disabled={!isEditing}
                            value={declarationFilingStatus}
                            onChange={(e) => {
                              const nextVal = e.target
                                .value as DeclarationFilingStatus | '';
                              setDeclarationFilingStatus(nextVal);
                              clearFieldError('declarationFilingStatus');
                              if (!declarationDeadlineDate && fiscalYear) {
                                setDeclarationDeadlineDate(
                                  getDefaultDeclarationDeadline(
                                    fiscalYear,
                                    businessEntityType,
                                  ),
                                );
                              }
                            }}
                            className={`w-full h-9 rounded-xl border bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] disabled:bg-slate-100 dark:disabled:bg-slate-900 aizome:disabled:bg-[#16203B] ${
                              fieldErrors.declarationFilingStatus
                                ? 'border-rose-500'
                                : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25'
                            }`}
                          >
                            {DECLARATION_FILING_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {renderFieldError('declarationFilingStatus')}
                        </div>

                        {declarationFilingStatus && (
                          <div className="min-w-0">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5 truncate">
                              مهلت قانونی تسلیم اظهارنامه{' '}
                              <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60">
                                ({businessEntityType === 'حقیقی' ? '۳۱ خرداد' : '۳۱ تیر'})
                              </span>
                            </label>
                            <div
                              className={
                                !isEditing
                                  ? 'pointer-events-none opacity-75'
                                  : undefined
                              }
                            >
                              <JalaliDatePicker
                                value={declarationDeadlineDate}
                                onChange={(val) => {
                                  setDeadlineManuallyEdited(true);
                                  setDeclarationDeadlineDate(val);
                                  clearFieldError('declarationDeadlineDate');
                                }}
                                placeholder="انتخاب تاریخ مهلت"
                                compact
                              />
                            </div>
                            {renderFieldError('declarationDeadlineDate')}
                          </div>
                        )}

                        {declarationFilingStatus === 'timely' && (
                          <div className="min-w-0">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5 truncate">
                              مالیات ابرازی اظهارنامه (ریال)
                            </label>
                            <FormattedNumberInput
                              compact
                              value={declaredTaxInput}
                              disabled={!isEditing}
                              onChange={(val) => setDeclaredTaxInput(val)}
                              placeholder="اختیاری"
                              ariaLabel="مبلغ مالیات ابرازی اظهارنامه"
                            />
                          </div>
                        )}
                      </div>

                      {declarationFilingStatus && (
                        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400 aizome:text-[#FF7A40]" />
                          <span>
                            {
                              DECLARATION_FILING_STATUS_OPTIONS.find(
                                (o) => o.value === declarationFilingStatus,
                              )?.hint
                            }
                          </span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Row C: Document Number & Dates (related fields grouped together) */}
                  <div className="pt-3 border-t border-slate-200/80 dark:border-[#2F6BFF]/20 aizome:border-[#DCDFE0]/15 space-y-3">
                    {isSeasonalTax && !initialCase && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 aizome:text-[#DCDFE0]">
                          <span>سطرهای فصلی برگه</span>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                            ({toPersianDigits(rows.length)} سطر فصلی)
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={
                            !isEditing || rows.length >= TAX_SEASONS.length * 2
                          }
                          onClick={handleAddSeasonalRow}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-600 dark:border-teal-500 aizome:border-[#FF5B14]/60 bg-teal-50 dark:bg-teal-950/40 aizome:bg-[#16203B] hover:bg-teal-100 dark:hover:bg-teal-950/70 disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 aizome:text-[#FF7A40] transition-colors h-8"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>افزودن سطر فصل</span>
                        </button>
                      </div>
                    )}

                    {/* Shared Desktop Column Labels for seasonal layout */}
                    {isSeasonalTax && (
                      <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                        <div className="lg:col-span-2">
                          فصل <span className="text-rose-600 aizome:text-rose-400">*</span>
                        </div>
                        <div className="lg:col-span-3">
                          شماره برگه <span className="text-rose-600 aizome:text-rose-400">*</span>
                        </div>
                        <div className="lg:col-span-2">
                          تاریخ صدور <span className="text-rose-600 aizome:text-rose-400">*</span>
                        </div>
                        <div className="lg:col-span-2">
                          تاریخ ابلاغ <span className="text-rose-600 aizome:text-rose-400">*</span>
                        </div>
                        <div className="lg:col-span-2">
                          مهلت اعتراض ({toPersianDigits(objectionDays)} روزه)
                        </div>
                        <div className="lg:col-span-1 text-center">عملیات</div>
                      </div>
                    )}

                    {/* Row Items */}
                    <div className="space-y-3">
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
                        const showPerRowLabels = !isSeasonalTax;
                        const rowLocked = Boolean(lockedRowIds[row.rowId]);
                        const rowActivelyEditing = isEditing && !rowLocked;

                        return (
                          <div
                            key={row.rowId}
                            className={
                              isSeasonalTax
                                ? 'rounded-xl bg-[#F4EAD5]/55 dark:bg-[#090A10]/45 aizome:bg-[#16203B] p-3'
                                : ''
                            }
                          >
                            <div
                              className={`grid grid-cols-1 md:grid-cols-3 ${
                                isSeasonalTax ? 'lg:grid-cols-12' : ''
                              } gap-3 items-start`}
                            >
                              {/* Season Dropdown (ONLY when seasonal tax type is active) */}
                              {isSeasonalTax && (
                                <div className="min-w-0 lg:col-span-2">
                                  <label
                                    className={`${showPerRowLabels ? 'block' : 'block lg:hidden'} text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5`}
                                  >
                                    فصل{' '}
                                    {!initialCase && rows.length > 1
                                      ? `(سطر ${toPersianDigits(idx + 1)})`
                                      : ''}{' '}
                                    <span className="text-rose-600 aizome:text-rose-400">*</span>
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
                                    className={`w-full h-9 rounded-xl border bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-2.5 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] disabled:bg-slate-100 dark:disabled:bg-slate-900 ${
                                      fieldErrors[seasonErrKey]
                                        ? 'border-rose-500'
                                        : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25'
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
                                    <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 cursor-pointer select-none">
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
                                        className="rounded border-slate-300 aizome:border-[#DCDFE0]/35 aizome:bg-[#151E3A] text-teal-700 aizome:accent-[#FF5B14]"
                                      />
                                      <span>برگ متمم</span>
                                    </label>
                                  )}
                                  {renderFieldError(seasonErrKey)}
                                </div>
                              )}

                              {/* Document Number */}
                              <div
                                className={`min-w-0 ${isSeasonalTax ? 'lg:col-span-3' : ''}`}
                              >
                                <label
                                  className={`${showPerRowLabels ? 'block' : 'block lg:hidden'} text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5`}
                                >
                                  {taxType === 'مالیات بر عملکرد' ? 'شماره برگ تشخیص' : 'شماره برگه'} <span className="text-rose-600 aizome:text-rose-400">*</span>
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
                                  placeholder="1405-98241"
                                  className={`w-full h-9 rounded-xl border bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] disabled:bg-slate-100 dark:disabled:bg-slate-900 ${
                                    fieldErrors[docNumErrKey]
                                      ? 'border-rose-500'
                                      : isDupDoc
                                        ? 'border-amber-500'
                                        : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25'
                                  }`}
                                />
                                {renderFieldError(docNumErrKey)}
                                {isDupDoc && (
                                  <p className="mt-1 flex items-start gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 aizome:text-amber-300">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                    <span>شماره برگه تکراری است (ذخیره مجاز است).</span>
                                  </p>
                                )}
                              </div>

                              {/* Issue Date */}
                              <div
                                className={`min-w-0 ${isSeasonalTax ? 'lg:col-span-2' : ''} ${!rowActivelyEditing ? 'pointer-events-none opacity-80' : ''}`}
                              >
                                <label
                                  className={`${showPerRowLabels ? 'block' : 'block lg:hidden'} text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5`}
                                >
                                  تاریخ صدور <span className="text-rose-600 aizome:text-rose-400">*</span>
                                </label>
                                <JalaliDatePicker
                                  compact
                                  value={row.issueDate}
                                  placeholder="تاریخ صدور..."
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
                                <label
                                  className={`${showPerRowLabels ? 'block' : 'block lg:hidden'} text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5`}
                                >
                                  تاریخ ابلاغ <span className="text-rose-600 aizome:text-rose-400">*</span>
                                </label>
                                <JalaliDatePicker
                                  compact
                                  value={row.notificationDate}
                                  placeholder="تاریخ ابلاغ..."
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
                                {!isSeasonalTax && rowDue && (
                                  <p className="mt-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 aizome:text-[#FF7A40] font-mono-num">
                                    مهلت اعتراض ({toPersianDigits(objectionDays)} روزه): {toPersianDigits(rowDue)}
                                  </p>
                                )}
                              </div>

                              {/* Read-only Calculated Objection Deadline (seasonal table column) */}
                              {isSeasonalTax && (
                                <div className="min-w-0 lg:col-span-2">
                                  <label className="block lg:hidden text-xs font-semibold text-teal-800 dark:text-teal-300 aizome:text-[#FF7A40] mb-1.5">
                                    مهلت اعتراض ({toPersianDigits(objectionDays)} روزه)
                                  </label>
                                  <div
                                    aria-label="مهلت اعتراض فقط خواندنی"
                                    className="w-full h-9 rounded-xl bg-teal-50/70 dark:bg-teal-950/35 aizome:bg-[#273661] px-2.5 flex items-center justify-between gap-2"
                                  >
                                    <span className="font-mono-num text-xs font-bold text-teal-950 dark:text-teal-200 aizome:text-[#DCDFE0] tabular-nums truncate">
                                      {rowDue
                                        ? toPersianDigits(rowDue)
                                        : '—'}
                                    </span>
                                    <Lock
                                      className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 aizome:text-[#FF7A40] shrink-0"
                                      aria-hidden="true"
                                    />
                                  </div>
                                </div>
                              )}

                              {/* Row-level Edit / Delete Controls for Seasonal Rows */}
                              {isSeasonalTax && (
                                <div className="min-w-0 lg:col-span-1 flex items-center justify-center gap-1">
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
                                    className={`inline-flex items-center justify-center rounded-xl border px-2 h-9 text-xs font-semibold transition-colors ${
                                      rowActivelyEditing
                                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 aizome:border-[#FF5B14] aizome:bg-[#273661] aizome:text-[#FF7A40]'
                                        : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-900 aizome:bg-[#151E3A] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]'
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
                                    className="inline-flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 aizome:border-rose-500/40 bg-white dark:bg-slate-900 aizome:bg-[#151E3A] px-2 h-9 text-xs font-semibold text-rose-600 aizome:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Uniqueness & Supplementary Live Feedback Per Row */}
                            {(() => {
                              const uniq = getRowUniquenessState(row);
                              const uniqErrKey = rowErrKey(
                                row.rowId,
                                'uniqueness',
                              );
                              if (!uniq && !fieldErrors[uniqErrKey]) return null;

                              if (uniq?.kind === 'duplicate_primary') {
                                return (
                                  <div
                                    data-field-error="true"
                                    className="mt-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200"
                                  >
                                    <div className="flex items-start gap-1.5">
                                      <AlertCircle className="w-4 h-4 text-rose-600 aizome:text-rose-400 shrink-0 mt-0.5" />
                                      <span>
                                        برای سال مالی{' '}
                                        {toPersianDigits(fiscalYear!)} و «
                                        {formatTaxTypeLabel(
                                          taxType as TaxType,
                                          isSeasonalTax
                                            ? (row.season as TaxSeason)
                                            : undefined,
                                        )}
                                        » قبلاً برگهٔ اصلی ثبت شده است (شماره{' '}
                                        <span className="font-mono-num font-bold">
                                          {uniq.primaryCase.documentNumber
                                            ? toPersianDigits(
                                                uniq.primaryCase.documentNumber,
                                              )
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
                                        className="rounded-lg bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] px-2.5 py-1 text-[11px] font-bold shrink-0"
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
                                    className="mt-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200"
                                  >
                                    <div className="flex items-start gap-1.5">
                                      <AlertCircle className="w-4 h-4 text-rose-600 aizome:text-rose-400 shrink-0 mt-0.5" />
                                      <span>
                                        برای ثبت برگ متمم، ابتدا باید برگهٔ اصلی
                                        همین سال مالی
                                        {isSeasonalTax ? ' و فصل' : ''} ثبت شده
                                        باشد.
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
                                        className="rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 shrink-0"
                                      >
                                        تغییر به برگه اصلی
                                      </button>
                                    )}
                                  </div>
                                );
                              }

                              if (uniq?.kind === 'linked_primary') {
                                return (
                                  <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-teal-800 dark:text-teal-300 aizome:text-[#DCDFE0]">
                                    <Info className="w-3.5 h-3.5 aizome:text-[#FF7A40] shrink-0" />
                                    <span>
                                      این برگه به‌عنوان <strong>متمم</strong> به
                                      برگهٔ اصلی شماره{' '}
                                      <span className="font-mono-num font-bold">
                                        {uniq.primaryCase.documentNumber
                                          ? toPersianDigits(
                                              uniq.primaryCase.documentNumber,
                                            )
                                          : '—'}
                                      </span>{' '}
                                      متصل می‌شود.
                                    </span>
                                  </p>
                                );
                              }

                              return renderFieldError(uniqErrKey);
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* ==================== SECTION 2: ارقام و پیوست (Conditional) ==================== */}
                {!isSection2Visible ? (
                  <section className="px-4 py-4 text-center space-y-1">
                    <p className="text-xs sm:text-sm font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                      بخش ارقام و پیوست پس از تکمیل مشخصات دوره نمایش داده می‌شود
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                      لطفاً ابتدا «سال مالی»، «نوع مالیات»
                      {isSeasonalTax ? ' و «فصل»' : ''} را انتخاب نمایید.
                    </p>
                  </section>
                ) : (
                  <section className="px-4 py-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Calculator className="w-4 h-4 text-[#1E3B2F] dark:text-[#2F6BFF] aizome:text-[#FF7A40] shrink-0" />
                        <h3 className="text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                          ارقام مالی و پیوست
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60">
                        مبالغ به ریال
                      </span>
                    </div>

                    {renderFieldError('form')}

                    {isSeasonalTax && !isLegacySimpleDoc
                      ? renderSeasonalTableSection()
                      : renderSingleRowFinancialSection(rows[0])}
                  </section>
                )}

                {/* ==================== SECTION 3 (Optional): پس از برگ تشخیص / مطالبه ==================== */}
                {isSection2Visible && !initialCase && !isLegacySimpleDoc && (
                  <section className="px-4 py-3 space-y-3">
                    <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isAdvancedStart}
                        onChange={(e) => setIsAdvancedStart(e.target.checked)}
                        className="rounded border-slate-300 aizome:border-[#DCDFE0]/35 aizome:bg-[#151E3A] text-teal-700 aizome:accent-[#FF5B14] focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                      />
                      <span>
                        این پرونده قبلاً از مرحلهٔ برگ تشخیص / مطالبه جلوتر رفته است (اختیاری)
                      </span>
                    </label>

                    {isAdvancedStart && (
                      <div className="space-y-4 pt-1">
                        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75">
                          مشخصات و ارقام برگ اولیه حفظ می‌شود و پرونده در مسیر رویدادمحور جدید از مرحلهٔ انتخاب‌شده ادامه می‌یابد.
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                          <div className="md:col-span-2 xl:col-span-1">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                              مرحلهٔ فعلی پرونده{' '}
                              <span className="text-rose-600 aizome:text-rose-400">*</span>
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
                                  const p = parseJalaliString(advancedActionDate)!;
                                  setAdvancedDueDate(
                                    addDaysToJalali(
                                      p.jy,
                                      p.jm,
                                      p.jd,
                                      meta.defaultDueDays,
                                    ),
                                  );
                                }
                              }}
                              className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                            >
                              {ADVANCED_STAGE_OPTIONS.map((opt) => (
                                <option key={opt.stage} value={opt.stage}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                              تاریخ ثبت / ابلاغ مرحلهٔ فعلی{' '}
                              <span className="text-rose-600 aizome:text-rose-400">*</span>
                            </label>
                            <JalaliDatePicker
                              compact
                              value={advancedActionDate}
                              placeholder="تاریخ مرحله..."
                              onChange={(nextDate) => {
                                setAdvancedActionDate(nextDate);
                                clearFieldError('advancedActionDate');
                                const p = parseJalaliString(nextDate);
                                if (p && !selectedAdvancedMeta.needsInviteFields) {
                                  setAdvancedDueDate(
                                    addDaysToJalali(
                                      p.jy,
                                      p.jm,
                                      p.jd,
                                      selectedAdvancedMeta.defaultDueDays,
                                    ),
                                  );
                                  clearFieldError('advancedDueDate');
                                }
                              }}
                              ariaLabel="تاریخ ثبت یا ابلاغ مرحله فعلی"
                            />
                            {renderFieldError('advancedActionDate')}
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                              مهلت اقدام / سررسید فعلی{' '}
                              <span className="text-rose-600 aizome:text-rose-400">*</span>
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
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                                {selectedAdvancedMeta.refLabel || 'شماره ابلاغ / رای'}{' '}
                                <span className="text-rose-600 aizome:text-rose-400">*</span>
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
                                className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 px-3 text-xs sm:text-sm font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                              />
                              {renderFieldError('advancedRefNumber')}
                            </div>
                          )}

                          {selectedAdvancedMeta.needsExpertFields && (
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                                نام کارشناس{' '}
                                <span className="text-rose-600 aizome:text-rose-400">*</span>
                              </label>
                              <input
                                type="text"
                                value={advancedExpertName}
                                onChange={(e) => {
                                  setAdvancedExpertName(e.target.value);
                                  clearFieldError('advancedExpertName');
                                }}
                                placeholder="نام کارشناس..."
                                className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 px-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                              />
                              {renderFieldError('advancedExpertName')}
                            </div>
                          )}

                          {selectedAdvancedMeta.needsInviteFields && (
                            <>
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                                  تاریخ جلسه رسیدگی{' '}
                                  <span className="text-rose-600 aizome:text-rose-400">*</span>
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
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                                  ساعت رسیدگی{' '}
                                  <span className="text-rose-600 aizome:text-rose-400">*</span>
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
                                  className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 px-3 text-xs sm:text-sm font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                                />
                                {renderFieldError('advancedHearingTime')}
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                                  محل تشکیل جلسه (اختیاری)
                                </label>
                                <input
                                  type="text"
                                  value={advancedHearingLocation}
                                  onChange={(e) =>
                                    setAdvancedHearingLocation(e.target.value)
                                  }
                                  placeholder="مثلاً هیأت بدوی شماره ۳"
                                  className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 px-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                                />
                              </div>
                            </>
                          )}

                          {selectedAdvancedMeta.needsVerdictOutcome && (
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                                نتیجه رای هیأت بدوی
                              </label>
                              <select
                                value={advancedVerdictOutcome}
                                onChange={(e) =>
                                  setAdvancedVerdictOutcome(
                                    e.target.value as 'confirm' | 'adjust',
                                  )
                                }
                                className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] aizome:text-[#DCDFE0] px-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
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
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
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
                                className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] aizome:text-[#DCDFE0] px-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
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

              {/* ==================== INDEPENDENT STICKY FINANCIAL SUMMARY PANEL ==================== */}
              <aside
                aria-label="پنل محاسبات مالی و ثبت جرائم"
                className={taxType === 'مالیات بر عملکرد' ? 'hidden' : 'lg:col-span-5 xl:col-span-4 min-w-0 rounded-2xl bg-[#1E3B2F] text-[#FAF4E6] dark:bg-[#0E1630] dark:border dark:border-[#2F6BFF]/40 aizome:bg-[#151E3A] aizome:border aizome:border-[#DCDFE0]/20 p-4 space-y-3 shadow-sm'}
              >
                {/* Optional option: penalties, exemptions, rewards & remissions with live totals */}
                {!isSeasonalTax && activeConfig && singleRow && (
                  <div className="rounded-xl border border-white/15 bg-white/5 p-3 space-y-3">
                    <label className="flex items-start gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        disabled={!isEditing}
                        checked={isQuickItemsOpen}
                        onChange={(e) => setIsQuickItemsOpen(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 aizome:border-[#DCDFE0]/35 aizome:bg-[#151E3A] text-teal-700 aizome:accent-[#FF5B14] focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                      />
                      <span className="text-[11px] font-bold leading-5 text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0]">
                        {QUICK_ITEMS_TEXT}
                      </span>
                    </label>

                    {isQuickItemsOpen && (
                      <div className="space-y-3 pt-2 border-t border-white/15">
                        {/* Exemptions, remission, paid tax, reward */}
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              {
                                key: 'article105IncentiveRials',
                                label: 'معافیت‌ها / مشوق تبصره ۷ ماده ۱۰۵',
                              },
                              {
                                key: 'taxExemptionRials',
                                label: 'بخشودگی مالیاتی',
                              },
                              {key: 'paidTaxRials', label: 'مالیات پرداختی'},
                              {
                                key: 'goodComplianceRewardRials',
                                label: 'جوائز خوش‌حسابی',
                              },
                            ] as const
                          ).map((item) => (
                            <div key={item.key} className="min-w-0">
                              <label
                                className="block text-[10px] font-semibold text-[#F4EAD5]/80 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1 truncate"
                                title={item.label}
                              >
                                {item.label}
                              </label>
                              <FormattedNumberInput
                                compact
                                unitLabel=""
                                value={singleRow.fieldInputs[item.key]}
                                disabled={!isEditing}
                                onChange={(val) => {
                                  updateRow(singleRow.rowId, (r) => ({
                                    ...r,
                                    fieldInputs: {
                                      ...r.fieldInputs,
                                      [item.key]: val === '' ? '0' : val,
                                    },
                                  }));
                                  clearFieldError(
                                    rowErrKey(singleRow.rowId, item.key),
                                  );
                                }}
                                ariaLabel={item.label}
                              />
                            </div>
                          ))}
                        </div>

                        {/* Penalties */}
                        {isPerformanceAssessmentDoc ? (
                          <div className="grid grid-cols-2 gap-2">
                            {/* ماده ۱۹۰ */}
                            <div className="min-w-0 group">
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
                            <div className="min-w-0 group">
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
                                  (parseGroupedNumber(
                                    singleRow.fieldInputs.assessedTaxRials,
                                  ) ?? 0) > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const rate =
                                          fiscalYear && fiscalYear <= 1394
                                            ? 40
                                            : 30;
                                        const v = String(
                                          computeFlatPercentOfTax(
                                            parseGroupedNumber(
                                              singleRow.fieldInputs
                                                .assessedTaxRials,
                                            ) ?? 0,
                                            rate,
                                          ),
                                        );
                                        setPen192Input(v);
                                        syncPenaltyTotal({p192: v});
                                      }}
                                      className="shrink-0 h-9 rounded-lg border border-rose-300/80 dark:border-rose-700/70 bg-rose-50/70 dark:bg-rose-950/40 px-2 text-[10px] font-bold text-rose-800 dark:text-rose-200 whitespace-nowrap"
                                    >
                                      {fiscalYear && fiscalYear <= 1394
                                        ? '۴۰٪'
                                        : '۳۰٪'}
                                    </button>
                                  )}
                              </div>
                            </div>

                            {/* ماده ۱۹۳ ترازنامه */}
                            <div className="min-w-0 group">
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
                                  (parseGroupedNumber(
                                    singleRow.fieldInputs.assessedTaxRials,
                                  ) ?? 0) > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const v = String(
                                          computeFlatPercentOfTax(
                                            parseGroupedNumber(
                                              singleRow.fieldInputs
                                                .assessedTaxRials,
                                            ) ?? 0,
                                            20,
                                          ),
                                        );
                                        setPen193BalanceInput(v);
                                        syncPenaltyTotal({p193Bal: v});
                                      }}
                                      className="shrink-0 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-2 text-[10px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                                    >
                                      ۲۰٪
                                    </button>
                                  )}
                              </div>
                            </div>

                            {/* ماده ۲۷۲ */}
                            <div className="min-w-0 group">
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
                                  (parseGroupedNumber(
                                    singleRow.fieldInputs.assessedTaxRials,
                                  ) ?? 0) > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const v = String(
                                          computeFlatPercentOfTax(
                                            parseGroupedNumber(
                                              singleRow.fieldInputs
                                                .assessedTaxRials,
                                            ) ?? 0,
                                            20,
                                          ),
                                        );
                                        setPen272Input(v);
                                        syncPenaltyTotal({p272: v});
                                      }}
                                      className="shrink-0 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-2 text-[10px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                                    >
                                      ۲۰٪
                                    </button>
                                  )}
                              </div>
                            </div>

                            {/* ماده ۱۹۳ دفاتر */}
                            <div className="min-w-0 col-span-2 group">
                              <PenaltyHintLabel
                                label="ماده ۱۹۳ دفاتر قانونی (۲۰٪ یا ۱۰٪)"
                                hint="جریمه عدم ارائه یا رد دفاتر"
                              />
                              <div className="flex items-center gap-1.5">
                                <select
                                  disabled={!isEditing}
                                  value={pen193BooksKind}
                                  onChange={(e) => {
                                    const nextKind = e.target
                                      .value as Article193BooksPenaltyKind;
                                    setPen193BooksKind(nextKind);
                                    const nextBooksVal =
                                      nextKind === 'none'
                                        ? ''
                                        : pen193BooksInput;
                                    if (nextKind === 'none') {
                                      setPen193BooksInput('');
                                    }
                                    syncPenaltyTotal({
                                      p193Kind: nextKind,
                                      p193Books: nextBooksVal,
                                    });
                                  }}
                                  className={`h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-2 text-[11px] text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] disabled:bg-slate-100 dark:disabled:bg-slate-900 ${
                                    pen193BooksKind === 'none'
                                      ? 'flex-1 min-w-0'
                                      : 'w-[120px] shrink-0'
                                  }`}
                                  aria-label="نوع جریمه دفاتر ماده ۱۹۳"
                                >
                                  <option value="none">بدون جریمه</option>
                                  <option value="not_provided_20">
                                    عدم ارائه (۲۰٪)
                                  </option>
                                  <option value="rejected_10">
                                    رد دفاتر (۱۰٪)
                                  </option>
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
                                        singleRow.fieldInputs
                                          .assessedTaxRials,
                                      ) ?? 0) > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const v = String(
                                              computeFlatPercentOfTax(
                                                parseGroupedNumber(
                                                  singleRow.fieldInputs
                                                    .assessedTaxRials,
                                                ) ?? 0,
                                                getArticle193BooksRate(
                                                  pen193BooksKind,
                                                ),
                                              ),
                                            );
                                            setPen193BooksInput(v);
                                            syncPenaltyTotal({p193Books: v});
                                          }}
                                          className="shrink-0 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-2 text-[10px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                                        >
                                          {toPersianDigits(
                                            getArticle193BooksRate(
                                              pen193BooksKind,
                                            ),
                                          )}
                                          ٪
                                        </button>
                                      )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="min-w-0 group">
                            <PenaltyHintLabel
                              label="جرائم مالیاتی"
                              hint="مجموع جرائم ثبت‌شده برگ تشخیص"
                            />
                            <FormattedNumberInput
                              compact
                              unitLabel=""
                              value={singleRow.fieldInputs.taxPenaltiesRials}
                              disabled={!isEditing}
                              onChange={(val) => {
                                updateRow(singleRow.rowId, (r) => ({
                                  ...r,
                                  fieldInputs: {
                                    ...r.fieldInputs,
                                    taxPenaltiesRials: val === '' ? '0' : val,
                                  },
                                }));
                                clearFieldError(
                                  rowErrKey(singleRow.rowId, 'taxPenaltiesRials'),
                                );
                              }}
                              ariaLabel="جرائم مالیاتی"
                            />
                          </div>
                        )}

                        {/* Live totals */}
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-2 border-t border-white/15 text-[11px]">
                          <span className="text-[#F4EAD5]/70 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                            اصل مالیات
                          </span>
                          <span className="font-bold font-mono-num tabular-nums text-left">
                            {formatRials(principalOnlyVal)}
                          </span>
                          <span className="text-[#F4EAD5]/70 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                            جمع جرائم
                          </span>
                          <span className="font-bold font-mono-num tabular-nums text-left text-rose-300">
                            {formatRials(displayedPenaltyTotal)}
                          </span>
                          <span className="text-[#F4EAD5]/70 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                            جمع کسورات
                          </span>
                          <span className="font-bold font-mono-num tabular-nums text-left text-emerald-300">
                            {singleDebt.totalDeductions > 0 ? '− ' : ''}
                            {formatRials(singleDebt.totalDeductions)}
                          </span>
                          <span className="text-[#F4EAD5]/85 font-semibold">
                            مبلغ کلی بدهی (لحظه‌ای)
                          </span>
                          <span className="font-extrabold font-mono-num tabular-nums text-left text-white">
                            {formatRials(singleDebt.finalDebt)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="submit"
                            disabled={saving || !!pendingSavePayload}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] disabled:opacity-60 px-3 py-1.5 text-[11px] font-bold min-h-[34px]"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{saving ? 'در حال ثبت...' : 'ثبت'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsQuickItemsOpen(false)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 hover:bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0] min-h-[34px]"
                          >
                            <span>بعداً تکمیل می‌کنم</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {!(
                  !isSeasonalTax &&
                  activeConfig &&
                  singleRow &&
                  isQuickItemsOpen
                ) && (
                  <>
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/15">
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0]">
                      محاسبات مالی
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#F4EAD5]/70 dark:text-slate-400 aizome:text-[#DCDFE0]/65 truncate">
                      {taxType && fiscalYear
                        ? `${taxType} · سال ${toPersianDigits(fiscalYear)}`
                        : 'محاسبه زنده بر اساس ورودی‌ها'}
                    </p>
                  </div>
                  <Calculator className="w-4 h-4 text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14] shrink-0 mt-0.5" />
                </div>

                {!isSection2Visible ? (
                  <p className="text-xs leading-relaxed text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70 py-3">
                    پس از انتخاب سال مالی و نوع مالیات
                    {isSeasonalTax ? ' و فصل' : ''}، خلاصهٔ اصل مالیات، جرائم،
                    کسورات و بدهی نهایی اینجا نمایش داده می‌شود.
                  </p>
                ) : isSeasonalTax && !isLegacySimpleDoc ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                        تعداد دوره‌های فصلی
                      </span>
                      <span className="font-bold tabular-nums">
                        {toPersianDigits(rows.length)} مورد
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                        جمع اصل و جرائم
                      </span>
                      <span className="font-bold font-mono-num tabular-nums">
                        {formatRials(totalSeasonalGross)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                        جمع کسورات
                      </span>
                      <span className="font-bold font-mono-num tabular-nums text-emerald-300">
                        {totalSeasonalDeductions > 0 ? '− ' : ''}
                        {formatRials(totalSeasonalDeductions)}
                      </span>
                    </div>
                    <div className="pt-3 border-t border-white/15 space-y-1">
                      <span className="block text-[11px] font-semibold text-[#F4EAD5]/80 dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                        جمع کل بدهی مالیاتی
                      </span>
                      <p className="text-lg sm:text-xl font-extrabold font-mono-num tabular-nums text-white">
                        {formatRials(totalSeasonalDebt)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    {!isLegacySimpleDoc && (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                            {isPerformanceAssessmentDoc
                              ? 'اصل مالیات تشخیصی'
                              : 'جمع اصل مالیات'}
                          </span>
                          <span className="font-bold font-mono-num tabular-nums">
                            {formatRials(principalOnlyVal)}
                          </span>
                        </div>

                        {isPerformanceAssessmentDoc && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                                جمع جرائم قانونی
                              </span>
                              <span className="font-bold font-mono-num tabular-nums text-rose-300">
                                {formatRials(displayedPenaltyTotal)}
                              </span>
                            </div>
                            {breakdownTotalVal > 0 && (
                              <div className="pr-2.5 border-r border-white/20 space-y-1 text-[11px] text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/75">
                                {p190Val > 0 && (
                                  <div className="flex justify-between gap-2">
                                    <span>ماده ۱۹۰</span>
                                    <span className="font-mono-num tabular-nums">
                                      {formatRials(p190Val)}
                                    </span>
                                  </div>
                                )}
                                {p192Val > 0 && (
                                  <div className="flex justify-between gap-2">
                                    <span>ماده ۱۹۲</span>
                                    <span className="font-mono-num tabular-nums">
                                      {formatRials(p192Val)}
                                    </span>
                                  </div>
                                )}
                                {p193SumVal > 0 && (
                                  <div className="flex justify-between gap-2">
                                    <span>ماده ۱۹۳</span>
                                    <span className="font-mono-num tabular-nums">
                                      {formatRials(p193SumVal)}
                                    </span>
                                  </div>
                                )}
                                {p272Val > 0 && (
                                  <div className="flex justify-between gap-2">
                                    <span>ماده ۲۷۲</span>
                                    <span className="font-mono-num tabular-nums">
                                      {formatRials(p272Val)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                            جمع کسورات
                          </span>
                          <span className="font-bold font-mono-num tabular-nums text-emerald-300">
                            {singleDebt.totalDeductions > 0 ? '− ' : ''}
                            {formatRials(singleDebt.totalDeductions)}
                          </span>
                        </div>
                      </>
                    )}

                    <div className="pt-3 border-t border-white/15 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#F4EAD5]/85 dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                          بدهی مالیاتی نهایی
                        </span>
                        <Lock
                          className="w-3.5 h-3.5 text-[#F4EAD5]/60 dark:text-[#90AEFF]/80 aizome:text-[#FF7A40]"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-xl font-extrabold font-mono-num tabular-nums text-white tracking-tight">
                        {formatRials(
                          isLegacySimpleDoc
                            ? (parseGroupedNumber(
                                singleRow?.legacyAmountInput ?? '',
                              ) ?? 0)
                            : singleDebt.finalDebt,
                        )}
                      </p>
                      {!isLegacySimpleDoc && singleDebt.deductionsExceedDebt && (
                        <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-300 pt-0.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>کسورات بیشتر از بدهی است</span>
                        </p>
                      )}
                      {activeConfig && !isLegacySimpleDoc && (
                        <p className="text-[10px] leading-relaxed text-[#F4EAD5]/60 dark:text-slate-400 aizome:text-[#DCDFE0]/55 pt-1">
                          فرمول: {activeConfig.formulaDescription}
                        </p>
                      )}
                    </div>

                    {singleDue && (
                      <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                          مهلت اعتراض ({toPersianDigits(objectionDays)} روزه)
                        </span>
                        <span className="font-bold font-mono-num tabular-nums text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF7A40]">
                          {toPersianDigits(singleDue)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
                </>
                )}
                {!isSeasonalTax &&
                  activeConfig &&
                  singleRow &&
                  isQuickItemsOpen &&
                  singleDue && (
                    <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#F4EAD5]/75 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                        مهلت اعتراض ({toPersianDigits(objectionDays)} روزه)
                      </span>
                      <span className="font-bold font-mono-num tabular-nums text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF7A40]">
                        {toPersianDigits(singleDue)}
                      </span>
                    </div>
                  )}
              </aside>
            </div>
          );
        })()}
      </form>

      {/* Sticky Bottom Action Bar - Always Accessible */}
      <footer className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#16203B] border-t border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-4 sm:px-6 py-2.5">
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {initialCase && deleteBlockedReason ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 bg-slate-50 dark:bg-slate-950 aizome:bg-[#151E3A] px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 aizome:text-amber-300 shrink-0" />
                <span>{deleteBlockedReason}</span>
              </div>
            ) : (
              initialCase &&
              onDelete &&
              (confirmDelete ? (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/40 border border-rose-200 dark:border-rose-900 aizome:border-rose-500/45 px-3 py-1">
                  <span className="text-xs font-semibold text-rose-700 dark:text-rose-300 aizome:text-rose-200">
                    حذف قطعی پرونده؟
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(initialCase.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تأیید حذف</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 px-2 py-1 text-xs text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]"
                  >
                    لغو
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 aizome:border-rose-500/45 text-rose-700 dark:text-rose-400 aizome:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 aizome:hover:bg-rose-950/35 px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors min-h-[38px]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف پرونده</span>
                </button>
              ))
            )}
          </div>

          <div className="flex items-center gap-2 mr-auto">
            {initialCase && !isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-5 py-1.5 text-xs sm:text-sm font-bold transition-colors min-h-[38px] shadow-sm"
              >
                <Edit3 className="w-4 h-4" />
                <span>ویرایش پرونده</span>
              </button>
            ) : (
              <>
                {initialCase && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#222F55] px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] min-h-[38px]"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>حالت مشاهده</span>
                  </button>
                )}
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
                          y: [12, -48, -54, -680],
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
                        className="pointer-events-none fixed bottom-16 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[#1E3B2F] border border-[#F4EAD5]/35 dark:bg-[#0E1630] dark:border-[#2F6BFF]/55 aizome:bg-[#16203B] aizome:border-[#DCDFE0]/35 px-4 py-2.5 shadow-2xl flex items-center gap-2.5"
                      >
                        <img
                          src="/assets/aistudio/download_4bf2ed15.png"
                          alt="آگاهیم"
                          className="h-8 w-auto object-contain rounded"
                        />
                        <span className="text-xs font-bold text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0] whitespace-nowrap">
                          {pendingSavePayload.length > 1
                            ? `تعداد ${toPersianDigits(pendingSavePayload.length)} پرونده با موفقیت ثبت شد`
                            : 'پرونده با موفقیت ثبت شد'}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {Object.keys(fieldErrors).length > 0 && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 aizome:text-rose-400 ml-2">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>لطفاً خطاهای مشخص‌شده در فرم را برطرف کنید.</span>
                    </span>
                  )}
                  <button
                    type="submit"
                    form="full-screen-tax-case-form"
                    disabled={saving || !!pendingSavePayload}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] disabled:opacity-60 px-5 py-1.5 text-xs sm:text-sm font-bold transition-colors min-h-[38px] shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {saving || pendingSavePayload
                        ? 'در حال ثبت...'
                        : initialCase
                          ? 'ذخیره تغییرات'
                          : rows.length > 1
                            ? `ثبت ${toPersianDigits(rows.length)} پرونده مالیاتی`
                            : 'ثبت پرونده مالیاتی'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
