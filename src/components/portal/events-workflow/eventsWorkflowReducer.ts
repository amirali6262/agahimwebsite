import {
  AttachmentMeta,
  CaseClosingReason,
  CaseEventType,
  CaseObjectorParty,
  DivanResidencyType,
  TaxCase,
  TaxCaseEvent,
} from '../../../types/tax';
import {DerivedTaxCaseState} from '../../../utils/caseLifecycle';
import {
  buildPerformanceFinalFormState,
  PerformanceFinalFormState,
} from '../PerformanceFinalSheetForm';
import {
  Article169FinalInputs,
  buildArticle169FinalInputs,
  buildSalaryFinalInputs,
  buildWithholdingFinalInputs,
  FiguresInputMap,
  SalaryFinalInputs,
  snapshotToInputs,
  WithholdingFinalInputs,
} from './figureInputs';
import {
  buildStageSpec,
  FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS,
  findMatchingOptionId,
  StageQuestionOption,
} from './stageSpec';

export type WorkflowValueUpdater<T> = T | ((prev: T) => T);

export interface EventsWorkflowState {
  // Objection text editor overlay
  isObjectionEditorOpen: boolean;
  objectionEditorDraft: string;
  objectionEditorHadSavedText: boolean;

  // Navigation & selection
  activeInsertBeforeId: string | undefined;
  stepCursor: number;
  art251VerdictOutcomeChoice: 'confirm_as_is' | 'adjust';
  selectedOptionId: string;

  // Common event fields
  eventDate: string;
  notificationDate: string;
  issueDate: string;
  documentNumber: string;
  finalSheetPenaltiesRials: string;
  finalSheetPenaltyWaiverRials: string;
  fsArt190: string;
  fsArt192: string;
  fsArt193Bal: string;
  fsArt193Books: string;
  fsArt272: string;

  // Specialized final-sheet breakdowns
  withholdingFinalInputs: WithholdingFinalInputs;
  performanceFinalInputs: PerformanceFinalFormState;
  article169FinalInputs: Article169FinalInputs;
  salaryFinalInputs: SalaryFinalInputs;

  // Amended assessment fields
  newAssessmentNumber: string;
  newAssessmentIssueDate: string;
  newAssessmentNotificationDate: string;

  // Notes & attachments
  description: string;
  objectionText: string;
  outOfDeadlineNote: string;
  selectedFile: File | null;
  existingAttachment: AttachmentMeta | null;

  // Action-specific fields
  expertName: string;
  expertExecutionDate: string;
  expertResult: string;
  hearingDate: string;
  hearingTime: string;
  hearingLocation: string;
  taxAdministrationApproved: boolean;

  // Paired follow-up board reinvite fields
  reinviteNotificationDate: string;
  reinviteHearingDate: string;
  reinviteHearingTime: string;
  reinviteHearingLocation: string;
  reinviteDocumentNumber: string;

  // Case outcome & parties
  objector: CaseObjectorParty;
  residency: DivanResidencyType;
  closingReason: CaseClosingReason;
  closingReasonNote: string;

  // Executive / Article 216 fields
  executionAmountInput: string;
  installmentAmountInput: string;
  installmentCountInput: string;
  installmentStartDate: string;
  forgivenPenaltyInput: string;
  executiveAdjustedAmountInput: string;

  // UI, drawers & submission feedback
  showAllFinancialFields: boolean;
  menuOpen: boolean;
  historyOpen: boolean;
  voidPanelOpen: boolean;
  voidReason: string;
  voidError: string;
  isSubmitting: boolean;
  submitError: string;
  saveSuccessMsg: string;
  pendingBranchVoidCount: number;
  confirmDeleteStep: boolean;
  showErrors: boolean;

  // Versioned figures draft
  figuresInputs: FiguresInputMap;
}

