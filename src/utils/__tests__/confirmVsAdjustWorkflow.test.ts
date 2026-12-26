import {describe, expect, it} from 'vitest';
import {TaxCase} from '../../types/tax';
import {deriveTaxCaseState} from '../caseLifecycle';

function makeAssessmentCase(events: NonNullable<TaxCase['events']> = []): TaxCase {
  return {
    id: 'case_confirm_adjust_1',
    businessId: 'biz_1',
    engine: 'events',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ تشخیص',
    documentNumber: 'AS-500',
    issueDate: '1403/01/10',
    notificationDate: '1403/01/15',
    dueDate: '1403/02/15',
    amountRials: 120_000_000,
    taxDebtRials: 120_000_000,
    notes: '',
    createdAt: '2024-04-04T00:00:00.000Z',
    updatedAt: '2024-04-04T00:00:00.000Z',
    events,
  };
}

function makeFinalSheetCase(events: NonNullable<TaxCase['events']> = []): TaxCase {
  return {
    id: 'case_confirm_adjust_fs',
    businessId: 'biz_1',
    engine: 'events',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ قطعی',
    documentNumber: 'FS-500',
    issueDate: '1403/04/01',
    notificationDate: '1403/04/05',
    dueDate: '1403/05/05',
    amountRials: 100_000_000,
    taxDebtRials: 100_000_000,
    notes: '',
    createdAt: '2024-06-25T00:00:00.000Z',
    updatedAt: '2024-06-25T00:00:00.000Z',
    events,
  };
}

