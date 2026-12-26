import React, {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {createId} from '../../utils/ids';
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  Info,
} from 'lucide-react';
import {
  CASE_CLOSING_REASONS,
  DEADLINE_CONFIG,
  EVENT_ACTION_CATALOG,
  POST_FINAL_SHEET_CONFIG,
  STAGE_LEGAL_NOTES,
} from '../../config/stageFlowConfig';
import {
  FinancialFieldKey,
  getTaxTypeFormConfig,
} from '../../config/taxCaseFormConfig';
import {
  AttachmentMeta,
  CaseClosingReason,
  CaseEventType,
  CaseObjectorParty,
  DivanResidencyType,
  EntityType,
  TaxCase,
  TaxCaseEvent,
  TaxCaseNumbersSnapshot,
} from '../../types/tax';
import {
  computePerformanceFinalForm,
  PerformanceFinalFormState,
  performanceFinalFormToBreakdown,
  PerformanceFinalSheetForm,
} from './PerformanceFinalSheetForm';
import {computeAutoArticle190Penalty} from '../../utils/article190';
import {
  recomputeOtherPenalties,
  sumPenaltyBreakdown,
} from '../../utils/performancePenalties';
import {
  calculateFiguresWithFormula,
  CaseEventUpdateResult,
  CaseEventValidationInput,
  DerivedTaxCaseState,
  deriveTaxCaseState,
  getCaseEventDisplayTitle,
  inspectEventDeletionImpact,
  validateCaseEventInput,
} from '../../utils/caseLifecycle';
import {getFinalSheetAutoPayments} from '../../utils/casePayments';
import {
  addDaysToJalali,
  addDeadlineDays,
  formatRials,
  getTodayJalali,
  getTodayJalaliString,
  parseGroupedNumber,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {saveAttachmentBlob, validateAttachmentFile} from '../../utils/storage';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {
  FiguresInputMap,
  snapshotToInputs,
  inputsToValues,
  WithholdingFinalFieldKey,
  WithholdingFinalInputs,
  computeWithholdingFinal,
  SalaryFinalFieldKey,
  SalaryFinalInputs,
  computeSalaryFinal,
  Article169FinalFieldKey,
  Article169FinalInputs,
  computeArticle169Final,
} from './events-workflow/figureInputs';
import {
  StageQuestionOption,
  StageQuestionSpec,
  buildStageSpec,
  FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS,
  findMatchingOptionId,
} from './events-workflow/stageSpec';
import {WorkflowHeader} from './events-workflow/WorkflowHeader';
import {StepNavigationBar} from './events-workflow/StepNavigationBar';
import {WorkflowDrawers} from './events-workflow/WorkflowDrawers';
import {BoardReinviteSection} from './events-workflow/BoardReinviteSection';
import {OptionalMetaFields} from './events-workflow/OptionalMetaFields';
import {WorkflowFooter} from './events-workflow/WorkflowFooter';
import {
  ARTICLE_238_REFERENCE_BUTTONS,
  ARTICLE_247_REFERENCE_BUTTONS,
  ARTICLE_251_REFERENCE_BUTTONS,
  ARTICLE_251M_REFERENCE_BUTTONS,
  PRIMARY_BOARD_REFERENCE_BUTTONS,
  PrimaryBoardReferenceKey,
  PrimaryBoardReferenceModal,
} from './events-workflow/PrimaryBoardReferenceModal';
import {
  createInitialEventsWorkflowState,
  EventsWorkflowAction,
  eventsWorkflowReducer,
  EventsWorkflowState,
  WorkflowValueUpdater,
} from './events-workflow/eventsWorkflowReducer';
import {
  Article169FinalSheetTable,
  FinalAutoBox,
  FinalReadOnlyField,
  SalaryFinalSheetTable,
  WithholdingFinalSheetTable,
} from './events-workflow/FinalSheetTables';

interface EventsCaseWorkflowModalProps {
  businessName: string;
  taxCase: TaxCase;
  entityType?: EntityType;
  initialSelectedEventType?: CaseEventType;
  initialStepCursor?: number;
  insertBeforeEventId?: string;
  onClose: () => void;
  onAppendEvent: (taxCaseId: string, newEvent: TaxCaseEvent) => void;
  onInsertEventsBefore?: (
    taxCaseId: string,
    beforeEventId: string,
    newEvents: TaxCaseEvent[],
    options?: { allowVoidIncompatibleDownstream?: boolean },
  ) => CaseEventUpdateResult;
  onUpdateEvent?: (
    taxCaseId: string,
    eventId: string,
    updatedEvent: TaxCaseEvent,
    options?: { allowVoidIncompatibleDownstream?: boolean },
  ) => CaseEventUpdateResult;
  onVoidLastEvent?: (taxCaseId: string, reason: string) => void;
  onDeleteCaseEventWithHierarchy?: (
    taxCaseId: string,
    eventId: string,
    reason: string,
    options?: { cascadeDependent?: boolean; hardDelete?: boolean },
  ) => CaseEventUpdateResult;
  onRequestDeleteCase?: (taxCase: TaxCase) => void;
  onPreviewAttachment?: (attachment: AttachmentMeta) => void;
  onOpenSpecialistReferral?: (taxCase: TaxCase) => void;
}

interface InitArgs {
  taxCase: TaxCase;
  entityType?: EntityType;
  initialSelectedEventType?: CaseEventType;
  initialStepCursor?: number;
  insertBeforeEventId?: string;
  todayStr: string;
  defaultFutureHearing: string;
}

function initEventsWorkflowStateFromProps(args: InitArgs): EventsWorkflowState {
  const {
    taxCase,
    entityType,
    initialSelectedEventType,
    initialStepCursor,
    insertBeforeEventId,
    todayStr,
    defaultFutureHearing,
  } = args;
  const activeEvents = (taxCase.events ?? []).filter((e) => !e.voided);
  const insertIdx = insertBeforeEventId
    ? activeEvents.findIndex((e) => e.id === insertBeforeEventId)
    : -1;
  const isInsert = insertIdx !== -1;
  const targetAfter = isInsert ? activeEvents[insertIdx] : null;
  const cursor = isInsert
    ? insertIdx
    : initialStepCursor !== undefined
      ? Math.max(0, Math.min(initialStepCursor, activeEvents.length))
      : activeEvents.length;
  const isPast = !isInsert && cursor < activeEvents.length;
  const editingEvt = isPast ? activeEvents[cursor] : null;
  const prefixIds = new Set(activeEvents.slice(0, cursor).map((e) => e.id));
  const ctxCase: TaxCase =
    isPast || isInsert
      ? {
          ...taxCase,
          events: (taxCase.events ?? []).filter(
            (e) => e.voided || prefixIds.has(e.id),
          ),
        }
      : taxCase;
  const initDerived = deriveTaxCaseState(ctxCase, todayStr, entityType);
  const baseSpec = buildStageSpec(initDerived, taxCase.notificationType);
  let initSpec: StageQuestionSpec = baseSpec;
  if (
    !isInsert &&
    initDerived.stageId === 'final_sheet_issued' &&
    !initDerived.hasFinalSheetAfterArt251Adjust
  ) {
    const shortcutType = editingEvt ? editingEvt.type : initialSelectedEventType;
    const shortcutOpt = shortcutType
      ? FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS[shortcutType]
      : undefined;
    if (shortcutOpt) {
      initSpec = {question: shortcutOpt.title, options: [shortcutOpt]};
    }
  } else if (isInsert && targetAfter) {
    if (targetAfter.type === 'board_verdict') {
      initSpec = {
        ...baseSpec,
        options: baseSpec.options.filter(
          (o) => o.eventType === 'board_expert_order',
        ),
      };
    } else if (targetAfter.type === 'art238_result') {
      initSpec = {
        ...baseSpec,
        options: baseSpec.options.filter(
          (o) => o.eventType === 'art238_expert_order',
        ),
      };
    } else {
      const nonDup = baseSpec.options.filter(
        (o) => o.eventType !== targetAfter.type,
      );
      initSpec = {
        ...baseSpec,
        options: nonDup.length > 0 ? nonDup : baseSpec.options,
      };
    }
  }

  const isGuided =
    !isInsert &&
    !editingEvt &&
    POST_FINAL_SHEET_CONFIG.allowArt251Bis &&
    initDerived.art251TrackStatus === 'pending' &&
    !initDerived.hasSupremeCouncilVisited &&
    !initDerived.hasDivanFinalComplaintRejected &&
    (initDerived.stageId === 'final_sheet_issued' ||
      initDerived.stageId === 'art251_pending') &&
    initDerived.allowedActions.some((a) => a.eventType === 'supreme_complaint') &&
    initDerived.allowedActions.some((a) => a.eventType === 'art251_verdict');
  const isDual =
    !isInsert &&
    !editingEvt &&
    !isGuided &&
    POST_FINAL_SHEET_CONFIG.allowArt251Bis &&
    (initDerived.stageId === 'final_sheet_issued' ||
      initDerived.stageId === 'board_parallel_divan_confirmed' ||
      initDerived.stageId === 'supreme_council_pending' ||
      initDerived.stageId === 'board_parallel_waiting_invite' ||
      initDerived.stageId === 'board_parallel_invited' ||
      initDerived.stageId === 'divan_pending' ||
      initDerived.stageId === 'divan_recomplaint_pending' ||
      initDerived.stageId === 'divan_official_expert_pending');
  const allowedSet = new Set(initDerived.allowedActions.map((a) => a.eventType));
  const initOptions: StageQuestionOption[] = isGuided
    ? [
        {
          id: 'art251_verdict_confirm',
          title: '',
          subtitle: '',
          eventType: 'art251_verdict',
          verdictOutcome: 'confirm_as_is',
          previewText: '',
        },
        {
          id: 'art251_verdict_adjust',
          title: '',
          subtitle: '',
          eventType: 'art251_verdict',
          verdictOutcome: 'adjust',
          previewText: '',
        },
        ...(allowedSet.has('supreme_complaint')
          ? [
              {
                id: 'supreme_complaint_parallel',
                title: '',
                subtitle: '',
                eventType: 'supreme_complaint' as CaseEventType,
                previewText: '',
              },
            ]
          : []),
        ...initSpec.options.filter(
          (o) =>
            o.eventType !== 'art251_verdict' &&
            o.eventType !== 'art251_objection' &&
            o.eventType !== 'supreme_complaint',
        ),
      ]
    : isDual
      ? [
          ...initSpec.options.filter(
            (o) =>
              o.eventType !== 'art251_objection' &&
              o.eventType !== 'art251_verdict',
          ),
          ...(initDerived.art251TrackStatus === 'not_filed' &&
          allowedSet.has('art251_objection')
            ? [
                {
                  id: 'art251_objection_dual',
                  title: '',
                  subtitle: '',
                  eventType: 'art251_objection' as CaseEventType,
                  previewText: '',
                },
              ]
            : initDerived.art251TrackStatus === 'pending' &&
                allowedSet.has('art251_verdict')
              ? [
                  {
                    id: 'art251_verdict_dual',
                    title: '',
                    subtitle: '',
                    eventType: 'art251_verdict' as CaseEventType,
                    verdictOutcome: 'confirm_as_is' as const,
                    previewText: '',
                  },
                ]
              : []),
        ]
      : initSpec.options;

  let priorInvite: TaxCaseEvent | null = null;
  if (isInsert) {
    for (
      let i = Math.min(cursor - 1, activeEvents.length - 1);
      i >= 0;
      i--
    ) {
      if (activeEvents[i].type === 'board_invite') {
        priorInvite = activeEvents[i];
        break;
      }
    }
  }

  return createInitialEventsWorkflowState({
    taxCase,
    editingEvent: editingEvt,
    derived: initDerived,
    initialSelectedOptionId: findMatchingOptionId(
      initOptions,
      editingEvt,
      initialSelectedEventType,
    ),
    initialStepCursor: cursor,
    insertBeforeEventId,
    targetAfterEvent: targetAfter,
    priorInviteEvent: priorInvite,
    todayStr,
    defaultFutureHearing,
  });
}

export const EventsCaseWorkflowModal: React.FC<
  EventsCaseWorkflowModalProps
> = ({
  businessName,
  taxCase,
  entityType,
  initialSelectedEventType,
  initialStepCursor,
  insertBeforeEventId,
  onClose,
  onAppendEvent,
  onInsertEventsBefore,
  onUpdateEvent,
  onVoidLastEvent,
  onDeleteCaseEventWithHierarchy,
  onRequestDeleteCase,
  onPreviewAttachment,
  onOpenSpecialistReferral,
}) => {
  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();
  const defaultFutureHearing = addDaysToJalali(today.jy, today.jm, today.jd, 15);

  const [workflowState, dispatch] = useReducer(
    eventsWorkflowReducer,
    {
      taxCase,
      entityType,
      initialSelectedEventType,
      initialStepCursor,
      insertBeforeEventId,
      todayStr,
      defaultFutureHearing,
    },
    initEventsWorkflowStateFromProps,
  );

  const setField = useCallback(
    <K extends keyof EventsWorkflowState>(
      field: K,
      value: WorkflowValueUpdater<EventsWorkflowState[K]>,
    ) => {
      dispatch({type: 'SET_FIELD', field, value} as EventsWorkflowAction);
    },
    [],
  );

  const {
    isObjectionEditorOpen,
    objectionEditorDraft,
    objectionEditorHadSavedText,
    activeInsertBeforeId,
    stepCursor,
    art251VerdictOutcomeChoice,
    selectedOptionId,
    eventDate,
    notificationDate,
    issueDate,
    documentNumber,
    finalSheetPenaltiesRials,
    finalSheetPenaltyWaiverRials,
    fsArt190,
    fsArt192,
    fsArt193Bal,
    fsArt193Books,
    fsArt272,
    withholdingFinalInputs,
    performanceFinalInputs,
    article169FinalInputs,
    salaryFinalInputs,
    newAssessmentNumber,
    newAssessmentIssueDate,
    newAssessmentNotificationDate,
    description,
    objectionText,
    outOfDeadlineNote,
    selectedFile,
    existingAttachment,
    expertName,
    expertExecutionDate,
    expertResult,
    hearingDate,
    hearingTime,
    hearingLocation,
    taxAdministrationApproved,
    reinviteNotificationDate,
    reinviteHearingDate,
    reinviteHearingTime,
    reinviteHearingLocation,
    reinviteDocumentNumber,
    objector,
    residency,
    closingReason,
    closingReasonNote,
    executionAmountInput,
    installmentAmountInput,
    installmentCountInput,
    installmentStartDate,
    forgivenPenaltyInput,
    executiveAdjustedAmountInput,
    showAllFinancialFields,
    menuOpen,
    historyOpen,
    voidPanelOpen,
    voidReason,
    voidError,
    isSubmitting,
    submitError,
    saveSuccessMsg,
    pendingBranchVoidCount,
    confirmDeleteStep,
    showErrors,
    figuresInputs,
  } = workflowState;

  const [activePrimaryBoardRef, setActivePrimaryBoardRef] =
    useState<PrimaryBoardReferenceKey | null>(null);

  const setIsObjectionEditorOpen = (v: WorkflowValueUpdater<boolean>) =>
    setField('isObjectionEditorOpen', v);
  const setObjectionEditorDraft = (v: WorkflowValueUpdater<string>) =>
    setField('objectionEditorDraft', v);
  const setObjectionEditorHadSavedText = (v: WorkflowValueUpdater<boolean>) =>
    setField('objectionEditorHadSavedText', v);
  const setArt251VerdictOutcomeChoice = (
    v: WorkflowValueUpdater<'confirm_as_is' | 'adjust'>,
  ) => setField('art251VerdictOutcomeChoice', v);
  const setEventDate = (v: WorkflowValueUpdater<string>) =>
    setField('eventDate', v);
  const setNotificationDate = (v: WorkflowValueUpdater<string>) =>
    setField('notificationDate', v);
  const setIssueDate = (v: WorkflowValueUpdater<string>) =>
    setField('issueDate', v);
  const setDocumentNumber = (v: WorkflowValueUpdater<string>) =>
    setField('documentNumber', v);
  const setFinalSheetPenaltiesRials = (v: WorkflowValueUpdater<string>) =>
    setField('finalSheetPenaltiesRials', v);
  const setFinalSheetPenaltyWaiverRials = (v: WorkflowValueUpdater<string>) =>
    setField('finalSheetPenaltyWaiverRials', v);
  const setFsArt190 = (v: WorkflowValueUpdater<string>) =>
    setField('fsArt190', v);
  const setFsArt192 = (v: WorkflowValueUpdater<string>) =>
    setField('fsArt192', v);
  const setFsArt193Bal = (v: WorkflowValueUpdater<string>) =>
    setField('fsArt193Bal', v);
  const setFsArt193Books = (v: WorkflowValueUpdater<string>) =>
    setField('fsArt193Books', v);
  const setFsArt272 = (v: WorkflowValueUpdater<string>) =>
    setField('fsArt272', v);
  const setWithholdingFinalInputs = (
    v: WorkflowValueUpdater<WithholdingFinalInputs>,
  ) => setField('withholdingFinalInputs', v);
  const setPerformanceFinalInputs = (
    v: WorkflowValueUpdater<PerformanceFinalFormState>,
  ) => setField('performanceFinalInputs', v);
  const setArticle169FinalInputs = (
    v: WorkflowValueUpdater<Article169FinalInputs>,
  ) => setField('article169FinalInputs', v);
  const setSalaryFinalInputs = (v: WorkflowValueUpdater<SalaryFinalInputs>) =>
    setField('salaryFinalInputs', v);
  const setDescription = (v: WorkflowValueUpdater<string>) =>
    setField('description', v);
  const setOutOfDeadlineNote = (v: WorkflowValueUpdater<string>) =>
    setField('outOfDeadlineNote', v);
  const setSelectedFile = (v: WorkflowValueUpdater<File | null>) =>
    setField('selectedFile', v);
  const setExistingAttachment = (
    v: WorkflowValueUpdater<AttachmentMeta | null>,
  ) => setField('existingAttachment', v);
  const setExpertName = (v: WorkflowValueUpdater<string>) =>
    setField('expertName', v);
  const setExpertExecutionDate = (v: WorkflowValueUpdater<string>) =>
    setField('expertExecutionDate', v);
  const setExpertResult = (v: WorkflowValueUpdater<string>) =>
    setField('expertResult', v);
  const setHearingDate = (v: WorkflowValueUpdater<string>) =>
    setField('hearingDate', v);
  const setHearingTime = (v: WorkflowValueUpdater<string>) =>
    setField('hearingTime', v);
  const setHearingLocation = (v: WorkflowValueUpdater<string>) =>
    setField('hearingLocation', v);
  const setTaxAdministrationApproved = (v: WorkflowValueUpdater<boolean>) =>
    setField('taxAdministrationApproved', v);
  const setReinviteNotificationDate = (v: WorkflowValueUpdater<string>) =>
    setField('reinviteNotificationDate', v);
  const setReinviteHearingDate = (v: WorkflowValueUpdater<string>) =>
    setField('reinviteHearingDate', v);
  const setReinviteHearingTime = (v: WorkflowValueUpdater<string>) =>
    setField('reinviteHearingTime', v);
  const setReinviteHearingLocation = (v: WorkflowValueUpdater<string>) =>
    setField('reinviteHearingLocation', v);
  const setReinviteDocumentNumber = (v: WorkflowValueUpdater<string>) =>
    setField('reinviteDocumentNumber', v);
  const setObjector = (v: WorkflowValueUpdater<CaseObjectorParty>) =>
    setField('objector', v);
  const setResidency = (v: WorkflowValueUpdater<DivanResidencyType>) =>
    setField('residency', v);
  const setClosingReason = (v: WorkflowValueUpdater<CaseClosingReason>) =>
    setField('closingReason', v);
  const setClosingReasonNote = (v: WorkflowValueUpdater<string>) =>
    setField('closingReasonNote', v);
  const setExecutionAmountInput = (v: WorkflowValueUpdater<string>) =>
    setField('executionAmountInput', v);
  const setInstallmentAmountInput = (v: WorkflowValueUpdater<string>) =>
    setField('installmentAmountInput', v);
  const setInstallmentCountInput = (v: WorkflowValueUpdater<string>) =>
    setField('installmentCountInput', v);
  const setInstallmentStartDate = (v: WorkflowValueUpdater<string>) =>
    setField('installmentStartDate', v);
  const setForgivenPenaltyInput = (v: WorkflowValueUpdater<string>) =>
    setField('forgivenPenaltyInput', v);
  const setExecutiveAdjustedAmountInput = (v: WorkflowValueUpdater<string>) =>
    setField('executiveAdjustedAmountInput', v);
  const setShowAllFinancialFields = (v: WorkflowValueUpdater<boolean>) =>
    setField('showAllFinancialFields', v);
  const setMenuOpen = (v: WorkflowValueUpdater<boolean>) =>
    setField('menuOpen', v);
  const setHistoryOpen = (v: WorkflowValueUpdater<boolean>) =>
    setField('historyOpen', v);
  const setVoidPanelOpen = (v: WorkflowValueUpdater<boolean>) =>
    setField('voidPanelOpen', v);
  const setVoidReason = (v: WorkflowValueUpdater<string>) =>
    setField('voidReason', v);
  const setVoidError = (v: WorkflowValueUpdater<string>) =>
    setField('voidError', v);
  const setIsSubmitting = (v: WorkflowValueUpdater<boolean>) =>
    setField('isSubmitting', v);
  const setSubmitError = useCallback(
    (v: WorkflowValueUpdater<string>) => setField('submitError', v),
    [setField],
  );
  const setSaveSuccessMsg = (v: WorkflowValueUpdater<string>) =>
    setField('saveSuccessMsg', v);
  const setPendingBranchVoidCount = (v: WorkflowValueUpdater<number>) =>
    setField('pendingBranchVoidCount', v);
  const setConfirmDeleteStep = (v: WorkflowValueUpdater<boolean>) =>
    setField('confirmDeleteStep', v);
  const setShowErrors = (v: WorkflowValueUpdater<boolean>) =>
    setField('showErrors', v);
  const setFiguresInputs = (v: WorkflowValueUpdater<FiguresInputMap>) =>
    setField('figuresInputs', v);

  const dialogRef = useModalAccessibility<HTMLDivElement>(true, () => {
    if (isObjectionEditorOpen) {
      dispatch({type: 'CLOSE_OBJECTION_EDITOR'});
      return;
    }
    onClose();
  });

  const tipActiveEvents = useMemo(
    () => (taxCase.events ?? []).filter((e) => !e.voided),
    [taxCase.events],
  );
  const tipDerived = useMemo(
    () => deriveTaxCaseState(taxCase, todayStr, entityType),
    [taxCase, todayStr, entityType],
  );

  // When set, we are inserting missed intermediate event(s) right before active event with this ID.
  const insertBeforeIdx = useMemo(
    () =>
      activeInsertBeforeId
        ? tipActiveEvents.findIndex((e) => e.id === activeInsertBeforeId)
        : -1,
    [activeInsertBeforeId, tipActiveEvents],
  );
  const isInsertBeforeMode = insertBeforeIdx !== -1;
  const targetAfterEvent = isInsertBeforeMode
    ? tipActiveEvents[insertBeforeIdx]
    : null;
  const defaultInsertEventDate = targetAfterEvent?.eventDate ?? todayStr;

  // Cursor across recorded active events [0 .. tipActiveEvents.length].
  // stepCursor === tipActiveEvents.length means creating a new event at the tip.
  const clampedCursor = Math.min(stepCursor, tipActiveEvents.length);
  const isEditingPastEvent =
    !isInsertBeforeMode && clampedCursor < tipActiveEvents.length;
  const editingEvent = isEditingPastEvent
    ? tipActiveEvents[clampedCursor]
    : null;

  const contextTaxCase = useMemo<TaxCase>(() => {
    if (!isEditingPastEvent && !isInsertBeforeMode) return taxCase;
    const prefixActiveIds = new Set(
      tipActiveEvents.slice(0, clampedCursor).map((e) => e.id),
    );
    return {
      ...taxCase,
      events: (taxCase.events ?? []).filter(
        (e) => e.voided || prefixActiveIds.has(e.id),
      ),
    };
  }, [taxCase, tipActiveEvents, clampedCursor, isEditingPastEvent, isInsertBeforeMode]);

  const derived = useMemo(
    () => deriveTaxCaseState(contextTaxCase, todayStr, entityType),
    [contextTaxCase, todayStr, entityType],
  );
  const formConfig = useMemo(
    () => getTaxTypeFormConfig(taxCase.taxType),
    [taxCase.taxType],
  );

  const stageSpec = useMemo<StageQuestionSpec>(() => {
    const baseSpec = buildStageSpec(derived, taxCase.notificationType);
    if (
      !isInsertBeforeMode &&
      derived.stageId === 'final_sheet_issued' &&
      !derived.hasFinalSheetAfterArt251Adjust
    ) {
      const targetExecType = editingEvent
        ? editingEvent.type
        : initialSelectedEventType;
      const shortcutOpt = targetExecType
        ? FINAL_SHEET_EXECUTIVE_SHORTCUT_OPTIONS[targetExecType]
        : undefined;
      if (shortcutOpt) {
        return {
          question: shortcutOpt.title,
          options: [shortcutOpt],
        };
      }
    }
    if (!isInsertBeforeMode || !targetAfterEvent) return baseSpec;
    if (targetAfterEvent.type === 'board_verdict') {
      return {
        ...baseSpec,
        question: `درج مرحلهٔ جاافتاده پیش از «${EVENT_ACTION_CATALOG[targetAfterEvent.type]?.title ?? 'رأی هیأت'}»`,
        options: baseSpec.options.filter(
          (o) => o.eventType === 'board_expert_order',
        ),
      };
    }
    if (targetAfterEvent.type === 'art238_result') {
      return {
        ...baseSpec,
        question: `درج مرحلهٔ جاافتاده پیش از «${EVENT_ACTION_CATALOG[targetAfterEvent.type]?.title ?? 'نتیجهٔ ماده ۲۳۸'}»`,
        options: baseSpec.options.filter(
          (o) => o.eventType === 'art238_expert_order',
        ),
      };
    }
    const nonDuplicateOpts = baseSpec.options.filter(
      (o) => o.eventType !== targetAfterEvent.type,
    );
    return {
      ...baseSpec,
      question: `درج مرحلهٔ پیش از «${EVENT_ACTION_CATALOG[targetAfterEvent.type]?.title ?? targetAfterEvent.type}»`,
      options: nonDuplicateOpts.length > 0 ? nonDuplicateOpts : baseSpec.options,
    };
  }, [
    derived,
    taxCase.notificationType,
    isInsertBeforeMode,
    targetAfterEvent,
    editingEvent,
    initialSelectedEventType,
  ]);

  const isGuidedArt251VerdictStage =
    !isInsertBeforeMode &&
    !editingEvent &&
    POST_FINAL_SHEET_CONFIG.allowArt251Bis &&
    derived.art251TrackStatus === 'pending' &&
    !derived.hasSupremeCouncilVisited &&
    !derived.hasDivanFinalComplaintRejected &&
    (derived.stageId === 'final_sheet_issued' ||
      derived.stageId === 'art251_pending') &&
    derived.allowedActions.some((a) => a.eventType === 'supreme_complaint') &&
    derived.allowedActions.some((a) => a.eventType === 'art251_verdict');

  const isDualTrackStage =
    !isInsertBeforeMode &&
    !editingEvent &&
    !isGuidedArt251VerdictStage &&
    POST_FINAL_SHEET_CONFIG.allowArt251Bis &&
    (derived.stageId === 'final_sheet_issued' ||
      derived.stageId === 'board_parallel_divan_confirmed' ||
      derived.stageId === 'supreme_council_pending' ||
      derived.stageId === 'board_parallel_waiting_invite' ||
      derived.stageId === 'board_parallel_invited' ||
      derived.stageId === 'divan_pending' ||
      derived.stageId === 'divan_recomplaint_pending' ||
      derived.stageId === 'divan_official_expert_pending');

  const guidedArt251PrimaryOptions = useMemo<StageQuestionOption[]>(() => {
    if (!isGuidedArt251VerdictStage) return [];
    return [
      {
        id: 'art251_verdict_confirm',
        title: 'تأیید عین برگ قطعی',
        subtitle:
          'تأیید بدون تغییر ارقام — مرحله بعدی: اعتراض به شورای عالی مالیاتی',
        eventType: 'art251_verdict',
        verdictOutcome: 'confirm_as_is',
        previewText:
          'با ذخیره، رأی تأیید عین ثبت شده و گزینهٔ «اعتراض به شورای عالی مالیاتی» به‌صورت خودکار به‌عنوان اقدام بعدی نمایش داده می‌شود.',
      },
      {
        id: 'art251_verdict_adjust',
        title: 'تعدیل مالیات (انتقال به برگ قطعی اصلاحی)',
        subtitle:
          'انتقال پرونده به مرحلهٔ صدور برگ قطعی اصلاحی برای ثبت ارقام جدید',
        eventType: 'art251_verdict',
        verdictOutcome: 'adjust',
        previewText:
          'با ذخیره، پرونده به مرحلهٔ «منتظر صدور برگ قطعی اصلاحی» می‌رود تا ارقام جدید ثبت شوند.',
      },
    ];
  }, [isGuidedArt251VerdictStage]);

  const guidedArt251SecondaryOptions = useMemo<StageQuestionOption[]>(() => {
    if (!isGuidedArt251VerdictStage) return [];
    const allowedSet = new Set(derived.allowedActions.map((a) => a.eventType));
    const opts: StageQuestionOption[] = [];
    if (allowedSet.has('supreme_complaint')) {
      opts.push({
        id: 'supreme_complaint_parallel',
        title:
          'هنوز رأی نیامده؛ می‌خواهم اعتراض به شورای عالی مالیاتی را ثبت کنم',
        subtitle:
          'ثبت زودهنگام اعتراض به شورا پیش از انقضای مهلت ۱ ماهه؛ ۲۵۱ مکرر نیز فعال می‌ماند',
        badgeText: 'پیش از اتمام مهلت',
        eventType: 'supreme_complaint',
        previewText:
          'با ثبت، پرونده وارد مرحلهٔ «شورای عالی مالیاتی» می‌شود و مسیر ماده ۲۵۱ مکرر نیز فعال باقی می‌ماند.',
      });
    }
    const extraOpts = stageSpec.options.filter(
      (o) =>
        o.eventType !== 'art251_verdict' &&
        o.eventType !== 'art251_objection' &&
        o.eventType !== 'supreme_complaint',
    );
    return [...opts, ...extraOpts];
  }, [isGuidedArt251VerdictStage, derived.allowedActions, stageSpec.options]);

  const mainTrackOptions = useMemo(
    () =>
      stageSpec.options.filter(
        (o) =>
          o.eventType !== 'art251_objection' && o.eventType !== 'art251_verdict',
      ),
    [stageSpec.options],
  );

  const art251TrackOptions = useMemo<StageQuestionOption[]>(() => {
    const allowedSet = new Set(derived.allowedActions.map((a) => a.eventType));
    if (
      derived.art251TrackStatus === 'not_filed' &&
      allowedSet.has('art251_objection')
    ) {
      return [
        {
          id: 'art251_objection_dual',
          title: 'اعتراض به هیأت ماده ۲۵۱ مکرر ثبت کرده‌ام',
          subtitle:
            'به‌صورت مستقل ثبت می‌شود و مسیر اصلی (شورای عالی / دیوان) همچنان باز می‌ماند',
          badgeText: 'هم‌زمان',
          eventType: 'art251_objection',
          previewText:
            'اعتراض ماده ۲۵۱ مکرر ثبت می‌شود و وضعیت یا مهلت مسیر اصلی تغییر نمی‌کند.',
        },
      ];
    }
    if (
      derived.art251TrackStatus === 'pending' &&
      allowedSet.has('art251_verdict')
    ) {
      return [
        {
          id: 'art251_verdict_dual',
          title: 'رأی هیأت ماده ۲۵۱ مکرر صادر شد',
          subtitle: 'نتیجهٔ رأی (تأیید عین یا تعدیل) را در زیر انتخاب کنید',
          badgeText: 'در حال رسیدگی',
          eventType: 'art251_verdict',
          verdictOutcome: art251VerdictOutcomeChoice,
          previewText:
            art251VerdictOutcomeChoice === 'adjust'
              ? 'با ثبت، پرونده به مرحلهٔ «منتظر صدور برگ قطعی اصلاحی» می‌رود و ارقام جدید در آن مرحله ثبت می‌شوند.'
              : 'با ثبت، فقط مسیر ماده ۲۵۱ مکرر با رأی تأیید عین بسته می‌شود و مسیر اصلی پرونده همچنان باز و فعال می‌ماند.',
        },
      ];
    }
    return [];
  }, [
    derived.art251TrackStatus,
    derived.allowedActions,
    art251VerdictOutcomeChoice,
  ]);

  const visibleOptions = useMemo(
    () =>
      isGuidedArt251VerdictStage
        ? [...guidedArt251PrimaryOptions, ...guidedArt251SecondaryOptions]
        : isDualTrackStage
          ? [...mainTrackOptions, ...art251TrackOptions]
          : stageSpec.options,
    [
      isGuidedArt251VerdictStage,
      guidedArt251PrimaryOptions,
      guidedArt251SecondaryOptions,
      isDualTrackStage,
      mainTrackOptions,
      art251TrackOptions,
      stageSpec.options,
    ],
  );

  const editingDeleteImpact = useMemo(
    () =>
      isEditingPastEvent && editingEvent
        ? inspectEventDeletionImpact(taxCase, editingEvent.id, todayStr)
        : null,
    [isEditingPastEvent, editingEvent, taxCase, todayStr],
  );

  const hydrateForStep = (
    targetEvt: TaxCaseEvent | null,
    targetDerived: DerivedTaxCaseState,
    preselect?: CaseEventType,
    extra?: {nextStepCursor?: number; activeInsertBeforeId?: string},
  ) => {
    dispatch({
      type: 'HYDRATE_STEP',
      taxCase,
      targetEvt,
      targetDerived,
      preselect,
      todayStr,
      defaultFutureHearing,
      ...extra,
    });
  };

  const goToCursor = (nextCursor: number) => {
    const clamped = Math.max(0, Math.min(nextCursor, tipActiveEvents.length));
    const isPast = clamped < tipActiveEvents.length;
    const prefixIds = new Set(
      tipActiveEvents.slice(0, clamped).map((e) => e.id),
    );
    const nextCtxCase: TaxCase = isPast
      ? {
          ...taxCase,
          events: (taxCase.events ?? []).filter(
            (e) => e.voided || prefixIds.has(e.id),
          ),
        }
      : taxCase;
    const nextDerived = deriveTaxCaseState(nextCtxCase, todayStr);
    const nextTargetEvt = isPast ? tipActiveEvents[clamped] : null;
    hydrateForStep(
      nextTargetEvt,
      nextDerived,
      !isPast ? initialSelectedEventType : undefined,
      {nextStepCursor: clamped, activeInsertBeforeId: undefined},
    );
  };

  // Keep cursor & form synchronized if activeEvents shrink externally (e.g. void last action)
  const prevActiveLenRef = useRef(tipActiveEvents.length);
  useEffect(() => {
    if (tipActiveEvents.length !== prevActiveLenRef.current) {
      prevActiveLenRef.current = tipActiveEvents.length;
      if (stepCursor > tipActiveEvents.length) {
        const nextClamped = tipActiveEvents.length;
        const nextDerived = deriveTaxCaseState(taxCase, todayStr);
        hydrateForStep(null, nextDerived, initialSelectedEventType, {
          nextStepCursor: nextClamped,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipActiveEvents.length]);

  const activeOption = useMemo(
    () =>
      visibleOptions.find((o) => o.id === selectedOptionId) ??
      visibleOptions[0] ??
      null,
    [visibleOptions, selectedOptionId],
  );

  const selectedType: CaseEventType | null = activeOption?.eventType ?? null;

  const handleSelectOption = (opt: StageQuestionOption) => {
    const isSameOption = opt.id === selectedOptionId;
    const isMatchingEditedEvent = Boolean(
      editingEvent && findMatchingOptionId([opt], editingEvent) === opt.id,
    );
    const nextFiguresInputs =
      isMatchingEditedEvent && editingEvent?.figures
        ? snapshotToInputs(editingEvent.figures)
        : !editingEvent
          ? snapshotToInputs(derived.effectiveFigures)
          : figuresInputs;
    const optionScopedPatch = isSameOption
      ? {}
      : isMatchingEditedEvent && editingEvent
        ? {
            documentNumber: editingEvent.documentNumber ?? '',
            eventDate: editingEvent.eventDate ?? defaultInsertEventDate,
            notificationDate:
              editingEvent.notificationDate ??
              editingEvent.eventDate ??
              defaultInsertEventDate,
            issueDate:
              editingEvent.issueDate ??
              editingEvent.eventDate ??
              defaultInsertEventDate,
          }
        : {
            documentNumber: '',
            eventDate: defaultInsertEventDate,
            notificationDate: defaultInsertEventDate,
            issueDate: defaultInsertEventDate,
          };
    dispatch({
      type: 'PATCH_STATE',
      patch: {
        selectedOptionId: opt.id,
        showErrors: false,
        submitError: '',
        saveSuccessMsg: '',
        pendingBranchVoidCount: 0,
        figuresInputs: nextFiguresInputs,
        ...optionScopedPatch,
        taxAdministrationApproved:
          opt.reinviteReasonKind === 'taxpayer_request'
            ? Boolean(editingEvent?.taxAdministrationApproved)
            : false,
      },
    });
  };

  const art238Outcome = activeOption?.art238Outcome ?? 'agreement';
  const verdictOutcome = activeOption?.verdictOutcome ?? 'confirm_as_is';
  const reinviteReasonKind = activeOption?.reinviteReasonKind;
  const primaryPostVerdictChoice =
    activeOption?.primaryPostVerdictChoice ?? 'no_objection';
  const supremeOutcome = activeOption?.supremeOutcome ?? 'affirm';
  const divanOutcome = activeOption?.divanOutcome ?? 'reject';
  const directVerdictAccepted = activeOption?.directVerdictAccepted ?? true;
  const executiveObjectionOutcome =
    activeOption?.executiveObjectionOutcome ?? 'confirm';

  const computedFiguresSnapshot = useMemo<TaxCaseNumbersSnapshot>(() => {
    const vals = inputsToValues(figuresInputs);
    return calculateFiguresWithFormula(taxCase, vals);
  }, [figuresInputs, taxCase]);

  const isBoardVerdictAdjust =
    selectedType === 'board_verdict' && verdictOutcome === 'adjust';

  const usesFiguresEditor = useMemo(() => {
    if (!selectedType) return false;
    if (selectedType === 'amended_assessment_issued') return true;
    return selectedType === 'final_sheet_issued';
  }, [selectedType]);

  const isWithholdingFinalSheet =
    selectedType === 'final_sheet_issued' &&
    taxCase.taxType === 'مالیات تکلیفی';
  const isSalaryFinalSheet =
    selectedType === 'final_sheet_issued' &&
    taxCase.taxType === 'مالیات بر حقوق';
  const isArticle169FinalSheet =
    selectedType === 'final_sheet_issued' &&
    taxCase.taxType === 'ماده ۱۶۹ مکرر';
  const isPerformanceFinalSheet =
    selectedType === 'final_sheet_issued' &&
    taxCase.taxType === 'مالیات بر عملکرد';

  const autoFinalPayments = useMemo(
    () => getFinalSheetAutoPayments(taxCase),
    [taxCase],
  );

  const effectiveEventFigures = useMemo<TaxCaseNumbersSnapshot | undefined>(() => {
    if (!selectedType) return undefined;
    if (selectedType === 'board_verdict' && verdictOutcome === 'confirm_as_is') {
      return derived.effectiveFigures;
    }
    if (!usesFiguresEditor) return undefined;
    if (isSalaryFinalSheet) {
      const calc = computeSalaryFinal(salaryFinalInputs, autoFinalPayments);
      return calculateFiguresWithFormula(taxCase, {
        taxableIncomeRials: calc.taxBase,
        assessedTaxRials: calc.assessedTax,
        taxPenaltiesRials: calc.totalAdditions,
        paidTaxRials: calc.totalPaid,
        article105IncentiveRials: 0,
        taxExemptionRials: calc.penaltyWaiver,
        goodComplianceRewardRials: 0,
      });
    }
    if (isWithholdingFinalSheet) {
      const calc = computeWithholdingFinal(
        withholdingFinalInputs,
        autoFinalPayments,
      );
      return calculateFiguresWithFormula(taxCase, {
        taxableIncomeRials: calc.payments,
        assessedTaxRials: calc.tax,
        taxPenaltiesRials: calc.totalAdditions,
        paidTaxRials: calc.totalPaid,
        article105IncentiveRials: 0,
        taxExemptionRials: calc.penaltyWaiver,
        goodComplianceRewardRials: 0,
      });
    }
    if (isArticle169FinalSheet) {
      const calc = computeArticle169Final(
        article169FinalInputs,
        autoFinalPayments,
      );
      return calculateFiguresWithFormula(taxCase, {
        taxableIncomeRials: 0,
        assessedTaxRials: 0,
        taxPenaltiesRials: calc.penaltiesTotal + calc.courtCost,
        taxExemptionRials: calc.discount,
        paidTaxRials: calc.totalPaid,
        article105IncentiveRials: 0,
        goodComplianceRewardRials: 0,
      });
    }
    if (isPerformanceFinalSheet) {
      const calc = computePerformanceFinalForm(
        performanceFinalInputs,
        autoFinalPayments,
      );
      return calculateFiguresWithFormula(taxCase, {
        taxableIncomeRials: calc.netTaxable,
        assessedTaxRials: calc.taxGross,
        taxPenaltiesRials: calc.penaltiesTotal,
        article105IncentiveRials: 0,
        taxExemptionRials: calc.taxDiscount + calc.penaltyWaiver,
        paidTaxRials: calc.taxPaid + calc.autoPaidTotal,
        goodComplianceRewardRials: calc.rewardSum,
      });
    }
    if (selectedType === 'final_sheet_issued') {
      const genericWaiver = Math.max(
        0,
        parseGroupedNumber(finalSheetPenaltyWaiverRials) ?? 0,
      );
      const baseSnap = computedFiguresSnapshot;
      const adjustedDebt = Math.max(
        0,
        (baseSnap.taxDebtRials ?? 0) -
          genericWaiver -
          autoFinalPayments.totalPaidRials,
      );
      return {
        ...baseSnap,
        taxDebtRials: adjustedDebt,
      };
    }
    return computedFiguresSnapshot;
  }, [
    selectedType,
    verdictOutcome,
    usesFiguresEditor,
    isWithholdingFinalSheet,
    isSalaryFinalSheet,
    isArticle169FinalSheet,
    performanceFinalInputs,
    isPerformanceFinalSheet,
    withholdingFinalInputs,
    salaryFinalInputs,
    article169FinalInputs,
    autoFinalPayments,
    finalSheetPenaltyWaiverRials,
    taxCase,
    derived.effectiveFigures,
    computedFiguresSnapshot,
  ]);

  const autoLatePenalty = useMemo(() => {
    if (taxCase.taxType !== 'مالیات بر عملکرد') return null;
    const hasArt238Objection = derived.activeEvents.some(
      (e) => e.type === 'objection_238',
    );
    if (!hasArt238Objection && selectedType !== 'art238_result') return null;
    const figs = usesFiguresEditor
      ? computedFiguresSnapshot
      : derived.effectiveFigures;
    return computeAutoArticle190Penalty({
      taxCase,
      figures: figs,
      entityType,
      asOfDate: eventDate || todayStr,
    });
  }, [
    taxCase,
    derived.activeEvents,
    derived.effectiveFigures,
    selectedType,
    usesFiguresEditor,
    computedFiguresSnapshot,
    entityType,
    eventDate,
    todayStr,
  ]);

  const autoLatePenaltyToday = useMemo(() => {
    if (!autoLatePenalty) return null;
    const asOf = autoLatePenalty.asOfDate;
    if (!asOf || asOf === todayStr) return null;
    const figs = usesFiguresEditor
      ? computedFiguresSnapshot
      : derived.effectiveFigures;
    return computeAutoArticle190Penalty({
      taxCase,
      figures: figs,
      entityType,
      asOfDate: todayStr,
    });
  }, [
    autoLatePenalty,
    taxCase,
    usesFiguresEditor,
    computedFiguresSnapshot,
    derived.effectiveFigures,
    entityType,
    todayStr,
  ]);

  const handleFigureChange = (key: FinancialFieldKey, val: string) => {
    setFiguresInputs((prev) => {
      const next = {...prev, [key]: val};
      if (
        key === 'assessedTaxRials' &&
        (selectedType === 'art238_result' ||
          selectedType === 'board_verdict' ||
          selectedType === 'final_sheet_issued' ||
          selectedType === 'divan_final_verdict' ||
          selectedType === 'art251_verdict')
      ) {
        const newTax = parseGroupedNumber(val) ?? 0;
        const breakdown = recomputeOtherPenalties({
          taxCase,
          assessedTaxRials: newTax,
          entityType,
        });
        if (breakdown) {
          next.taxPenaltiesRials = String(sumPenaltyBreakdown(breakdown));
        }
      }
      return next;
    });
  };

  const handleWithholdingFinalChange = (
    key: WithholdingFinalFieldKey,
    val: string,
  ) => {
    setWithholdingFinalInputs((prev) => ({...prev, [key]: val}));
  };

  const handleSalaryFinalChange = (
    key: SalaryFinalFieldKey,
    val: string,
  ) => {
    setSalaryFinalInputs((prev) => ({...prev, [key]: val}));
  };

  const handleArticle169FinalChange = (
    key: Article169FinalFieldKey,
    val: string,
  ) => {
    setArticle169FinalInputs((prev) => ({...prev, [key]: val}));
  };

  // توافق ماده ۲۳۸ پیش از صدور برگ قطعی، برگ تشخیص جدید را در همان مراحل اعتراض ثبت می‌کند
  const producesNewAssessment =
    selectedType === 'art238_result' &&
    (art238Outcome === 'agreement' || art238Outcome === 'agreement_referral');

  const newAssessmentDueDate = useMemo(() => {
    if (!producesNewAssessment) return '';
    return (
      addDeadlineDays(
        newAssessmentNotificationDate,
        DEADLINE_CONFIG.assessmentObjectionDays,
      ) ?? ''
    );
  }, [producesNewAssessment, newAssessmentNotificationDate]);

  const validationInput = useMemo<CaseEventValidationInput | null>(() => {
    if (!selectedType) return null;
    const newAssessmentFields: Partial<CaseEventValidationInput> =
      producesNewAssessment
        ? {
            newAssessmentNumber:
              toEnglishDigits(newAssessmentNumber).trim() || undefined,
            newAssessmentIssueDate: newAssessmentIssueDate || undefined,
            newAssessmentNotificationDate:
              newAssessmentNotificationDate || undefined,
            newAssessmentDueDate: newAssessmentDueDate || undefined,
          }
        : {};
    const effectiveEvtDate =
      selectedType === 'board_invite'
        ? notificationDate || eventDate
        : selectedType === 'final_sheet_issued' ||
            selectedType === 'amended_assessment_issued'
          ? notificationDate || issueDate || eventDate
          : eventDate;

    const baseInput: CaseEventValidationInput = {
      type: selectedType,
      eventDate: effectiveEvtDate,
      description: description.trim() || undefined,
      outOfDeadlineNote: outOfDeadlineNote.trim() || undefined,
    };

    switch (selectedType) {
      case 'objection_238':
      case 'art251_objection':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
        };
      case 'art238_expert_order':
        return {
          ...baseInput,
          expertName: expertName.trim(),
          expertExecutionDate: expertExecutionDate || undefined,
          expertResult: expertResult.trim() || undefined,
        };
      case 'art238_result':
        return {
          ...baseInput,
          art238Outcome,
        };
      case 'amended_assessment_issued':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          issueDate,
          notificationDate,
          figures: effectiveEventFigures,
        };
      case 'board_invite':
        return {
          ...baseInput,
          notificationDate,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          hearingDate,
          hearingTime: toEnglishDigits(hearingTime).trim(),
          hearingLocation: hearingLocation.trim(),
          reinviteReasonKind,
          taxAdministrationApproved:
            reinviteReasonKind === 'taxpayer_request'
              ? taxAdministrationApproved
              : undefined,
        };
      case 'board_expert_order':
        return {
          ...baseInput,
          notificationDate,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          expertName: expertName.trim(),
          expertExecutionDate: expertExecutionDate || undefined,
          expertResult: expertResult.trim() || undefined,
        };
      case 'divan_official_expert':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          expertName: expertName.trim(),
          expertExecutionDate: expertExecutionDate || undefined,
          expertResult: expertResult.trim() || undefined,
        };
      case 'board_verdict':
        return {
          ...baseInput,
          notificationDate,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          verdictOutcome,
          ...newAssessmentFields,
          figures: effectiveEventFigures,
        };
      case 'board_primary_post_verdict':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          primaryPostVerdictChoice,
          objector:
            primaryPostVerdictChoice === 'objection' ? objector : undefined,
        };
      case 'final_sheet_issued':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim(),
          issueDate,
          notificationDate,
          figures: effectiveEventFigures,
          finalAmountRials: effectiveEventFigures?.taxDebtRials,
          finalSheetPenaltyWaiverRials: isPerformanceFinalSheet
            ? parseGroupedNumber(performanceFinalInputs.penaltyWaiver) ?? 0
            : isSalaryFinalSheet
              ? parseGroupedNumber(salaryFinalInputs.penaltyWaiver) ?? 0
              : isWithholdingFinalSheet
                ? parseGroupedNumber(withholdingFinalInputs.penaltyWaiver) ?? 0
                : isArticle169FinalSheet
                  ? parseGroupedNumber(article169FinalInputs.discount) ?? 0
                  : parseGroupedNumber(finalSheetPenaltyWaiverRials) ?? 0,
          finalSheetPenaltiesRials: (() => {
            const bd = {
              article190Rials: parseGroupedNumber(fsArt190),
              article192Rials: parseGroupedNumber(fsArt192),
              article193BalanceSheetRials: parseGroupedNumber(fsArt193Bal),
              article193BooksRials: parseGroupedNumber(fsArt193Books),
              article272AuditRials: parseGroupedNumber(fsArt272),
            };
            const hasBd = Object.values(bd).some(
              (v) => v !== undefined && v !== null && v > 0,
            );
            if (hasBd) {
              return (
                (bd.article190Rials ?? 0) +
                (bd.article192Rials ?? 0) +
                (bd.article193BalanceSheetRials ?? 0) +
                (bd.article193BooksRials ?? 0) +
                (bd.article272AuditRials ?? 0)
              );
            }
            return parseGroupedNumber(finalSheetPenaltiesRials) ?? undefined;
          })(),
          finalSheetPenaltyBreakdown: (() => {
            const bd = {
              article190Rials: parseGroupedNumber(fsArt190),
              article192Rials: parseGroupedNumber(fsArt192),
              article193BalanceSheetRials: parseGroupedNumber(fsArt193Bal),
              article193BooksRials: parseGroupedNumber(fsArt193Books),
              article272AuditRials: parseGroupedNumber(fsArt272),
            };
            const hasBd = Object.values(bd).some(
              (v) => v !== undefined && v !== null && v > 0,
            );
            return hasBd ? bd : undefined;
          })(),
          finalSheetWithholdingBreakdown: isWithholdingFinalSheet
            ? {
                paymentsRials:
                  parseGroupedNumber(withholdingFinalInputs.payments) ?? 0,
                taxRials: parseGroupedNumber(withholdingFinalInputs.tax) ?? 0,
                article104PenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.p104) ?? 0,
                article53PenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.p53) ?? 0,
                article107PenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.p107) ?? 0,
                otherPenaltiesRials:
                  parseGroupedNumber(withholdingFinalInputs.pOther) ?? 0,
                article199PenaltyRials:
                  parseGroupedNumber(withholdingFinalInputs.p199) ?? 0,
                courtCostRials:
                  parseGroupedNumber(withholdingFinalInputs.courtCost) ?? 0,
                penaltyWaiverRials:
                  parseGroupedNumber(withholdingFinalInputs.penaltyWaiver) ?? 0,
                paidPrincipalRials: autoFinalPayments.paidPrincipalRials,
                paidPenaltyRials: autoFinalPayments.paidPenaltyRials,
              }
            : undefined,
          finalSheetSalaryBreakdown: isSalaryFinalSheet
            ? {
                taxBaseRials:
                  parseGroupedNumber(salaryFinalInputs.taxBase) ?? 0,
                assessedTaxRials:
                  parseGroupedNumber(salaryFinalInputs.assessedTax) ?? 0,
                article197PenaltyRials:
                  parseGroupedNumber(salaryFinalInputs.p197) ?? 0,
                article199PenaltyRials:
                  parseGroupedNumber(salaryFinalInputs.p199) ?? 0,
                article199DelayPenaltyRials:
                  parseGroupedNumber(salaryFinalInputs.p199Delay) ?? 0,
                courtCostRials:
                  parseGroupedNumber(salaryFinalInputs.courtCost) ?? 0,
                penaltyWaiverRials:
                  parseGroupedNumber(salaryFinalInputs.penaltyWaiver) ?? 0,
                paidPrincipalRials: autoFinalPayments.paidPrincipalRials,
                paidPenaltyRials: autoFinalPayments.paidPenaltyRials,
                paidTaxRials:
                  parseGroupedNumber(salaryFinalInputs.paidTax) ?? 0,
              }
            : undefined,
          finalSheetArticle169Breakdown: isArticle169FinalSheet
            ? {
                noInvoiceIssuedRials:
                  parseGroupedNumber(
                    article169FinalInputs.noInvoiceIssued,
                  ) ?? 0,
                noEconomicCodeOnSaleInvoicesRials:
                  parseGroupedNumber(
                    article169FinalInputs.noEconomicCodeOnSaleInvoices,
                  ) ?? 0,
                noEconomicCodeOnPurchaseInvoicesRials:
                  parseGroupedNumber(
                    article169FinalInputs.noEconomicCodeOnPurchaseInvoices,
                  ) ?? 0,
                noEconomicCodeOnContractsRials:
                  parseGroupedNumber(
                    article169FinalInputs.noEconomicCodeOnContracts,
                  ) ?? 0,
                usingOthersEconomicCodeRials:
                  parseGroupedNumber(
                    article169FinalInputs.usingOthersEconomicCode,
                  ) ?? 0,
                othersUsingOwnEconomicCodeRials:
                  parseGroupedNumber(
                    article169FinalInputs.othersUsingOwnEconomicCode,
                  ) ?? 0,
                noTransactionListSubmittedRials:
                  parseGroupedNumber(
                    article169FinalInputs.noTransactionListSubmitted,
                  ) ?? 0,
                courtCostRials:
                  parseGroupedNumber(article169FinalInputs.courtCost) ?? 0,
                discountRials:
                  parseGroupedNumber(article169FinalInputs.discount) ?? 0,
                paidPrincipalRials: autoFinalPayments.paidPrincipalRials,
                paidPenaltyRials: autoFinalPayments.paidPenaltyRials,
              }
            : undefined,
          finalSheetPerformanceBreakdown: isPerformanceFinalSheet
            ? performanceFinalFormToBreakdown(performanceFinalInputs)
            : undefined,
        };
      case 'supreme_complaint':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim(),
        };
      case 'supreme_verdict':
        return {
          ...baseInput,
          notificationDate: notificationDate || undefined,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          supremeOutcome,
        };
      case 'divan_complaint':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          residency,
        };
      case 'divan_verdict':
        return {
          ...baseInput,
          notificationDate: notificationDate || undefined,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          divanOutcome,
        };
      case 'divan_recomplaint':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          residency,
          directVerdictRequested: true,
        };
      case 'divan_direct_decision':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          directVerdictAccepted,
        };
      case 'divan_final_verdict':
      case 'art251_verdict':
        return {
          ...baseInput,
          notificationDate: notificationDate || undefined,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          verdictOutcome,
          figures:
            selectedType === 'art251_verdict' && verdictOutcome === 'adjust'
              ? undefined
              : effectiveEventFigures,
        };
      case 'case_closed':
        return {
          ...baseInput,
          closingReason,
          closingReasonNote: closingReasonNote.trim() || undefined,
        };
      case 'executive_order_issued':
        return {
          ...baseInput,
          issueDate: issueDate || eventDate,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          executionOrderNumber:
            toEnglishDigits(documentNumber).trim() || undefined,
          executionOrderDate: issueDate || eventDate,
          executionAmountRials: executionAmountInput.trim()
            ? parseGroupedNumber(executionAmountInput)
            : undefined,
        };
      case 'installment_agreement':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          installmentAmountRials: parseGroupedNumber(installmentAmountInput),
          installmentCount: parseGroupedNumber(installmentCountInput),
          installmentStartDate: installmentStartDate || eventDate,
        };
      case 'lift_seizure':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
        };
      case 'penalty_forgiveness_191':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          forgivenPenaltyRials: parseGroupedNumber(forgivenPenaltyInput),
        };
      case 'objection_216_executive':
        return {
          ...baseInput,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
        };
      case 'executive_verdict_216':
        return {
          ...baseInput,
          notificationDate: notificationDate || undefined,
          documentNumber: toEnglishDigits(documentNumber).trim() || undefined,
          executiveObjectionOutcome,
          finalAmountRials:
            executiveObjectionOutcome === 'cancel_adjust' &&
            executiveAdjustedAmountInput.trim()
              ? parseGroupedNumber(executiveAdjustedAmountInput)
              : undefined,
        };
      default:
        return baseInput;
    }
  }, [
    selectedType,
    eventDate,
    notificationDate,
    issueDate,
    documentNumber,
    description,
    outOfDeadlineNote,
    expertName,
    expertExecutionDate,
    expertResult,
    art238Outcome,
    effectiveEventFigures,
    hearingDate,
    hearingTime,
    hearingLocation,
    reinviteReasonKind,
    taxAdministrationApproved,
    verdictOutcome,
    primaryPostVerdictChoice,
    objector,
    residency,
    supremeOutcome,
    divanOutcome,
    directVerdictAccepted,
    closingReason,
    closingReasonNote,
    finalSheetPenaltiesRials,
    finalSheetPenaltyWaiverRials,
    autoFinalPayments,
    fsArt190,
    fsArt192,
    fsArt193Bal,
    fsArt193Books,
    fsArt272,
    isWithholdingFinalSheet,
    withholdingFinalInputs,
    isSalaryFinalSheet,
    salaryFinalInputs,
    isArticle169FinalSheet,
    article169FinalInputs,
    isPerformanceFinalSheet,
    performanceFinalInputs,
    executionAmountInput,
    installmentAmountInput,
    installmentCountInput,
    installmentStartDate,
    forgivenPenaltyInput,
    executiveObjectionOutcome,
    executiveAdjustedAmountInput,
    producesNewAssessment,
    newAssessmentNumber,
    newAssessmentIssueDate,
    newAssessmentNotificationDate,
    newAssessmentDueDate,
  ]);

  const requiresPairedBoardReinvite =
    isInsertBeforeMode &&
    targetAfterEvent?.type === 'board_verdict' &&
    selectedType === 'board_expert_order';

  const reinviteValidation = useMemo(() => {
    if (!requiresPairedBoardReinvite) return null;
    const simulatedAfterExpert: TaxCase = {
      ...contextTaxCase,
      events: [
        ...(contextTaxCase.events ?? []),
        {
          id: 'tmp_expert_preview',
          type: 'board_expert_order',
          eventDate: eventDate || defaultInsertEventDate,
          expertName: expertName.trim() || 'کارشناس',
          boardLevel: derived.boardLevel ?? 'primary',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    return validateCaseEventInput(
      simulatedAfterExpert,
      {
        type: 'board_invite',
        eventDate: reinviteNotificationDate,
        notificationDate: reinviteNotificationDate,
        documentNumber: toEnglishDigits(reinviteDocumentNumber).trim() || undefined,
        hearingDate: reinviteHearingDate,
        hearingTime: toEnglishDigits(reinviteHearingTime).trim(),
        hearingLocation: reinviteHearingLocation.trim(),
      },
      todayStr,
    );
  }, [
    requiresPairedBoardReinvite,
    contextTaxCase,
    eventDate,
    defaultInsertEventDate,
    expertName,
    derived.boardLevel,
    reinviteNotificationDate,
    reinviteDocumentNumber,
    reinviteHearingDate,
    reinviteHearingTime,
    reinviteHearingLocation,
    todayStr,
  ]);

  const validationResult = useMemo(() => {
    if (!validationInput) {
      return {
        valid: false,
        fieldErrors: {form: 'اقدامی برای ثبت انتخاب نشده است.'},
        warnings: [],
        outOfDeadline: false,
      };
    }
    return validateCaseEventInput(contextTaxCase, validationInput, todayStr);
  }, [contextTaxCase, validationInput, todayStr]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateAttachmentFile(file);
    if (err) {
      setSubmitError(err);
      e.target.value = '';
      return;
    }
    setSubmitError('');
    setSelectedFile(file);
  };

  const handleConfirmVoid = () => {
    const clean = voidReason.trim();
    if (!clean) {
      setVoidError('لطفاً دلیل برگشت آخرین اقدام را وارد کنید.');
      return;
    }
    if (onVoidLastEvent) {
      onVoidLastEvent(taxCase.id, clean);
    }
    setVoidReason('');
    setVoidError('');
    setVoidPanelOpen(false);
  };

  const formIsValid =
    validationResult.valid &&
    (!requiresPairedBoardReinvite ||
      !reinviteValidation ||
      reinviteValidation.valid);
  useEffect(() => {
    if (formIsValid) setSubmitError('');
  }, [formIsValid, setSubmitError]);

  const saveCurrentStep = async (allowVoidIncompatibleDownstream = false) => {
    setShowErrors(true);
    setSubmitError('');
    setSaveSuccessMsg('');

    if (!selectedType || !validationInput) return;
    if (!validationResult.valid) {
      const firstErr = Object.values(validationResult.fieldErrors)[0];
      setSubmitError(firstErr || 'لطفاً خطاهای فرم را برطرف کنید.');
      return;
    }
    if (
      requiresPairedBoardReinvite &&
      reinviteValidation &&
      !reinviteValidation.valid
    ) {
      const firstErr = Object.values(reinviteValidation.fieldErrors)[0];
      setSubmitError(
        firstErr ||
          'لطفاً فیلدهای ابلاغ جلسه استماع هیأت پس از قرار را کامل کنید.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      let attachment: AttachmentMeta | undefined =
        isEditingPastEvent ? existingAttachment ?? undefined : undefined;
      if (selectedFile) {
        const attachmentId = createId('att');
        await saveAttachmentBlob(attachmentId, selectedFile);
        attachment = {
          id: attachmentId,
          fileName: selectedFile.name,
          mimeType: selectedFile.type || 'application/octet-stream',
          size: selectedFile.size,
          uploadedAt: new Date().toISOString(),
          stageLabel: EVENT_ACTION_CATALOG[selectedType]?.title,
        };
      }

      const isBoardEvent =
        selectedType === 'board_invite' ||
        selectedType === 'board_expert_order' ||
        selectedType === 'board_verdict';

      const eventPayload: TaxCaseEvent = {
        id:
          isEditingPastEvent && editingEvent
            ? editingEvent.id
            : createId('evt'),
        type: selectedType,
        eventDate: validationInput.eventDate,
        notificationDate: validationInput.notificationDate,
        issueDate: validationInput.issueDate,
        description: validationInput.description,
        objectionText: objectionText.trim() ? objectionText : undefined,
        attachment,
        figures: validationInput.figures,
        expertName: validationInput.expertName,
        expertExecutionDate: validationInput.expertExecutionDate,
        expertResult: validationInput.expertResult,
        art238Outcome: validationInput.art238Outcome,
        boardLevel: isBoardEvent ? derived.boardLevel ?? 'primary' : undefined,
        reinviteReasonKind:
          selectedType === 'board_invite' ? reinviteReasonKind : undefined,
        taxAdministrationApproved:
          selectedType === 'board_invite' &&
          reinviteReasonKind === 'taxpayer_request'
            ? taxAdministrationApproved
            : undefined,
        hearingDate: validationInput.hearingDate,
        hearingTime: validationInput.hearingTime,
        hearingLocation: validationInput.hearingLocation,
        verdictOutcome: validationInput.verdictOutcome,
        primaryPostVerdictChoice: validationInput.primaryPostVerdictChoice,
        objector: validationInput.objector,
        documentNumber: validationInput.documentNumber,
        newAssessmentNumber: validationInput.newAssessmentNumber,
        newAssessmentIssueDate: validationInput.newAssessmentIssueDate,
        newAssessmentNotificationDate:
          validationInput.newAssessmentNotificationDate,
        newAssessmentDueDate: validationInput.newAssessmentDueDate,
        finalAmountRials: validationInput.finalAmountRials,
        finalSheetPenaltiesRials: validationInput.finalSheetPenaltiesRials,
        finalSheetPenaltyWaiverRials:
          validationInput.finalSheetPenaltyWaiverRials,
        finalSheetPenaltyBreakdown: validationInput.finalSheetPenaltyBreakdown,
        finalSheetWithholdingBreakdown:
          validationInput.finalSheetWithholdingBreakdown,
        finalSheetSalaryBreakdown: validationInput.finalSheetSalaryBreakdown,
        finalSheetArticle169Breakdown:
          validationInput.finalSheetArticle169Breakdown,
        finalSheetPerformanceBreakdown:
          validationInput.finalSheetPerformanceBreakdown,
        residency: validationInput.residency,
        supremeOutcome: validationInput.supremeOutcome,
        divanOutcome: validationInput.divanOutcome,
        directVerdictRequested: validationInput.directVerdictRequested,
        directVerdictAccepted: validationInput.directVerdictAccepted,
        closingReason: validationInput.closingReason,
        closingReasonNote: validationInput.closingReasonNote,
        executionOrderNumber: validationInput.executionOrderNumber,
        executionOrderDate: validationInput.executionOrderDate,
        executionAmountRials: validationInput.executionAmountRials,
        installmentAmountRials: validationInput.installmentAmountRials,
        installmentCount: validationInput.installmentCount,
        installmentStartDate: validationInput.installmentStartDate,
        forgivenPenaltyRials: validationInput.forgivenPenaltyRials,
        executiveObjectionOutcome: validationInput.executiveObjectionOutcome,
        outOfDeadline: validationResult.outOfDeadline || undefined,
        outOfDeadlineNote: validationResult.outOfDeadline
          ? outOfDeadlineNote.trim() || undefined
          : undefined,
        createdAt:
          isEditingPastEvent && editingEvent
            ? editingEvent.createdAt
            : new Date().toISOString(),
      };

      if (isInsertBeforeMode && targetAfterEvent && onInsertEventsBefore) {
        const eventsToInsert: TaxCaseEvent[] = [eventPayload];
        if (requiresPairedBoardReinvite) {
          eventsToInsert.push({
            id: createId('evt'),
            type: 'board_invite',
            eventDate: reinviteNotificationDate,
            notificationDate: reinviteNotificationDate,
            documentNumber:
              toEnglishDigits(reinviteDocumentNumber).trim() || undefined,
            boardLevel: derived.boardLevel ?? 'primary',
            hearingDate: reinviteHearingDate,
            hearingTime: toEnglishDigits(reinviteHearingTime).trim(),
            hearingLocation: reinviteHearingLocation.trim(),
            outOfDeadline: reinviteValidation?.outOfDeadline || undefined,
            createdAt: new Date().toISOString(),
          });
        }

        const res = onInsertEventsBefore(
          taxCase.id,
          targetAfterEvent.id,
          eventsToInsert,
          {allowVoidIncompatibleDownstream},
        );
        if (!res.ok) {
          if (
            res.incompatibleDownstreamCount &&
            res.incompatibleDownstreamCount > 0
          ) {
            setPendingBranchVoidCount(res.incompatibleDownstreamCount);
          }
          setSubmitError(res.error || 'خطا در درج مرحلهٔ میانی.');
          return;
        }
        onClose();
        return;
      }

      if (isEditingPastEvent && editingEvent && onUpdateEvent) {
        const res = onUpdateEvent(taxCase.id, editingEvent.id, eventPayload, {
          allowVoidIncompatibleDownstream,
        });
        if (!res.ok) {
          if (
            res.incompatibleDownstreamCount &&
            res.incompatibleDownstreamCount > 0
          ) {
            setPendingBranchVoidCount(res.incompatibleDownstreamCount);
          }
          setSubmitError(res.error || 'خطا در ذخیرهٔ تغییرات این مرحله.');
          return;
        }
        setPendingBranchVoidCount(0);
        setSelectedFile(null);
        setExistingAttachment(eventPayload.attachment ?? null);
        setSaveSuccessMsg(
          res.voidedDownstreamCount && res.voidedDownstreamCount > 0
            ? `تغییرات ذخیره شد (${toPersianDigits(res.voidedDownstreamCount)} مرحلهٔ ناسازگار بعدی بایگانی شد).`
            : 'تغییرات این مرحله با موفقیت ذخیره شد.',
        );
        return;
      }

      onAppendEvent(taxCase.id, eventPayload);
      onClose();
    } catch {
      setSubmitError('خطا در ذخیره‌سازی رویداد یا فایل پیوست. دوباره تلاش کنید.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCurrentStep(false);
  };

  const lastActiveEvent =
    tipDerived.activeEvents.length > 0
      ? tipDerived.activeEvents[tipDerived.activeEvents.length - 1]
      : null;

  // Determine the concise 3-chip summary strip
  const stageChipText = `مرحله ${toPersianDigits(derived.stepIndex + 1)} از ۵: ${derived.statusLabel}`;
  const timingChipText = derived.informationalDeadline?.date
    ? `اطلاع‌رسانی: تا ${toPersianDigits(derived.informationalDeadline.date)}`
    : derived.nextDeadline.date
      ? `مهلت: ${toPersianDigits(derived.nextDeadline.date)}`
      : derived.nextDeadline.label;

  // Financial fields split: primary fields (درآمد مشمول و مالیات متعلق؛ در تعدیل رأی هیأت به همراه بخشودگی مالیاتی) upfront, rest expandable
  const allFormFields = formConfig?.fields ?? [];
  const primaryFieldKeys = new Set<FinancialFieldKey>(
    isBoardVerdictAdjust
      ? ['taxableIncomeRials', 'assessedTaxRials', 'taxExemptionRials']
      : ['taxableIncomeRials', 'assessedTaxRials'],
  );
  const primaryFormFields = allFormFields.filter((f) =>
    primaryFieldKeys.has(f.key),
  );
  const secondaryFormFields = allFormFields.filter(
    (f) => !primaryFieldKeys.has(f.key),
  );

  const isOtherVerdictEvent =
    selectedType === 'supreme_verdict' ||
    selectedType === 'divan_verdict' ||
    selectedType === 'divan_final_verdict' ||
    selectedType === 'art251_verdict';

  const hasVerdictIssueAndNotifyDates =
    selectedType === 'board_verdict' || selectedType === 'board_expert_order';

  const isVerdictEvent = hasVerdictIssueAndNotifyDates || isOtherVerdictEvent;

  const isAppealObjectionSelected =
    selectedType === 'board_primary_post_verdict' &&
    primaryPostVerdictChoice === 'objection';

  // Whether an explicit documentNumber field is mandatory right now
  const requiresDocumentNumber =
    selectedType === 'objection_238' ||
    selectedType === 'board_invite' ||
    selectedType === 'final_sheet_issued' ||
    selectedType === 'supreme_complaint' ||
    selectedType === 'art251_objection' ||
    selectedType === 'amended_assessment_issued' ||
    selectedType === 'executive_order_issued' ||
    selectedType === 'objection_216_executive' ||
    selectedType === 'executive_verdict_216' ||
    isAppealObjectionSelected ||
    isVerdictEvent;

  const showMultipleChoiceCards = visibleOptions.length > 1;
  const displayQuestion = isGuidedArt251VerdictStage
    ? 'رأی هیأت ۲۵۱ مکرر چه بود؟'
    : isDualTrackStage
      ? 'الان چه اتفاقی برای این پرونده افتاده است؟'
      : stageSpec.question;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[55] w-screen h-dvh bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="روند پیگیری پرونده مالیاتی"
    >
      {/* Full-Width Compact Header */}
      <WorkflowHeader
        businessName={businessName}
        taxCase={taxCase}
        stageChipText={stageChipText}
        timingChipText={timingChipText}
        setMenuOpen={setMenuOpen}
        menuOpen={menuOpen}
        lastActiveEvent={lastActiveEvent}
        onVoidLastEvent={onVoidLastEvent}
        setVoidError={setVoidError}
        setVoidPanelOpen={setVoidPanelOpen}
        tipDerived={tipDerived}
        setHistoryOpen={setHistoryOpen}
        historyOpen={historyOpen}
        onRequestDeleteCase={onRequestDeleteCase}
        onClose={onClose}
        onOpenSpecialistReferral={onOpenSpecialistReferral}
      />

      {/* Step Navigation Bar: Previous / Current Step Indicator / Next */}
      <StepNavigationBar
        goToCursor={goToCursor}
        isInsertBeforeMode={isInsertBeforeMode}
        clampedCursor={clampedCursor}
        targetAfterEvent={targetAfterEvent}
        tipActiveEvents={tipActiveEvents}
        isEditingPastEvent={isEditingPastEvent}
        editingEvent={editingEvent}
        derived={derived}
      />

      {/* Main Content: Full Screen Width, Zero Vertical Scroll on Desktop */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable] px-3 sm:px-6 py-3 sm:py-4">
          <div className="min-h-full flex flex-col gap-2.5">
          {(derived.stageId === 'assessment_notified' ||
            derived.stageId === 'art238_pending') && (
            <div className="w-full shrink-0 flex flex-col items-center gap-2 py-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--p-text)] text-center">
                اعتراض در راستای ماده ۲۳۸ ق.م.م
              </h2>
              <div
                role="toolbar"
                aria-label="راهنما و مستندات اعتراض ماده ۲۳۸ قانون مالیات‌های مستقیم"
                className="flex flex-wrap items-center justify-center gap-2"
              >
                {ARTICLE_238_REFERENCE_BUTTONS.map(({key, label, Icon}) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActivePrimaryBoardRef(key)}
                    className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:border-[var(--p-primary)] hover:bg-[var(--p-surface-container)] hover:text-[var(--p-primary-text)] text-[var(--p-text)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {(derived.stageId === 'board_primary_waiting_invite' ||
            derived.stageId === 'board_primary_invited' ||
            derived.stageId === 'board_primary_verdict_issued' ||
            derived.stageId === 'board_appeal_waiting_invite' ||
            derived.stageId === 'board_appeal_invited') && (() => {
            const isAppealStage =
              derived.stageId === 'board_appeal_waiting_invite' ||
              derived.stageId === 'board_appeal_invited';
            const isAppealToggle =
              derived.stageId === 'board_primary_verdict_issued' &&
              isAppealObjectionSelected;
            const showAppeal247Header = isAppealStage || isAppealToggle;
            const activeBoardButtons = showAppeal247Header
              ? ARTICLE_247_REFERENCE_BUTTONS
              : PRIMARY_BOARD_REFERENCE_BUTTONS;
            return (
              <div className="w-full shrink-0 flex flex-col items-center gap-2 py-1">
                <h2
                  key={showAppeal247Header ? 'heading-247' : 'heading-244'}
                  className={`text-base sm:text-lg font-extrabold text-[var(--p-text)] text-center ${
                    isAppealToggle ? 'animate-ref-swap' : ''
                  }`}
                >
                  {showAppeal247Header
                    ? 'هیأت حل اختلاف مالیاتی تجدیدنظر (ماده ۲۴۷ ق.م.م)'
                    : 'هیأت حل اختلاف مالیاتی بدوی (ماده ۲۴۴ ق.م.م)'}
                </h2>
                <div
                  key={showAppeal247Header ? 'toolbar-247' : 'toolbar-244'}
                  role="toolbar"
                  aria-label={
                    showAppeal247Header
                      ? 'راهنما و مستندات هیأت حل اختلاف مالیاتی تجدیدنظر'
                      : 'راهنما و مستندات هیأت حل اختلاف مالیاتی بدوی'
                  }
                  className="flex flex-wrap items-center justify-center gap-2"
                >
                  {activeBoardButtons.map(({key, label, Icon}, idx) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActivePrimaryBoardRef(key)}
                      style={
                        isAppealToggle
                          ? {animationDelay: `${idx * 65}ms`}
                          : undefined
                      }
                      className={`inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isAppealToggle
                          ? 'animate-ref-swap border-[var(--p-primary)]/45 bg-[var(--p-surface-container)] text-[var(--p-primary-text)] hover:border-[var(--p-primary)] hover:bg-[var(--p-primary)] hover:text-[var(--p-on-primary)]'
                          : 'border-[var(--p-border)] bg-[var(--p-surface-card)] hover:border-[var(--p-primary)] hover:bg-[var(--p-surface-container)] hover:text-[var(--p-primary-text)] text-[var(--p-text)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
          {(selectedType === 'supreme_complaint' ||
            derived.stageId === 'supreme_council_pending' ||
            selectedType === 'art251_objection' ||
            derived.stageId === 'art251_pending') && (() => {
            const isSupremeRef =
              selectedType === 'supreme_complaint' ||
              (selectedType !== 'art251_objection' &&
                derived.stageId === 'supreme_council_pending');
            const refHeading = isSupremeRef
              ? 'شورای عالی مالیاتی (ماده ۲۵۱ ق.م.م)'
              : 'هیئت ماده ۲۵۱ مکرر (ماده ۲۵۱ مکرر ق.م.م)';
            const refAriaLabel = isSupremeRef
              ? 'راهنما و مستندات شورای عالی مالیاتی'
              : 'راهنما و مستندات هیئت ماده ۲۵۱ مکرر';
            const refButtons = isSupremeRef
              ? ARTICLE_251_REFERENCE_BUTTONS
              : ARTICLE_251M_REFERENCE_BUTTONS;
            const refKey = isSupremeRef ? 'art251' : 'art251m';
            return (
              <div className="w-full shrink-0 flex flex-col items-center gap-2 py-1">
                <h2
                  key={`heading-${refKey}`}
                  className="text-base sm:text-lg font-extrabold text-[var(--p-text)] text-center animate-ref-swap"
                >
                  {refHeading}
                </h2>
                <div
                  key={`toolbar-${refKey}`}
                  role="toolbar"
                  aria-label={refAriaLabel}
                  className="flex flex-wrap items-center justify-center gap-2"
                >
                  {refButtons.map(({key, label, Icon}, idx) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActivePrimaryBoardRef(key)}
                      style={{animationDelay: `${idx * 65}ms`}}
                      className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-xl border border-[var(--p-primary)]/45 bg-[var(--p-surface-container)] text-[var(--p-primary-text)] hover:border-[var(--p-primary)] hover:bg-[var(--p-primary)] hover:text-[var(--p-on-primary)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 animate-ref-swap"
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
          {/* Optional Floating Drawers from "..." menu */}
          {(voidPanelOpen || historyOpen) && (
            <WorkflowDrawers
              voidPanelOpen={voidPanelOpen}
              lastActiveEvent={lastActiveEvent}
              voidReason={voidReason}
              setVoidReason={setVoidReason}
              setVoidError={setVoidError}
              handleConfirmVoid={handleConfirmVoid}
              setVoidPanelOpen={setVoidPanelOpen}
              voidError={voidError}
              historyOpen={historyOpen}
              tipDerived={tipDerived}
              setHistoryOpen={setHistoryOpen}
              tipActiveEvents={tipActiveEvents}
              goToCursor={goToCursor}
              clampedCursor={clampedCursor}
              onPreviewAttachment={onPreviewAttachment}
            />
          )}

          {/* Closed Stage or Active Two-Column / Full-Width Stage Body */}
          {(derived.stageId === 'closed' || derived.stageId === 'awaiting_amended_assessment') && derived.allowedActions.length === 0 ? (
            <div className="my-auto flex items-center justify-center py-2">
              <div className="w-full max-w-2xl rounded-2xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-8 text-center space-y-4 shadow-sm">
                <h3 className="text-lg font-extrabold text-[var(--p-text)]">
                  {displayQuestion}
                </h3>
                <p className="text-sm text-[var(--p-text-muted)]">
                  دلیل ختم پرونده:{' '}
                  <strong className="text-[var(--p-text)]">{derived.closingReason || 'قطعی شد'}</strong>.
                  می‌توانید با دکمهٔ «مرحلهٔ قبلی» به مراحل ثبت‌شدهٔ قبلی بروید
                  و آن‌ها را همان‌جا ویرایش کنید.
                </p>
                {tipActiveEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => goToCursor(tipActiveEvents.length - 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 py-2 text-xs font-bold transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>بازگشت و ویرایش آخرین مرحله</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`w-full my-auto ${
                showMultipleChoiceCards
                  ? 'grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-start'
                  : 'flex flex-col gap-3'
              }`}
            >
              {/* RIGHT COLUMN (or Top Heading when single option): Question + Radio Options */}
              {(() => {
                const visibleNotes = derived.notes.filter((n) => {
                  if (n === STAGE_LEGAL_NOTES.boardInviteMinGapWarning) {
                    return false;
                  }
                  if (
                    selectedType === 'art251_objection' &&
                    n === STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck
                  ) {
                    return false;
                  }
                  return true;
                });
                const showPendingNoAction =
                  Boolean(derived.pendingNoActionProposal) &&
                  selectedType !== 'art251_objection';
                const hasNotes = showPendingNoAction || visibleNotes.length > 0;
                if (
                  !showMultipleChoiceCards &&
                  !displayQuestion &&
                  !hasNotes
                ) {
                  return null;
                }
                return (
                  <div
                    className={
                      showMultipleChoiceCards
                        ? 'lg:col-span-5 space-y-2'
                        : 'w-full space-y-1.5'
                    }
                  >
                    {displayQuestion && (
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-extrabold text-[var(--p-text)]">
                          {displayQuestion}
                        </h3>
                      </div>
                    )}

                    {isGuidedArt251VerdictStage && (
                      <div className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-3 py-2 flex items-start gap-2 text-[11px] font-bold text-[var(--p-warning-text)]">
                        <AlertTriangle className="w-4 h-4 text-[var(--p-warning)] shrink-0 mt-0.5" />
                        <span>
                          توجه به مهلت ۱ ماههٔ شورای عالی مالیاتی: طرح ماده ۲۵۱
                          مکرر، مهلت اعتراض به شورای عالی را متوقف نمی‌کند
                          {derived.nextDeadline.kind === 'user_action' &&
                          derived.nextDeadline.date
                            ? ` (سررسید: ${toPersianDigits(derived.nextDeadline.date)})`
                            : ''}
                          . اگر هنوز رأی ۲۵۱ مکرر صادر نشده، از گزینهٔ ثبت
                          زودهنگام زیر استفاده کنید.
                        </span>
                      </div>
                    )}

                    {hasNotes && (
                      <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-2.5 py-1.5 space-y-0.5 text-[10px] text-[var(--p-text)]">
                        {showPendingNoAction && (
                          <p className="flex items-center gap-1.5 font-bold text-[var(--p-warning-text)]">
                            <BellRing className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              مهلت اعتراض سپری شده است؛ در صورت عدم اعتراض،
                              گزینهٔ «مهلت گذشت و اقدامی نشد» را انتخاب کنید.
                            </span>
                          </p>
                        )}
                        {visibleNotes.map((n) => (
                          <p
                            key={n}
                            className="flex items-start gap-1.5 text-[var(--p-text-muted)]"
                          >
                            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--p-primary-text)]" />
                            <span>{n}</span>
                          </p>
                        ))}
                      </div>
                    )}

                {showMultipleChoiceCards && (
                  <div
                    className="space-y-3"
                    role="radiogroup"
                    aria-label={displayQuestion}
                  >
                    {(() => {
                      const renderOptionCard = (opt: StageQuestionOption) => {
                        const selected = activeOption?.id === opt.id;
                        return (
                          <div key={opt.id} className="space-y-1.5">
                            <button
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => handleSelectOption(opt)}
                              className={`w-full text-right rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-all ${
                                selected
                                  ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] ring-1 ring-[var(--p-primary)]'
                                  : 'border-[var(--p-border)] bg-[var(--p-surface-card)] hover:border-[var(--p-primary)]/60 hover:bg-[var(--p-surface-low)]'
                              }`}
                            >
                              <div className="min-w-0 space-y-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className={`text-xs font-extrabold ${selected ? 'text-[var(--p-primary-text)]' : 'text-[var(--p-text)]'}`}>
                                    {opt.title}
                                  </span>
                                  {opt.badgeText && (
                                    <span className="rounded-md bg-[var(--p-primary)] text-[var(--p-on-primary)] px-1 py-0.5 text-[9px] font-bold">
                                      {opt.badgeText}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-[var(--p-text-muted)]">
                                  {opt.subtitle}
                                </p>
                              </div>

                              <span
                                aria-hidden="true"
                                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                  selected
                                    ? 'border-[var(--p-primary)] bg-[var(--p-primary)]'
                                    : 'border-[var(--p-border)] bg-transparent'
                                }`}
                              >
                                {selected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--p-on-primary)]" />
                                )}
                              </span>
                            </button>

                            {opt.id === 'art251_verdict_dual' && selected && (
                              <div className="mr-3 pr-3 border-r-2 border-[var(--p-primary)]/35 space-y-1.5 py-1">
                                <p className="text-[11px] font-bold text-[var(--p-text)]">
                                  نتیجه چه بود؟
                                </p>
                                <div className="grid grid-cols-1 gap-1.5">
                                  {[
                                    {
                                      value: 'confirm_as_is' as const,
                                      label: 'تأیید عین (فقط ۲۵۱ مکرر بسته می‌شود)',
                                    },
                                    {
                                      value: 'adjust' as const,
                                      label: 'تعدیل مالیات (انتقال به برگ قطعی اصلاحی)',
                                    },
                                  ].map((choice) => {
                                    const active =
                                      art251VerdictOutcomeChoice === choice.value;
                                    return (
                                      <button
                                        key={choice.value}
                                        type="button"
                                        onClick={() =>
                                          setArt251VerdictOutcomeChoice(
                                            choice.value,
                                          )
                                        }
                                        className={`w-full text-right rounded-lg border px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-2 transition-colors ${
                                          active
                                            ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                                            : 'border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)]'
                                        }`}
                                      >
                                        <span
                                          className={`w-3 h-3 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                            active
                                              ? 'border-[var(--p-primary)] bg-[var(--p-primary)]'
                                              : 'border-[var(--p-border)]'
                                          }`}
                                        >
                                          {active && (
                                            <span className="w-1 h-1 rounded-full bg-[var(--p-on-primary)]" />
                                          )}
                                        </span>
                                        <span>{choice.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      };

                      if (isGuidedArt251VerdictStage) {
                        const earlySupremeOpt =
                          guidedArt251SecondaryOptions.find(
                            (o) => o.eventType === 'supreme_complaint',
                          );
                        const otherSecondaryOpts =
                          guidedArt251SecondaryOptions.filter(
                            (o) => o.eventType !== 'supreme_complaint',
                          );
                        return (
                          <>
                            <div className="space-y-1.5">
                              {guidedArt251PrimaryOptions.map(renderOptionCard)}
                            </div>
                            {earlySupremeOpt && (
                              <div className="pt-1.5 border-t border-[var(--p-border)]/70 space-y-1.5">
                                <button
                                  type="button"
                                  role="radio"
                                  aria-checked={
                                    activeOption?.id === earlySupremeOpt.id
                                  }
                                  onClick={() =>
                                    handleSelectOption(earlySupremeOpt)
                                  }
                                  className={`w-full text-right rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-all ${
                                    activeOption?.id === earlySupremeOpt.id
                                      ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] ring-1 ring-[var(--p-primary)]'
                                      : 'border-dashed border-[var(--p-warning)]/60 bg-[var(--p-warning-bg)]/45 hover:bg-[var(--p-warning-bg)]/75'
                                  }`}
                                >
                                  <div className="min-w-0 space-y-0.5">
                                    <span className="block text-xs font-bold underline underline-offset-4 text-[var(--p-primary-text)]">
                                      {earlySupremeOpt.title}
                                    </span>
                                    <span className="block text-[10px] text-[var(--p-text-muted)]">
                                      {earlySupremeOpt.subtitle}
                                    </span>
                                  </div>
                                  <span
                                    aria-hidden="true"
                                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                      activeOption?.id === earlySupremeOpt.id
                                        ? 'border-[var(--p-primary)] bg-[var(--p-primary)]'
                                        : 'border-[var(--p-warning)]/70 bg-transparent'
                                    }`}
                                  >
                                    {activeOption?.id ===
                                      earlySupremeOpt.id && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--p-on-primary)]" />
                                    )}
                                  </span>
                                </button>
                              </div>
                            )}
                            {otherSecondaryOpts.length > 0 && (
                              <div className="space-y-1.5 pt-1 border-t border-[var(--p-border)]/70">
                                <p className="text-[11px] font-bold text-[var(--p-text-muted)] px-1">
                                  سایر اقدامات مجاز
                                </p>
                                {otherSecondaryOpts.map(renderOptionCard)}
                              </div>
                            )}
                          </>
                        );
                      }

                      if (!isDualTrackStage) {
                        return (
                          <div className="space-y-1.5">
                            {visibleOptions.map(renderOptionCard)}
                          </div>
                        );
                      }

                      return (
                        <>
                          {mainTrackOptions.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[11px] font-bold text-[var(--p-text-muted)] px-1">
                                ادامهٔ مسیر اصلی (شورا / دیوان / ختم)
                              </p>
                              {mainTrackOptions.map(renderOptionCard)}
                            </div>
                          )}
                          <div className="space-y-1.5 pt-1 border-t border-[var(--p-border)]/70">
                            <p className="text-[11px] font-bold text-[var(--p-text-muted)] px-1">
                              رسیدگی ماده ۲۵۱ مکرر (هم‌زمان و مستقل)
                            </p>
                            {art251TrackOptions.length > 0 ? (
                              art251TrackOptions.map(renderOptionCard)
                            ) : (
                              <p className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-[11px] text-[var(--p-text-muted)] flex items-center gap-1.5">
                                <Info className="w-3.5 h-3.5 shrink-0 text-[var(--p-primary-text)]" />
                                <span>
                                  {derived.art251TrackStatus ===
                                  'suspended_for_divan'
                                    ? 'ماده ۲۵۱ مکرر ثبت شده و تا صدور رأی دیوان متوقف است.'
                                    : derived.art251TrackStatus ===
                                        'verdict_confirmed'
                                      ? 'رأی تأیید عین ماده ۲۵۱ مکرر قبلاً ثبت شده است؛ مسیر اصلی باز است.'
                                      : 'رأی تعدیل ماده ۲۵۱ مکرر قبلاً ثبت شده است.'}
                                </span>
                              </p>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
                    </div>
                  );
                })()}

              {/* LEFT COLUMN (or Full-Width Form Grid): Progressive Fields + Preview Banner */}
              {selectedType && (
                <div
                  className={`${
                    showMultipleChoiceCards ? 'lg:col-span-7' : 'w-full'
                  } rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-3 sm:p-4 space-y-2.5 shadow-sm`}
                >
                  {/* Out-of-deadline & procedural warnings */}
                  {validationResult.warnings.length > 0 && (
                    <div className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] p-2.5 space-y-2">
                      <div className="space-y-1">
                        {validationResult.warnings.map((w) => (
                          <div
                            key={w}
                            className="flex items-start gap-1.5 text-xs font-bold text-[var(--p-warning-text)] leading-relaxed"
                          >
                            <AlertTriangle className="w-4 h-4 text-[var(--p-warning)] shrink-0 mt-0.5" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] font-medium text-[var(--p-warning-text)]/90 leading-relaxed pr-5">
                        در صورت عدم رعایت مهلت یا ضوابط قانونی، می‌توانید به‌صورت مکتوب به این موضوع اعتراض کنید؛ در غیر این صورت ثبت این مرحله بلامانع است.
                      </p>
                      {validationResult.outOfDeadline && (
                        <input
                          type="text"
                          value={outOfDeadlineNote}
                          onChange={(e) => setOutOfDeadlineNote(e.target.value)}
                          placeholder="توضیح علت اقدام خارج از مهلت (اختیاری)..."
                          className="w-full rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-surface-card)] px-3 py-1.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-warning)]/40"
                        />
                      )}
                    </div>
                  )}

                  {/* Option-specific fields */}
                  {selectedType === 'board_primary_post_verdict' &&
                    primaryPostVerdictChoice === 'objection' && (
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                          طرف معترض *
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          {(['مودی', 'اداره'] as const).map((party) => (
                            <button
                              key={party}
                              type="button"
                              onClick={() => setObjector(party)}
                              className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                                objector === party
                                  ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                                  : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/60'
                              }`}
                            >
                              {party}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {(selectedType === 'divan_complaint' ||
                    selectedType === 'divan_recomplaint') && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                          وضعیت اقامت شاکی *
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setResidency('inside')}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                              residency === 'inside'
                                ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                                : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/60'
                            }`}
                          >
                            مقیم داخل (۳ ماه)
                          </button>
                          <button
                            type="button"
                            onClick={() => setResidency('outside')}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                              residency === 'outside'
                                ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                                : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/60'
                            }`}
                          >
                            مقیم خارج (۶ ماه)
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedType === 'case_closed' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          دلیل مختومه شدن پرونده *
                        </label>
                        <select
                          value={closingReason}
                          onChange={(e) =>
                            setClosingReason(e.target.value as CaseClosingReason)
                          }
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        >
                          {CASE_CLOSING_REASONS.map((reason) => (
                            <option key={reason} value={reason}>
                              {reason}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          توضیح تکمیلی (اختیاری)
                        </label>
                        <input
                          type="text"
                          value={closingReasonNote}
                          onChange={(e) => setClosingReasonNote(e.target.value)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  {selectedType === 'executive_order_issued' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          مبلغ مورد اجرا (ریال — اختیاری)
                        </label>
                        <FormattedNumberInput
                          value={executionAmountInput}
                          onChange={setExecutionAmountInput}
                          placeholder={String(derived.effectiveDebtRials || 0)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.executionAmountRials && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.executionAmountRials}
                            </p>
                          )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ صدور برگ اجرایی *
                        </label>
                        <JalaliDatePicker
                          value={issueDate}
                          onChange={setIssueDate}
                          placeholder="انتخاب تاریخ..."
                          ariaLabel="تاریخ صدور برگ اجرایی"
                        />
                      </div>
                    </div>
                  )}

                  {selectedType === 'installment_agreement' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          مبلغ هر قسط / تقسیط (ریال) *
                        </label>
                        <FormattedNumberInput
                          value={installmentAmountInput}
                          onChange={setInstallmentAmountInput}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.installmentAmountRials && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.installmentAmountRials}
                            </p>
                          )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تعداد اقساط *
                        </label>
                        <FormattedNumberInput
                          value={installmentCountInput}
                          onChange={setInstallmentCountInput}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.installmentCount && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.installmentCount}
                            </p>
                          )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ شروع اقساط *
                        </label>
                        <JalaliDatePicker
                          value={installmentStartDate}
                          onChange={setInstallmentStartDate}
                          placeholder="انتخاب تاریخ..."
                          ariaLabel="تاریخ شروع اقساط"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.installmentStartDate && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.installmentStartDate}
                            </p>
                          )}
                      </div>
                    </div>
                  )}

                  {selectedType === 'penalty_forgiveness_191' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          مبلغ جریمه بخشوده‌شده (ریال) *
                        </label>
                        <FormattedNumberInput
                          value={forgivenPenaltyInput}
                          onChange={setForgivenPenaltyInput}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.forgivenPenaltyRials && (
                            <p className="text-[11px] text-[var(--p-error-text)] mt-1">
                              {validationResult.fieldErrors.forgivenPenaltyRials}
                            </p>
                          )}
                      </div>
                      <div className="flex items-end pb-2 text-[11px] text-[var(--p-text-muted)] tabular-nums">
                        بدهی مؤثر فعلی پرونده:{' '}
                        <strong className="mr-1 text-[var(--p-text)]">
                          {formatRials(derived.effectiveDebtRials)}
                        </strong>
                      </div>
                    </div>
                  )}

                  {selectedType === 'executive_verdict_216' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ ابلاغ رأی ماده ۲۱۶ (اختیاری)
                        </label>
                        <JalaliDatePicker
                          value={notificationDate}
                          onChange={setNotificationDate}
                          placeholder="انتخاب تاریخ..."
                          ariaLabel="تاریخ ابلاغ رأی ماده ۲۱۶"
                        />
                      </div>
                      {executiveObjectionOutcome === 'cancel_adjust' && (
                        <div>
                          <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                            مبلغ بدهی تعدیل‌شده (ریال — اختیاری)
                          </label>
                          <FormattedNumberInput
                            value={executiveAdjustedAmountInput}
                            onChange={setExecutiveAdjustedAmountInput}
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Financial Fields (2 primary upfront + compact toggle for deductions) */}
                  {usesFiguresEditor &&
                    formConfig &&
                    !isWithholdingFinalSheet &&
                    !isSalaryFinalSheet &&
                    !isArticle169FinalSheet &&
                    !isPerformanceFinalSheet && (
                    <div className="space-y-2.5">
                      <div
                        className={`grid grid-cols-1 gap-3 ${
                          primaryFormFields.length >= 3
                            ? 'sm:grid-cols-3'
                            : 'sm:grid-cols-2'
                        }`}
                      >
                        {primaryFormFields.map((field) => (
                          <div key={field.key}>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              {field.label}
                              {field.required ? ' *' : ''}
                            </label>
                            <FormattedNumberInput
                              value={figuresInputs[field.key]}
                              onChange={(val) =>
                                handleFigureChange(field.key, val)
                              }
                              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[var(--p-primary-text)] tabular-nums">
                          بدهی جدید محاسبه‌شده:{' '}
                          {formatRials(
                            effectiveEventFigures?.taxDebtRials ?? 0,
                          )}
                        </span>
                        {secondaryFormFields.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAllFinancialFields((v) => !v)}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-primary-text)]"
                          >
                            {showAllFinancialFields ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {showAllFinancialFields
                                ? 'بستن سایر کسورات و جرائم'
                                : `سایر جرائم، پرداختی و کسورات (${toPersianDigits(secondaryFormFields.length)})`}
                            </span>
                          </button>
                        )}
                      </div>

                      {taxCase.taxType === 'مالیات بر عملکرد' &&
                        (taxCase.penaltyBreakdown ||
                          taxCase.article192HasConcealment) && (
                          <p className="text-[11px] leading-relaxed text-[var(--p-text-muted)]">
                            با تغییر «مالیات متعلق»، سایر جرایم (مواد ۱۹۲، ۱۹۳ و ۲۷۲) به‌صورت خودکار بر مبنای مالیات تعدیل‌شده بازمحاسبه می‌شود.
                          </p>
                        )}

                      {autoLatePenalty?.configured && (
                        <p className="text-[11px] font-semibold text-[var(--p-error-text)] tabular-nums">
                          جریمه دیرکرد پرداخت (ماده ۱۹۰) تا تاریخ{' '}
                          {toPersianDigits(autoLatePenalty.asOfDate)}:{' '}
                          {formatRials(autoLatePenalty.totalPenaltyRials)}
                          {autoLatePenaltyToday?.configured && (
                            <span className="mr-2 font-medium text-[var(--p-text-muted)]">
                              (برآورد تا امروز{' '}
                              {toPersianDigits(autoLatePenaltyToday.asOfDate)}:{' '}
                              {formatRials(
                                autoLatePenaltyToday.totalPenaltyRials,
                              )}
                              )
                            </span>
                          )}
                        </p>
                      )}

                      {showAllFinancialFields &&
                        secondaryFormFields.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                            {secondaryFormFields.map((field) => (
                              <div key={field.key}>
                                <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-1 truncate">
                                  {field.label}
                                </label>
                                <FormattedNumberInput
                                  value={figuresInputs[field.key]}
                                  onChange={(val) =>
                                    handleFigureChange(field.key, val)
                                  }
                                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[34px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  )}

                  {/* Final Sheet Required Fields */}
                  {selectedType === 'final_sheet_issued' && (
                    <div className="space-y-2.5">
                      {isPerformanceFinalSheet ? (
                        <PerformanceFinalSheetForm
                          value={performanceFinalInputs}
                          onChange={setPerformanceFinalInputs}
                          autoPaidPrincipalRials={
                            autoFinalPayments.paidPrincipalRials
                          }
                          autoPaidPenaltyRials={
                            autoFinalPayments.paidPenaltyRials
                          }
                          showAutoPayments
                          topFields={
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-start">
                              <div>
                                <label className="block text-[11px] font-semibold leading-4 text-[var(--p-text-muted)] mb-0.5">
                                  شمارهٔ برگ قطعی *
                                </label>
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={documentNumber}
                                  onChange={(e) =>
                                    setDocumentNumber(e.target.value)
                                  }
                                  placeholder="1403-99012"
                                  className="w-full h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2 text-xs font-mono-num text-left text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                                />
                                {showErrors &&
                                  validationResult.fieldErrors
                                    .documentNumber && (
                                    <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                      {
                                        validationResult.fieldErrors
                                          .documentNumber
                                      }
                                    </p>
                                  )}
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold leading-4 text-[var(--p-text-muted)] mb-0.5">
                                  تاریخ صدور *
                                </label>
                                <JalaliDatePicker
                                  compact
                                  value={issueDate}
                                  onChange={setIssueDate}
                                  ariaLabel="تاریخ صدور برگ قطعی"
                                />
                                {showErrors &&
                                  validationResult.fieldErrors.issueDate && (
                                    <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                      {validationResult.fieldErrors.issueDate}
                                    </p>
                                  )}
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold leading-4 text-[var(--p-text-muted)] mb-0.5">
                                  تاریخ ابلاغ *
                                </label>
                                <JalaliDatePicker
                                  compact
                                  value={notificationDate}
                                  onChange={setNotificationDate}
                                  ariaLabel="تاریخ ابلاغ برگ قطعی"
                                />
                                {showErrors &&
                                  validationResult.fieldErrors
                                    .notificationDate && (
                                    <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                      {
                                        validationResult.fieldErrors
                                          .notificationDate
                                      }
                                    </p>
                                  )}
                              </div>
                            </div>
                          }
                        />
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              شمارهٔ برگ قطعی *
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={documentNumber}
                              onChange={(e) => setDocumentNumber(e.target.value)}
                              placeholder="1403-99012"
                              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.documentNumber && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {validationResult.fieldErrors.documentNumber}
                                </p>
                              )}
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              تاریخ صدور *
                            </label>
                            <JalaliDatePicker
                              compact
                              value={issueDate}
                              onChange={setIssueDate}
                              ariaLabel="تاریخ صدور برگ قطعی"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.issueDate && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {validationResult.fieldErrors.issueDate}
                                </p>
                              )}
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              تاریخ ابلاغ *
                            </label>
                            <JalaliDatePicker
                              compact
                              value={notificationDate}
                              onChange={setNotificationDate}
                              ariaLabel="تاریخ ابلاغ برگ قطعی"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.notificationDate && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {
                                    validationResult.fieldErrors
                                      .notificationDate
                                  }
                                </p>
                              )}
                          </div>
                        </div>
                      )}

                      {isWithholdingFinalSheet && (
                        <WithholdingFinalSheetTable
                          inputs={withholdingFinalInputs}
                          autoFinalPayments={autoFinalPayments}
                          onChange={handleWithholdingFinalChange}
                        />
                      )}

                      {isSalaryFinalSheet && (
                        <SalaryFinalSheetTable
                          inputs={salaryFinalInputs}
                          autoFinalPayments={autoFinalPayments}
                          description={description}
                          onChange={handleSalaryFinalChange}
                          onChangeDescription={setDescription}
                        />
                      )}

                      {isArticle169FinalSheet && (
                        <Article169FinalSheetTable
                          inputs={article169FinalInputs}
                          autoFinalPayments={autoFinalPayments}
                          description={description}
                          onChange={handleArticle169FinalChange}
                          onChangeDescription={setDescription}
                        />
                      )}

                      {!isWithholdingFinalSheet &&
                        !isSalaryFinalSheet &&
                        !isArticle169FinalSheet &&
                        !isPerformanceFinalSheet && (
                        <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                            جرایم مندرج در برگ قطعی (ریال)
                          </label>
                          <FormattedNumberInput
                            value={finalSheetPenaltiesRials}
                            onChange={setFinalSheetPenaltiesRials}
                            placeholder="0"
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                          />
                          <p className="mt-1 text-[10px] text-[var(--p-text-muted)]">
                            جرایمی که سازمان امور مالیاتی در برگ قطعی درج کرده است (برای مقایسه با محاسبات).
                          </p>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[var(--p-tertiary-text)] mb-1">
                            بخشودگی جرایم (ریال)
                          </label>
                          <FormattedNumberInput
                            value={finalSheetPenaltyWaiverRials}
                            onChange={setFinalSheetPenaltyWaiverRials}
                            placeholder="0"
                            className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-tertiary-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                          />
                          <p className="mt-1 text-[10px] text-[var(--p-text-muted)]">
                            این مبلغ از مانده بدهی مالیاتی برگ قطعی کسر می‌شود.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        <FinalReadOnlyField
                          label="پرداختی بابت اصل مالیات"
                          amountRials={autoFinalPayments.paidPrincipalRials}
                        />
                        <FinalReadOnlyField
                          label="پرداختی بابت جریمه"
                          amountRials={autoFinalPayments.paidPenaltyRials}
                        />
                        <FinalAutoBox
                          label="مانده بدهی مالیاتی (پس از بخشودگی و پرداخت‌ها)"
                          value={formatRials(effectiveEventFigures?.taxDebtRials ?? 0)}
                          highlight
                        />
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-[var(--p-text)]">
                          جرایم به تفکیک (اختیاری)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {[
                            {label: 'ماده ۱۹۰ (دیرکرد)', val: fsArt190, set: setFsArt190},
                            {label: 'ماده ۱۹۲', val: fsArt192, set: setFsArt192},
                            {label: 'ماده ۱۹۳ (ترازنامه)', val: fsArt193Bal, set: setFsArt193Bal},
                            {label: 'ماده ۱۹۳ (دفاتر)', val: fsArt193Books, set: setFsArt193Books},
                            {label: 'ماده ۲۷۲', val: fsArt272, set: setFsArt272},
                          ].map((f) => (
                            <div key={f.label}>
                              <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-1">
                                {f.label}
                              </label>
                              <FormattedNumberInput
                                value={f.val}
                                onChange={f.set}
                                placeholder="0"
                                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[34px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Board Invite / Hearing Session Required Fields */}
                  {selectedType === 'board_invite' &&
                    (() => {
                      const isHearingLabel =
                        Boolean(
                          derived.isPostExpertHearingPending ||
                            derived.isCurrentBoardSessionHearing,
                        ) ||
                        Boolean(
                          isEditingPastEvent &&
                            editingEvent &&
                            getCaseEventDisplayTitle(
                              editingEvent,
                              tipActiveEvents.slice(0, clampedCursor),
                            ).includes('جلسه استماع'),
                        );
                      return (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                شماره دعوت‌نامه *
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={documentNumber}
                                onChange={(e) => setDocumentNumber(e.target.value)}
                                placeholder="مثلاً 1405/1234"
                                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                              />
                              {showErrors &&
                                validationResult.fieldErrors.documentNumber && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {
                                      validationResult.fieldErrors
                                        .documentNumber
                                    }
                                  </p>
                                )}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                {isHearingLabel
                                  ? 'تاریخ ابلاغ جلسه استماع *'
                                  : 'تاریخ ابلاغ دعوت‌نامه *'}
                              </label>
                              <JalaliDatePicker
                                compact
                                value={notificationDate}
                                onChange={setNotificationDate}
                                ariaLabel={
                                  isHearingLabel
                                    ? 'تاریخ ابلاغ جلسه استماع'
                                    : 'تاریخ ابلاغ دعوت‌نامه'
                                }
                              />
                              {showErrors &&
                                validationResult.fieldErrors.notificationDate && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {
                                      validationResult.fieldErrors
                                        .notificationDate
                                    }
                                  </p>
                                )}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                {isHearingLabel
                                  ? 'تاریخ جلسه استماع *'
                                  : 'تاریخ جلسهٔ هیأت *'}
                              </label>
                              <JalaliDatePicker
                                compact
                                value={hearingDate}
                                onChange={setHearingDate}
                                ariaLabel={
                                  isHearingLabel
                                    ? 'تاریخ جلسه استماع'
                                    : 'تاریخ جلسه هیأت'
                                }
                              />
                              {showErrors &&
                                validationResult.fieldErrors.hearingDate && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {validationResult.fieldErrors.hearingDate}
                                  </p>
                                )}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                {isHearingLabel
                                  ? 'ساعت جلسه استماع *'
                                  : 'ساعت جلسهٔ هیأت *'}
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={hearingTime}
                                onChange={(e) => setHearingTime(e.target.value)}
                                placeholder="10:30"
                                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                              />
                              {showErrors &&
                                validationResult.fieldErrors.hearingTime && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {validationResult.fieldErrors.hearingTime}
                                  </p>
                                )}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                                {isHearingLabel
                                  ? 'مکان جلسه استماع (اختیاری)'
                                  : 'مکان جلسهٔ هیأت (اختیاری)'}
                              </label>
                              <input
                                type="text"
                                value={hearingLocation}
                                onChange={(e) =>
                                  setHearingLocation(e.target.value)
                                }
                                placeholder="مثلاً اداره کل مالیات، شعبه ۳"
                                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                              />
                              {showErrors &&
                                validationResult.fieldErrors.hearingLocation && (
                                  <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                    {validationResult.fieldErrors.hearingLocation}
                                  </p>
                                )}
                            </div>
                          </div>

                          {reinviteReasonKind === 'taxpayer_request' && (
                            <div className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-3.5 py-2.5 space-y-1">
                              <label className="flex items-center gap-2 text-xs font-bold text-[var(--p-warning-text)] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={taxAdministrationApproved}
                                  onChange={(e) =>
                                    setTaxAdministrationApproved(e.target.checked)
                                  }
                                  className="rounded border-[var(--p-warning)]/50 accent-[var(--p-warning)]"
                                />
                                <span>
                                  موافقت سازمان امور مالیاتی با درخواست تجدید جلسه مودی اخذ شده است *
                                </span>
                              </label>
                              {showErrors &&
                                validationResult.fieldErrors
                                  .taxAdministrationApproved && (
                                  <p className="text-[11px] text-[var(--p-error-text)]">
                                    {
                                      validationResult.fieldErrors
                                        .taxAdministrationApproved
                                    }
                                  </p>
                                )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  {/* Expert Order Required Fields */}
                  {(selectedType === 'art238_expert_order' ||
                    selectedType === 'board_expert_order' ||
                    selectedType === 'divan_official_expert') && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          {selectedType === 'divan_official_expert'
                            ? 'نام کارشناس رسمی دادگستری (اختیاری)'
                            : 'نام کارشناس / مجری قرار (اختیاری)'}
                        </label>
                        <input
                          type="text"
                          value={expertName}
                          onChange={(e) => setExpertName(e.target.value)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors && validationResult.fieldErrors.expertName && (
                          <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                            {validationResult.fieldErrors.expertName}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ اجرا / بررسی (اختیاری)
                        </label>
                        <JalaliDatePicker
                          compact
                          value={expertExecutionDate}
                          onChange={setExpertExecutionDate}
                          ariaLabel="تاریخ اجرای قرار"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          خلاصهٔ نتیجهٔ کارشناسی (اختیاری)
                        </label>
                        <input
                          type="text"
                          value={expertResult}
                          onChange={(e) => setExpertResult(e.target.value)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Required Document Number (Supreme Complaint / Art 251 bis / Executive / Art 216) */}
                  {(selectedType === 'supreme_complaint' ||
                    selectedType === 'art251_objection' ||
                    selectedType === 'executive_order_issued' ||
                    selectedType === 'objection_216_executive' ||
                    selectedType === 'executive_verdict_216') && (
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          {selectedType === 'executive_order_issued'
                            ? 'شمارهٔ برگ اجرایی *'
                            : selectedType === 'objection_216_executive'
                              ? 'شمارهٔ ثبت اعتراض ماده ۲۱۶ *'
                              : selectedType === 'executive_verdict_216'
                                ? 'شمارهٔ رأی هیأت ماده ۲۱۶ *'
                                : selectedType === 'art251_objection'
                                  ? 'شماره ثبت اعتراض ۲۵۱ مکرر *'
                                  : 'شماره ثبت شکایت شورای عالی *'}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={documentNumber}
                          onChange={(e) => setDocumentNumber(e.target.value)}
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.documentNumber && (
                            <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                              {validationResult.fieldErrors.documentNumber}
                            </p>
                          )}
                      </div>
                    )}

                  {/* Amended Assessment Document Number */}
                  {selectedType === 'amended_assessment_issued' && (
                    <div>
                      <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                        شمارهٔ برگ تشخیص جدید *
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={documentNumber}
                        onChange={(e) => setDocumentNumber(e.target.value)}
                        placeholder="مثلاً 1403-9201"
                        className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                      />
                      {showErrors &&
                        validationResult.fieldErrors.documentNumber && (
                          <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                            {validationResult.fieldErrors.documentNumber}
                          </p>
                        )}
                    </div>
                  )}

                  {/* Amended Assessment Dates */}
                  {selectedType === 'amended_assessment_issued' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ صدور برگ تشخیص جدید *
                        </label>
                        <JalaliDatePicker
                          compact
                          value={issueDate}
                          onChange={setIssueDate}
                          ariaLabel="تاریخ صدور برگ تشخیص جدید"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.issueDate && (
                            <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                              {validationResult.fieldErrors.issueDate}
                            </p>
                          )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                          تاریخ ابلاغ برگ تشخیص جدید *
                        </label>
                        <JalaliDatePicker
                          compact
                          value={notificationDate}
                          onChange={setNotificationDate}
                          ariaLabel="تاریخ ابلاغ برگ تشخیص جدید"
                        />
                        {showErrors &&
                          validationResult.fieldErrors.notificationDate && (
                            <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                              {validationResult.fieldErrors.notificationDate}
                            </p>
                          )}
                      </div>
                    </div>
                  )}

                  {/* Date Field */}
                  {selectedType !== 'board_invite' &&
                    selectedType !== 'final_sheet_issued' &&
                    selectedType !== 'amended_assessment_issued' && (
                      <div
                        className={
                          hasVerdictIssueAndNotifyDates
                            ? 'grid grid-cols-1 sm:grid-cols-3 gap-3'
                            : isOtherVerdictEvent ||
                                selectedType === 'objection_238' ||
                                isAppealObjectionSelected
                              ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                              : ''
                        }
                      >
                        {(isVerdictEvent ||
                          selectedType === 'objection_238' ||
                          isAppealObjectionSelected) && (
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              {selectedType === 'objection_238'
                                ? 'کد رهگیری ثبت اعتراض *'
                                : isAppealObjectionSelected
                                  ? 'کد رهگیری اعتراض *'
                                  : 'شماره رأی *'}
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={documentNumber}
                              onChange={(e) => setDocumentNumber(e.target.value)}
                              placeholder={
                                selectedType === 'objection_238' ||
                                isAppealObjectionSelected
                                  ? 'مثلاً 14050123456'
                                  : 'مثلاً 1403-9201'
                              }
                              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.documentNumber && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {validationResult.fieldErrors.documentNumber}
                                </p>
                              )}
                          </div>
                        )}
                        <div>
                          <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                            {selectedType === 'art238_expert_order'
                              ? 'تاریخ قرار کارشناسی (اختیاری)'
                              : selectedType === 'divan_official_expert'
                                ? 'تاریخ ارجاع به کارشناس رسمی (اختیاری)'
                                : hasVerdictIssueAndNotifyDates
                                  ? 'تاریخ صدور رأی *'
                                  : isOtherVerdictEvent ||
                                      selectedType === 'executive_verdict_216'
                                    ? 'تاریخ رأی *'
                                    : selectedType === 'objection_238'
                                      ? 'تاریخ ثبت اعتراض *'
                                      : isAppealObjectionSelected
                                        ? 'تاریخ اعتراض *'
                                        : selectedType === 'supreme_complaint'
                                          ? 'تاریخ ثبت اعتراض به شورای عالی مالیاتی *'
                                          : selectedType === 'art251_objection'
                                            ? 'تاریخ ثبت اعتراض ۲۵۱ مکرر *'
                                            : 'تاریخ'}
                          </label>
                          <JalaliDatePicker
                            compact
                            value={eventDate}
                            onChange={setEventDate}
                            ariaLabel={
                              selectedType === 'objection_238'
                                ? 'تاریخ ثبت اعتراض'
                                : isAppealObjectionSelected
                                  ? 'تاریخ اعتراض'
                                  : selectedType === 'supreme_complaint'
                                    ? 'تاریخ ثبت اعتراض به شورای عالی مالیاتی'
                                    : selectedType === 'art251_objection'
                                      ? 'تاریخ ثبت اعتراض ۲۵۱ مکرر'
                                      : hasVerdictIssueAndNotifyDates
                                        ? 'تاریخ صدور رأی'
                                        : isVerdictEvent ||
                                            selectedType ===
                                              'executive_verdict_216'
                                          ? 'تاریخ رأی'
                                          : 'تاریخ'
                            }
                          />
                          {showErrors && validationResult.fieldErrors.eventDate && (
                            <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                              {validationResult.fieldErrors.eventDate}
                            </p>
                          )}
                        </div>

                        {hasVerdictIssueAndNotifyDates && (
                          <div>
                            <label className="block text-xs font-bold text-[var(--p-text)] mb-1">
                              تاریخ ابلاغ رأی *
                            </label>
                            <JalaliDatePicker
                              compact
                              value={notificationDate}
                              onChange={setNotificationDate}
                              ariaLabel="تاریخ ابلاغ رأی"
                            />
                            {showErrors &&
                              validationResult.fieldErrors.notificationDate && (
                                <p className="mt-1 text-[11px] text-[var(--p-error-text)]">
                                  {validationResult.fieldErrors.notificationDate}
                                </p>
                              )}
                          </div>
                        )}
                      </div>
                    )}

                  {/* Auto-Paired Follow-up Board Re-Invite Section when inserting board_expert_order before board_verdict */}
                  {requiresPairedBoardReinvite && (
                    <BoardReinviteSection
                      derived={derived}
                      reinviteNotificationDate={reinviteNotificationDate}
                      setReinviteNotificationDate={setReinviteNotificationDate}
                      showErrors={showErrors}
                      reinviteValidation={reinviteValidation}
                      reinviteHearingDate={reinviteHearingDate}
                      setReinviteHearingDate={setReinviteHearingDate}
                      reinviteHearingTime={reinviteHearingTime}
                      setReinviteHearingTime={setReinviteHearingTime}
                      reinviteHearingLocation={reinviteHearingLocation}
                      setReinviteHearingLocation={setReinviteHearingLocation}
                      reinviteDocumentNumber={reinviteDocumentNumber}
                      setReinviteDocumentNumber={setReinviteDocumentNumber}
                    />
                  )}

                  {/* Always-Visible Optional Meta: Letter Number, Description, Attachment */}
                  <OptionalMetaFields
                    isBoardVerdictAdjust={isBoardVerdictAdjust}
                    requiresDocumentNumber={requiresDocumentNumber}
                    documentNumber={documentNumber}
                    setDocumentNumber={setDocumentNumber}
                    description={description}
                    setDescription={setDescription}
                    selectedFile={selectedFile}
                    existingAttachment={existingAttachment}
                    handleFileChange={handleFileChange}
                    onPreviewAttachment={onPreviewAttachment}
                    setSelectedFile={setSelectedFile}
                    setExistingAttachment={setExistingAttachment}
                    setObjectionEditorDraft={setObjectionEditorDraft}
                    objectionText={objectionText}
                    setObjectionEditorHadSavedText={setObjectionEditorHadSavedText}
                    setIsObjectionEditorOpen={setIsObjectionEditorOpen}
                  />

                  {submitError && (
                    <div className="rounded-xl border border-[var(--p-error)]/35 bg-[var(--p-error-bg)] px-3 py-2 text-xs font-bold text-[var(--p-error-text)] flex flex-wrap items-center justify-between gap-2">
                      <span>{submitError}</span>
                      {pendingBranchVoidCount > 0 &&
                        (isEditingPastEvent || isInsertBeforeMode) && (
                          <button
                            type="button"
                            onClick={() => saveCurrentStep(true)}
                            disabled={isSubmitting}
                            className="rounded-lg bg-[var(--p-error)] hover:opacity-90 text-white px-3 py-1 text-[11px] font-bold shrink-0"
                          >
                            تأیید و اصلاح مراحل بعدی
                          </button>
                        )}
                    </div>
                  )}

                  {saveSuccessMsg && (
                    <div className="rounded-xl border border-[var(--p-tertiary)]/35 bg-[var(--p-tertiary-bg)] px-3 py-2 text-xs font-bold text-[var(--p-tertiary-text)] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{saveSuccessMsg}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        {/* Full-Width Compact Footer */}
        <WorkflowFooter
          derived={derived}
          tipActiveEvents={tipActiveEvents}
          goToCursor={goToCursor}
          onClose={onClose}
          confirmDeleteStep={confirmDeleteStep}
          editingEvent={editingEvent}
          editingDeleteImpact={editingDeleteImpact}
          onDeleteCaseEventWithHierarchy={onDeleteCaseEventWithHierarchy}
          taxCase={taxCase}
          setSubmitError={setSubmitError}
          setConfirmDeleteStep={setConfirmDeleteStep}
          isSubmitting={isSubmitting}
          selectedType={selectedType}
          isInsertBeforeMode={isInsertBeforeMode}
          requiresPairedBoardReinvite={requiresPairedBoardReinvite}
          isEditingPastEvent={isEditingPastEvent}
        />
      </form>

      {/* Full-Screen Objection Text Editor */}
      {isObjectionEditorOpen && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="متن اعتراض"
          className="fixed inset-0 z-[70] w-screen h-dvh bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col overflow-hidden"
        >
          <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[var(--p-surface-container)] text-[var(--p-primary-text)] inline-flex items-center justify-center shrink-0">
                <FileText className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
                  متن اعتراض
                </h2>
                <p className="text-[11px] text-[var(--p-text-muted)] truncate">
                  میتوانید متن بلند اعتراض یا لایحه را در اینجا تایپ یا پیست
                  کنید.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => dispatch({type: 'CLOSE_OBJECTION_EDITOR'})}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => dispatch({type: 'SAVE_OBJECTION_EDITOR'})}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs font-bold transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {objectionEditorHadSavedText ? 'ثبت تغییرات' : 'ثبت'}
                </span>
              </button>
            </div>
          </header>

          <div className="flex-1 min-h-0 flex flex-col p-4 sm:p-6">
            <textarea
              dir="rtl"
              autoFocus
              value={objectionEditorDraft}
              onChange={(e) => setObjectionEditorDraft(e.target.value)}
              placeholder="متن کامل اعتراض یا لایحه دفاعی را اینجا تایپ یا پیست کنید..."
              className="flex-1 w-full min-h-0 rounded-2xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-4 sm:p-6 text-sm leading-8 text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] resize-none overflow-y-auto"
            />
          </div>

          <footer className="shrink-0 bg-[var(--p-surface-card)] border-t border-[var(--p-border)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--p-text-muted)] font-mono-num">
              {toPersianDigits(objectionEditorDraft.length)} نویسه
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => dispatch({type: 'CLOSE_OBJECTION_EDITOR'})}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => dispatch({type: 'SAVE_OBJECTION_EDITOR'})}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs font-bold transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {objectionEditorHadSavedText ? 'ثبت تغییرات' : 'ثبت'}
                </span>
              </button>
            </div>
          </footer>
        </div>
      )}

      <PrimaryBoardReferenceModal
        activeKey={activePrimaryBoardRef}
        onClose={() => setActivePrimaryBoardRef(null)}
      />
    </div>
  );
};
