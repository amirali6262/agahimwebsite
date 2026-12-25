import {describe, expect, it} from 'vitest';
import {TaxCase, TaxCaseEvent} from '../../../../types/tax';
import {deriveTaxCaseState} from '../../../../utils/caseLifecycle';
import {
  buildInitialStepFormState,
  buildStepEventDraft,
  createStepFormSetters,
  STEP_FORM_FIELDS,
  StepFormAction,
  stepFormReducer,
  StepFormState,
} from '../stepFormState';

const taxCase: TaxCase = {
  id: 'case_step_form',
  businessId: 'biz_1',
  engine: 'events',
  fiscalYear: 1403,
  taxType: 'مالیات بر عملکرد',
  documentType: 'برگ تشخیص',
  documentNumber: 'AS-1',
  issueDate: '1403/01/10',
  notificationDate: '1403/01/15',
  dueDate: '1403/02/15',
  amountRials: 120_000_000,
  taxDebtRials: 120_000_000,
  notes: '',
  createdAt: '2024-04-04T00:00:00.000Z',
  updatedAt: '2024-04-04T00:00:00.000Z',
  events: [],
};

const baseFigures = deriveTaxCaseState(taxCase, '1403/03/01').effectiveFigures;

const ctx = (evt: TaxCaseEvent | null) => ({
  evt,
  baseFigures,
  taxCase,
  defaultDate: '1403/03/01',
  defaultFutureHearing: '1403/03/16',
  todayStr: '1403/03/02',
});

const objection: TaxCaseEvent = {
  id: 'e1',
  type: 'objection_238',
  eventDate: '1403/01/25',
  documentNumber: 'L-77',
  description: 'شرح',
  installmentCount: 6,
  finalSheetPenaltiesRials: 500,
  finalSheetPenaltyBreakdown: {article190Rials: 100},
  createdAt: '2024-04-14T00:00:00.000Z',
};

describe('stepFormState', () => {
  it('uses defaults for a new step', () => {
    const draft = buildStepEventDraft(ctx(null));
    expect(draft.eventDate).toBe('1403/03/01');
    expect(draft.notificationDate).toBe('1403/03/01');
    expect(draft.hearingDate).toBe('1403/03/16');
    expect(draft.hearingTime).toBe('10:00');
    expect(draft.installmentStartDate).toBe('1403/03/02');
    expect(draft.objector).toBe('مودی');
    expect(draft.closingReason).toBe('قطعی شد');
    expect(draft.selectedFile).toBeNull();
    expect(draft.installmentCountInput).toBe('');
  });

  it('hydrates from an existing event and falls back to its event date', () => {
    const draft = buildStepEventDraft(ctx(objection));
    expect(draft.eventDate).toBe('1403/01/25');
    expect(draft.notificationDate).toBe('1403/01/25');
    expect(draft.newAssessmentIssueDate).toBe('1403/01/25');
    expect(draft.documentNumber).toBe('L-77');
    expect(draft.description).toBe('شرح');
    expect(draft.installmentCountInput).toBe('6');
    expect(draft.executiveAdjustedAmountInput).toBe('');
  });

  it('covers every state field with a setter', () => {
    const initial = buildInitialStepFormState(ctx(objection));
    expect([...STEP_FORM_FIELDS].sort()).toEqual(Object.keys(initial).sort());
    expect(initial.finalSheetPenaltiesRials).toBe('500');
    expect(initial.fsArt190).toBe('100');
    expect(initial.fsArt192).toBe('');
  });

  it('applies value and functional updates through generated setters', () => {
    let state: StepFormState = buildInitialStepFormState(ctx(null));
    const dispatch = (action: StepFormAction) => {
      state = stepFormReducer(state, action);
    };
    const setters = createStepFormSetters(dispatch);
    setters.setDocumentNumber('N-1');
    setters.setInstallmentCountInput((prev) => `${prev}3`);
    setters.setTaxAdministrationApproved(true);
    expect(state.documentNumber).toBe('N-1');
    expect(state.installmentCountInput).toBe('3');
    expect(state.taxAdministrationApproved).toBe(true);
  });

  it('returns the same state when a value does not change', () => {
    const state = buildInitialStepFormState(ctx(null));
    const next = stepFormReducer(state, {
      type: 'set',
      field: 'documentNumber',
      update: state.documentNumber,
    });
    expect(next).toBe(state);
  });

  it('hydrate replaces step fields but keeps final-sheet penalty inputs', () => {
    const state = buildInitialStepFormState(ctx(objection));
    const next = stepFormReducer(
      {...state, documentNumber: 'edited', fsArt192: '9'},
      {type: 'hydrate', draft: buildStepEventDraft(ctx(null))},
    );
    expect(next.documentNumber).toBe('');
    expect(next.eventDate).toBe('1403/03/01');
    expect(next.finalSheetPenaltiesRials).toBe('500');
    expect(next.fsArt192).toBe('9');
  });
});
