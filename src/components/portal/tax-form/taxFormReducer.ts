import {getTaxTypeFormConfig} from '../../../config/taxCaseFormConfig';
import {
  Article193BooksPenaltyKind,
  NotificationType,
  TAX_SEASONS,
  TaxCase,
  TaxDocumentType,
  TaxSeason,
  TaxType,
  WorkflowStageId,
} from '../../../types/tax';
import {parseGroupedNumber} from '../../../utils/jalali';
import {
  buildPerformanceFinalFormState,
  computePerformanceFinalForm,
  PerformanceFinalFormState,
} from '../PerformanceFinalSheetForm';
import {
  Article169InputsState,
  buildArticle169Inputs,
  buildWithholdingInputs,
  CaseRowDraft,
  createRowDraft,
  createRowId,
  FieldErrorMap,
  WithholdingInputsState,
} from './formDrafts';

export type TaxCaseFormStep = 'basic' | 'details';
export type TaxCaseValueUpdater<T> = T | ((prev: T) => T);

export interface TaxCaseFormState {
  // UI & editor modals
  auditReportEditorRowId: string | null;
  auditReportEditorDraft: string;
  auditReportEditorHadSavedText: boolean;
  isEditing: boolean;
  formStep: TaxCaseFormStep;
  activeSeasonTab: TaxSeason;
  confirmDelete: boolean;
  isPenaltyBreakdownOpen: boolean;
  pendingTaxTypeSwitch: TaxType | null;
  saving: boolean;
  pendingSavePayload: TaxCase[] | null;

  // Shared specifications (Section 1 - Row 1)
  fiscalYear: number | null;
  taxType: TaxType | '';
  documentType: TaxDocumentType | '';
  notificationType: NotificationType | '';

  // Statutory penalties (Performance & Salary)
  pen190Input: string;
  pen192Input: string;
  pen193BalanceInput: string;
  pen193BooksKind: Article193BooksPenaltyKind;
  pen193BooksInput: string;
  pen272Input: string;
  pen197Input: string;
  pen199Input: string;

  // Structured sub-form states
  withholdingInputs: WithholdingInputsState;
  article169Inputs: Article169InputsState;
  performanceFinalState: PerformanceFinalFormState;

  // Rows & locking
  rows: CaseRowDraft[];
  lockedRowIds: Record<string, boolean>;

  // Validation
  fieldErrors: FieldErrorMap;

  // Advanced start ("این پرونده قبلاً پیش رفته است")
  isAdvancedStart: boolean;
  advancedStage: WorkflowStageId;
  advancedActionDate: string;
  advancedDueDate: string;
  advancedRefNumber: string;
  advancedHearingDate: string;
  advancedHearingTime: string;
  advancedHearingLocation: string;
  advancedExpertName: string;
  advancedVerdictOutcome: 'confirm' | 'adjust';
  advancedParallelOrigin: 'supreme_council' | 'divan';
}

export interface InitTaxCaseFormStateParams {
  initialCase?: TaxCase | null;
  draftTemplate?: Partial<TaxCase> | null;
  initialEditMode?: boolean;
}

