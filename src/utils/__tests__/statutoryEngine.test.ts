import {describe, expect, it} from 'vitest';
import {
  GlobalStatutoryDeadline,
  NotificationDispatchLog,
  StatutoryRecipientSnapshot,
} from '../../types/statutory';
import {TaxCase} from '../../types/tax';
import {
  buildIdempotencyKey,
  clampJalaliDateForYear,
  computeOffsetDatesForDeadline,
  deactivateStatutoryDeadline,
  estimatePersianSmsSegments,
  extendStatutoryDeadline,
  generateRecurringDeadlines,
  getReadOnlyStatutoryDeadlinesForMonth,
  getUpcomingReadOnlyStatutoryDeadlines,
  isInQuietHours,
  NotificationDispatchAdapter,
  runReminderDispatchCycle,
} from '../statutoryEngine';
import {
  createDefaultReminderRules,
  createInMemoryStatutoryRepository,
  createStatutoryAdminAuthAdapter,
  DEFAULT_QUIET_HOURS,
} from '../statutoryStorage';

const adminAuth = createStatutoryAdminAuthAdapter(() => ({
  id: 'admin-1',
  name: 'ادمین پلتفرم',
  role: 'platform_admin',
}));

const customerAuth = createStatutoryAdminAuthAdapter(() => ({
  id: 'user-1',
  name: 'کاربر عادی',
  role: 'customer',
}));

