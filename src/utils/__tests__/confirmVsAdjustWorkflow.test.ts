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
    expect(confirmState.stageId).toBe('final_sheet_issued');
    expect(confirmState.isAwaitingAmendedFinalSheet).toBe(false);
    expect(confirmState.nextDeadline.date).toBe('1403/05/26');
    expect(confirmState.informationalDeadline?.date).toBe('1403/07/26');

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
    expect(adjustState.isAwaitingAmendedFinalSheet).toBe(true);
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
    const state = deriveTaxCaseState(parallelConfirm, '1403/07/10');
    expect(state.stageId).toBe('final_sheet_issued');
    expect(state.canReappealToDivanAfterParallel).toBe(true);
    expect(state.nextDeadline.date).toBe('1403/10/06');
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
});