export function createInitialTaxCaseFormState({
  initialCase,
  draftTemplate,
  initialEditMode = true,
}: InitTaxCaseFormStateParams): TaxCaseFormState {
  const initBreakdown =
    initialCase?.penaltyBreakdown ?? draftTemplate?.penaltyBreakdown;

  const legacySalaryPenaltyRials =
    initialCase?.taxType === 'مالیات بر حقوق' &&
    initialCase.article197PenaltyRials === undefined &&
    initialCase.article199PenaltyRials === undefined
      ? (initialCase.taxPenaltiesRials ?? 0)
      : 0;

  const initialDocumentType: TaxDocumentType | '' = (() => {
    if (initialCase?.documentType) return initialCase.documentType;
    if (draftTemplate?.documentType) return draftTemplate.documentType;
    const draftCfg = getTaxTypeFormConfig(draftTemplate?.taxType);
    return draftCfg?.defaultDocumentType ?? '';
  })();

  const initialRows: CaseRowDraft[] = (() => {
    const seed = createRowDraft(initialCase ?? draftTemplate);
    const presetType = draftTemplate?.taxType;
    if (
      initialCase ||
      (presetType !== 'مالیات بر ارزش افزوده' &&
        presetType !== 'قانون پایانه‌های فروشگاهی')
    ) {
      return [seed];
    }
    return TAX_SEASONS.map((season) => {
      if (seed.season === season) return seed;
      const base = seed.season ? createRowDraft() : seed;
      return {...base, rowId: createRowId(), season};
    });
  })();

  return {
    auditReportEditorRowId: null,
    auditReportEditorDraft: '',
    auditReportEditorHadSavedText: false,
    isEditing: initialCase ? initialEditMode : true,
    formStep: initialCase ? 'details' : 'basic',
    activeSeasonTab: 'بهار',
    confirmDelete: false,
    isPenaltyBreakdownOpen: false,
    pendingTaxTypeSwitch: null,
    saving: false,
    pendingSavePayload: null,

    fiscalYear: initialCase?.fiscalYear ?? draftTemplate?.fiscalYear ?? null,
    taxType: initialCase?.taxType ?? draftTemplate?.taxType ?? '',
    documentType: initialDocumentType,
    notificationType:
      initialCase?.notificationType ?? draftTemplate?.notificationType ?? 'واقعی',

    pen190Input:
      initBreakdown?.article190Rials !== undefined
        ? String(initBreakdown.article190Rials)
        : '',
    pen192Input:
      initBreakdown?.article192Rials !== undefined
        ? String(initBreakdown.article192Rials)
        : '',
    pen193BalanceInput:
      initBreakdown?.article193BalanceSheetRials !== undefined
        ? String(initBreakdown.article193BalanceSheetRials)
        : '',
    pen193BooksKind: initBreakdown?.article193BooksKind ?? 'none',
    pen193BooksInput:
      initBreakdown?.article193BooksRials !== undefined
        ? String(initBreakdown.article193BooksRials)
        : '',
    pen272Input:
      initBreakdown?.article272AuditRials !== undefined
        ? String(initBreakdown.article272AuditRials)
        : '',
    pen197Input:
      initialCase?.article197PenaltyRials !== undefined
        ? String(initialCase.article197PenaltyRials)
        : legacySalaryPenaltyRials > 0
          ? String(legacySalaryPenaltyRials)
          : '',
    pen199Input:
      initialCase?.article199PenaltyRials !== undefined
        ? String(initialCase.article199PenaltyRials)
        : '',

    withholdingInputs: buildWithholdingInputs(initialCase ?? draftTemplate),
    article169Inputs: buildArticle169Inputs(initialCase ?? draftTemplate),
    performanceFinalState: buildPerformanceFinalFormState(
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

    rows: initialRows,
    lockedRowIds: {},
    fieldErrors: {},

    isAdvancedStart: false,
    advancedStage: 'art238_objected',
    advancedActionDate: '',
    advancedDueDate: '',
    advancedRefNumber: '',
    advancedHearingDate: '',
    advancedHearingTime: '۱۰:۰۰',
    advancedHearingLocation: '',
    advancedExpertName: '',
    advancedVerdictOutcome: 'confirm',
    advancedParallelOrigin: 'supreme_council',
  };
}

export type TaxCaseFormAction =
  | {
      [K in keyof TaxCaseFormState]: {
        type: 'SET_FIELD';
        field: K;
        value: TaxCaseValueUpdater<TaxCaseFormState[K]>;
      };
    }[keyof TaxCaseFormState]
  | {type: 'PATCH_STATE'; patch: Partial<TaxCaseFormState>}
  | {
      type: 'SET_PERFORMANCE_FINAL_AND_SYNC_ROW';
      next: PerformanceFinalFormState;
      autoFinalPayments: {
        paidPrincipalRials: number;
        paidPenaltyRials: number;
      };
    }
  | {type: 'CLEAR_FIELD_ERROR'; key: string}
  | {type: 'CLEAR_FIELD_ERRORS'; keys: string[]}
  | {
      type: 'OPEN_AUDIT_EDITOR';
      rowId: string;
      draft: string;
      hadSavedText: boolean;
    }
  | {type: 'CLOSE_AUDIT_EDITOR'};

function resolveUpdater<T>(current: T, updater: TaxCaseValueUpdater<T>): T {
  return typeof updater === 'function'
    ? (updater as (prev: T) => T)(current)
    : updater;
}

export function taxCaseFormReducer(
  state: TaxCaseFormState,
  action: TaxCaseFormAction,
): TaxCaseFormState {
  switch (action.type) {
    case 'SET_FIELD': {
      const prev = state[action.field];
      const next = resolveUpdater(
        prev,
        action.value as TaxCaseValueUpdater<typeof prev>,
      );
      if (Object.is(prev, next)) return state;
      return {...state, [action.field]: next};
    }

    case 'PATCH_STATE':
      return {...state, ...action.patch};

    case 'CLEAR_FIELD_ERROR': {
      if (!(action.key in state.fieldErrors)) return state;
      const nextErrors = {...state.fieldErrors};
      delete nextErrors[action.key];
      return {...state, fieldErrors: nextErrors};
    }

    case 'CLEAR_FIELD_ERRORS': {
      let changed = false;
      const nextErrors = {...state.fieldErrors};
      for (const key of action.keys) {
        if (key in nextErrors) {
          delete nextErrors[key];
          changed = true;
        }
      }
      return changed ? {...state, fieldErrors: nextErrors} : state;
    }

    case 'OPEN_AUDIT_EDITOR':
      return {
        ...state,
        auditReportEditorRowId: action.rowId,
        auditReportEditorDraft: action.draft,
        auditReportEditorHadSavedText: action.hadSavedText,
      };

    case 'CLOSE_AUDIT_EDITOR':
      return {
        ...state,
        auditReportEditorRowId: null,
      };

    case 'SET_PERFORMANCE_FINAL_AND_SYNC_ROW': {
      const {next, autoFinalPayments} = action;
      const calc = computePerformanceFinalForm(next, autoFinalPayments);
      const first = state.rows[0];
      if (!first) {
        return {...state, performanceFinalState: next};
      }
      const taxPaidParsed = parseGroupedNumber(next.taxPaid);
      const updatedRows = state.rows.map((r) =>
        r.rowId !== first.rowId
          ? r
          : {
              ...r,
              fieldInputs: {
                ...r.fieldInputs,
                taxableIncomeRials: String(Math.max(0, calc.netTaxable)),
                assessedTaxRials: String(Math.max(0, calc.taxGross)),
                taxPenaltiesRials: String(Math.max(0, calc.penaltiesTotal)),
                article105IncentiveRials: '0',
                taxExemptionRials: String(
                  Math.max(0, calc.taxDiscount + calc.penaltyWaiver),
                ),
                paidTaxRials:
                  taxPaidParsed === undefined
                    ? ''
                    : String(Math.max(0, calc.taxPaid)),
                goodComplianceRewardRials: String(Math.max(0, calc.rewardSum)),
              },
            },
      );
      const nextErrors = {...state.fieldErrors};
      delete nextErrors[`${first.rowId}:taxableIncomeRials`];
      delete nextErrors[`${first.rowId}:assessedTaxRials`];
      if (taxPaidParsed !== undefined) {
        delete nextErrors[`${first.rowId}:paidTaxRials`];
      }
      return {
        ...state,
        performanceFinalState: next,
        rows: updatedRows,
        fieldErrors: nextErrors,
      };
    }

    default:
      return state;
  }
}
