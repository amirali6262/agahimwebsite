import {
  Business,
  CustomerProfile,
  EntityType,
} from '../types/tax';
import {
  DeadlineRevisionLog,
  GlobalStatutoryDeadline,
  NotificationDispatchLog,
  QuietHoursConfig,
  ReminderChannel,
  ReminderScheduleRule,
  StatutoryAdminAuthAdapter,
  StatutoryAudience,
  StatutoryPeriod,
  StatutoryRecipientSnapshot,
  UserStatutoryPreference,
} from '../types/statutory';
import {createId} from './ids';
import {
  addDaysToJalali,
  compareJalaliDates,
  diffJalaliDays,
  formatJalaliDate,
  getJalaliMonthDays,
  getTodayJalaliString,
  isJalaliLeapYear,
  parseJalaliString,
  toPersianDigits,
} from './jalali';
import {getDefaultUserStatutoryPreference} from './statutoryStorage';

/**
 * Generates deterministic idempotency keys.
 * - Without revision (`resendSentOffsets = false`): prevents re-sending an offset already sent for the same deadline/user/channel.
 * - With revision (`resendSentOffsets = true`): uniquely scopes the new revision while preserving prior sent logs.
 */
export function buildIdempotencyKey(params: {
  deadlineId: string;
  revisionNumber?: number;
  offsetDays: number;
  userId: string;
  channel: ReminderChannel;
}): string {
  const {deadlineId, revisionNumber, offsetDays, userId, channel} = params;
  if (typeof revisionNumber === 'number') {
    return `${deadlineId}::r${revisionNumber}::${offsetDays}::${userId}::${channel}`;
  }
  return `${deadlineId}::${offsetDays}::${userId}::${channel}`;
}

/**
 * Base logical key ignoring revision number — used to detect whether an offset
 * was already sent in ANY previous revision before rescheduling on extension.
 */
export function buildLogicalOffsetKey(params: {
  deadlineId: string;
  offsetDays: number;
  userId: string;
  channel: ReminderChannel;
}): string {
  return buildIdempotencyKey({
    deadlineId: params.deadlineId,
    offsetDays: params.offsetDays,
    userId: params.userId,
    channel: params.channel,
  });
}

export function subtractDaysJalali(
  jalaliDateStr: string,
  days: number,
): string | null {
  const parsed = parseJalaliString(jalaliDateStr);
  if (!parsed) return null;
  return addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, -Math.abs(days));
}

export interface OffsetSchedulePoint {
  offsetDays: number;
  scheduledDate: string;
  isPast: boolean;
}

export function computeOffsetDatesForDeadline(
  dueDateStr: string,
  offsets: readonly number[],
  todayStr: string = getTodayJalaliString(),
): OffsetSchedulePoint[] {
  const sorted = [...offsets].sort((a, b) => b - a);
  const out: OffsetSchedulePoint[] = [];
  for (const offsetDays of sorted) {
    const scheduledDate = subtractDaysJalali(dueDateStr, offsetDays);
    if (!scheduledDate) continue;
    const cmp = compareJalaliDates(scheduledDate, todayStr);
    out.push({
      offsetDays,
      scheduledDate,
      isPast: cmp !== null && cmp < 0,
    });
  }
  return out;
}

/**
 * Normalizes a Jalali (jy, jm, jd) into a valid date, clamping 30 Esfand to 29 Esfand
 * in non-leap years and reporting whether clamping occurred.
 */
export function clampJalaliDateForYear(
  jy: number,
  jm: number,
  jd: number,
): {date: string; leapClampedFromEsfand30: boolean} {
  const maxDay = getJalaliMonthDays(jy, jm);
  const leapClampedFromEsfand30 = jm === 12 && jd === 30 && !isJalaliLeapYear(jy);
  const safeDay = Math.min(Math.max(1, jd), maxDay);
  return {
    date: formatJalaliDate(jy, jm, safeDay),
    leapClampedFromEsfand30,
  };
}

/**
 * Generates additional recurring occurrences for a base statutory deadline.
 * Never mutates the base deadline; returns the array of future occurrences only.
 */
