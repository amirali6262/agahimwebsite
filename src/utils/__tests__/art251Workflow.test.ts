import {describe, expect, it} from 'vitest';
import {TaxCase} from '../../types/tax';
import {deriveTaxCaseState} from '../caseLifecycle';

function makeFinalSheetCase(events: NonNullable<TaxCase['events']> = []): TaxCase {
  return {
    id: 'case_251',
    businessId: 'biz_1',
    engine: 'events',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ قطعی',
    documentNumber: 'FS-100',
    issueDate: '1403/03/01',
    notificationDate: '1403/03/05',
    dueDate: '1403/04/05',
    amountRials: 50_000_000,
    taxDebtRials: 50_000_000,
    notes: '',
    createdAt: '2024-06-01T00:00:00.000Z',
    updatedAt: '2024-06-01T00:00:00.000Z',
    events,
  };
}

describe('Article 251 bis verdict workflow', () => {
  it('routes adjust verdict to awaiting_final_sheet with no deadline or reminder', () => {
    const tc = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'art251_objection',
        eventDate: '1403/04/01',
        createdAt: '2024-06-21T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'art251_verdict',
        eventDate: '1403/05/01',
        notificationDate: '1403/05/02',
        verdictOutcome: 'adjust',
        createdAt: '2024-07-22T00:00:00.000Z',
      },
    ]);

    const state = deriveTaxCaseState(tc, '1403/08/01');
    expect(state.stageId).toBe('awaiting_final_sheet');
    expect(state.hasArt251AdjustedAwaitingFinalSheet).toBe(true);
    expect(state.nextDeadline.date).toBeNull();
    expect(state.nextDeadline.kind).toBe('none');
    expect(state.nextDeadline.reminderDate).toBeUndefined();
    expect(state.allowedActions.map((a) => a.eventType)).toEqual([
      'final_sheet_issued',
    ]);
  });

  it('allows only Divan and closing after issuing the amended final sheet', () => {
    const tc = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'art251_objection',
        eventDate: '1403/04/01',
        createdAt: '2024-06-21T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'art251_verdict',
        eventDate: '1403/05/01',
        notificationDate: '1403/05/02',
        verdictOutcome: 'adjust',
        createdAt: '2024-07-22T00:00:00.000Z',
      },
      {
        id: 'e3',
        type: 'final_sheet_issued',
        eventDate: '1403/06/01',
        issueDate: '1403/06/01',
        notificationDate: '1403/06/05',
        documentNumber: 'FS-200',
        finalAmountRials: 30_000_000,
        createdAt: '2024-08-22T00:00:00.000Z',
      },
    ]);

    const state = deriveTaxCaseState(tc, '1403/06/10');
    expect(state.stageId).toBe('final_sheet_issued');
    expect(state.hasFinalSheetAfterArt251Adjust).toBe(true);
    expect(state.hasArt251AdjustedAwaitingFinalSheet).toBe(false);
    expect(state.effectiveDebtRials).toBe(30_000_000);
    expect(state.nextDeadline.date).toBe('1403/09/05');
    expect(state.nextDeadline.kind).toBe('user_action');
    expect(state.allowedActions.map((a) => a.eventType)).toEqual([
      'divan_complaint',
      'divan_recomplaint',
      'case_closed',
    ]);
  });

  it('closes only the Art 251 track when confirm_as_is is selected on an open final sheet', () => {
    const tc = makeFinalSheetCase([
      {
        id: 'e1',
        type: 'art251_objection',
        eventDate: '1403/04/01',
        createdAt: '2024-06-21T00:00:00.000Z',
      },
      {
        id: 'e2',
        type: 'art251_verdict',
        eventDate: '1403/05/01',
        notificationDate: '1403/05/02',
        verdictOutcome: 'confirm_as_is',
        createdAt: '2024-07-22T00:00:00.000Z',
      },
    ]);

    const state = deriveTaxCaseState(tc, '1403/05/10');
    expect(state.stageId).toBe('final_sheet_issued');
    expect(state.art251TrackStatus).toBe('verdict_confirmed');
    expect(state.hasActiveArt251).toBe(false);
    expect(state.allowedActions.map((a) => a.eventType)).toContain('case_closed');
  });
});