export interface InitEventsWorkflowStateParams {
  taxCase: TaxCase;
  editingEvent: TaxCaseEvent | null;
  derived: DerivedTaxCaseState;
  initialSelectedOptionId: string;
  initialStepCursor: number;
  insertBeforeEventId?: string;
  targetAfterEvent: TaxCaseEvent | null;
  priorInviteEvent: TaxCaseEvent | null;
  todayStr: string;
  defaultFutureHearing: string;
}

function buildStepScopedFields(params: {
  taxCase: TaxCase;
  targetEvt: TaxCaseEvent | null;
  targetDerived: DerivedTaxCaseState;
  selectedOptionId: string;
  baseDate: string;
  todayStr: string;
  defaultFutureHearing: string;
}) {
  const {
    taxCase,
    targetEvt,
    targetDerived,
    selectedOptionId,
    baseDate,
    todayStr,
    defaultFutureHearing,
  } = params;
  const figuresSource = targetEvt?.figures ?? targetDerived.effectiveFigures;
  return {
    selectedOptionId,
    art251VerdictOutcomeChoice: 'confirm_as_is' as const,
    eventDate: targetEvt?.eventDate ?? baseDate,
    notificationDate:
      targetEvt?.notificationDate ?? targetEvt?.eventDate ?? baseDate,
    issueDate: targetEvt?.issueDate ?? targetEvt?.eventDate ?? baseDate,
    documentNumber: targetEvt?.documentNumber ?? '',
    finalSheetPenaltiesRials:
      targetEvt?.finalSheetPenaltiesRials !== undefined
        ? String(targetEvt.finalSheetPenaltiesRials)
        : '',
    finalSheetPenaltyWaiverRials:
      targetEvt?.finalSheetPenaltyWaiverRials !== undefined
        ? String(targetEvt.finalSheetPenaltyWaiverRials)
        : '',
    fsArt190:
      targetEvt?.finalSheetPenaltyBreakdown?.article190Rials !== undefined
        ? String(targetEvt.finalSheetPenaltyBreakdown.article190Rials)
        : '',
    fsArt192:
      targetEvt?.finalSheetPenaltyBreakdown?.article192Rials !== undefined
        ? String(targetEvt.finalSheetPenaltyBreakdown.article192Rials)
        : '',
    fsArt193Bal:
      targetEvt?.finalSheetPenaltyBreakdown?.article193BalanceSheetRials !==
      undefined
        ? String(
            targetEvt.finalSheetPenaltyBreakdown.article193BalanceSheetRials,
          )
        : '',
    fsArt193Books:
      targetEvt?.finalSheetPenaltyBreakdown?.article193BooksRials !== undefined
        ? String(targetEvt.finalSheetPenaltyBreakdown.article193BooksRials)
        : '',
    fsArt272:
      targetEvt?.finalSheetPenaltyBreakdown?.article272AuditRials !== undefined
        ? String(targetEvt.finalSheetPenaltyBreakdown.article272AuditRials)
        : '',
    withholdingFinalInputs: buildWithholdingFinalInputs(
      targetEvt?.finalSheetWithholdingBreakdown,
      figuresSource,
    ),
    performanceFinalInputs: buildPerformanceFinalFormState(
      targetEvt?.finalSheetPerformanceBreakdown,
      figuresSource,
      taxCase,
    ),
    article169FinalInputs: buildArticle169FinalInputs(
      targetEvt?.finalSheetArticle169Breakdown,
      taxCase,
    ),
    salaryFinalInputs: buildSalaryFinalInputs(
      targetEvt?.finalSheetSalaryBreakdown,
      figuresSource,
      taxCase,
    ),
    newAssessmentNumber: targetEvt?.newAssessmentNumber ?? '',
    newAssessmentIssueDate:
      targetEvt?.newAssessmentIssueDate ?? targetEvt?.eventDate ?? baseDate,
    newAssessmentNotificationDate:
      targetEvt?.newAssessmentNotificationDate ??
      targetEvt?.notificationDate ??
      targetEvt?.eventDate ??
      baseDate,
    description: targetEvt?.description ?? '',
    objectionText: targetEvt?.objectionText ?? '',
    outOfDeadlineNote: targetEvt?.outOfDeadlineNote ?? '',
    selectedFile: null,
    existingAttachment: targetEvt?.attachment ?? null,
    expertName: targetEvt?.expertName ?? '',
    expertExecutionDate: targetEvt?.expertExecutionDate ?? '',
    expertResult: targetEvt?.expertResult ?? '',
    hearingDate: targetEvt?.hearingDate ?? defaultFutureHearing,
    hearingTime: targetEvt?.hearingTime ?? '10:00',
    hearingLocation: targetEvt?.hearingLocation ?? '',
    taxAdministrationApproved: Boolean(targetEvt?.taxAdministrationApproved),
    objector: targetEvt?.objector ?? ('مودی' as CaseObjectorParty),
    residency: targetEvt?.residency ?? ('inside' as DivanResidencyType),
    closingReason: targetEvt?.closingReason ?? ('قطعی شد' as CaseClosingReason),
    closingReasonNote: targetEvt?.closingReasonNote ?? '',
    executionAmountInput:
      targetEvt?.executionAmountRials !== undefined
        ? String(targetEvt.executionAmountRials)
        : '',
    installmentAmountInput:
      targetEvt?.installmentAmountRials !== undefined
        ? String(targetEvt.installmentAmountRials)
        : '',
    installmentCountInput:
      targetEvt?.installmentCount !== undefined
        ? String(targetEvt.installmentCount)
        : '',
    installmentStartDate: targetEvt?.installmentStartDate ?? todayStr,
    forgivenPenaltyInput:
      targetEvt?.forgivenPenaltyRials !== undefined
        ? String(targetEvt.forgivenPenaltyRials)
        : '',
    executiveAdjustedAmountInput:
      targetEvt?.type === 'executive_verdict_216' &&
      targetEvt?.finalAmountRials !== undefined
        ? String(targetEvt.finalAmountRials)
        : '',
    figuresInputs: snapshotToInputs(figuresSource),
    submitError: '',
    saveSuccessMsg: '',
    pendingBranchVoidCount: 0,
    confirmDeleteStep: false,
    showErrors: false,
  };
}

