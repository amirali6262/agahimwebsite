import {
  DeadlineRevisionLog,
  GlobalStatutoryDeadline,
  LOCKED_SYSTEM_OFFSETS,
  NotificationDispatchLog,
  QuietHoursConfig,
  ReminderScheduleRule,
  StatutoryAdminActor,
  StatutoryAdminAuthAdapter,
  StatutoryAdminPermission,
  StatutoryRepository,
  StatutoryStoreSnapshot,
  UserStatutoryPreference,
} from '../types/statutory';
import {getTodayJalali} from './jalali';

export const STATUTORY_STORAGE_KEYS = {
  deadlines: 'agahim_statutory_deadlines_v1',
  revisions: 'agahim_statutory_revisions_v1',
  rules: 'agahim_statutory_rules_v1',
  dispatchLogs: 'agahim_statutory_dispatch_logs_v1',
  userPreferences: 'agahim_statutory_user_prefs_v1',
} as const;

export const DEFAULT_QUIET_HOURS: QuietHoursConfig = {
  enabled: true,
  start: '08:00',
  end: '21:00',
};

export function createDefaultReminderRules(): ReminderScheduleRule[] {
  return LOCKED_SYSTEM_OFFSETS.map((offsetDays) => ({
    id: `rule_sys_${offsetDays}`,
    offsetDays,
    isSystemDefault: true,
    enabled: true,
    channels: {
      sms: true,
      push: true,
    },
    smsTemplate:
      offsetDays === 0
        ? 'آگاهیم: امروز آخرین مهلت «{title}» ({dueDate}) است. مرجع: {circularRef}'
        : 'آگاهیم: {daysLeft} روز تا سررسید «{title}» ({dueDate}) باقی مانده است. مرجع: {circularRef}',
    pushTitleTemplate:
      offsetDays === 0
        ? 'آخرین مهلت قانونی امروز: {title}'
        : 'یادآوری سررسید قانونی ({daysLeft} روز مانده)',
    pushBodyTemplate:
      offsetDays === 0
        ? 'مهلت «{title}» در تاریخ {dueDate} به پایان می‌رسد. ({circularRef})'
        : 'سررسید عمومی «{title}» در تاریخ {dueDate} است. لطفاً اقدامات لازم را بررسی کنید.',
    quietHours: {...DEFAULT_QUIET_HOURS},
  }));
}

