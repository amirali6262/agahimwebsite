import {describe, expect, it} from 'vitest';
import {TaxCase} from '../../types/tax';
import {canOpenWorkflow, getWorkflowBadgeInfo} from '../caseChains';
import {
  deriveTaxCaseState,
  resolveCaseEngine,
  validateCaseEventInput,
  voidLastCaseEvent,
} from '../caseLifecycle';

function makeFinalSheetCase(
  events: NonNullable<TaxCase['events']> = [],
  overrides: Partial<TaxCase> = {},
): TaxCase {
  return {
    id: 'case_exec_1',
    businessId: 'biz_1',
    engine: 'events',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ قطعی',
    documentNumber: 'FS-300',
    issueDate: '1403/04/01',
    notificationDate: '1403/04/05',
    dueDate: '1403/05/05',
    amountRials: 100_000_000,
    taxDebtRials: 100_000_000,
    taxPenaltiesRials: 20_000_000,
    notes: '',
    createdAt: '2024-06-22T00:00:00.000Z',
    updatedAt: '2024-06-22T00:00:00.000Z',
    events,
    ...overrides,
  };
}

function makeStandaloneExecutiveCase(
  events: NonNullable<TaxCase['events']> = [],
): TaxCase {
  return {
    id: 'case_exec_standalone',
    businessId: 'biz_1',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ اجرایی',
    documentNumber: 'EX-900',
    issueDate: '1403/06/01',
    notificationDate: '1403/06/03',
    dueDate: '1403/06/03',
    amountRials: 80_000_000,
    taxDebtRials: 80_000_000,
    taxPenaltiesRials: 15_000_000,
    notes: '',
    createdAt: '2024-08-22T00:00:00.000Z',
    updatedAt: '2024-08-22T00:00:00.000Z',
    events,
  };
}

