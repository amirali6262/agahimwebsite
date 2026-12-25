import React, {useCallback, useMemo, useReducer} from 'react';
import {
  AttachmentMeta,
  CaseClosingReason,
  CaseObjectorParty,
  DivanResidencyType,
  TaxCase,
  TaxCaseEvent,
  TaxCaseNumbersSnapshot,
} from '../../../types/tax';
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

/** فیلدهای فرم یک مرحله که هنگام جابه‌جایی بین مراحل از رویداد هدف بازسازی می‌شوند. */
export interface StepEventDraft {
  eventDate: string;
  notificationDate: string;
  issueDate: string;
  documentNumber: string;
  withholdingFinalInputs: WithholdingFinalInputs;
  performanceFinalInputs: PerformanceFinalFormState;
  article169FinalInputs: Article169FinalInputs;
  salaryFinalInputs: SalaryFinalInputs;
  newAssessmentNumber: string;
  newAssessmentIssueDate: string;
  newAssessmentNotificationDate: string;
  description: string;
  objectionText: string;
  outOfDeadlineNote: string;
  selectedFile: File | null;
  existingAttachment: AttachmentMeta | null;
  expertName: string;
  expertExecutionDate: string;
  expertResult: string;
  hearingDate: string;
  hearingTime: string;
  hearingLocation: string;
  taxAdministrationApproved: boolean;
  objector: CaseObjectorParty;
  residency: DivanResidencyType;
  closingReason: CaseClosingReason;
  closingReasonNote: string;
  executionAmountInput: string;
  installmentAmountInput: string;
  installmentCountInput: string;
  installmentStartDate: string;
  forgivenPenaltyInput: string;
  executiveAdjustedAmountInput: string;
  figuresInputs: FiguresInputMap;
}

/** جرائم برگ قطعی؛ فقط هنگام باز شدن مودال مقداردهی می‌شوند و با جابه‌جایی مرحله حفظ می‌شوند. */
export interface FinalSheetPenaltyDraft {
  finalSheetPenaltiesRials: string;
  fsArt190: string;
  fsArt192: string;
  fsArt193Bal: string;
  fsArt193Books: string;
  fsArt272: string;
}

export type StepFormState = StepEventDraft & FinalSheetPenaltyDraft;

export interface StepDraftContext {
  evt: TaxCaseEvent | null | undefined;
  baseFigures: TaxCaseNumbersSnapshot;
  taxCase: TaxCase;
  defaultDate: string;
  defaultFutureHearing: string;
  todayStr: string;
}

const numberToInput = (value: number | undefined): string =>
  value !== undefined ? String(value) : '';

export function buildStepEventDraft({
  evt,
  baseFigures,
  taxCase,
  defaultDate,
  defaultFutureHearing,
  todayStr,
}: StepDraftContext): StepEventDraft {
  const figures = evt?.figures ?? baseFigures;
  return {
    eventDate: evt?.eventDate ?? defaultDate,
    notificationDate: evt?.notificationDate ?? evt?.eventDate ?? defaultDate,
    issueDate: evt?.issueDate ?? evt?.eventDate ?? defaultDate,
    documentNumber: evt?.documentNumber ?? '',
    withholdingFinalInputs: buildWithholdingFinalInputs(
      evt?.finalSheetWithholdingBreakdown,
      figures,
    ),
    performanceFinalInputs: buildPerformanceFinalFormState(
      evt?.finalSheetPerformanceBreakdown,
      figures,
      taxCase,
    ),
    article169FinalInputs: buildArticle169FinalInputs(
      evt?.finalSheetArticle169Breakdown,
      taxCase,
    ),
    salaryFinalInputs: buildSalaryFinalInputs(
      evt?.finalSheetSalaryBreakdown,
      figures,
      taxCase,
    ),
    newAssessmentNumber: evt?.newAssessmentNumber ?? '',
    newAssessmentIssueDate:
      evt?.newAssessmentIssueDate ?? evt?.eventDate ?? defaultDate,
    newAssessmentNotificationDate:
      evt?.newAssessmentNotificationDate ??
      evt?.notificationDate ??
      evt?.eventDate ??
      defaultDate,
    description: evt?.description ?? '',
    objectionText: evt?.objectionText ?? '',
    outOfDeadlineNote: evt?.outOfDeadlineNote ?? '',
    selectedFile: null,
    existingAttachment: evt?.attachment ?? null,
    expertName: evt?.expertName ?? '',
    expertExecutionDate: evt?.expertExecutionDate ?? '',
    expertResult: evt?.expertResult ?? '',
    hearingDate: evt?.hearingDate ?? defaultFutureHearing,
    hearingTime: evt?.hearingTime ?? '10:00',
    hearingLocation: evt?.hearingLocation ?? '',
    taxAdministrationApproved: Boolean(evt?.taxAdministrationApproved),
    objector: evt?.objector ?? 'مودی',
    residency: evt?.residency ?? 'inside',
    closingReason: evt?.closingReason ?? 'قطعی شد',
    closingReasonNote: evt?.closingReasonNote ?? '',
    executionAmountInput: numberToInput(evt?.executionAmountRials),
    installmentAmountInput: numberToInput(evt?.installmentAmountRials),
    installmentCountInput: numberToInput(evt?.installmentCount),
    installmentStartDate: evt?.installmentStartDate ?? todayStr,
    forgivenPenaltyInput: numberToInput(evt?.forgivenPenaltyRials),
    executiveAdjustedAmountInput:
      evt?.type === 'executive_verdict_216'
        ? numberToInput(evt.finalAmountRials)
        : '',
    figuresInputs: snapshotToInputs(figures),
  };
}