export function createSeedStatutoryDeadlines(): GlobalStatutoryDeadline[] {
  const {jy} = getTodayJalali();
  const now = new Date().toISOString();
  return [
    {
      id: `stat_seed_perf_real_${jy}`,
      revisionNumber: 1,
      title: `مهلت ارسال اظهارنامه عملکرد اشخاص حقیقی ${jy - 1}`,
      category: 'عملکرد',
      currentDueDate: `${jy}/03/31`,
      originalDueDate: `${jy}/03/31`,
      period: 'annual',
      audience: 'real',
      priority: 'critical',
      status: 'active',
      circularRef: 'ماده ۱۰۰ و ۱۱۰ ق.م.م',
      notes: 'تکلیف عمومی سالانه صاحبان مشاغل و اشخاص حقیقی.',
      seriesId: 'series_perf_real',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `stat_seed_perf_legal_${jy}`,
      revisionNumber: 1,
      title: `مهلت ارسال اظهارنامه عملکرد اشخاص حقوقی ${jy - 1}`,
      category: 'عملکرد',
      currentDueDate: `${jy}/04/31`,
      originalDueDate: `${jy}/04/31`,
      period: 'annual',
      audience: 'legal',
      priority: 'critical',
      status: 'active',
      circularRef: 'ماده ۱۱۰ ق.م.م',
      notes: 'حداکثر ۴ ماه پس از پایان سال مالی (منطبق با پایان تیرماه).',
      seriesId: 'series_perf_legal',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `stat_seed_vat_q1_${jy}`,
      revisionNumber: 1,
      title: `اظهارنامه ارزش افزوده دوره بهار ${jy}`,
      category: 'ارزش افزوده',
      currentDueDate: `${jy}/04/15`,
      originalDueDate: `${jy}/04/15`,
      period: 'quarterly',
      audience: 'all',
      priority: 'important',
      status: 'active',
      circularRef: 'قانون مالیات بر ارزش افزوده ۱۴۰۰',
      notes: 'مهلت قانونی تسلیم و پرداخت فصل بهار.',
      seriesId: 'series_vat_quarterly',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `stat_seed_tx_list_q1_${jy}`,
      revisionNumber: 1,
      title: `ارسال فهرست معاملات فصلی بهار ${jy}`,
      category: 'فهرست معاملات',
      currentDueDate: `${jy}/05/15`,
      originalDueDate: `${jy}/05/15`,
      period: 'quarterly',
      audience: 'all',
      priority: 'important',
      status: 'active',
      circularRef: 'ماده ۱۶۹ ق.م.م',
      notes: 'مهلت ۴۵ روز پس از پایان فصل بهار.',
      seriesId: 'series_tx_quarterly',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `stat_seed_payroll_${jy}_10`,
      revisionNumber: 1,
      title: `ارسال لیست و پرداخت مالیات حقوق دی‌ماه ${jy}`,
      category: 'حقوق',
      currentDueDate: `${jy}/10/30`,
      originalDueDate: `${jy}/10/30`,
      period: 'monthly',
      audience: 'all',
      priority: 'important',
      status: 'active',
      circularRef: 'ماده ۸۶ ق.م.م',
      notes: 'مهلت پرداخت و ارسال لیست حقوق ماهانه کارفرمایان.',
      seriesId: 'series_payroll_monthly',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `stat_seed_moadian_${jy}_10`,
      revisionNumber: 1,
      title: `مهلت ثبت و اصلاح صورتحساب‌های سامانه مؤدیان (دی‌ماه ${jy})`,
      category: 'سامانه مؤدیان',
      currentDueDate: `${jy}/11/12`,
      originalDueDate: `${jy}/11/12`,
      period: 'monthly',
      audience: 'all',
      priority: 'normal',
      status: 'active',
      circularRef: 'قانون پایانه‌های فروشگاهی و سامانه مؤدیان',
      notes: 'بازه قانونی تأیید یا رد صورتحساب‌های الکترونیکی در کارپوشه.',
      seriesId: 'series_moadian_monthly',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function createLocalStorageStatutoryRepository(options?: {
  seedDefaults?: boolean;
}): StatutoryRepository {
  const seedDefaults = options?.seedDefaults ?? true;

  return {
    loadSnapshot(): StatutoryStoreSnapshot {
      const rawDeadlines = safeReadJson<GlobalStatutoryDeadline[] | null>(
        STATUTORY_STORAGE_KEYS.deadlines,
        null,
      );
      const deadlines =
        rawDeadlines !== null
          ? rawDeadlines
          : seedDefaults
            ? createSeedStatutoryDeadlines()
            : [];
      if (rawDeadlines === null && seedDefaults) {
        safeWriteJson(STATUTORY_STORAGE_KEYS.deadlines, deadlines);
      }

      const rawRules = safeReadJson<ReminderScheduleRule[] | null>(
        STATUTORY_STORAGE_KEYS.rules,
        null,
      );
      const rules =
        rawRules && rawRules.length > 0
          ? rawRules
          : createDefaultReminderRules();
      if (!rawRules || rawRules.length === 0) {
        safeWriteJson(STATUTORY_STORAGE_KEYS.rules, rules);
      }

      return {
        deadlines,
        revisions: safeReadJson<DeadlineRevisionLog[]>(
          STATUTORY_STORAGE_KEYS.revisions,
          [],
        ),
        rules,
        dispatchLogs: safeReadJson<NotificationDispatchLog[]>(
          STATUTORY_STORAGE_KEYS.dispatchLogs,
          [],
        ),
        userPreferences: safeReadJson<Record<string, UserStatutoryPreference>>(
          STATUTORY_STORAGE_KEYS.userPreferences,
          {},
        ),
      };
    },
    saveDeadlines(deadlines) {
      safeWriteJson(STATUTORY_STORAGE_KEYS.deadlines, deadlines);
    },
    saveRevisions(revisions) {
      safeWriteJson(STATUTORY_STORAGE_KEYS.revisions, revisions);
    },
    saveRules(rules) {
      safeWriteJson(STATUTORY_STORAGE_KEYS.rules, rules);
    },
    saveDispatchLogs(logs) {
      safeWriteJson(STATUTORY_STORAGE_KEYS.dispatchLogs, logs);
    },
    saveUserPreferences(prefs) {
      safeWriteJson(STATUTORY_STORAGE_KEYS.userPreferences, prefs);
    },
    resetAll() {
      try {
        if (typeof localStorage === 'undefined') return;
        Object.values(STATUTORY_STORAGE_KEYS).forEach((k) =>
          localStorage.removeItem(k),
        );
      } catch {
        // Ignore
      }
    },
  };
}

export function createInMemoryStatutoryRepository(
  initial?: Partial<StatutoryStoreSnapshot>,
): StatutoryRepository {
  let state: StatutoryStoreSnapshot = {
    deadlines: initial?.deadlines ? [...initial.deadlines] : [],
    revisions: initial?.revisions ? [...initial.revisions] : [],
    rules: initial?.rules ? [...initial.rules] : createDefaultReminderRules(),
    dispatchLogs: initial?.dispatchLogs ? [...initial.dispatchLogs] : [],
    userPreferences: initial?.userPreferences
      ? {...initial.userPreferences}
      : {},
  };
  return {
    loadSnapshot: () => ({
      deadlines: [...state.deadlines],
      revisions: [...state.revisions],
      rules: [...state.rules],
      dispatchLogs: [...state.dispatchLogs],
      userPreferences: {...state.userPreferences},
    }),
    saveDeadlines: (deadlines) => {
      state = {...state, deadlines: [...deadlines]};
    },
    saveRevisions: (revisions) => {
      state = {...state, revisions: [...revisions]};
    },
    saveRules: (rules) => {
      state = {...state, rules: [...rules]};
    },
    saveDispatchLogs: (dispatchLogs) => {
      state = {...state, dispatchLogs: [...dispatchLogs]};
    },
    saveUserPreferences: (userPreferences) => {
      state = {...state, userPreferences: {...userPreferences}};
    },
  };
}

const ROLE_PERMISSIONS: Record<
  StatutoryAdminActor['role'],
  ReadonlySet<StatutoryAdminPermission>
> = {
  platform_admin: new Set<StatutoryAdminPermission>([
    'statutory:read_admin',
    'statutory:mutate_deadlines',
    'statutory:extend_deadlines',
    'statutory:manage_rules',
    'statutory:dispatch_reminders',
  ]),
  customer: new Set<StatutoryAdminPermission>(),
};

/**
 * Isolated RBAC guard factory. In a server-backed phase, replace the actor provider
 * with verified session/JWT claims without modifying UI or engine call sites.
 */
export function createStatutoryAdminAuthAdapter(
  getActorFn: () => StatutoryAdminActor,
): StatutoryAdminAuthAdapter {
  const hasPermission = (permission: StatutoryAdminPermission) => {
    const actor = getActorFn();
    return ROLE_PERMISSIONS[actor.role]?.has(permission) ?? false;
  };
  return {
    getActor: getActorFn,
    hasPermission,
    canAccessAdmin: () => hasPermission('statutory:read_admin'),
    assertPermission(permission) {
      if (!hasPermission(permission)) {
        throw new Error(
          `دسترسی غیرمجاز: نقش فعلی مجوز «${permission}» را ندارد.`,
        );
      }
    },
  };
}

export function getDefaultUserStatutoryPreference(
  userId: string,
): UserStatutoryPreference {
  return {
    userId,
    allowStatutorySms: true,
    allowStatutoryPush: true,
    isActive: true,
    updatedAt: new Date().toISOString(),
  };
}

export const defaultStatutoryRepository =
  createLocalStorageStatutoryRepository({seedDefaults: true});