export function generateRecurringDeadlines(
  base: GlobalStatutoryDeadline,
  count: number,
): GlobalStatutoryDeadline[] {
  if (base.period === 'none' || count <= 0) return [];
  const parsed = parseJalaliString(base.currentDueDate);
  if (!parsed) return [];
  const seriesId = base.seriesId ?? `series_${base.id}`;
  const results: GlobalStatutoryDeadline[] = [];
  const nowIso = new Date().toISOString();

  for (let step = 1; step <= count; step++) {
    let targetYear = parsed.jy;
    let targetMonth = parsed.jm;
    if (base.period === 'monthly') {
      const zeroIdx = parsed.jm - 1 + step;
      targetYear = parsed.jy + Math.floor(zeroIdx / 12);
      targetMonth = (zeroIdx % 12) + 1;
    } else if (base.period === 'quarterly') {
      const zeroIdx = parsed.jm - 1 + step * 3;
      targetYear = parsed.jy + Math.floor(zeroIdx / 12);
      targetMonth = (zeroIdx % 12) + 1;
    } else if (base.period === 'annual') {
      targetYear = parsed.jy + step;
      targetMonth = parsed.jm;
    }

    const clamped = clampJalaliDateForYear(targetYear, targetMonth, parsed.jd);
    results.push({
      ...base,
      id: createId('stat'),
      revisionNumber: 1,
      currentDueDate: clamped.date,
      originalDueDate: clamped.date,
      seriesId,
      leapClampedFromEsfand30: clamped.leapClampedFromEsfand30 || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }
  return results;
}

export function doesDeadlineApplyToEntityType(
  audience: StatutoryAudience,
  entityType: EntityType,
): boolean {
  if (audience === 'all') return true;
  if (audience === 'real') return entityType === 'حقیقی';
  return entityType === 'حقوقی';
}

export function doesDeadlineApplyToEntityTypes(
  audience: StatutoryAudience,
  entityTypes: readonly EntityType[],
): boolean {
  if (audience === 'all') return true;
  return entityTypes.some((et) => doesDeadlineApplyToEntityType(audience, et));
}

export function buildRecipientSnapshots(params: {
  customers: CustomerProfile[];
  businesses: Business[];
  userPreferences: Record<string, UserStatutoryPreference>;
}): StatutoryRecipientSnapshot[] {
  const {customers, businesses, userPreferences} = params;
  return customers.map((customer) => {
    const custBiz = businesses.filter((b) => b.customerId === customer.id);
    const entityTypes = Array.from(new Set(custBiz.map((b) => b.entityType)));
    const pref =
      userPreferences[customer.id] ??
      getDefaultUserStatutoryPreference(customer.id);
    return {
      userId: customer.id,
      fullName: customer.fullName,
      phone: customer.phone,
      entityTypes,
      isActive: pref.isActive,
      allowStatutorySms: pref.allowStatutorySms,
      allowStatutoryPush: pref.allowStatutoryPush,
    };
  });
}

export function renderReminderTemplate(
  template: string,
  vars: {
    title: string;
    dueDate: string;
    daysLeft: number;
    circularRef?: string;
  },
): string {
  const circular = vars.circularRef?.trim() || 'تقویم قانونی آگاهیم';
  return template
    .replaceAll('{title}', vars.title)
    .replaceAll('{dueDate}', toPersianDigits(vars.dueDate))
    .replaceAll('{daysLeft}', toPersianDigits(vars.daysLeft))
    .replaceAll('{circularRef}', circular);
}

/**
 * Estimates Persian (UCS-2 / Unicode) SMS segment count (70 chars single, 67 chars concatenated).
 */
export function estimatePersianSmsSegments(text: string): {
  charCount: number;
  segments: number;
} {
  const charCount = text.length;
  if (charCount === 0) return {charCount: 0, segments: 0};
  if (charCount <= 70) return {charCount, segments: 1};
  return {charCount, segments: Math.ceil(charCount / 67)};
}

function parseClockMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Returns true if the given Tehran time (hour, minute) falls inside allowed sending hours.
 * Example: quietHours = { enabled: true, start: '08:00', end: '21:00' } ->
 *   08:00..20:59 is allowed (returns false = NOT quiet); 21:00..07:59 is quiet (returns true).
 */
export function isInQuietHours(
  hour: number,
  minute: number,
  quietHours: QuietHoursConfig,
): boolean {
  if (!quietHours.enabled) return false;
  const startMin = parseClockMinutes(quietHours.start);
  const endMin = parseClockMinutes(quietHours.end);
  if (startMin === null || endMin === null || startMin === endMin) {
    return false;
  }
  const nowMin = hour * 60 + minute;
  if (startMin < endMin) {
    // Allowed window is [startMin, endMin)
    return nowMin < startMin || nowMin >= endMin;
  }
  // Overnight allowed window (rare)
  return nowMin >= endMin && nowMin < startMin;
}

export function isValidIranMobile(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  return /^09\d{9}$/.test(digits);
}

/**
 * Pure read-only selector for the existing user JalaliDeadlineCalendar.
 * Never mutates user tax cases or alerts.
 */
export function getReadOnlyStatutoryDeadlinesForMonth(params: {
  deadlines: GlobalStatutoryDeadline[];
  entityType: EntityType;
  year: number;
  month: number;
}): GlobalStatutoryDeadline[] {
  const {deadlines, entityType, year, month} = params;
  return deadlines.filter((d) => {
    if (d.status !== 'active') return false;
    if (!doesDeadlineApplyToEntityType(d.audience, entityType)) return false;
    const parsed = parseJalaliString(d.currentDueDate);
    return Boolean(parsed && parsed.jy === year && parsed.jm === month);
  });
}

export interface UpcomingStatutoryDeadlineItem {
  deadline: GlobalStatutoryDeadline;
  daysLeft: number;
}

const PRIORITY_RANK: Record<GlobalStatutoryDeadline['priority'], number> = {
  critical: 0,
  important: 1,
  normal: 2,
};

/**
 * Pure read-only selector returning upcoming active global statutory deadlines
 * matching the business entity type, sorted nearest-to-latest date, capped at `limit` (default 5).
 * Never mutates source deadlines or user tax cases.
 */
export function getUpcomingReadOnlyStatutoryDeadlines(params: {
  deadlines: readonly GlobalStatutoryDeadline[];
  entityType: EntityType;
  todayStr?: string;
  limit?: number;
}): UpcomingStatutoryDeadlineItem[] {
  const {
    deadlines,
    entityType,
    todayStr = getTodayJalaliString(),
    limit = 5,
  } = params;

  if (limit <= 0) return [];

  const matched: UpcomingStatutoryDeadlineItem[] = [];
  for (const deadline of deadlines) {
    if (deadline.status !== 'active') continue;
    if (!doesDeadlineApplyToEntityType(deadline.audience, entityType)) continue;
    const daysLeft = diffJalaliDays(todayStr, deadline.currentDueDate);
    if (daysLeft === null || daysLeft < 0) continue;
    matched.push({deadline, daysLeft});
  }

  matched.sort((a, b) => {
    if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
    const pDiff =
      PRIORITY_RANK[a.deadline.priority] - PRIORITY_RANK[b.deadline.priority];
    if (pDiff !== 0) return pDiff;
    return a.deadline.id.localeCompare(b.deadline.id);
  });

  return matched.slice(0, limit);
}

export interface ExtensionImpactPreview {
  affectedUsersCount: number;
  realAffectedCount: number;
  legalAffectedCount: number;
  pendingToCancelCount: number;
  preservedSentCount: number;
  sentOffsetsInPrevious: number[];
  newScheduledOffsets: OffsetSchedulePoint[];
  skippedAlreadySentOffsets: number[];
  skippedPastOffsets: number[];
  resendSentOffsets: boolean;
}

export function previewDeadlineExtension(params: {
  deadline: GlobalStatutoryDeadline;
  newDueDate: string;
  resendSentOffsets: boolean;
  rules: ReminderScheduleRule[];
  logs: NotificationDispatchLog[];
  recipients: StatutoryRecipientSnapshot[];
  todayStr?: string;
}): ExtensionImpactPreview {
  const {
    deadline,
    newDueDate,
    resendSentOffsets,
    rules,
    logs,
    recipients,
    todayStr = getTodayJalaliString(),
  } = params;

  const affected = recipients.filter((r) =>
    doesDeadlineApplyToEntityTypes(deadline.audience, r.entityTypes),
  );
  const realAffectedCount = affected.filter((r) =>
    r.entityTypes.includes('حقیقی'),
  ).length;
  const legalAffectedCount = affected.filter((r) =>
    r.entityTypes.includes('حقوقی'),
  ).length;

  const deadlineLogs = logs.filter(
    (l) => !l.isTest && l.deadlineId === deadline.id,
  );
  const pendingToCancelCount = deadlineLogs.filter(
    (l) => l.status === 'pending' || l.status === 'skipped_quiet_hours',
  ).length;
  const sentLogs = deadlineLogs.filter((l) => l.status === 'sent');
  const preservedSentCount = sentLogs.length;
  const sentOffsetsInPrevious = Array.from(
    new Set(sentLogs.map((l) => l.offsetDays)),
  ).sort((a, b) => b - a);
  const sentOffsetSet = new Set(sentOffsetsInPrevious);

  const activeOffsets = rules
    .filter((r) => r.enabled)
    .map((r) => r.offsetDays);
  const allPoints = computeOffsetDatesForDeadline(
    newDueDate,
    activeOffsets,
    todayStr,
  );

  const newScheduledOffsets: OffsetSchedulePoint[] = [];
  const skippedAlreadySentOffsets: number[] = [];
  const skippedPastOffsets: number[] = [];

  for (const pt of allPoints) {
    if (!resendSentOffsets && sentOffsetSet.has(pt.offsetDays)) {
      skippedAlreadySentOffsets.push(pt.offsetDays);
      continue;
    }
    if (pt.isPast) {
      skippedPastOffsets.push(pt.offsetDays);
      continue;
    }
    newScheduledOffsets.push(pt);
  }

  return {
    affectedUsersCount: affected.length,
    realAffectedCount,
    legalAffectedCount,
    pendingToCancelCount,
    preservedSentCount,
    sentOffsetsInPrevious,
    newScheduledOffsets,
    skippedAlreadySentOffsets,
    skippedPastOffsets,
    resendSentOffsets,
  };
}

export interface ExtendDeadlineResult {
  updatedDeadline: GlobalStatutoryDeadline;
  updatedLogs: NotificationDispatchLog[];
  revisionLog: DeadlineRevisionLog;
  preview: ExtensionImpactPreview;
}

/**
 * Extends or shifts a statutory deadline, preserves all sent logs,
 * cancels pending logs from prior revisions, records an admin revision log,
 * and schedules new pending entries respecting `resendSentOffsets` (default: false).
 */
export function extendStatutoryDeadline(params: {
  deadline: GlobalStatutoryDeadline;
  newDueDate: string;
  circularRef: string;
  reason: string;
  /** Default false: already-sent offsets from previous revisions are NOT re-sent unless admin opts in. */
  resendSentOffsets?: boolean;
  rules: ReminderScheduleRule[];
  logs: NotificationDispatchLog[];
  recipients: StatutoryRecipientSnapshot[];
  auth: StatutoryAdminAuthAdapter;
  todayStr?: string;
}): ExtendDeadlineResult {
  params.auth.assertPermission('statutory:extend_deadlines');
  const actor = params.auth.getActor();
  const resendSentOffsets = Boolean(params.resendSentOffsets);
  const todayStr = params.todayStr ?? getTodayJalaliString();
  const nowIso = new Date().toISOString();

  const {deadline, newDueDate, circularRef, reason, rules, logs, recipients} =
    params;

  const preview = previewDeadlineExtension({
    deadline,
    newDueDate,
    resendSentOffsets,
    rules,
    logs,
    recipients,
    todayStr,
  });

  const nextRevision = deadline.revisionNumber + 1;
  const updatedDeadline: GlobalStatutoryDeadline = {
    ...deadline,
    revisionNumber: nextRevision,
    currentDueDate: newDueDate,
    circularRef: circularRef.trim() || deadline.circularRef,
    updatedAt: nowIso,
  };

  // Cancel pending/deferred logs from prior revisions; NEVER mutate `sent` logs!
  const updatedLogs: NotificationDispatchLog[] = logs.map((log) => {
    if (
      !log.isTest &&
      log.deadlineId === deadline.id &&
      (log.status === 'pending' || log.status === 'skipped_quiet_hours')
    ) {
      return {
        ...log,
        status: 'cancelled_by_extension',
        errorOrReason: `لغوشده به‌دلیل تمدید سررسید از ${toPersianDigits(deadline.currentDueDate)} به ${toPersianDigits(newDueDate)} (نسخه ${toPersianDigits(nextRevision)})`,
        updatedAt: nowIso,
      };
    }
    return log;
  });

  // Pre-build future pending logs for the new revision respecting resendSentOffsets
  const newPendingLogs = buildPendingLogsForDeadline({
    deadline: updatedDeadline,
    rules,
    existingLogs: updatedLogs,
    recipients,
    todayStr,
    resendSentOffsets,
    nowIso,
  });

  const revisionLog: DeadlineRevisionLog = {
    id: createId('rev'),
    deadlineId: deadline.id,
    previousRevision: deadline.revisionNumber,
    newRevision: nextRevision,
    changeType: 'extended',
    previousDueDate: deadline.currentDueDate,
    newDueDate,
    resendSentOffsets,
    circularRef: circularRef.trim() || deadline.circularRef,
    reason: reason.trim() || 'تمدید / جابه‌جایی سررسید عمومی',
    actorId: actor.id,
    actorName: actor.name,
    affectedUsersCount: preview.affectedUsersCount,
    cancelledPendingCount: preview.pendingToCancelCount,
    preservedSentCount: preview.preservedSentCount,
    createdAt: nowIso,
  };

  return {
    updatedDeadline,
    updatedLogs: [...updatedLogs, ...newPendingLogs],
    revisionLog,
    preview,
  };
}

export function deactivateStatutoryDeadline(params: {
  deadline: GlobalStatutoryDeadline;
  reason: string;
  logs: NotificationDispatchLog[];
  recipients: StatutoryRecipientSnapshot[];
  auth: StatutoryAdminAuthAdapter;
}): {
  updatedDeadline: GlobalStatutoryDeadline;
  updatedLogs: NotificationDispatchLog[];
  revisionLog: DeadlineRevisionLog;
} {
  params.auth.assertPermission('statutory:mutate_deadlines');
  const actor = params.auth.getActor();
  const nowIso = new Date().toISOString();
  const {deadline, reason, logs, recipients} = params;

  const affectedUsersCount = recipients.filter((r) =>
    doesDeadlineApplyToEntityTypes(deadline.audience, r.entityTypes),
  ).length;

  let cancelledPendingCount = 0;
  let preservedSentCount = 0;

  const updatedLogs: NotificationDispatchLog[] = logs.map((log) => {
    if (!log.isTest && log.deadlineId === deadline.id) {
      if (log.status === 'sent') {
        preservedSentCount += 1;
        return log;
      }
      if (log.status === 'pending' || log.status === 'skipped_quiet_hours') {
        cancelledPendingCount += 1;
        return {
          ...log,
          status: 'cancelled_by_deactivation',
          errorOrReason: reason.trim() || 'لغوشده به‌دلیل غیرفعال‌سازی سررسید',
          updatedAt: nowIso,
        };
      }
    }
    return log;
  });

  const nextRevision = deadline.revisionNumber + 1;
  const updatedDeadline: GlobalStatutoryDeadline = {
    ...deadline,
    revisionNumber: nextRevision,
    status: 'inactive',
    updatedAt: nowIso,
  };

  const revisionLog: DeadlineRevisionLog = {
    id: createId('rev'),
    deadlineId: deadline.id,
    previousRevision: deadline.revisionNumber,
    newRevision: nextRevision,
    changeType: 'deactivated',
    previousDueDate: deadline.currentDueDate,
    newDueDate: deadline.currentDueDate,
    reason: reason.trim() || 'غیرفعال‌سازی سررسید عمومی',
    actorId: actor.id,
    actorName: actor.name,
    affectedUsersCount,
    cancelledPendingCount,
    preservedSentCount,
    createdAt: nowIso,
  };

  return {updatedDeadline, updatedLogs, revisionLog};
}

function buildPendingLogsForDeadline(params: {
  deadline: GlobalStatutoryDeadline;
  rules: ReminderScheduleRule[];
  existingLogs: NotificationDispatchLog[];
  recipients: StatutoryRecipientSnapshot[];
  todayStr: string;
  resendSentOffsets: boolean;
  nowIso: string;
}): NotificationDispatchLog[] {
  const {
    deadline,
    rules,
    existingLogs,
    recipients,
    todayStr,
    resendSentOffsets,
    nowIso,
  } = params;
  if (deadline.status !== 'active') return [];

  const sentLogicalKeys = new Set<string>();
  const existingRevisionKeys = new Set<string>();
  for (const l of existingLogs) {
    if (l.isTest || l.deadlineId !== deadline.id) continue;
    existingRevisionKeys.add(l.idempotencyKey);
    if (l.status === 'sent') {
      sentLogicalKeys.add(
        buildLogicalOffsetKey({
          deadlineId: l.deadlineId,
          offsetDays: l.offsetDays,
          userId: l.userId,
          channel: l.channel,
        }),
      );
    }
  }

  const created: NotificationDispatchLog[] = [];
  const enabledRules = rules.filter((r) => r.enabled);
  const offsetPoints = computeOffsetDatesForDeadline(
    deadline.currentDueDate,
    enabledRules.map((r) => r.offsetDays),
    todayStr,
  );
  const ruleByOffset = new Map<number, ReminderScheduleRule>();
  enabledRules.forEach((r) => ruleByOffset.set(r.offsetDays, r));

  const eligibleRecipients = recipients.filter((r) =>
    doesDeadlineApplyToEntityTypes(deadline.audience, r.entityTypes),
  );

  for (const pt of offsetPoints) {
    if (pt.isPast) continue; // Do not generate retroactive flood for already-passed offsets
    const rule = ruleByOffset.get(pt.offsetDays);
    if (!rule) continue;

    for (const user of eligibleRecipients) {
      const channels: ReminderChannel[] = [];
      if (rule.channels.sms) channels.push('sms');
      if (rule.channels.push) channels.push('push');

      for (const channel of channels) {
        const logicalKey = buildLogicalOffsetKey({
          deadlineId: deadline.id,
          offsetDays: pt.offsetDays,
          userId: user.userId,
          channel,
        });
        const idempotencyKey = resendSentOffsets
          ? buildIdempotencyKey({
              deadlineId: deadline.id,
              revisionNumber: deadline.revisionNumber,
              offsetDays: pt.offsetDays,
              userId: user.userId,
              channel,
            })
          : logicalKey;

        if (!resendSentOffsets && sentLogicalKeys.has(logicalKey)) {
          continue; // Already sent in prior revision -> do NOT resend by default
        }
        if (existingRevisionKeys.has(idempotencyKey)) {
          continue;
        }
        existingRevisionKeys.add(idempotencyKey);

        const messageTitle =
          channel === 'push'
            ? renderReminderTemplate(rule.pushTitleTemplate, {
                title: deadline.title,
                dueDate: deadline.currentDueDate,
                daysLeft: pt.offsetDays,
                circularRef: deadline.circularRef,
              })
            : `یادآوری سررسید قانونی (${toPersianDigits(pt.offsetDays)} روز مانده)`;
        const messageBody = renderReminderTemplate(
          channel === 'sms' ? rule.smsTemplate : rule.pushBodyTemplate,
          {
            title: deadline.title,
            dueDate: deadline.currentDueDate,
            daysLeft: pt.offsetDays,
            circularRef: deadline.circularRef,
          },
        );

        created.push({
          id: createId('dlog'),
          idempotencyKey,
          deadlineId: deadline.id,
          deadlineTitle: deadline.title,
          deadlineRevision: deadline.revisionNumber,
          userId: user.userId,
          userName: user.fullName,
          recipientPhone: user.phone,
          channel,
          offsetDays: pt.offsetDays,
          targetDueDate: deadline.currentDueDate,
          scheduledForDate: pt.scheduledDate,
          status: 'pending',
          messageTitle,
          messageBody,
          attemptCount: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  }
  return created;
}

export interface NotificationDispatchAdapter {
  sendSms(params: {
    to: string;
    title: string;
    body: string;
    recipientName?: string;
    isTest?: boolean;
  }): {ok: boolean; error?: string};
  sendPush(params: {
    userId: string;
    title: string;
    body: string;
    isTest?: boolean;
  }): {ok: boolean; error?: string};
}

export interface DispatchCycleSummary {
  updatedLogs: NotificationDispatchLog[];
  sentCount: number;
  deferredQuietHoursCount: number;
  skippedPreferenceCount: number;
  skippedInactiveCount: number;
  skippedAlreadySentCount: number;
  failedCount: number;
  createdCount: number;
}

/**
 * Executes one deterministic reminder dispatch cycle (Cron/Job body).
 * Guarantees idempotency so repeated runs on the same date never send duplicate alerts.
 */
export function runReminderDispatchCycle(params: {
  deadlines: GlobalStatutoryDeadline[];
  rules: ReminderScheduleRule[];
  existingLogs: NotificationDispatchLog[];
  recipients: StatutoryRecipientSnapshot[];
  todayStr: string;
  currentHour: number;
  currentMinute: number;
  adapter: NotificationDispatchAdapter;
  auth: StatutoryAdminAuthAdapter;
  /** Revisions where admin explicitly opted in to re-sending already-sent offsets. */
  resendOptInDeadlineRevisions?: ReadonlySet<string>;
}): DispatchCycleSummary {
  params.auth.assertPermission('statutory:dispatch_reminders');

  const {
    deadlines,
    rules,
    existingLogs,
    recipients,
    todayStr,
    currentHour,
    currentMinute,
    adapter,
    resendOptInDeadlineRevisions,
  } = params;

  const nowIso = new Date().toISOString();
  const workingLogs: NotificationDispatchLog[] = existingLogs.map((l) => ({
    ...l,
  }));

  const existingKeys = new Set<string>();
  const sentKeys = new Set<string>();
  const sentLogicalKeys = new Set<string>();

  for (const l of workingLogs) {
    if (l.isTest) continue;
    existingKeys.add(l.idempotencyKey);
    if (l.status === 'sent') {
      sentKeys.add(l.idempotencyKey);
      sentLogicalKeys.add(
        buildLogicalOffsetKey({
          deadlineId: l.deadlineId,
          offsetDays: l.offsetDays,
          userId: l.userId,
          channel: l.channel,
        }),
      );
    }
  }

  let sentCount = 0;
  let deferredQuietHoursCount = 0;
  let skippedPreferenceCount = 0;
  let skippedInactiveCount = 0;
  let skippedAlreadySentCount = 0;
  let failedCount = 0;
  let createdCount = 0;

  const recipientMap = new Map(recipients.map((r) => [r.userId, r]));
  const deadlineMap = new Map(deadlines.map((d) => [d.id, d]));

  // 1) Process any existing due `pending` or `skipped_quiet_hours` entries first
  for (let i = 0; i < workingLogs.length; i++) {
    const log = workingLogs[i];
    if (log.isTest) continue;
    if (log.status !== 'pending' && log.status !== 'skipped_quiet_hours') {
      continue;
    }
    const deadline = deadlineMap.get(log.deadlineId);
    if (!deadline || deadline.status !== 'active') {
      workingLogs[i] = {
        ...log,
        status: 'cancelled_by_deactivation',
        errorOrReason: 'سررسید غیرفعال یا حذف شده است.',
        updatedAt: nowIso,
      };
      continue;
    }
    // Check if scheduled date matches today
    const cmp = compareJalaliDates(log.scheduledForDate, todayStr);
    if (cmp === null || cmp > 0) continue; // Not due yet
    if (cmp < 0) continue; // Past date — never flood retroactively

    const rule = rules.find((r) => r.offsetDays === log.offsetDays);
    if (!rule || !rule.enabled) continue;

    const user = recipientMap.get(log.userId);
    if (!user || !user.isActive) {
      workingLogs[i] = {
        ...log,
        status: 'skipped_inactive_user',
        errorOrReason: 'کاربر غیرفعال است.',
        updatedAt: nowIso,
      };
      skippedInactiveCount += 1;
      continue;
    }
    const channelAllowed =
      log.channel === 'sms' ? user.allowStatutorySms : user.allowStatutoryPush;
    if (!channelAllowed) {
      workingLogs[i] = {
        ...log,
        status: 'skipped_preference',
        errorOrReason:
          log.channel === 'sms'
            ? 'دریافت پیامک سررسیدهای عمومی توسط کاربر غیرفعال است.'
            : 'دریافت اعلان سررسیدهای عمومی توسط کاربر غیرفعال است.',
        updatedAt: nowIso,
      };
      skippedPreferenceCount += 1;
      continue;
    }
    if (isInQuietHours(currentHour, currentMinute, rule.quietHours)) {
      workingLogs[i] = {
        ...log,
        status: 'skipped_quiet_hours',
        errorOrReason: `خارج از ساعات مجاز ارسال (${toPersianDigits(rule.quietHours.start)} تا ${toPersianDigits(rule.quietHours.end)})`,
        updatedAt: nowIso,
      };
      deferredQuietHoursCount += 1;
      continue;
    }

    const res =
      log.channel === 'sms'
        ? isValidIranMobile(user.phone)
          ? adapter.sendSms({
              to: user.phone,
              title: log.messageTitle,
              body: log.messageBody,
              recipientName: user.fullName,
            })
          : {ok: false, error: 'شماره موبایل نامعتبر است.'}
        : adapter.sendPush({
            userId: user.userId,
            title: log.messageTitle,
            body: log.messageBody,
          });

    if (res.ok) {
      workingLogs[i] = {
        ...log,
        status: 'sent',
        attemptCount: log.attemptCount + 1,
        sentAt: nowIso,
        errorOrReason: undefined,
        updatedAt: nowIso,
      };
      sentKeys.add(log.idempotencyKey);
      sentLogicalKeys.add(
        buildLogicalOffsetKey({
          deadlineId: log.deadlineId,
          offsetDays: log.offsetDays,
          userId: log.userId,
          channel: log.channel,
        }),
      );
      sentCount += 1;
    } else {
      workingLogs[i] = {
        ...log,
        status: 'failed',
        attemptCount: log.attemptCount + 1,
        errorOrReason: res.error || 'خطای ناشناخته در ارسال',
        updatedAt: nowIso,
      };
      failedCount += 1;
    }
  }

  // 2) Evaluate all active deadlines for exact matches on `todayStr`
  for (const deadline of deadlines) {
    if (deadline.status !== 'active') continue;
    const revOptIn = Boolean(
      resendOptInDeadlineRevisions?.has(
        `${deadline.id}::r${deadline.revisionNumber}`,
      ),
    );
    const eligibleRecipients = recipients.filter((r) =>
      doesDeadlineApplyToEntityTypes(deadline.audience, r.entityTypes),
    );

    for (const rule of rules) {
      if (!rule.enabled) continue;
      const scheduledDate = subtractDaysJalali(
        deadline.currentDueDate,
        rule.offsetDays,
      );
      if (!scheduledDate || compareJalaliDates(scheduledDate, todayStr) !== 0) {
        continue;
      }

      const channels: ReminderChannel[] = [];
      if (rule.channels.sms) channels.push('sms');
      if (rule.channels.push) channels.push('push');

      for (const user of eligibleRecipients) {
        for (const channel of channels) {
          const logicalKey = buildLogicalOffsetKey({
            deadlineId: deadline.id,
            offsetDays: rule.offsetDays,
            userId: user.userId,
            channel,
          });
          const idempotencyKey = revOptIn
            ? buildIdempotencyKey({
                deadlineId: deadline.id,
                revisionNumber: deadline.revisionNumber,
                offsetDays: rule.offsetDays,
                userId: user.userId,
                channel,
              })
            : logicalKey;

          // Atomic duplicate guard
          if (sentKeys.has(idempotencyKey) || existingKeys.has(idempotencyKey)) {
            continue;
          }
          if (!revOptIn && sentLogicalKeys.has(logicalKey)) {
            skippedAlreadySentCount += 1;
            continue;
          }

          const messageTitle =
            channel === 'push'
              ? renderReminderTemplate(rule.pushTitleTemplate, {
                  title: deadline.title,
                  dueDate: deadline.currentDueDate,
                  daysLeft: rule.offsetDays,
                  circularRef: deadline.circularRef,
                })
              : `یادآوری سررسید قانونی (${toPersianDigits(rule.offsetDays)} روز مانده)`;
          const messageBody = renderReminderTemplate(
            channel === 'sms' ? rule.smsTemplate : rule.pushBodyTemplate,
            {
              title: deadline.title,
              dueDate: deadline.currentDueDate,
              daysLeft: rule.offsetDays,
              circularRef: deadline.circularRef,
            },
          );

          const baseLog: NotificationDispatchLog = {
            id: createId('dlog'),
            idempotencyKey,
            deadlineId: deadline.id,
            deadlineTitle: deadline.title,
            deadlineRevision: deadline.revisionNumber,
            userId: user.userId,
            userName: user.fullName,
            recipientPhone: user.phone,
            channel,
            offsetDays: rule.offsetDays,
            targetDueDate: deadline.currentDueDate,
            scheduledForDate: scheduledDate,
            status: 'pending',
            messageTitle,
            messageBody,
            attemptCount: 0,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          if (!user.isActive) {
            baseLog.status = 'skipped_inactive_user';
            baseLog.errorOrReason = 'کاربر غیرفعال است.';
            skippedInactiveCount += 1;
          } else {
            const channelAllowed =
              channel === 'sms'
                ? user.allowStatutorySms
                : user.allowStatutoryPush;
            if (!channelAllowed) {
              baseLog.status = 'skipped_preference';
              baseLog.errorOrReason =
                channel === 'sms'
                  ? 'دریافت پیامک سررسیدهای عمومی توسط کاربر غیرفعال است.'
                  : 'دریافت اعلان سررسیدهای عمومی توسط کاربر غیرفعال است.';
              skippedPreferenceCount += 1;
            } else if (
              isInQuietHours(currentHour, currentMinute, rule.quietHours)
            ) {
              baseLog.status = 'skipped_quiet_hours';
              baseLog.errorOrReason = `خارج از ساعات مجاز ارسال (${toPersianDigits(rule.quietHours.start)} تا ${toPersianDigits(rule.quietHours.end)})`;
              deferredQuietHoursCount += 1;
            } else {
              const res =
                channel === 'sms'
                  ? isValidIranMobile(user.phone)
                    ? adapter.sendSms({
                        to: user.phone,
                        title: messageTitle,
                        body: messageBody,
                        recipientName: user.fullName,
                      })
                    : {ok: false, error: 'شماره موبایل نامعتبر است.'}
                  : adapter.sendPush({
                      userId: user.userId,
                      title: messageTitle,
                      body: messageBody,
                    });

              baseLog.attemptCount = 1;
              if (res.ok) {
                baseLog.status = 'sent';
                baseLog.sentAt = nowIso;
                sentKeys.add(idempotencyKey);
                sentLogicalKeys.add(logicalKey);
                sentCount += 1;
              } else {
                baseLog.status = 'failed';
                baseLog.errorOrReason = res.error || 'خطای ناشناخته در ارسال';
                failedCount += 1;
              }
            }
          }

          existingKeys.add(idempotencyKey);
          workingLogs.push(baseLog);
          createdCount += 1;
        }
      }
    }
  }

  return {
    updatedLogs: workingLogs,
    sentCount,
    deferredQuietHoursCount,
    skippedPreferenceCount,
    skippedInactiveCount,
    skippedAlreadySentCount,
    failedCount,
    createdCount,
  };
}

export function getPeriodRecurrenceCountDefault(period: StatutoryPeriod): number {
  switch (period) {
    case 'monthly':
      return 11; // Total 12 months
    case 'quarterly':
      return 3; // Total 4 seasons
    case 'annual':
      return 2; // Total 3 years
    case 'none':
    default:
      return 0;
  }
}
