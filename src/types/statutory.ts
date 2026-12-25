import {EntityType} from './tax';

export type StatutoryTaxCategory =
  | 'عملکرد'
  | 'ارزش افزوده'
  | 'حقوق'
  | 'تکلیفی'
  | 'فهرست معاملات'
  | 'سامانه مؤدیان'
  | 'سایر تکالیف قانونی';

export const STATUTORY_TAX_CATEGORIES: readonly StatutoryTaxCategory[] = [
  'عملکرد',
  'ارزش افزوده',
  'حقوق',
  'تکلیفی',
  'فهرست معاملات',
  'سامانه مؤدیان',
  'سایر تکالیف قانونی',
] as const;

export type StatutoryPeriod = 'none' | 'monthly' | 'quarterly' | 'annual';

export const STATUTORY_PERIOD_OPTIONS: readonly {
  value: StatutoryPeriod;
  label: string;
}[] = [
  {value: 'none', label: 'بدون تکرار (موردی)'},
  {value: 'monthly', label: 'ماهانه'},
  {value: 'quarterly', label: 'فصلی'},
  {value: 'annual', label: 'سالانه'},
];

export type StatutoryAudience = 'all' | 'real' | 'legal';

export const STATUTORY_AUDIENCE_OPTIONS: readonly {
  value: StatutoryAudience;
  label: string;
}[] = [
  {value: 'all', label: 'همه مؤدیان (حقیقی و حقوقی)'},
  {value: 'real', label: 'اشخاص حقیقی'},
  {value: 'legal', label: 'اشخاص حقوقی'},
];

export type StatutoryPriority = 'normal' | 'important' | 'critical';

export const STATUTORY_PRIORITY_OPTIONS: readonly {
  value: StatutoryPriority;
  label: string;
}[] = [
  {value: 'normal', label: 'عادی'},
  {value: 'important', label: 'مهم'},
  {value: 'critical', label: 'بحرانی'},
];

export type StatutoryStatus = 'active' | 'inactive';

export type ReminderChannel = 'sms' | 'push';

export const LOCKED_SYSTEM_OFFSETS = [30, 14, 7, 3, 0] as const;
export type LockedSystemOffset = (typeof LOCKED_SYSTEM_OFFSETS)[number];