describe('Executive order & Article 216 objection workflow', () => {
  it('routes standalone برگ اجرایی directly into executive_order_active on the events engine', () => {
    const tc = makeStandaloneExecutiveCase();

    expect(resolveCaseEngine(tc)).toBe('events');
    expect(canOpenWorkflow(tc)).toBe(true);

    const state = deriveTaxCaseState(tc, '1403/06/10');
    expect(state.stageId).toBe('executive_order_active');
    expect(state.hasActiveExecutiveOrder).toBe(true);
    expect(state.hasActiveObjection216).toBe(false);
    expect(state.nextDeadline.kind).toBe('none');
    expect(state.nextDeadline.date).toBeNull();
    expect(state.allowedActions.map((a) => a.eventType)).toEqual([
      'objection_216_executive',
      'installment_agreement',
      'lift_seizure',
      'penalty_forgiveness_191',
      'case_closed',
    ]);

    const badge = getWorkflowBadgeInfo(tc);
    expect(badge.tone).toBe('amber');
  });

  it('transitions final_sheet_issued to executive_order_active when executive_order_issued is recorded', () => {
    const tc = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'executive_order_issued',
        eventDate: '1403/06/10',
        issueDate: '1403/06/08',
        documentNumber: 'EX-101',
        executionOrderNumber: 'EX-101',
        executionOrderDate: '1403/06/08',
        executionAmountRials: 110_000_000,
        createdAt: '2024-08-31T00:00:00.000Z',
      },
    ]);

    const state = deriveTaxCaseState(tc, '1403/06/12');
    expect(state.stageId).toBe('executive_order_active');
    expect(state.hasActiveExecutiveOrder).toBe(true);
    expect(state.executiveOrderNumber).toBe('EX-101');
    expect(state.executiveOrderDate).toBe('1403/06/08');
    expect(state.executiveAmountRials).toBe(110_000_000);
    expect(state.allowedActions.map((a) => a.eventType)).toEqual([
      'objection_216_executive',
      'installment_agreement',
      'lift_seizure',
      'penalty_forgiveness_191',
      'case_closed',
    ]);
  });

  it('deducts penalty_forgiveness_191 cumulatively from debt and penalties without changing stage', () => {
    const tc = makeStandaloneExecutiveCase([
      {
        id: 'e1',
        type: 'penalty_forgiveness_191',
        eventDate: '1403/06/15',
        forgivenPenaltyRials: 10_000_000,
        createdAt: '2024-09-05T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'penalty_forgiveness_191',
        eventDate: '1403/06/20',
        forgivenPenaltyRials: 12_000_000,
        createdAt: '2024-09-10T00:00:00.000Z',
      },
    ]);

    const state = deriveTaxCaseState(tc, '1403/06/25');
    expect(state.stageId).toBe('executive_order_active');
    expect(state.forgivenPenaltyTotalRials).toBe(22_000_000);
    expect(state.effectiveDebtRials).toBe(58_000_000);
    expect(state.effectiveFigures.taxPenaltiesRials).toBe(0);
  });

  it('records installment_agreement and lift_seizure without disrupting active or 216-pending stages', () => {
    const activeCase = makeStandaloneExecutiveCase([
      {
        id: 'e1',
        type: 'installment_agreement',
        eventDate: '1403/06/12',
        installmentAmountRials: 10_000_000,
        installmentCount: 8,
        installmentStartDate: '1403/07/01',
        createdAt: '2024-09-02T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'lift_seizure',
        eventDate: '1403/06/14',
        createdAt: '2024-09-04T00:00:00.000Z',
      },
    ]);

    const activeState = deriveTaxCaseState(activeCase, '1403/06/20');
    expect(activeState.stageId).toBe('executive_order_active');
    expect(activeState.hasInstallmentAgreement).toBe(true);
    expect(activeState.hasSeizureLifted).toBe(true);

    const pendingCase = makeStandaloneExecutiveCase([
      {
        id: 'e1',
        type: 'objection_216_executive',
        eventDate: '1403/06/15',
        documentNumber: 'OBJ-216-1',
        createdAt: '2024-09-05T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'lift_seizure',
        eventDate: '1403/06/18',
        createdAt: '2024-09-08T00:00:00.000Z',
      },
    ]);

    const pendingState = deriveTaxCaseState(pendingCase, '1403/06/20');
    expect(pendingState.stageId).toBe('executive_216_pending');
    expect(pendingState.hasActiveObjection216).toBe(true);
    expect(pendingState.hasSeizureLifted).toBe(true);
    expect(getWorkflowBadgeInfo(pendingCase).tone).toBe('rose');
  });

  it('handles Article 216 verdict confirm and cancel_adjust outcomes properly', () => {
    const confirmedCase = makeStandaloneExecutiveCase([
      {
        id: 'e1',
        type: 'objection_216_executive',
        eventDate: '1403/06/15',
        documentNumber: 'OBJ-216-10',
        createdAt: '2024-09-05T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'executive_verdict_216',
        eventDate: '1403/07/10',
        documentNumber: 'VRD-216-10',
        executiveObjectionOutcome: 'confirm',
        createdAt: '2024-10-01T00:00:00.000Z',
      },
    ]);

    const confirmedState = deriveTaxCaseState(confirmedCase, '1403/07/15');
    expect(confirmedState.stageId).toBe('executive_order_active');
    expect(confirmedState.hasActiveExecutiveOrder).toBe(true);
    expect(confirmedState.hasActiveObjection216).toBe(false);

    const canceledCase = makeStandaloneExecutiveCase([
      {
        id: 'e1',
        type: 'objection_216_executive',
        eventDate: '1403/06/15',
        documentNumber: 'OBJ-216-11',
        createdAt: '2024-09-05T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'executive_verdict_216',
        eventDate: '1403/07/12',
        documentNumber: 'VRD-216-11',
        executiveObjectionOutcome: 'cancel_adjust',
        finalAmountRials: 45_000_000,
        createdAt: '2024-10-03T00:00:00.000Z',
      },
    ]);

    const canceledState = deriveTaxCaseState(canceledCase, '1403/07/15');
    expect(canceledState.stageId).toBe('final_sheet_issued');
    expect(canceledState.hasActiveExecutiveOrder).toBe(false);
    expect(canceledState.hasActiveObjection216).toBe(false);
    expect(canceledState.effectiveDebtRials).toBe(45_000_000);
  });

  it('validates required document numbers, verdict outcomes, and positive amounts', () => {
    const finalCase = makeFinalSheetCase();
    const missingOrderDoc = validateCaseEventInput(
      finalCase,
      {
        type: 'executive_order_issued',
        eventDate: '1403/06/01',
        issueDate: '1403/06/01',
      },
      '1403/06/05',
    );
    expect(missingOrderDoc.valid).toBe(false);
    expect(missingOrderDoc.fieldErrors.documentNumber).toBeTruthy();

    const execCase = makeStandaloneExecutiveCase();
    const invalidInstallment = validateCaseEventInput(
      execCase,
      {
        type: 'installment_agreement',
        eventDate: '1403/06/10',
        installmentAmountRials: 0,
        installmentCount: -2,
        installmentStartDate: '1403/06/15',
      },
      '1403/06/10',
    );
    expect(invalidInstallment.valid).toBe(false);
    expect(invalidInstallment.fieldErrors.installmentAmountRials).toBeTruthy();
    expect(invalidInstallment.fieldErrors.installmentCount).toBeTruthy();

    const invalidForgiveness = validateCaseEventInput(
      execCase,
      {
        type: 'penalty_forgiveness_191',
        eventDate: '1403/06/10',
        forgivenPenaltyRials: 0,
      },
      '1403/06/10',
    );
    expect(invalidForgiveness.valid).toBe(false);
    expect(invalidForgiveness.fieldErrors.forgivenPenaltyRials).toBeTruthy();

    const missingObjectionDoc = validateCaseEventInput(
      execCase,
      {
        type: 'objection_216_executive',
        eventDate: '1403/06/10',
      },
      '1403/06/10',
    );
    expect(missingObjectionDoc.valid).toBe(false);
    expect(missingObjectionDoc.fieldErrors.documentNumber).toBeTruthy();

    const pendingCase = makeStandaloneExecutiveCase([
      {
        id: 'e1',
        type: 'objection_216_executive',
        eventDate: '1403/06/10',
        documentNumber: 'OBJ-216-99',
        createdAt: '2024-08-31T00:00:00.000Z',
      },
    ]);
    const missingVerdictFields = validateCaseEventInput(
      pendingCase,
      {
        type: 'executive_verdict_216',
        eventDate: '1403/06/20',
      },
      '1403/06/20',
    );
    expect(missingVerdictFields.valid).toBe(false);
    expect(missingVerdictFields.fieldErrors.executiveObjectionOutcome).toBeTruthy();
    expect(missingVerdictFields.fieldErrors.documentNumber).toBeTruthy();
  });

  it('reverts executive events cleanly when voiding the last event', () => {
    const withObjection = makeStandaloneExecutiveCase([
      {
        id: 'e1',
        type: 'objection_216_executive',
        eventDate: '1403/06/15',
        documentNumber: 'OBJ-216-5',
        createdAt: '2024-09-05T00:00:00.000Z',
      },
    ]);
    expect(deriveTaxCaseState(withObjection, '1403/06/20').stageId).toBe(
      'executive_216_pending',
    );

    const revertedObjection = voidLastCaseEvent(withObjection, 'ثبت اشتباه');
    const revertedState = deriveTaxCaseState(revertedObjection, '1403/06/20');
    expect(revertedState.stageId).toBe('executive_order_active');
    expect(revertedState.hasActiveObjection216).toBe(false);

    const withForgiveness = makeStandaloneExecutiveCase([
      {
        id: 'e1',
        type: 'penalty_forgiveness_191',
        eventDate: '1403/06/15',
        forgivenPenaltyRials: 15_000_000,
        createdAt: '2024-09-05T00:00:00.000Z',
      },
    ]);
    const revertedForgiveness = voidLastCaseEvent(withForgiveness, 'اصلاح مبلغ');
    const forgivenRevertedState = deriveTaxCaseState(
      revertedForgiveness,
      '1403/06/20',
    );
    expect(forgivenRevertedState.forgivenPenaltyTotalRials).toBe(0);
    expect(forgivenRevertedState.effectiveDebtRials).toBe(80_000_000);
    expect(forgivenRevertedState.effectiveFigures.taxPenaltiesRials).toBe(
      15_000_000,
    );
  });
});