function makeDeadline(
  overrides: Partial<GlobalStatutoryDeadline> = {},
): GlobalStatutoryDeadline {
  const now = '2026-01-01T08:00:00.000Z';
  return {
    id: 'stat_test_1',
    revisionNumber: 1,
    title: 'مهلت اظهارنامه عملکرد',
    category: 'عملکرد',
    currentDueDate: '1404/03/31',
    originalDueDate: '1404/03/31',
    period: 'annual',
    audience: 'all',
    priority: 'critical',
    status: 'active',
    circularRef: 'ماده ۱۱۰ ق.م.م',
    notes: 'آزمایشی',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeRecipients(): StatutoryRecipientSnapshot[] {
  return [
    {
      userId: 'u_real',
      fullName: 'مؤدی حقیقی',
      phone: '09121111111',
      entityTypes: ['حقیقی'],
      isActive: true,
      allowStatutorySms: true,
      allowStatutoryPush: true,
    },
    {
      userId: 'u_legal',
      fullName: 'شرکت آزمایشی',
      phone: '09122222222',
      entityTypes: ['حقوقی'],
      isActive: true,
      allowStatutorySms: true,
      allowStatutoryPush: true,
    },
  ];
}

function makeMockAdapter() {
  const sentSms: {to: string; title: string; body: string}[] = [];
  const sentPush: {userId: string; title: string; body: string}[] = [];
  const adapter: NotificationDispatchAdapter = {
    sendSms(params) {
      sentSms.push({to: params.to, title: params.title, body: params.body});
      return {ok: true};
    },
    sendPush(params) {
      sentPush.push({
        userId: params.userId,
        title: params.title,
        body: params.body,
      });
      return {ok: true};
    },
  };
  return {adapter, sentSms, sentPush};
}

describe('statutoryEngine', () => {
  it('computes 30/14/7/3/0 offsets across 31-day, 30-day months, and year boundaries', () => {
    const offsets31 = computeOffsetDatesForDeadline(
      '1404/03/31',
      [30, 14, 7, 3, 0],
      '1404/01/01',
    );
    expect(offsets31.map((o) => [o.offsetDays, o.scheduledDate])).toEqual([
      [30, '1404/03/01'],
      [14, '1404/03/17'],
      [7, '1404/03/24'],
      [3, '1404/03/28'],
      [0, '1404/03/31'],
    ]);

    // 30-day month (Mehr) crossing into Shahrivar (31-day month)
    const offsets30 = computeOffsetDatesForDeadline(
      '1404/07/05',
      [30, 14, 7, 3, 0],
      '1404/01/01',
    );
    expect(offsets30.find((o) => o.offsetDays === 30)?.scheduledDate).toBe(
      '1404/06/06',
    );

    // Year boundary from Farvardin into non-leap Esfand (1404 has 29 days)
    const offsetsCrossNonLeap = computeOffsetDatesForDeadline(
      '1405/01/10',
      [30, 14, 7, 3, 0],
      '1404/11/01',
    );
    expect(
      offsetsCrossNonLeap.find((o) => o.offsetDays === 14)?.scheduledDate,
    ).toBe('1404/12/25');
    expect(
      offsetsCrossNonLeap.find((o) => o.offsetDays === 30)?.scheduledDate,
    ).toBe('1404/12/09');

    // Year boundary from Farvardin into leap Esfand (1403 has 30 days)
    const offsetsCrossLeap = computeOffsetDatesForDeadline(
      '1404/01/10',
      [30, 14, 7, 3, 0],
      '1403/11/01',
    );
    expect(
      offsetsCrossLeap.find((o) => o.offsetDays === 14)?.scheduledDate,
    ).toBe('1403/12/26');
  });

  it('clamps Esfand 30 in leap year 1403 to Esfand 29 in non-leap year 1404', () => {
    const leapClamp = clampJalaliDateForYear(1404, 12, 30);
    expect(leapClamp.date).toBe('1404/12/29');
    expect(leapClamp.leapClampedFromEsfand30).toBe(true);

    const leapValid = clampJalaliDateForYear(1403, 12, 30);
    expect(leapValid.date).toBe('1403/12/30');
    expect(leapValid.leapClampedFromEsfand30).toBe(false);

    const base = makeDeadline({
      currentDueDate: '1403/12/30',
      originalDueDate: '1403/12/30',
      period: 'annual',
    });
    const generated = generateRecurringDeadlines(base, 2);
    expect(generated[0].currentDueDate).toBe('1404/12/29');
    expect(generated[0].leapClampedFromEsfand30).toBe(true);
    expect(generated[1].currentDueDate).toBe('1405/12/29');
  });

  it('guarantees idempotency on repeated dispatch runs for the same day', () => {
    const deadline = makeDeadline({currentDueDate: '1404/03/31'});
    const rules = createDefaultReminderRules();
    const recipients = makeRecipients();
    const {adapter, sentSms, sentPush} = makeMockAdapter();

    const first = runReminderDispatchCycle({
      deadlines: [deadline],
      rules,
      existingLogs: [],
      recipients,
      todayStr: '1404/03/01', // exactly 30 days before 1404/03/31
      currentHour: 10,
      currentMinute: 30,
      adapter,
      auth: adminAuth,
    });
    expect(first.sentCount).toBe(4); // 2 recipients × 2 channels
    expect(sentSms).toHaveLength(2);
    expect(sentPush).toHaveLength(2);

    const second = runReminderDispatchCycle({
      deadlines: [deadline],
      rules,
      existingLogs: first.updatedLogs,
      recipients,
      todayStr: '1404/03/01',
      currentHour: 11,
      currentMinute: 0,
      adapter,
      auth: adminAuth,
    });
    expect(second.sentCount).toBe(0);
    expect(sentSms).toHaveLength(2);
    expect(sentPush).toHaveLength(2);
  });

  it('does NOT re-send already-sent offsets on extension by default (resendSentOffsets: false)', () => {
    const deadline = makeDeadline({currentDueDate: '1404/03/31'});
    const rules = createDefaultReminderRules();
    const recipients = makeRecipients().slice(0, 1);
    const {adapter, sentSms} = makeMockAdapter();

    // Send 30-day alert on rev 1
    const initialRun = runReminderDispatchCycle({
      deadlines: [deadline],
      rules,
      existingLogs: [],
      recipients,
      todayStr: '1404/03/01',
      currentHour: 10,
      currentMinute: 0,
      adapter,
      auth: adminAuth,
    });
    expect(sentSms).toHaveLength(1);

    // Add a pending 14-day log to verify it gets cancelled_by_extension
    const pending14: NotificationDispatchLog = {
      id: 'log_pending_14',
      idempotencyKey: buildIdempotencyKey({
        deadlineId: deadline.id,
        offsetDays: 14,
        userId: recipients[0].userId,
        channel: 'sms',
      }),
      deadlineId: deadline.id,
      deadlineTitle: deadline.title,
      deadlineRevision: 1,
      userId: recipients[0].userId,
      channel: 'sms',
      offsetDays: 14,
      targetDueDate: deadline.currentDueDate,
      scheduledForDate: '1404/03/17',
      status: 'pending',
      messageTitle: 'test',
      messageBody: 'test',
      attemptCount: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const extended = extendStatutoryDeadline({
      deadline,
      newDueDate: '1404/04/31',
      circularRef: 'بخشنامه جدید ۱۴۰۴',
      reason: 'تمدید مهلت اظهارنامه',
      // resendSentOffsets omitted -> defaults to false
      rules,
      logs: [...initialRun.updatedLogs, pending14],
      recipients,
      auth: adminAuth,
      todayStr: '1404/03/05',
    });

    expect(extended.updatedDeadline.revisionNumber).toBe(2);
    expect(extended.revisionLog.resendSentOffsets).toBe(false);

    // Previous sent logs untouched
    const priorSent = extended.updatedLogs.filter(
      (l) => l.deadlineRevision === 1 && l.status === 'sent',
    );
    expect(priorSent).toHaveLength(2);

    // Pending 14-day log marked cancelled_by_extension
    const cancelled14 = extended.updatedLogs.find(
      (l) => l.id === 'log_pending_14',
    );
    expect(cancelled14?.status).toBe('cancelled_by_extension');

    // No pending 30-day log scheduled for revision 2
    const rev2Offset30 = extended.updatedLogs.filter(
      (l) => l.deadlineRevision === 2 && l.offsetDays === 30,
    );
    expect(rev2Offset30).toHaveLength(0);

    // Running dispatch on the new 30-day date (1404/04/01) must NOT re-send
    const dispatchAfterExtend = runReminderDispatchCycle({
      deadlines: [extended.updatedDeadline],
      rules,
      existingLogs: extended.updatedLogs,
      recipients,
      todayStr: '1404/04/01',
      currentHour: 10,
      currentMinute: 0,
      adapter,
      auth: adminAuth,
    });
    expect(dispatchAfterExtend.sentCount).toBe(0);
    expect(sentSms).toHaveLength(1);
  });

  it('allows explicit opt-in resendSentOffsets: true on extension with revision-scoped idempotency keys', () => {
    const deadline = makeDeadline({currentDueDate: '1404/03/31'});
    const rules = createDefaultReminderRules();
    const recipients = makeRecipients().slice(0, 1);
    const {adapter, sentSms} = makeMockAdapter();

    const initialRun = runReminderDispatchCycle({
      deadlines: [deadline],
      rules,
      existingLogs: [],
      recipients,
      todayStr: '1404/03/01',
      currentHour: 10,
      currentMinute: 0,
      adapter,
      auth: adminAuth,
    });
    expect(sentSms).toHaveLength(1);

    const extended = extendStatutoryDeadline({
      deadline,
      newDueDate: '1404/04/31',
      circularRef: 'بخشنامه تمدید ۲',
      reason: 'ارسال مجدد طبق دستور ادمین',
      resendSentOffsets: true,
      rules,
      logs: initialRun.updatedLogs,
      recipients,
      auth: adminAuth,
      todayStr: '1404/03/05',
    });

    expect(extended.revisionLog.resendSentOffsets).toBe(true);
    // Prior sent logs still preserved
    expect(
      extended.updatedLogs.filter(
        (l) => l.deadlineRevision === 1 && l.status === 'sent',
      ),
    ).toHaveLength(2);

    // Revision 2 offset 30 entries scheduled with r2 keys
    const rev2Offset30 = extended.updatedLogs.filter(
      (l) => l.deadlineRevision === 2 && l.offsetDays === 30,
    );
    expect(rev2Offset30).toHaveLength(2);
    expect(rev2Offset30.every((l) => l.idempotencyKey.includes('::r2::'))).toBe(
      true,
    );

    const optIn = new Set([`${deadline.id}::r2`]);
    const dispatchAfterOptIn = runReminderDispatchCycle({
      deadlines: [extended.updatedDeadline],
      rules,
      existingLogs: extended.updatedLogs,
      recipients,
      todayStr: '1404/04/01',
      currentHour: 10,
      currentMinute: 0,
      adapter,
      auth: adminAuth,
      resendOptInDeadlineRevisions: optIn,
    });
    expect(dispatchAfterOptIn.sentCount).toBe(2);
    expect(sentSms).toHaveLength(2);
  });

  it('cancels pending alerts on deactivation while preserving sent history', () => {
    const deadline = makeDeadline();
    const sentLog: NotificationDispatchLog = {
      id: 'log_sent',
      idempotencyKey: 'k1',
      deadlineId: deadline.id,
      deadlineTitle: deadline.title,
      deadlineRevision: 1,
      userId: 'u_real',
      channel: 'sms',
      offsetDays: 30,
      targetDueDate: deadline.currentDueDate,
      scheduledForDate: '1404/03/01',
      status: 'sent',
      messageTitle: 'sent',
      messageBody: 'sent',
      attemptCount: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const pendingLog: NotificationDispatchLog = {
      ...sentLog,
      id: 'log_pending',
      idempotencyKey: 'k2',
      offsetDays: 14,
      scheduledForDate: '1404/03/17',
      status: 'pending',
      attemptCount: 0,
    };

    const res = deactivateStatutoryDeadline({
      deadline,
      reason: 'لغو تکلیف',
      logs: [sentLog, pendingLog],
      recipients: makeRecipients(),
      auth: adminAuth,
    });
    expect(res.updatedDeadline.status).toBe('inactive');
    expect(
      res.updatedLogs.find((l) => l.id === 'log_sent')?.status,
    ).toBe('sent');
    expect(
      res.updatedLogs.find((l) => l.id === 'log_pending')?.status,
    ).toBe('cancelled_by_deactivation');
  });

  it('enforces quiet hours (08:00–21:00), inactive user, preference, and past-offset suppression', () => {
    // Allowed sending window is [08:00, 21:00) -> isInQuietHours returns false
    expect(isInQuietHours(7, 59, DEFAULT_QUIET_HOURS)).toBe(true);
    expect(isInQuietHours(8, 0, DEFAULT_QUIET_HOURS)).toBe(false);
    expect(isInQuietHours(20, 59, DEFAULT_QUIET_HOURS)).toBe(false);
    expect(isInQuietHours(21, 0, DEFAULT_QUIET_HOURS)).toBe(true);

    const deadline = makeDeadline({currentDueDate: '1404/03/31'});
    const rules = createDefaultReminderRules();
    const recipients: StatutoryRecipientSnapshot[] = [
      {
        userId: 'u_active',
        fullName: 'فعال',
        phone: '09120000001',
        entityTypes: ['حقیقی'],
        isActive: true,
        allowStatutorySms: true,
        allowStatutoryPush: false,
      },
      {
        userId: 'u_inactive',
        fullName: 'غیرفعال',
        phone: '09120000002',
        entityTypes: ['حقیقی'],
        isActive: false,
        allowStatutorySms: true,
        allowStatutoryPush: true,
      },
    ];
    const {adapter, sentSms, sentPush} = makeMockAdapter();

    // Outside quiet hours (22:00) -> deferred
    const deferred = runReminderDispatchCycle({
      deadlines: [deadline],
      rules,
      existingLogs: [],
      recipients,
      todayStr: '1404/03/01',
      currentHour: 22,
      currentMinute: 15,
      adapter,
      auth: adminAuth,
    });
    expect(deferred.sentCount).toBe(0);
    expect(deferred.deferredQuietHoursCount).toBeGreaterThan(0);

    // Inside allowed window (10:00) -> SMS sent to active user, push skipped by pref, inactive skipped
    const activeRun = runReminderDispatchCycle({
      deadlines: [deadline],
      rules,
      existingLogs: [],
      recipients,
      todayStr: '1404/03/01',
      currentHour: 10,
      currentMinute: 0,
      adapter,
      auth: adminAuth,
    });
    expect(activeRun.sentCount).toBe(1);
    expect(sentSms).toHaveLength(1);
    expect(sentPush).toHaveLength(0);
    expect(activeRun.skippedPreferenceCount).toBe(1);
    expect(activeRun.skippedInactiveCount).toBe(2);

    // Near deadline (< 30 days): today is 1404/03/28 (offset 3), must NOT flood past 30/14/7
    const nearRun = runReminderDispatchCycle({
      deadlines: [deadline],
      rules,
      existingLogs: [],
      recipients: [recipients[0]],
      todayStr: '1404/03/28',
      currentHour: 10,
      currentMinute: 0,
      adapter,
      auth: adminAuth,
    });
    expect(nearRun.sentCount).toBe(1);
    const sentOffsets = nearRun.updatedLogs
      .filter((l) => l.status === 'sent')
      .map((l) => l.offsetDays);
    expect(sentOffsets).toEqual([3]);
  });

  it('filters read-only calendar selector by audience and never mutates TaxCase array', () => {
    const deadlines = [
      makeDeadline({id: 'd_real', audience: 'real', currentDueDate: '1404/03/15'}),
      makeDeadline({id: 'd_legal', audience: 'legal', currentDueDate: '1404/03/20'}),
      makeDeadline({id: 'd_all', audience: 'all', currentDueDate: '1404/03/25'}),
      makeDeadline({
        id: 'd_inactive',
        audience: 'all',
        currentDueDate: '1404/03/28',
        status: 'inactive',
      }),
    ];
    const userCases: TaxCase[] = [
      {
        id: 'c_1',
        businessId: 'b_1',
        fiscalYear: 1404,
        taxType: 'مالیات بر عملکرد',
        documentType: 'برگ تشخیص',
        documentNumber: '1404-001',
        issueDate: '1404/02/01',
        notificationDate: '1404/02/05',
        dueDate: '1404/03/05',
        amountRials: 1_000_000,
        status: 'در حال بررسی',
        notes: '',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      } as TaxCase,
    ];
    const snapshotBefore = JSON.stringify(userCases);

    const realVisible = getReadOnlyStatutoryDeadlinesForMonth({
      deadlines,
      entityType: 'حقیقی',
      year: 1404,
      month: 3,
    });
    expect(realVisible.map((d) => d.id)).toEqual(['d_real', 'd_all']);

    const legalVisible = getReadOnlyStatutoryDeadlinesForMonth({
      deadlines,
      entityType: 'حقوقی',
      year: 1404,
      month: 3,
    });
    expect(legalVisible.map((d) => d.id)).toEqual(['d_legal', 'd_all']);

    // Original user cases untouched
    expect(JSON.stringify(userCases)).toBe(snapshotBefore);
  });

  it('enforces RBAC adapter guard and isolates repository storage', () => {
    expect(adminAuth.canAccessAdmin()).toBe(true);
    expect(customerAuth.canAccessAdmin()).toBe(false);
    expect(() =>
      customerAuth.assertPermission('statutory:extend_deadlines'),
    ).toThrow();

    const deadline = makeDeadline();
    expect(() =>
      extendStatutoryDeadline({
        deadline,
        newDueDate: '1404/04/10',
        circularRef: 'x',
        reason: 'unauthorized',
        rules: createDefaultReminderRules(),
        logs: [],
        recipients: [],
        auth: customerAuth,
      }),
    ).toThrow();

    const repo = createInMemoryStatutoryRepository();
    repo.saveDeadlines([deadline]);
    expect(repo.loadSnapshot().deadlines).toHaveLength(1);

    const smsStats = estimatePersianSmsSegments('آگاهیم: سلام');
    expect(smsStats.segments).toBe(1);
    const longSmsStats = estimatePersianSmsSegments('ا'.repeat(100));
    expect(longSmsStats.segments).toBe(2);
  });

  it('returns at most 5 upcoming active statutory deadlines sorted nearest-to-latest date', () => {
    const deadlines: GlobalStatutoryDeadline[] = [
      makeDeadline({
        id: 'd_past',
        currentDueDate: '1404/03/09',
        audience: 'all',
      }),
      makeDeadline({
        id: 'd_inactive',
        currentDueDate: '1404/03/11',
        audience: 'all',
        status: 'inactive',
      }),
      makeDeadline({
        id: 'd_wrong_entity',
        currentDueDate: '1404/03/12',
        audience: 'real',
      }),
      makeDeadline({
        id: 'd_far_6',
        currentDueDate: '1404/04/20',
        audience: 'all',
      }),
      makeDeadline({
        id: 'd_5',
        currentDueDate: '1404/04/05',
        audience: 'legal',
      }),
      makeDeadline({
        id: 'd_today_normal',
        currentDueDate: '1404/03/10',
        audience: 'all',
        priority: 'normal',
      }),
      makeDeadline({
        id: 'd_today_critical',
        currentDueDate: '1404/03/10',
        audience: 'all',
        priority: 'critical',
      }),
      makeDeadline({
        id: 'd_3',
        currentDueDate: '1404/03/15',
        audience: 'all',
      }),
      makeDeadline({
        id: 'd_4',
        currentDueDate: '1404/03/25',
        audience: 'legal',
      }),
    ];
    const snapshot = JSON.stringify(deadlines);

    const upcoming = getUpcomingReadOnlyStatutoryDeadlines({
      deadlines,
      entityType: 'حقوقی',
      todayStr: '1404/03/10',
      limit: 5,
    });

    expect(upcoming).toHaveLength(5);
    expect(upcoming.map((item) => item.deadline.id)).toEqual([
      'd_today_critical',
      'd_today_normal',
      'd_3',
      'd_4',
      'd_5',
    ]);
    expect(upcoming.map((item) => item.daysLeft)).toEqual([0, 0, 5, 15, 26]);
    expect(JSON.stringify(deadlines)).toBe(snapshot);
  });
});