export interface GlobalStatutoryDeadline {
  id: string;
  revisionNumber: number;
  title: string;
  category: StatutoryTaxCategory;
  /** Current active Jalali due date (YYYY/MM/DD). */
  currentDueDate: string;
  /** Initial Jalali due date when first created (YYYY/MM/DD). */
  originalDueDate: string;
  period: StatutoryPeriod;
  audience: StatutoryAudience;
  priority: StatutoryPriority;
  status: StatutoryStatus;
  circularRef: string;
  notes: string;
  /** Shared across generated recurring occurrences. */
  seriesId?: string;
  /** True when a 30 Esfand date was clamped to 29 Esfand in a non-leap year. */
  leapClampedFromEsfand30?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DeadlineRevisionChangeType =
  | 'created'
  | 'updated'
  | 'extended'
  | 'deactivated'
  | 'reactivated';

export interface DeadlineRevisionLog {
  id: string;
  deadlineId: string;
  previousRevision: number;
  newRevision: number;
  changeType: DeadlineRevisionChangeType;
  previousDueDate?: string;
  newDueDate?: string;
  resendSentOffsets?: boolean;
  circularRef?: string;
  reason: string;
  actorId: string;
  actorName: string;
  affectedUsersCount: number;
  cancelledPendingCount: number;
  preservedSentCount: number;
  createdAt: string;
}

export interface QuietHoursConfig {
  enabled: boolean;
  /** Inclusive start hour/minute in local Tehran time (HH:mm), e.g. '08:00'. */
  start: string;
  /** Exclusive end hour/minute in local Tehran time (HH:mm), e.g. '21:00'. */
  end: string;
}

export interface ReminderScheduleRule {
  id: string;
  offsetDays: number;
  /** True for the 5 system-locked offsets (30, 14, 7, 3, 0). Cannot be deleted. */
  isSystemDefault: boolean;
  enabled: boolean;
  channels: {
    sms: boolean;
    push: boolean;
  };
  smsTemplate: string;
  pushTitleTemplate: string;
  pushBodyTemplate: string;
  quietHours: QuietHoursConfig;
}

export type DispatchStatus =
  | 'pending'
  | 'sent'
  | 'failed'
  | 'cancelled_by_extension'
  | 'cancelled_by_deactivation'
  | 'skipped_quiet_hours'
  | 'skipped_preference'
  | 'skipped_inactive_user'
  | 'skipped_already_sent';

export interface NotificationDispatchLog {
  id: string;
  idempotencyKey: string;
  deadlineId: string;
  deadlineTitle: string;
  deadlineRevision: number;
  userId: string;
  userName?: string;
  recipientPhone?: string;
  channel: ReminderChannel;
  offsetDays: number;
  targetDueDate: string;
  scheduledForDate: string;
  status: DispatchStatus;
  messageTitle: string;
  messageBody: string;
  errorOrReason?: string;
  attemptCount: number;
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
  isTest?: boolean;
}

export interface UserStatutoryPreference {
  userId: string;
  allowStatutorySms: boolean;
  allowStatutoryPush: boolean;
  isActive: boolean;
  updatedAt: string;
}

export interface StatutoryRecipientSnapshot {
  userId: string;
  fullName: string;
  phone: string;
  entityTypes: EntityType[];
  isActive: boolean;
  allowStatutorySms: boolean;
  allowStatutoryPush: boolean;
}

export type StatutoryAdminRole = 'platform_admin' | 'customer';

export type StatutoryAdminPermission =
  | 'statutory:read_admin'
  | 'statutory:mutate_deadlines'
  | 'statutory:extend_deadlines'
  | 'statutory:manage_rules'
  | 'statutory:dispatch_reminders';

export interface StatutoryAdminActor {
  id: string;
  name: string;
  role: StatutoryAdminRole;
}

/**
 * Isolated RBAC guard interface ready to be backed by server-side auth/JWT.
 */
export interface StatutoryAdminAuthAdapter {
  getActor(): StatutoryAdminActor;
  hasPermission(permission: StatutoryAdminPermission): boolean;
  canAccessAdmin(): boolean;
  assertPermission(permission: StatutoryAdminPermission): void;
}

export interface StatutoryStoreSnapshot {
  deadlines: GlobalStatutoryDeadline[];
  revisions: DeadlineRevisionLog[];
  rules: ReminderScheduleRule[];
  dispatchLogs: NotificationDispatchLog[];
  userPreferences: Record<string, UserStatutoryPreference>;
}

/**
 * Repository adapter interface so localStorage can be swapped for Firestore/SQL/API later.
 */
export interface StatutoryRepository {
  loadSnapshot(): StatutoryStoreSnapshot;
  saveDeadlines(deadlines: GlobalStatutoryDeadline[]): void;
  saveRevisions(revisions: DeadlineRevisionLog[]): void;
  saveRules(rules: ReminderScheduleRule[]): void;
  saveDispatchLogs(logs: NotificationDispatchLog[]): void;
  saveUserPreferences(prefs: Record<string, UserStatutoryPreference>): void;
  resetAll?(): void;
}

export function getStatutoryAudienceLabel(audience: StatutoryAudience): string {
  switch (audience) {
    case 'real':
      return 'اشخاص حقیقی';
    case 'legal':
      return 'اشخاص حقوقی';
    case 'all':
    default:
      return 'همه مؤدیان';
  }
}

export function getStatutoryPeriodLabel(period: StatutoryPeriod): string {
  switch (period) {
    case 'monthly':
      return 'ماهانه';
    case 'quarterly':
      return 'فصلی';
    case 'annual':
      return 'سالانه';
    case 'none':
    default:
      return 'موردی';
  }
}

export function getStatutoryPriorityLabel(priority: StatutoryPriority): string {
  switch (priority) {
    case 'critical':
      return 'بحرانی';
    case 'important':
      return 'مهم';
    case 'normal':
    default:
      return 'عادی';
  }
}

export function getDispatchStatusLabel(status: DispatchStatus): string {
  switch (status) {
    case 'pending':
      return 'در انتظار ارسال';
    case 'sent':
      return 'ارسال‌شده';
    case 'failed':
      return 'ناموفق';
    case 'cancelled_by_extension':
      return 'لغوشده (تمدید سررسید)';
    case 'cancelled_by_deactivation':
      return 'لغوشده (غیرفعال‌سازی)';
    case 'skipped_quiet_hours':
      return 'در انتظار (ساعت سکوت)';
    case 'skipped_preference':
      return 'ردشده (تنظیمات کاربر)';
    case 'skipped_inactive_user':
      return 'ردشده (کاربر غیرفعال)';
    case 'skipped_already_sent':
      return 'ارسال‌شده در نسخه قبل';
    default:
      return status;
  }
}