describe('Confirm vs Adjust final/amended sheet rules', () => {
  it('routes Art 238 agreement and primary board adjust to awaiting_amended_assessment', () => {
    const art238Agree = makeAssessmentCase([
      {
        id: 'e1',
        type: 'objection_238',
        eventDate: '1403/01/25',
        createdAt: '2024-04-14T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'art238_result',
        eventDate: '1403/02/10',
        art238Outcome: 'agreement',
        createdAt: '2024-04-30T00:00:00.000Z',
      },
    ]);
    expect(deriveTaxCaseState(art238Agree, '1403/02/15').stageId).toBe(
      'awaiting_amended_assessment',
    );

    const primaryAdjust = makeAssessmentCase([
      {
        id: 'e1',
        type: 'objection_238',
        eventDate: '1403/01/25',
        createdAt: '2024-04-14T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'art238_result',
        eventDate: '1403/02/10',
        art238Outcome: 'disagreement',
        createdAt: '2024-04-30T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'board_invite',
        boardLevel: 'primary',
        eventDate: '1403/02/20',
        notificationDate: '1403/02/20',
        hearingDate: '1403/03/05',
        createdAt: '2024-05-10T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'board_verdict',
        boardLevel: 'primary',
        eventDate: '1403/03/10',
        notificationDate: '1403/03/12',
        verdictOutcome: 'adjust',
        createdAt: '2024-05-30T00:00:00.000Z',
      },
    ]);
    expect(deriveTaxCaseState(primaryAdjust, '1403/03/15').stageId).toBe(
      'awaiting_amended_assessment',
    );
  });

  it('skips awaiting_final_sheet on appeal board confirm_as_is and requires amended final sheet on adjust', () => {
    const baseAppealEvents: NonNullable<TaxCase['events']> = [
      {
        id: 'e1',
        type: 'objection_238',
        eventDate: '1403/01/25',
        createdAt: '2024-04-14T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'art238_result',
        eventDate: '1403/02/10',
        art238Outcome: 'disagreement',
        createdAt: '2024-04-30T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'board_invite',
        boardLevel: 'primary',
        eventDate: '1403/02/20',
        notificationDate: '1403/02/20',
        hearingDate: '1403/03/05',
        createdAt: '2024-05-10T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'board_verdict',
        boardLevel: 'primary',
        eventDate: '1403/03/10',
        notificationDate: '1403/03/12',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-05-30T00:00:00.000Z',
      },
      {
        id: 'e5',
        type: 'board_primary_post_verdict',
        eventDate: '1403/03/20',
        primaryPostVerdictChoice: 'objection',
        createdAt: '2024-06-09T00:00:00.000Z',
      },
      {
        id: 'e6',
        type: 'board_invite',
        boardLevel: 'appeal',
        eventDate: '1403/04/01',
        notificationDate: '1403/04/01',
        hearingDate: '1403/04/20',
        createdAt: '2024-06-21T00:00:00.000Z',
      },
    ];

    const appealConfirm = makeAssessmentCase([
      ...baseAppealEvents,
      {
        id: 'e7',
        type: 'board_verdict',
        boardLevel: 'appeal',
        eventDate: '1403/04/25',
        notificationDate: '1403/04/26',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-07-15T00:00:00.000Z',
      },
    ]);
    const confirmState = deriveTaxCaseState(appealConfirm, '1403/04/28');
    expect(confirmState.stageId).toBe('awaiting_final_sheet');
    expect(confirmState.isAwaitingAmendedFinalSheet).toBe(false);

    const appealAdjust = makeAssessmentCase([
      ...baseAppealEvents,
      {
        id: 'e7',
        type: 'board_verdict',
        boardLevel: 'appeal',
        eventDate: '1403/04/25',
        notificationDate: '1403/04/26',
        verdictOutcome: 'adjust',
        createdAt: '2024-07-15T00:00:00.000Z',
      },
    ]);
    const adjustState = deriveTaxCaseState(appealAdjust, '1403/04/28');
    expect(adjustState.stageId).toBe('awaiting_final_sheet');
    expect(adjustState.isAwaitingAmendedFinalSheet).toBe(false);
  });

  it('skips awaiting_final_sheet on parallel board confirm_as_is after Divan remand', () => {
    const parallelConfirm = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'divan_complaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-100',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'divan_verdict',
        eventDate: '1403/06/01',
        notificationDate: '1403/06/02',
        divanOutcome: 'remand',
        createdAt: '2024-08-22T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'board_invite',
        boardLevel: 'parallel',
        eventDate: '1403/06/15',
        notificationDate: '1403/06/15',
        hearingDate: '1403/07/01',
        createdAt: '2024-09-05T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'board_verdict',
        boardLevel: 'parallel',
        eventDate: '1403/07/05',
        notificationDate: '1403/07/06',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-09-26T00:00:00.000Z',
      },
    ]);
    const awaitingState = deriveTaxCaseState(parallelConfirm, '1403/07/10');
    expect(awaitingState.stageId).toBe('awaiting_final_sheet');
    expect(awaitingState.isAwaitingAmendedFinalSheet).toBe(true);

    const parallelConfirmWithFinal = makeFinalSheetCase([
      ...(parallelConfirm.events ?? []),
      {
        id: 'e5',
        type: 'final_sheet_issued',
        eventDate: '1403/07/12',
        issueDate: '1403/07/12',
        notificationDate: '1403/07/12',
        documentNumber: 'FS-PAR-1',
        createdAt: '2024-10-03T00:00:00.000Z',
      },
    ]);
    const state = deriveTaxCaseState(parallelConfirmWithFinal, '1403/07/15');
    expect(state.stageId).toBe('final_sheet_issued');
    expect(state.canReappealToDivanAfterParallel).toBe(true);
    expect(state.hasDivanFinalComplaintVisited).toBe(true);
    expect(state.nextDeadline.date).toBe('1403/10/06');
    expect(state.allowedActions.map((a) => a.eventType)).toEqual([
      'divan_recomplaint',
      'art251_objection',
      'case_closed',
    ]);
  });

  it('requires amended final sheet on Divan final verdict adjust and returns to final_sheet_issued once issued', () => {
    const divanAdjustEvents: NonNullable<TaxCase['events']> = [
      {
        id: 'e1',
        type: 'divan_complaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-200',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'divan_verdict',
        eventDate: '1403/05/10',
        notificationDate: '1403/05/12',
        divanOutcome: 'remand',
        createdAt: '2024-07-31T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'board_invite',
        boardLevel: 'parallel',
        eventDate: '1403/05/20',
        notificationDate: '1403/05/20',
        hearingDate: '1403/06/05',
        createdAt: '2024-08-10T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'board_verdict',
        boardLevel: 'parallel',
        eventDate: '1403/06/10',
        notificationDate: '1403/06/12',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-08-31T00:00:00.000Z',
      },
      {
        id: 'e5',
        type: 'divan_recomplaint',
        eventDate: '1403/06/25',
        directVerdictRequested: true,
        createdAt: '2024-09-15T00:00:00.000Z',
      },
      {
        id: 'e6',
        type: 'divan_direct_decision',
        eventDate: '1403/07/05',
        directVerdictAccepted: true,
        createdAt: '2024-09-25T00:00:00.000Z',
      },
      {
        id: 'e7',
        type: 'divan_official_expert',
        eventDate: '1403/07/15',
        expertName: 'کارشناس رسمی',
        createdAt: '2024-10-05T00:00:00.000Z',
      },
      {
        id: 'e8',
        type: 'divan_final_verdict',
        eventDate: '1403/08/10',
        notificationDate: '1403/08/12',
        verdictOutcome: 'adjust',
        createdAt: '2024-10-31T00:00:00.000Z',
      },
    ];

    const waitingAmended = makeFinalSheetCase(divanAdjustEvents);
    const waitingState = deriveTaxCaseState(waitingAmended, '1403/08/15');
    expect(waitingState.stageId).toBe('awaiting_final_sheet');
    expect(waitingState.isAwaitingAmendedFinalSheet).toBe(true);

    const afterAmended = makeFinalSheetCase([
      ...divanAdjustEvents,
      {
        id: 'e9',
        type: 'final_sheet_issued',
        eventDate: '1403/09/01',
        issueDate: '1403/09/01',
        notificationDate: '1403/09/02',
        documentNumber: 'FS-AMENDED-1',
        createdAt: '2024-11-21T00:00:00.000Z',
      },
    ]);
    const finalState = deriveTaxCaseState(afterAmended, '1403/09/05');
    expect(finalState.stageId).toBe('final_sheet_issued');
    expect(finalState.isAwaitingAmendedFinalSheet).toBe(false);
    expect(finalState.hasDivanVisitedOnCurrentSheet).toBe(true);
  });

  it('exposes both Divan final and Article 63 options on final_sheet_issued and handles direct reject vs adjust', () => {
    const fsState = deriveTaxCaseState(makeFinalSheetCase(), '1403/04/10');
    const actionTypes = fsState.allowedActions.map((a) => a.eventType);
    expect(actionTypes).toContain('divan_complaint');
    expect(actionTypes).toContain('divan_recomplaint');

    const art63Case = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'divan_recomplaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-63',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
    ]);
    const art63Pending = deriveTaxCaseState(art63Case, '1403/04/25');
    expect(art63Pending.stageId).toBe('divan_recomplaint_pending');
    expect(art63Pending.allowedActions.map((a) => a.eventType)).toContain(
      'divan_final_verdict',
    );

    const art63Reject = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'divan_recomplaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-63',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'divan_direct_decision',
        eventDate: '1403/05/10',
        directVerdictAccepted: false,
        createdAt: '2024-07-31T00:00:00.000Z',
      },
    ]);
    expect(deriveTaxCaseState(art63Reject, '1403/05/15').stageId).toBe('closed');

    const art63Adjust = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'divan_recomplaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-63',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'divan_final_verdict',
        eventDate: '1403/05/10',
        verdictOutcome: 'adjust',
        createdAt: '2024-07-31T00:00:00.000Z',
      },
    ]);
    const adjustState = deriveTaxCaseState(art63Adjust, '1403/05/15');
    expect(adjustState.stageId).toBe('awaiting_final_sheet');
    expect(adjustState.isAwaitingAmendedFinalSheet).toBe(true);
  });

  it('hides art251_objection on board_parallel_divan_confirmed when Art 251 was already visited and handles adjust amended sheet', () => {
    const withArt251Visited = makeFinalSheetCase([
      {
        id: 'e0',
        type: 'art251_objection',
        eventDate: '1403/04/10',
        createdAt: '2024-06-30T00:00:00.000Z',
      },
      {
        id: 'e1',
        type: 'divan_complaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-300',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'divan_verdict',
        eventDate: '1403/06/01',
        notificationDate: '1403/06/02',
        divanOutcome: 'remand',
        createdAt: '2024-08-22T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'board_invite',
        boardLevel: 'parallel',
        eventDate: '1403/06/15',
        notificationDate: '1403/06/15',
        hearingDate: '1403/07/01',
        createdAt: '2024-09-05T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'board_verdict',
        boardLevel: 'parallel',
        eventDate: '1403/07/05',
        notificationDate: '1403/07/06',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-09-26T00:00:00.000Z',
      },
    ]);
    const awaitingAmendedState = deriveTaxCaseState(withArt251Visited, '1403/07/10');
    expect(awaitingAmendedState.stageId).toBe('awaiting_final_sheet');
    expect(awaitingAmendedState.isAwaitingAmendedFinalSheet).toBe(true);

    const confirmedWithFinal = makeFinalSheetCase([
      ...(withArt251Visited.events ?? []),
      {
        id: 'e5',
        type: 'final_sheet_issued',
        eventDate: '1403/07/12',
        issueDate: '1403/07/12',
        notificationDate: '1403/07/12',
        documentNumber: 'FS-PAR-2',
        createdAt: '2024-10-03T00:00:00.000Z',
      },
    ]);
    const confirmedState = deriveTaxCaseState(confirmedWithFinal, '1403/07/15');
    expect(confirmedState.stageId).toBe('final_sheet_issued');
    const confirmedActions = confirmedState.allowedActions.map((a) => a.eventType);
    expect(confirmedActions).not.toContain('art251_objection');
    expect(confirmedActions).not.toContain('divan_complaint');
    expect(confirmedActions).toContain('divan_recomplaint');
    expect(confirmedActions).toContain('art251_verdict');
    expect(confirmedActions).toContain('case_closed');

    const parallelAdjustAfterDivan = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'divan_complaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-301',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'divan_verdict',
        eventDate: '1403/06/01',
        notificationDate: '1403/06/02',
        divanOutcome: 'remand',
        createdAt: '2024-08-22T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'board_invite',
        boardLevel: 'parallel',
        eventDate: '1403/06/15',
        notificationDate: '1403/06/15',
        hearingDate: '1403/07/01',
        createdAt: '2024-09-05T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'board_verdict',
        boardLevel: 'parallel',
        eventDate: '1403/07/05',
        notificationDate: '1403/07/06',
        verdictOutcome: 'adjust',
        createdAt: '2024-09-26T00:00:00.000Z',
      },
      {
        id: 'e5',
        type: 'final_sheet_issued',
        eventDate: '1403/07/20',
        issueDate: '1403/07/20',
        notificationDate: '1403/07/22',
        documentNumber: 'FS-PAR-ADJ',
        createdAt: '2024-10-11T00:00:00.000Z',
      },
    ]);
    const adjFinalState = deriveTaxCaseState(parallelAdjustAfterDivan, '1403/07/25');
    expect(adjFinalState.stageId).toBe('final_sheet_issued');
    expect(adjFinalState.nextDeadline.date).toBe('1403/10/06');
    expect(adjFinalState.allowedActions.map((a) => a.eventType)).toEqual([
      'divan_recomplaint',
      'art251_objection',
      'case_closed',
    ]);
  });

  it('keeps Article 63 active after Divan first appeal rejection while locking Divan first appeal, and stops offering Article 63 once filed', () => {
    const divanRejectedClosed = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'divan_complaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-400-C',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'divan_verdict',
        eventDate: '1403/05/15',
        notificationDate: '1403/05/16',
        divanOutcome: 'reject',
        createdAt: '2024-08-05T00:00:00.000Z',
      },
    ]);
    const closedAfterReject = deriveTaxCaseState(divanRejectedClosed, '1403/05/20');
    expect(closedAfterReject.stageId).toBe('closed');
    expect(closedAfterReject.hasDivanFinalComplaintRejected).toBe(true);
    expect(closedAfterReject.hasDivanRecomplaintVisited).toBe(false);
    expect(closedAfterReject.allowedActions.map((a) => a.eventType)).toEqual([
      'divan_recomplaint',
      'art251_objection',
    ]);

    const reopenedByArt63 = makeFinalSheetCase([
      ...divanRejectedClosed.events!,
      {
        id: 'e3',
        type: 'divan_recomplaint',
        eventDate: '1403/05/25',
        documentNumber: 'DV-63-OPEN',
        createdAt: '2024-08-15T00:00:00.000Z',
      },
    ]);
    const art63OpenState = deriveTaxCaseState(reopenedByArt63, '1403/05/26');
    expect(art63OpenState.stageId).toBe('divan_recomplaint_pending');
    expect(art63OpenState.closingReason).toBeUndefined();
    expect(art63OpenState.hasDivanRecomplaintVisited).toBe(true);

    const art63ThenRejected = makeFinalSheetCase([
      ...reopenedByArt63.events!,
      {
        id: 'e4',
        type: 'divan_direct_decision',
        eventDate: '1403/06/10',
        directVerdictAccepted: false,
        createdAt: '2024-08-31T00:00:00.000Z',
      },
    ]);
    const closedAfterArt63Reject = deriveTaxCaseState(
      art63ThenRejected,
      '1403/06/12',
    );
    expect(closedAfterArt63Reject.stageId).toBe('closed');
    expect(
      closedAfterArt63Reject.allowedActions.map((a) => a.eventType),
    ).toEqual(['art251_objection']);

    const divanRejectedWithArt251 = makeFinalSheetCase([
      {
        id: 'e0',
        type: 'art251_objection',
        eventDate: '1403/04/10',
        createdAt: '2024-06-30T00:00:00.000Z',
      },
      {
        id: 'e1',
        type: 'divan_complaint',
        eventDate: '1403/04/20',
        documentNumber: 'DV-400',
        createdAt: '2024-07-10T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'divan_verdict',
        eventDate: '1403/05/15',
        notificationDate: '1403/05/16',
        divanOutcome: 'reject',
        createdAt: '2024-08-05T00:00:00.000Z',
      },
    ]);
    const art251State = deriveTaxCaseState(divanRejectedWithArt251, '1403/05/20');
    expect(art251State.stageId).toBe('art251_pending');
    expect(art251State.hasDivanFinalComplaintVisited).toBe(true);
    expect(art251State.hasDivanFinalComplaintRejected).toBe(true);
    expect(art251State.allowedActions.map((a) => a.eventType)).toEqual([
      'art251_verdict',
      'divan_recomplaint',
    ]);

    const afterArt251AdjustSheet = makeFinalSheetCase([
      ...divanRejectedWithArt251.events!,
      {
        id: 'e3',
        type: 'art251_verdict',
        eventDate: '1403/06/10',
        verdictOutcome: 'adjust',
        createdAt: '2024-08-31T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'final_sheet_issued',
        eventDate: '1403/07/01',
        issueDate: '1403/07/01',
        notificationDate: '1403/07/02',
        documentNumber: 'FS-AFTER-251',
        createdAt: '2024-09-22T00:00:00.000Z',
      },
    ]);
    const afterRejectFinalActions = deriveTaxCaseState(
      afterArt251AdjustSheet,
      '1403/07/05',
    ).allowedActions.map((a) => a.eventType);
    expect(afterRejectFinalActions).not.toContain('divan_complaint');
    expect(afterRejectFinalActions).toContain('divan_recomplaint');

    const supremeParallelConfirm = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'supreme_complaint',
        eventDate: '1403/04/10',
        documentNumber: 'SC-100',
        createdAt: '2024-06-30T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'supreme_verdict',
        eventDate: '1403/05/01',
        notificationDate: '1403/05/02',
        supremeOutcome: 'remand',
        createdAt: '2024-07-22T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'board_invite',
        boardLevel: 'parallel',
        eventDate: '1403/05/15',
        notificationDate: '1403/05/15',
        hearingDate: '1403/06/01',
        createdAt: '2024-08-05T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'board_verdict',
        boardLevel: 'parallel',
        eventDate: '1403/06/05',
        notificationDate: '1403/06/06',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-08-26T00:00:00.000Z',
      },
    ]);
    const awaitingSupremeParallel = deriveTaxCaseState(
      supremeParallelConfirm,
      '1403/06/10',
    );
    expect(awaitingSupremeParallel.stageId).toBe('awaiting_final_sheet');
    expect(awaitingSupremeParallel.isAwaitingAmendedFinalSheet).toBe(true);

    const supremeParallelState = deriveTaxCaseState(
      makeFinalSheetCase([
        ...(supremeParallelConfirm.events ?? []),
        {
          id: 'e5',
          type: 'final_sheet_issued',
          eventDate: '1403/06/12',
          issueDate: '1403/06/12',
          notificationDate: '1403/06/12',
          documentNumber: 'FS-SUP-PAR',
          createdAt: '2024-09-02T00:00:00.000Z',
        },
      ]),
      '1403/06/15',
    );
    expect(supremeParallelState.stageId).toBe('final_sheet_issued');
    expect(supremeParallelState.allowedActions.map((a) => a.eventType)).toEqual([
      'divan_complaint',
      'art251_objection',
      'case_closed',
    ]);
  });

  it('hides both Divan options after appeal board until Supreme Council resolves, unlocks first Divan appeal on affirm/parallel, and keeps Art 251 pending independent', () => {
    const appealBase: NonNullable<TaxCase['events']> = [
      {
        id: 'e1',
        type: 'objection_238',
        eventDate: '1403/02/15',
        createdAt: '2024-05-04T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'art238_result',
        eventDate: '1403/02/25',
        art238Outcome: 'disagreement',
        createdAt: '2024-05-14T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'board_invite',
        boardLevel: 'primary',
        eventDate: '1403/03/01',
        notificationDate: '1403/03/01',
        hearingDate: '1403/03/10',
        createdAt: '2024-05-21T00:00:00.000Z',
      },
      {
        id: 'e4',
        type: 'board_verdict',
        boardLevel: 'primary',
        eventDate: '1403/03/15',
        notificationDate: '1403/03/16',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-06-04T00:00:00.000Z',
      },
      {
        id: 'e5',
        type: 'board_primary_post_verdict',
        eventDate: '1403/03/20',
        primaryPostVerdictChoice: 'objection',
        createdAt: '2024-06-09T00:00:00.000Z',
      },
      {
        id: 'e6',
        type: 'board_invite',
        boardLevel: 'appeal',
        eventDate: '1403/04/01',
        notificationDate: '1403/04/01',
        hearingDate: '1403/04/20',
        createdAt: '2024-06-21T00:00:00.000Z',
      },
      {
        id: 'e7',
        type: 'board_verdict',
        boardLevel: 'appeal',
        eventDate: '1403/04/25',
        notificationDate: '1403/04/26',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-07-15T00:00:00.000Z',
      },
    ];

    const awaitingAppealFinal = deriveTaxCaseState(
      makeAssessmentCase(appealBase),
      '1403/05/01',
    );
    expect(awaitingAppealFinal.stageId).toBe('awaiting_final_sheet');
    expect(awaitingAppealFinal.isAwaitingAmendedFinalSheet).toBe(false);
    expect(awaitingAppealFinal.hasAppealBoardVisited).toBe(true);

    appealBase.push({
      id: 'e7_fs',
      type: 'final_sheet_issued',
      eventDate: '1403/04/28',
      issueDate: '1403/04/28',
      notificationDate: '1403/04/28',
      documentNumber: 'FS-APP-1',
      createdAt: '2024-07-18T00:00:00.000Z',
    });

    const beforeSupremeState = deriveTaxCaseState(
      makeAssessmentCase(appealBase),
      '1403/05/01',
    );
    expect(beforeSupremeState.stageId).toBe('final_sheet_issued');
    expect(beforeSupremeState.hasAppealBoardVisited).toBe(true);
    expect(beforeSupremeState.allowedActions.map((a) => a.eventType)).toEqual([
      'supreme_complaint',
      'art251_objection',
      'case_closed',
    ]);

    const afterSupremeAffirm = deriveTaxCaseState(
      makeAssessmentCase([
        ...appealBase,
        {
          id: 'e8',
          type: 'supreme_complaint',
          eventDate: '1403/05/10',
          documentNumber: 'SC-AFF',
          createdAt: '2024-07-31T00:00:00.000Z',
        },
        {
          id: 'e9',
          type: 'supreme_verdict',
          eventDate: '1403/06/01',
          notificationDate: '1403/06/02',
          supremeOutcome: 'affirm',
          createdAt: '2024-08-22T00:00:00.000Z',
        },
      ]),
      '1403/06/10',
    );
    expect(afterSupremeAffirm.stageId).toBe('final_sheet_issued');
    expect(afterSupremeAffirm.hasSupremeCouncilAffirmed).toBe(true);
    expect(afterSupremeAffirm.nextDeadline.date).toBe('1403/09/02');
    expect(afterSupremeAffirm.allowedActions.map((a) => a.eventType)).toEqual([
      'divan_complaint',
      'art251_objection',
      'case_closed',
    ]);

    const art251BeforeSupreme = deriveTaxCaseState(
      makeAssessmentCase([
        ...appealBase,
        {
          id: 'e8',
          type: 'art251_objection',
          eventDate: '1403/05/05',
          createdAt: '2024-07-26T00:00:00.000Z',
        },
      ]),
      '1403/05/10',
    );
    expect(art251BeforeSupreme.stageId).toBe('final_sheet_issued');
    expect(art251BeforeSupreme.art251TrackStatus).toBe('pending');
    expect(art251BeforeSupreme.statusLabel).toContain('۲۵۱ مکرر فعال');
    expect(art251BeforeSupreme.nextDeadline.date).toBe('1403/05/28');
    expect(art251BeforeSupreme.allowedActions.map((a) => a.eventType)).toEqual([
      'supreme_complaint',
      'art251_verdict',
      'case_closed',
    ]);

    const art251ConfirmedWhileSupremeOpen = deriveTaxCaseState(
      makeAssessmentCase([
        ...appealBase,
        {
          id: 'e8',
          type: 'art251_objection',
          eventDate: '1403/05/05',
          createdAt: '2024-07-26T00:00:00.000Z',
        },
        {
          id: 'e9',
          type: 'art251_verdict',
          eventDate: '1403/05/12',
          verdictOutcome: 'confirm_as_is',
          createdAt: '2024-08-02T00:00:00.000Z',
        },
      ]),
      '1403/05/15',
    );
    expect(art251ConfirmedWhileSupremeOpen.stageId).toBe('final_sheet_issued');
    expect(art251ConfirmedWhileSupremeOpen.art251TrackStatus).toBe(
      'verdict_confirmed',
    );
    expect(
      art251ConfirmedWhileSupremeOpen.allowedActions.map((a) => a.eventType),
    ).toEqual(['supreme_complaint', 'case_closed']);

    const concurrentSupremeAndArt251 = deriveTaxCaseState(
      makeAssessmentCase([
        ...appealBase,
        {
          id: 'e8',
          type: 'art251_objection',
          eventDate: '1403/05/05',
          createdAt: '2024-07-26T00:00:00.000Z',
        },
        {
          id: 'e9',
          type: 'supreme_complaint',
          eventDate: '1403/05/10',
          documentNumber: 'SC-DUAL',
          createdAt: '2024-07-31T00:00:00.000Z',
        },
      ]),
      '1403/05/15',
    );
    expect(concurrentSupremeAndArt251.stageId).toBe('supreme_council_pending');
    expect(concurrentSupremeAndArt251.art251TrackStatus).toBe('pending');
    expect(concurrentSupremeAndArt251.statusLabel).toContain('۲۵۱ مکرر فعال');
    expect(
      concurrentSupremeAndArt251.allowedActions.map((a) => a.eventType),
    ).toEqual(['supreme_verdict', 'art251_verdict']);
  });
});
