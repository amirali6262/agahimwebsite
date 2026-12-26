import {describe, expect, it} from 'vitest';
import {TaxCase} from '../../types/tax';
import {buildTaxCaseChains, getCaseAlertEvaluation} from '../caseChains';
import {deriveTaxCaseState, validateCaseEventInput} from '../caseLifecycle';

function baseCase(overrides: Partial<TaxCase> = {}): TaxCase {
  return {
    id: 'case_1',
    businessId: 'biz_1',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ تشخیص',
    documentNumber: 'D-1',
    issueDate: '1403/03/01',
    notificationDate: '1403/03/10',
    dueDate: '1403/04/09',
    amountRials: 10_000_000,
    assessedTaxRials: 10_000_000,
    taxDebtRials: 10_000_000,
    workflowStage: 'finalized',
    workflowStatus: 'برگ قطعی صادره',
    notes: '',
    createdAt: '2024-06-01T00:00:00.000Z',
    updatedAt: '2024-06-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Case chains alerts', () => {
  it('archives finalized legacy cases even after their due date has passed', () => {
    const finalized = baseCase({
      documentType: 'برگ قطعی',
      dueDate: '1399/01/01',
    });
    const [chain] = buildTaxCaseChains([finalized], 14);
    expect(chain.isFinalized).toBe(true);
    expect(chain.hasUrgentDeadline).toBe(false);
    expect(getCaseAlertEvaluation(finalized, 14).isUrgent).toBe(false);
  });

  it('keeps active legacy cases urgent near or after the deadline', () => {
    const active = baseCase({
      workflowStage: 'initial_assessment',
      workflowStatus: 'برگ تشخیص اولیه',
      dueDate: '1499/12/29',
    });
    expect(getCaseAlertEvaluation(active, 14).isUrgent).toBe(false);
    // expired but still active -> urgent (overdue needs action)
    const overdue = baseCase({
      workflowStage: 'initial_assessment',
      workflowStatus: 'برگ تشخیص اولیه',
      dueDate: '1400/01/01',
    });
    expect(getCaseAlertEvaluation(overdue, 14).isUrgent).toBe(true);
  });
});

describe('Event engine flow', () => {
  it('derives state and validates actions for a new event-engine case', () => {
    const fresh: TaxCase = {
      id: 'case_2',
      businessId: 'biz_1',
      engine: 'events',
      fiscalYear: 1403,
      taxType: 'مالیات بر عملکرد',
      documentType: 'برگ تشخیص',
      documentNumber: 'D-2',
      issueDate: '1403/03/01',
      notificationDate: '1403/03/10',
      dueDate: '1403/04/09',
      amountRials: 10_000_000,
      notes: '',
      createdAt: '2024-06-01T00:00:00.000Z',
      updatedAt: '2024-06-01T00:00:00.000Z',
    };
    const initial = deriveTaxCaseState(fresh, '1403/03/20');
    expect(initial.stageId).toBe('assessment_notified');
    expect(initial.allowedActions.map((a) => a.eventType)).toContain(
      'objection_238',
    );

    const withObjection: TaxCase = {
      ...fresh,
      events: [
        {
          id: 'evt_1',
          type: 'objection_238',
          eventDate: '1403/03/25',
          createdAt: '2024-06-02T00:00:00.000Z',
        },
      ],
    };
    const after = deriveTaxCaseState(withObjection, '1403/04/01');
    expect(after.stageId).toBe('art238_pending');
    expect(after.allowedActions.map((a) => a.eventType)).toEqual([
      'art238_expert_order',
      'art238_result',
    ]);

    const validation = validateCaseEventInput(
      withObjection,
      {type: 'art238_result', eventDate: '1403/04/05', art238Outcome: 'disagreement'},
      '1403/04/10',
    );
    expect(validation.valid).toBe(true);
  });

  it('treats awaiting_final_sheet periodic reminders as urgent when within leadDays', () => {
    const today = new Date();
    const toJalaliApprox = (offsetDays: number) => {
      const d = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + offsetDays,
      );
      const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(d);
      const jy = parts.find((p) => p.type === 'year')!.value;
      const jm = parts.find((p) => p.type === 'month')!.value;
      const jd = parts.find((p) => p.type === 'day')!.value;
      return `${jy}/${jm}/${jd}`;
    };

    // Base event 25 days ago -> 30-day periodic reminder lands ~5 days from today
    const eventDate = toJalaliApprox(-25);
    const waitingCase: TaxCase = {
      id: 'case_wait_1',
      businessId: 'biz_1',
      engine: 'events',
      fiscalYear: 1404,
      taxType: 'مالیات تکلیفی',
      documentType: 'برگ تشخیص',
      documentNumber: '1',
      issueDate: toJalaliApprox(-30),
      notificationDate: toJalaliApprox(-30),
      dueDate: toJalaliApprox(0),
      amountRials: 1_140_000_000,
      notes: '',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-02T00:00:00.000Z',
      events: [
        {
          id: 'evt_accept',
          type: 'accept_assessment',
          eventDate,
          createdAt: '2025-01-02T00:00:00.000Z',
        },
      ],
    };

    const evalInfo = getCaseAlertEvaluation(waitingCase, 14);
    expect(evalInfo.derivedState?.stageId).toBe('awaiting_final_sheet');
    expect(evalInfo.derivedState?.nextDeadline.kind).toBe('informational');
    expect(evalInfo.daysLeft).not.toBeNull();
    expect(evalInfo.daysLeft!).toBeLessThanOrEqual(14);
    expect(evalInfo.isUrgent).toBe(true);

    const [chain] = buildTaxCaseChains([waitingCase], 14);
    expect(chain.hasUrgentDeadline).toBe(true);
    expect(chain.minDaysLeft).toBe(evalInfo.daysLeft);
  });
});