export function createInitialEventsWorkflowState(
  params: InitEventsWorkflowStateParams,
): EventsWorkflowState {
  const defaultInsertEventDate =
    params.targetAfterEvent?.eventDate ?? params.todayStr;
  return {
    isObjectionEditorOpen: false,
    objectionEditorDraft: '',
    objectionEditorHadSavedText: false,
    activeInsertBeforeId: params.insertBeforeEventId,
    stepCursor: params.initialStepCursor,
    ...buildStepScopedFields({
      taxCase: params.taxCase,
      targetEvt: params.editingEvent,
      targetDerived: params.derived,
      selectedOptionId: params.initialSelectedOptionId,
      baseDate: defaultInsertEventDate,
      todayStr: params.todayStr,
      defaultFutureHearing: params.defaultFutureHearing,
    }),
    reinviteNotificationDate:
      params.targetAfterEvent?.eventDate ?? params.todayStr,
    reinviteHearingDate: params.targetAfterEvent?.eventDate ?? params.todayStr,
    reinviteHearingTime: params.priorInviteEvent?.hearingTime ?? '10:00',
    reinviteHearingLocation: params.priorInviteEvent?.hearingLocation ?? '',
    reinviteDocumentNumber: '',
    showAllFinancialFields: false,
    menuOpen: false,
    historyOpen: false,
    voidPanelOpen: false,
    voidReason: '',
    voidError: '',
    isSubmitting: false,
  };
}

