import {describe, expect, it} from 'vitest';
import {
  createInitialEventsWorkflowState,
  eventsWorkflowReducer,
  resolveSelectedOptionForStep,
} from '../../components/portal/events-workflow/eventsWorkflowReducer';
import {TaxCase, TaxCaseEvent} from '../../types/tax';
import {deriveTaxCaseState} from '../caseLifecycle';

function makeCase(overrides: Partial<TaxCase> = {}): TaxCase {
  return {
    id: 'case_wf_1',
    businessId: 'biz_1',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ تشخیص',
    documentNumber: '9001',
    issueDate: '1403/04/01',
    notificationDate: '1403/04/05',
    dueDate: '1403/05/05',
    amountRials: 200_000_000,
    taxableIncomeRials: 800_000_000,
    assessedTaxRials: 180_000_000,
    taxPenaltiesRials: 20_000_000,
    taxDebtRials: 200_000_000,
    notes: '',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeEvent(overrides: Partial<TaxCaseEvent> = {}): TaxCaseEvent {
  return {
    id: 'evt_1',
    type: 'objection_238',
    eventDate: '1403/04/20',
    notificationDate: '1403/04/20',
    documentNumber: 'OBJ-77',
    description: 'ثبت اعتراض اولیه',
    objectionText: 'متن لایحه اعتراض',
    createdAt: '2025-01-02T00:00:00.000Z',
    ...overrides,
  };
}

describe('eventsWorkflowReducer', () => {
  const todayStr = '1403/05/01';
  const defaultFutureHearing = '1403/05/16';

  describe('createInitialEventsWorkflowState', () => {
    it('initializes in tip creation mode with defaults', () => {
      const taxCase = makeCase();
      const derived = deriveTaxCaseState(taxCase, todayStr);
      const state = createInitialEventsWorkflowState({
        taxCase,
        editingEvent: null,
        derived,
        initialSelectedOptionId: 'opt_default',
        initialStepCursor: 0,
        targetAfterEvent: null,
        priorInviteEvent: null,
        todayStr,
        defaultFutureHearing,
      });
      expect(state.stepCursor).toBe(0);
      expect(state.activeInsertBeforeId).toBeUndefined();
      expect(state.eventDate).toBe(todayStr);
      expect(state.hearingDate).toBe(defaultFutureHearing);
      expect(state.selectedOptionId).toBe('opt_default');
      expect(state.isObjectionEditorOpen).toBe(false);
    });

    it('hydrates existing event values in past-event edit mode', () => {
      const evt = makeEvent({
        executionAmountRials: 50_000_000,
        installmentCount: 6,
      });
      const taxCase = makeCase({events: [evt]});
      const derived = deriveTaxCaseState(makeCase(), todayStr);
      const state = createInitialEventsWorkflowState({
        taxCase,
        editingEvent: evt,
        derived,
        initialSelectedOptionId: 'opt_edit',
        initialStepCursor: 0,
        targetAfterEvent: null,
        priorInviteEvent: null,
        todayStr,
        defaultFutureHearing,
      });
      expect(state.documentNumber).toBe('OBJ-77');
      expect(state.objectionText).toBe('متن لایحه اعتراض');
      expect(state.executionAmountInput).toBe('50000000');
      expect(state.installmentCountInput).toBe('6');
    });

    it('uses targetAfterEvent and priorInviteEvent defaults in insert-before mode', () => {
      const invite = makeEvent({
        id: 'evt_invite',
        type: 'board_invite',
        eventDate: '1403/04/25',
        hearingTime: '09:30',
        hearingLocation: 'شعبه ۵',
      });
      const verdict = makeEvent({
        id: 'evt_verdict',
        type: 'board_verdict',
        eventDate: '1403/04/30',
      });
      const taxCase = makeCase({events: [invite, verdict]});
      const derived = deriveTaxCaseState(taxCase, todayStr);
      const state = createInitialEventsWorkflowState({
        taxCase,
        editingEvent: null,
        derived,
        initialSelectedOptionId: 'opt_insert',
        initialStepCursor: 1,
        insertBeforeEventId: 'evt_verdict',
        targetAfterEvent: verdict,
        priorInviteEvent: invite,
        todayStr,
        defaultFutureHearing,
      });
      expect(state.activeInsertBeforeId).toBe('evt_verdict');
      expect(state.eventDate).toBe('1403/04/30');
      expect(state.reinviteHearingTime).toBe('09:30');
      expect(state.reinviteHearingLocation).toBe('شعبه ۵');
    });
  });

  describe('SET_FIELD, PATCH_STATE, and RESET_FEEDBACK', () => {
    it('supports direct and functional updates and preserves identity on no-op', () => {
      const taxCase = makeCase();
      const derived = deriveTaxCaseState(taxCase, todayStr);
      const state = createInitialEventsWorkflowState({
        taxCase,
        editingEvent: null,
        derived,
        initialSelectedOptionId: 'opt_1',
        initialStepCursor: 0,
        targetAfterEvent: null,
        priorInviteEvent: null,
        todayStr,
        defaultFutureHearing,
      });
      expect(
        eventsWorkflowReducer(state, {
          type: 'SET_FIELD',
          field: 'documentNumber',
          value: '',
        }),
      ).toBe(state);

      const updated = eventsWorkflowReducer(state, {
        type: 'SET_FIELD',
        field: 'pendingBranchVoidCount',
        value: (prev) => prev + 2,
      });
      expect(updated.pendingBranchVoidCount).toBe(2);

      const withFeedback = eventsWorkflowReducer(updated, {
        type: 'PATCH_STATE',
        patch: {
          submitError: 'خطا',
          saveSuccessMsg: 'ذخیره شد',
          confirmDeleteStep: true,
          showErrors: true,
        },
      });
      const reset = eventsWorkflowReducer(withFeedback, {
        type: 'RESET_FEEDBACK',
      });
      expect(reset.submitError).toBe('');
      expect(reset.saveSuccessMsg).toBe('');
      expect(reset.pendingBranchVoidCount).toBe(0);
      expect(reset.confirmDeleteStep).toBe(false);
      expect(reset.showErrors).toBe(false);
    });
  });

  describe('HYDRATE_STEP', () => {
    it('atomically loads target event, updates cursor, clears insertBefore and stale feedback', () => {
      const evt = makeEvent({
        id: 'evt_past',
        documentNumber: 'DOC-99',
        description: 'توضیح ذخیره‌شده',
        eventDate: '1403/04/18',
      });
      const taxCase = makeCase({events: [evt]});
      const derived = deriveTaxCaseState(makeCase(), todayStr);
      const dirty = eventsWorkflowReducer(
        createInitialEventsWorkflowState({
          taxCase,
          editingEvent: null,
          derived,
          initialSelectedOptionId: 'old_opt',
          initialStepCursor: 1,
          insertBeforeEventId: 'evt_past',
          targetAfterEvent: evt,
          priorInviteEvent: null,
          todayStr,
          defaultFutureHearing,
        }),
        {
          type: 'PATCH_STATE',
          patch: {
            submitError: 'stale error',
            saveSuccessMsg: 'stale ok',
            showErrors: true,
            pendingBranchVoidCount: 3,
          },
        },
      );

      const hydrated = eventsWorkflowReducer(dirty, {
        type: 'HYDRATE_STEP',
        taxCase,
        targetEvt: evt,
        targetDerived: derived,
        todayStr,
        defaultFutureHearing,
        nextStepCursor: 0,
        activeInsertBeforeId: undefined,
      });
      expect(hydrated.stepCursor).toBe(0);
      expect(hydrated.activeInsertBeforeId).toBeUndefined();
      expect(hydrated.documentNumber).toBe('DOC-99');
      expect(hydrated.description).toBe('توضیح ذخیره‌شده');
      expect(hydrated.eventDate).toBe('1403/04/18');
      expect(hydrated.submitError).toBe('');
      expect(hydrated.saveSuccessMsg).toBe('');
      expect(hydrated.showErrors).toBe(false);
      expect(hydrated.pendingBranchVoidCount).toBe(0);
      expect(hydrated.selectedOptionId).toBe(
        resolveSelectedOptionForStep(taxCase, evt, derived),
      );
    });
  });

  describe('objection editor overlay actions', () => {
    it('opens, cancels without overwriting saved text, and saves draft on confirm', () => {
      const taxCase = makeCase();
      const derived = deriveTaxCaseState(taxCase, todayStr);
      const initial = createInitialEventsWorkflowState({
        taxCase,
        editingEvent: makeEvent({objectionText: 'متن اصلی'}),
        derived,
        initialSelectedOptionId: 'opt_1',
        initialStepCursor: 0,
        targetAfterEvent: null,
        priorInviteEvent: null,
        todayStr,
        defaultFutureHearing,
      });

      const opened = eventsWorkflowReducer(initial, {
        type: 'OPEN_OBJECTION_EDITOR',
        draft: 'ویرایش موقت',
        hadSavedText: true,
      });
      expect(opened.isObjectionEditorOpen).toBe(true);
      expect(opened.objectionEditorDraft).toBe('ویرایش موقت');

      const cancelled = eventsWorkflowReducer(opened, {
        type: 'CLOSE_OBJECTION_EDITOR',
      });
      expect(cancelled.isObjectionEditorOpen).toBe(false);
      expect(cancelled.objectionText).toBe('متن اصلی');

      const reopened = eventsWorkflowReducer(cancelled, {
        type: 'OPEN_OBJECTION_EDITOR',
        draft: 'متن نهایی اعتراض',
        hadSavedText: true,
      });
      const saved = eventsWorkflowReducer(reopened, {
        type: 'SAVE_OBJECTION_EDITOR',
      });
      expect(saved.isObjectionEditorOpen).toBe(false);
      expect(saved.objectionText).toBe('متن نهایی اعتراض');
    });
  });
});