export function buildFinalSheetPenaltyDraft(
  evt: TaxCaseEvent | null | undefined,
): FinalSheetPenaltyDraft {
  const breakdown = evt?.finalSheetPenaltyBreakdown;
  return {
    finalSheetPenaltiesRials: numberToInput(evt?.finalSheetPenaltiesRials),
    fsArt190: numberToInput(breakdown?.article190Rials),
    fsArt192: numberToInput(breakdown?.article192Rials),
    fsArt193Bal: numberToInput(breakdown?.article193BalanceSheetRials),
    fsArt193Books: numberToInput(breakdown?.article193BooksRials),
    fsArt272: numberToInput(breakdown?.article272AuditRials),
  };
}

export const buildInitialStepFormState = (
  ctx: StepDraftContext,
): StepFormState => ({
  ...buildStepEventDraft(ctx),
  ...buildFinalSheetPenaltyDraft(ctx.evt),
});

export type StepFormAction =
  | {
      [K in keyof StepFormState]: {
        type: 'set';
        field: K;
        update: React.SetStateAction<StepFormState[K]>;
      };
    }[keyof StepFormState]
  | {type: 'hydrate'; draft: StepEventDraft};

export function stepFormReducer(
  state: StepFormState,
  action: StepFormAction,
): StepFormState {
  switch (action.type) {
    case 'set': {
      const prev = state[action.field];
      const next =
        typeof action.update === 'function'
          ? (action.update as (p: typeof prev) => typeof prev)(prev)
          : action.update;
      if (Object.is(prev, next)) return state;
      return {...state, [action.field]: next};
    }
    case 'hydrate':
      return {...state, ...action.draft};
    default:
      return state;
  }
}

export const STEP_FORM_FIELDS = [
  'eventDate',
  'notificationDate',
  'issueDate',
  'documentNumber',
  'withholdingFinalInputs',
  'performanceFinalInputs',
  'article169FinalInputs',
  'salaryFinalInputs',
  'newAssessmentNumber',
  'newAssessmentIssueDate',
  'newAssessmentNotificationDate',
  'description',
  'objectionText',
  'outOfDeadlineNote',
  'selectedFile',
  'existingAttachment',
  'expertName',
  'expertExecutionDate',
  'expertResult',
  'hearingDate',
  'hearingTime',
  'hearingLocation',
  'taxAdministrationApproved',
  'objector',
  'residency',
  'closingReason',
  'closingReasonNote',
  'executionAmountInput',
  'installmentAmountInput',
  'installmentCountInput',
  'installmentStartDate',
  'forgivenPenaltyInput',
  'executiveAdjustedAmountInput',
  'figuresInputs',
  'finalSheetPenaltiesRials',
  'fsArt190',
  'fsArt192',
  'fsArt193Bal',
  'fsArt193Books',
  'fsArt272',
] as const satisfies readonly (keyof StepFormState)[];

export type StepFormSetters = {
  [K in keyof StepFormState as `set${Capitalize<K>}`]: React.Dispatch<
    React.SetStateAction<StepFormState[K]>
  >;
};

export function createStepFormSetters(
  dispatch: React.Dispatch<StepFormAction>,
): StepFormSetters {
  const setters: Record<string, unknown> = {};
  for (const field of STEP_FORM_FIELDS) {
    const name = `set${field.charAt(0).toUpperCase()}${field.slice(1)}`;
    setters[name] = (update: unknown) =>
      dispatch({type: 'set', field, update} as StepFormAction);
  }
  return setters as StepFormSetters;
}

export function useStepFormState(init: () => StepFormState) {
  const [state, dispatch] = useReducer(stepFormReducer, undefined, init);
  const setters = useMemo(() => createStepFormSetters(dispatch), []);
  const hydrate = useCallback(
    (draft: StepEventDraft) => dispatch({type: 'hydrate', draft}),
    [],
  );
  return {state, setters, hydrate};
}