export type EventsWorkflowAction =
  | {
      [K in keyof EventsWorkflowState]: {
        type: 'SET_FIELD';
        field: K;
        value: WorkflowValueUpdater<EventsWorkflowState[K]>;
      };
    }[keyof EventsWorkflowState]
  | {type: 'PATCH_STATE'; patch: Partial<EventsWorkflowState>}
  | {
      type: 'HYDRATE_STEP';
      taxCase: TaxCase;
      targetEvt: TaxCaseEvent | null;
      targetDerived: DerivedTaxCaseState;
      preselect?: CaseEventType;
      todayStr: string;
      defaultFutureHearing: string;
      nextStepCursor?: number;
      activeInsertBeforeId?: string;
    }
  | {type: 'OPEN_OBJECTION_EDITOR'; draft: string; hadSavedText: boolean}
  | {type: 'CLOSE_OBJECTION_EDITOR'}
  | {type: 'SAVE_OBJECTION_EDITOR'}
  | {type: 'RESET_FEEDBACK'};

function resolveUpdater<T>(current: T, updater: WorkflowValueUpdater<T>): T {
  return typeof updater === 'function'
    ? (updater as (prev: T) => T)(current)
    : updater;
}

export function resolveSelectedOptionForStep(
  taxCase: TaxCase,
  targetEvt: TaxCaseEvent | null,
  targetDerived: DerivedTaxCaseState,
  preselect?: CaseEventType,
): string {
  const baseSpec = buildStageSpec(targetDerived, taxCase.notificationType);
  const shortcutType = targetEvt ? targetEvt.type : preselect;
  const shortcutOpt: StageQuestionOption | undefined =
    targetDerived.stageId === 'final_sheet_issued' &&
    !targetDerived.hasFinalSheetAfterArt251Adjust &&
    shortcutType
      ? FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS[shortcutType]
      : undefined;
  const spec = shortcutOpt
    ? {question: shortcutOpt.title, options: [shortcutOpt]}
    : baseSpec;
  return findMatchingOptionId(spec.options, targetEvt, preselect);
}

export function eventsWorkflowReducer(
  state: EventsWorkflowState,
  action: EventsWorkflowAction,
): EventsWorkflowState {
  switch (action.type) {
    case 'SET_FIELD': {
      const prev = state[action.field];
      const next = resolveUpdater(
        prev,
        action.value as WorkflowValueUpdater<typeof prev>,
      );
      if (Object.is(prev, next)) return state;
      return {...state, [action.field]: next};
    }

    case 'PATCH_STATE':
      return {...state, ...action.patch};

    case 'HYDRATE_STEP': {
      const selectedOptionId = resolveSelectedOptionForStep(
        action.taxCase,
        action.targetEvt,
        action.targetDerived,
        action.preselect,
      );
      const stepFields = buildStepScopedFields({
        taxCase: action.taxCase,
        targetEvt: action.targetEvt,
        targetDerived: action.targetDerived,
        selectedOptionId,
        baseDate: action.todayStr,
        todayStr: action.todayStr,
        defaultFutureHearing: action.defaultFutureHearing,
      });
      return {
        ...state,
        ...stepFields,
        ...(action.nextStepCursor !== undefined
          ? {stepCursor: action.nextStepCursor}
          : {}),
        ...('activeInsertBeforeId' in action
          ? {activeInsertBeforeId: action.activeInsertBeforeId}
          : {}),
      };
    }

    case 'OPEN_OBJECTION_EDITOR':
      return {
        ...state,
        isObjectionEditorOpen: true,
        objectionEditorDraft: action.draft,
        objectionEditorHadSavedText: action.hadSavedText,
      };

    case 'CLOSE_OBJECTION_EDITOR':
      return {
        ...state,
        isObjectionEditorOpen: false,
      };

    case 'SAVE_OBJECTION_EDITOR':
      return {
        ...state,
        objectionText: state.objectionEditorDraft,
        isObjectionEditorOpen: false,
      };

    case 'RESET_FEEDBACK':
      return {
        ...state,
        submitError: '',
        saveSuccessMsg: '',
        pendingBranchVoidCount: 0,
        confirmDeleteStep: false,
        showErrors: false,
      };

    default:
      return state;
  }
}
