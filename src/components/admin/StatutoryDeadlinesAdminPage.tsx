import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  MessageSquare,
  Play,
  Plus,
  ScrollText,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {Business, CustomerProfile} from '../../types/tax';
import {
  DeadlineRevisionLog,
  getDispatchStatusLabel,
  getStatutoryAudienceLabel,
  getStatutoryPeriodLabel,
  getStatutoryPriorityLabel,
  GlobalStatutoryDeadline,
  NotificationDispatchLog,
  ReminderChannel,
  ReminderScheduleRule,
  STATUTORY_AUDIENCE_OPTIONS,
  STATUTORY_PERIOD_OPTIONS,
  STATUTORY_PRIORITY_OPTIONS,
  STATUTORY_TAX_CATEGORIES,
  StatutoryAdminAuthAdapter,
  StatutoryAudience,
  StatutoryPeriod,
  StatutoryPriority,
  StatutoryTaxCategory,
  UserStatutoryPreference,
} from '../../types/statutory';
import {
  buildRecipientSnapshots,
  deactivateStatutoryDeadline,
  estimatePersianSmsSegments,
  extendStatutoryDeadline,
  generateRecurringDeadlines,
  NotificationDispatchAdapter,
  renderReminderTemplate,
  runReminderDispatchCycle,
} from '../../utils/statutoryEngine';
import {createId} from '../../utils/ids';
import {
  formatJalaliDate,
  getJalaliMonthDays,
  getJalaliWeekdayIndex,
  getTodayJalali,
  getTodayJalaliString,
  JALALI_MONTH_NAMES,
  JALALI_YEAR_MAX,
  JALALI_YEAR_MIN,
  parseJalaliString,
  PERSIAN_WEEKDAYS_SHORT,
  toPersianDigits,
} from '../../utils/jalali';
import {
  StatutoryDeadlineModal,
  StatutoryModalMode,
} from './StatutoryDeadlineModal';

type AdminTab = 'calendar' | 'rules' | 'logs';

interface StatutoryDeadlinesAdminPageProps {
  deadlines: GlobalStatutoryDeadline[];
  revisions: DeadlineRevisionLog[];
  rules: ReminderScheduleRule[];
  dispatchLogs: NotificationDispatchLog[];
  userPreferences: Record<string, UserStatutoryPreference>;
  customers: CustomerProfile[];
  businesses: Business[];
  auth: StatutoryAdminAuthAdapter;
  dispatchAdapter: NotificationDispatchAdapter;
  onChangeDeadlines: (next: GlobalStatutoryDeadline[]) => void;
  onChangeRevisions: (next: DeadlineRevisionLog[]) => void;
  onChangeRules: (next: ReminderScheduleRule[]) => void;
  onChangeDispatchLogs: (next: NotificationDispatchLog[]) => void;
  onTestPushPreview?: (title: string, body: string) => void;
  onBack: () => void;
}

export const StatutoryDeadlinesAdminPage: React.FC<
  StatutoryDeadlinesAdminPageProps
> = ({
  deadlines,
  revisions,
  rules,
  dispatchLogs,
  userPreferences,
  customers,
  businesses,
  auth,
  dispatchAdapter,
  onChangeDeadlines,
  onChangeRevisions,
  onChangeRules,
  onChangeDispatchLogs,
  onTestPushPreview,
  onBack,
}) => {
  const canAccess = auth.canAccessAdmin();
  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();

  const [tab, setTab] = useState<AdminTab>('calendar');
  const [viewYear, setViewYear] = useState(today.jy);
  const [viewMonth, setViewMonth] = useState(today.jm);

  // Calendar filters
  const [filterCategory, setFilterCategory] = useState<
    StatutoryTaxCategory | 'all'
  >('all');
  const [filterPeriod, setFilterPeriod] = useState<StatutoryPeriod | 'all'>(
    'all',
  );
  const [filterAudience, setFilterAudience] = useState<
    StatutoryAudience | 'all'
  >('all');
  const [filterPriority, setFilterPriority] = useState<
    StatutoryPriority | 'all'
  >('all');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'active' | 'inactive'
  >('all');

  // Modal state
  const [modalState, setModalState] = useState<{
    mode: StatutoryModalMode;
    initialDate?: string;
    deadline?: GlobalStatutoryDeadline | null;
  } | null>(null);

  // Rules & test send state
  const [selectedRuleId, setSelectedRuleId] = useState<string>(
    rules[0]?.id ?? 'rule_sys_30',
  );
  const [testPhone, setTestPhone] = useState('09120000000');
  const [statusNotice, setStatusNotice] = useState<string>('');

  // Log filters
  const [logStatusFilter, setLogStatusFilter] = useState<string>('all');
  const [logChannelFilter, setLogChannelFilter] = useState<
    ReminderChannel | 'all'
  >('all');
  const [logOffsetFilter, setLogOffsetFilter] = useState<string>('all');
  const [logSearch, setLogSearch] = useState<string>('');

  const recipients = useMemo(
    () =>
      buildRecipientSnapshots({
        customers,
        businesses,
        userPreferences,
      }),
    [customers, businesses, userPreferences],
  );

  const filteredDeadlines = useMemo(() => {
    return deadlines.filter((d) => {
      if (filterCategory !== 'all' && d.category !== filterCategory) return false;
      if (filterPeriod !== 'all' && d.period !== filterPeriod) return false;
      if (filterAudience !== 'all' && d.audience !== filterAudience) return false;
      if (filterPriority !== 'all' && d.priority !== filterPriority) return false;
      if (filterStatus !== 'all' && d.status !== filterStatus) return false;
      return true;
    });
  }, [
    deadlines,
    filterCategory,
    filterPeriod,
    filterAudience,
    filterPriority,
    filterStatus,
  ]);

  const deadlinesByDate = useMemo(() => {
    const map = new Map<string, GlobalStatutoryDeadline[]>();
    for (const d of filteredDeadlines) {
      const parsed = parseJalaliString(d.currentDueDate);
      if (!parsed || parsed.jy !== viewYear || parsed.jm !== viewMonth) {
        continue;
      }
      const key = formatJalaliDate(parsed.jy, parsed.jm, parsed.jd);
      const list = map.get(key) ?? [];
      list.push(d);
      map.set(key, list);
    }
    return map;
  }, [filteredDeadlines, viewYear, viewMonth]);

  const logStats = useMemo(() => {
    let sent = 0;
    let pending = 0;
    let failed = 0;
    let cancelled = 0;
    for (const l of dispatchLogs) {
      if (l.status === 'sent') sent += 1;
      else if (l.status === 'pending' || l.status === 'skipped_quiet_hours') {
        pending += 1;
      } else if (l.status === 'failed') failed += 1;
      else if (
        l.status === 'cancelled_by_extension' ||
        l.status === 'cancelled_by_deactivation'
      ) {
        cancelled += 1;
      }
    }
    return {sent, pending, failed, cancelled};
  }, [dispatchLogs]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return dispatchLogs
      .filter((l) => {
        if (logStatusFilter !== 'all' && l.status !== logStatusFilter) {
          return false;
        }
        if (logChannelFilter !== 'all' && l.channel !== logChannelFilter) {
          return false;
        }
        if (
          logOffsetFilter !== 'all' &&
          String(l.offsetDays) !== logOffsetFilter
        ) {
          return false;
        }
        if (
          q &&
          !`${l.deadlineTitle} ${l.userName ?? ''} ${l.recipientPhone ?? ''} ${l.idempotencyKey}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [
    dispatchLogs,
    logStatusFilter,
    logChannelFilter,
    logOffsetFilter,
    logSearch,
  ]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(''), 4000);
  };

  if (!canAccess) {
    return (
      <div
        dir="rtl"
        className="max-w-xl mx-auto my-12 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-error)]/35 p-6 text-center space-y-3"
      >
        <ShieldCheck className="w-10 h-10 text-[var(--p-error-text)] mx-auto" />
        <h2 className="text-base font-bold text-[var(--p-text)]">
          دسترسی محدود به ادمین پلتفرم
        </h2>
        <p className="text-xs text-[var(--p-text-muted)] leading-relaxed">
          حساب کاربری فعلی مجوز مشاهده یا مدیریت تقویم سررسیدهای عمومی قانونی را ندارد.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] px-4 py-2 text-xs font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت</span>
        </button>
      </div>
    );
  }

  const daysInMonth = getJalaliMonthDays(viewYear, viewMonth);
  const firstWeekday = getJalaliWeekdayIndex(viewYear, viewMonth, 1);
  const activeRule =
    rules.find((r) => r.id === selectedRuleId) ?? rules[0] ?? null;

  const sampleVars = {
    title:
      deadlines.find((d) => d.status === 'active')?.title ??
      'اظهارنامه ارزش افزوده دوره پاییز',
    dueDate:
      deadlines.find((d) => d.status === 'active')?.currentDueDate ?? todayStr,
    daysLeft: activeRule?.offsetDays ?? 30,
    circularRef: 'ماده ۱۱۰ ق.م.م',
  };

  const previewSmsText = activeRule
    ? renderReminderTemplate(activeRule.smsTemplate, sampleVars)
    : '';
  const smsSegments = estimatePersianSmsSegments(previewSmsText);
  const previewPushTitle = activeRule
    ? renderReminderTemplate(activeRule.pushTitleTemplate, sampleVars)
    : '';
  const previewPushBody = activeRule
    ? renderReminderTemplate(activeRule.pushBodyTemplate, sampleVars)
    : '';

  const handleCreate = (params: {
    title: string;
    category: StatutoryTaxCategory;
    dueDate: string;
    period: StatutoryPeriod;
    audience: StatutoryAudience;
    priority: StatutoryPriority;
    circularRef: string;
    notes: string;
    repeatCount: number;
  }) => {
    auth.assertPermission('statutory:mutate_deadlines');
    const actor = auth.getActor();
    const nowIso = new Date().toISOString();
    const base: GlobalStatutoryDeadline = {
      id: createId('stat'),
      revisionNumber: 1,
      title: params.title,
      category: params.category,
      currentDueDate: params.dueDate,
      originalDueDate: params.dueDate,
      period: params.period,
      audience: params.audience,
      priority: params.priority,
      status: 'active',
      circularRef: params.circularRef,
      notes: params.notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const generated =
      params.repeatCount > 0
        ? generateRecurringDeadlines(base, params.repeatCount)
        : [];
    const createdAll = generated.length
      ? [{...base, seriesId: generated[0].seriesId}, ...generated]
      : [base];
    const newRevs: DeadlineRevisionLog[] = createdAll.map((d) => ({
      id: createId('rev'),
      deadlineId: d.id,
      previousRevision: 0,
      newRevision: 1,
      changeType: 'created',
      newDueDate: d.currentDueDate,
      circularRef: d.circularRef,
      reason: d.leapClampedFromEsfand30
        ? 'ایجاد سررسید (تنظیم خودکار ۳۰ اسفند به ۲۹ اسفند در سال غیرکبیسه)'
        : 'ثبت سررسید عمومی جدید',
      actorId: actor.id,
      actorName: actor.name,
      affectedUsersCount: recipients.length,
      cancelledPendingCount: 0,
      preservedSentCount: 0,
      createdAt: nowIso,
    }));
    onChangeDeadlines([...deadlines, ...createdAll]);
    onChangeRevisions([...revisions, ...newRevs]);
    setModalState(null);
    showNotice(
      generated.length > 0
        ? `${toPersianDigits(createdAll.length)} سررسید عمومی (به همراه دوره‌های تکراری) ثبت شد.`
        : 'سررسید عمومی قانونی با موفقیت ثبت شد.',
    );
  };

  const handleEdit = (
    target: GlobalStatutoryDeadline,
    patch: {
      title: string;
      category: StatutoryTaxCategory;
      period: StatutoryPeriod;
      audience: StatutoryAudience;
      priority: StatutoryPriority;
      circularRef: string;
      notes: string;
      status: 'active' | 'inactive';
    },
  ) => {
    auth.assertPermission('statutory:mutate_deadlines');
    const actor = auth.getActor();
    const nowIso = new Date().toISOString();
    if (target.status === 'active' && patch.status === 'inactive') {
      const res = deactivateStatutoryDeadline({
        deadline: target,
        reason: 'غیرفعال‌سازی از فرم ویرایش ادمین',
        logs: dispatchLogs,
        recipients,
        auth,
      });
      onChangeDeadlines(
        deadlines.map((d) =>
          d.id === target.id
            ? {...res.updatedDeadline, ...patch, status: 'inactive'}
            : d,
        ),
      );
      onChangeDispatchLogs(res.updatedLogs);
      onChangeRevisions([...revisions, res.revisionLog]);
    } else {
      const updated: GlobalStatutoryDeadline = {
        ...target,
        ...patch,
        revisionNumber: target.revisionNumber + 1,
        updatedAt: nowIso,
      };
      onChangeDeadlines(
        deadlines.map((d) => (d.id === target.id ? updated : d)),
      );
      onChangeRevisions([
        ...revisions,
        {
          id: createId('rev'),
          deadlineId: target.id,
          previousRevision: target.revisionNumber,
          newRevision: updated.revisionNumber,
          changeType:
            target.status === 'inactive' && patch.status === 'active'
              ? 'reactivated'
              : 'updated',
          previousDueDate: target.currentDueDate,
          newDueDate: target.currentDueDate,
          circularRef: patch.circularRef,
          reason: 'ویرایش اطلاعات سررسید عمومی',
          actorId: actor.id,
          actorName: actor.name,
          affectedUsersCount: recipients.length,
          cancelledPendingCount: 0,
          preservedSentCount: 0,
          createdAt: nowIso,
        },
      ]);
    }
    setModalState(null);
    showNotice('تغییرات سررسید عمومی ذخیره شد.');
  };

  const handleExtend = (params: {
    deadline: GlobalStatutoryDeadline;
    newDueDate: string;
    circularRef: string;
    reason: string;
    resendSentOffsets: boolean;
  }) => {
    const res = extendStatutoryDeadline({
      deadline: params.deadline,
      newDueDate: params.newDueDate,
      circularRef: params.circularRef,
      reason: params.reason,
      resendSentOffsets: params.resendSentOffsets,
      rules,
      logs: dispatchLogs,
      recipients,
      auth,
    });
    onChangeDeadlines(
      deadlines.map((d) =>
        d.id === params.deadline.id ? res.updatedDeadline : d,
      ),
    );
    onChangeDispatchLogs(res.updatedLogs);
    onChangeRevisions([...revisions, res.revisionLog]);
    setModalState(null);
    showNotice(
      `تمدید به ${toPersianDigits(params.newDueDate)} ثبت شد (${toPersianDigits(res.preview.pendingToCancelCount)} هشدار در انتظار لغو، ${toPersianDigits(res.preview.preservedSentCount)} سابقه ارسال‌شده حفظ شد).`,
    );
  };

  const handleDeactivate = (
    target: GlobalStatutoryDeadline,
    reason: string,
  ) => {
    const res = deactivateStatutoryDeadline({
      deadline: target,
      reason,
      logs: dispatchLogs,
      recipients,
      auth,
    });
    onChangeDeadlines(
      deadlines.map((d) => (d.id === target.id ? res.updatedDeadline : d)),
    );
    onChangeDispatchLogs(res.updatedLogs);
    onChangeRevisions([...revisions, res.revisionLog]);
    setModalState(null);
    showNotice(
      `سررسید غیرفعال شد و ${toPersianDigits(res.revisionLog.cancelledPendingCount)} هشدار در انتظار لغو گردید.`,
    );
  };

  const handleRunDispatchCycle = () => {
    const now = new Date();
    const res = runReminderDispatchCycle({
      deadlines,
      rules,
      existingLogs: dispatchLogs,
      recipients,
      todayStr,
      currentHour: now.getHours(),
      currentMinute: now.getMinutes(),
      adapter: dispatchAdapter,
      auth,
    });
    onChangeDispatchLogs(res.updatedLogs);
    showNotice(
      `چرخه ارسال اجرا شد: ${toPersianDigits(res.sentCount)} ارسال‌شده، ${toPersianDigits(res.deferredQuietHoursCount)} در انتظار ساعت سکوت، ${toPersianDigits(res.failedCount)} ناموفق.`,
    );
  };

  const handleTestSend = (channel: ReminderChannel) => {
    if (!activeRule) return;
    auth.assertPermission('statutory:dispatch_reminders');
    const nowIso = new Date().toISOString();
    const res =
      channel === 'sms'
        ? dispatchAdapter.sendSms({
            to: testPhone,
            title: `[تست ادمین] یادآوری (${toPersianDigits(activeRule.offsetDays)} روز مانده)`,
            body: previewSmsText,
            recipientName: 'تست ادمین پلتفرم',
            isTest: true,
          })
        : dispatchAdapter.sendPush({
            userId: auth.getActor().id,
            title: `[تست ادمین] ${previewPushTitle}`,
            body: previewPushBody,
            isTest: true,
          });
    if (channel === 'push' && onTestPushPreview) {
      onTestPushPreview(`[تست ادمین] ${previewPushTitle}`, previewPushBody);
    }
    const testLog: NotificationDispatchLog = {
      id: createId('dlog_test'),
      idempotencyKey: `test::${createId('k')}`,
      deadlineId: 'test',
      deadlineTitle: sampleVars.title,
      deadlineRevision: 1,
      userId: auth.getActor().id,
      userName: 'تست ادمین پلتفرم',
      recipientPhone: channel === 'sms' ? testPhone : undefined,
      channel,
      offsetDays: activeRule.offsetDays,
      targetDueDate: sampleVars.dueDate,
      scheduledForDate: todayStr,
      status: res.ok ? 'sent' : 'failed',
      messageTitle: channel === 'sms' ? 'تست پیامک ادمین' : previewPushTitle,
      messageBody: channel === 'sms' ? previewSmsText : previewPushBody,
      errorOrReason: res.error,
      attemptCount: 1,
      sentAt: res.ok ? nowIso : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
      isTest: true,
    };
    onChangeDispatchLogs([testLog, ...dispatchLogs]);
    showNotice(
      res.ok
        ? `تست ارسال ${channel === 'sms' ? 'پیامک' : 'اعلان Push'} با موفقیت انجام شد (بدون مصرف کلید Idempotency کاربران).`
        : `خطا در تست ارسال: ${res.error || 'نامشخص'}`,
    );
  };

  const updateRule = (
    ruleId: string,
    updater: (rule: ReminderScheduleRule) => ReminderScheduleRule,
  ) => {
    auth.assertPermission('statutory:manage_rules');
    onChangeRules(rules.map((r) => (r.id === ruleId ? updater(r) : r)));
  };

  const updateGlobalQuietHours = (
    patch: Partial<ReminderScheduleRule['quietHours']>,
  ) => {
    auth.assertPermission('statutory:manage_rules');
    onChangeRules(
      rules.map((r) => ({...r, quietHours: {...r.quietHours, ...patch}})),
    );
  };

  const quietHours = rules[0]?.quietHours ?? {
    enabled: true,
    start: '08:00',
    end: '21:00',
  };

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      if (viewYear > JALALI_YEAR_MIN) {
        setViewMonth(12);
        setViewYear((y) => y - 1);
      }
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      if (viewYear < JALALI_YEAR_MAX) {
        setViewMonth(1);
        setViewYear((y) => y + 1);
      }
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const priorityStyle = (p: StatutoryPriority) => {
    if (p === 'critical') {
      return 'border-[var(--p-error)]/40 bg-[var(--p-error-bg)] text-[var(--p-error-text)]';
    }
    if (p === 'important') {
      return 'border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]';
    }
    return 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)]';
  };

  return (
    <div dir="rtl" className="w-full px-3 sm:px-5 py-4 space-y-4">
      {/* Admin Top Banner */}
      <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-[var(--p-text)]">
                مدیریت سررسیدهای عمومی قانونی (ادمین پلتفرم)
              </h2>
              <span className="px-2 py-0.5 rounded-lg bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] text-[10px] font-bold">
                لایه مرجع عمومی · ایزوله از تقویم کاربر
              </span>
            </div>
            <p className="text-xs text-[var(--p-text-muted)] mt-0.5">
              تعریف و تمدید سررسیدهای سراسری، تنظیم قوانین هشدار پلکانی (۳۰ / ۱۴ / ۷ / ۳ / ۰ روز) و پایش لاگ ارسال بدون تداخل با پرونده‌های خصوصی کاربران.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setModalState({mode: 'create', initialDate: todayStr})
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3.5 py-2 text-xs font-bold min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            <span>سررسید جدید</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)] text-[var(--p-text)] px-3.5 py-2 text-xs font-bold min-h-[40px]"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت</span>
          </button>
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="rounded-xl bg-[var(--p-tertiary-bg)] border border-[var(--p-tertiary)]/35 px-4 py-2.5 text-xs font-bold text-[var(--p-tertiary-text)]"
        >
          {statusNotice}
        </div>
      )}

      {/* Admin Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--p-border)] pb-2">
        {(
          [
            {
              id: 'calendar',
              label: 'تقویم سررسیدهای عمومی',
              icon: <CalendarDays className="w-4 h-4" />,
            },
            {
              id: 'rules',
              label: 'قوانین هشدار پلکانی و تست ارسال',
              icon: <Bell className="w-4 h-4" />,
            },
            {
              id: 'logs',
              label: 'لاگ ارسال هشدارها',
              icon: <ScrollText className="w-4 h-4" />,
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === item.id
                ? 'bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)]'
                : 'bg-[var(--p-surface-card)] border border-[var(--p-border)] text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: CALENDAR */}
      {tab === 'calendar' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <select
              value={filterCategory}
              onChange={(e) =>
                setFilterCategory(
                  e.target.value as StatutoryTaxCategory | 'all',
                )
              }
              className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)]"
            >
              <option value="all">همه حوزه‌ها</option>
              {STATUTORY_TAX_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={filterPeriod}
              onChange={(e) =>
                setFilterPeriod(e.target.value as StatutoryPeriod | 'all')
              }
              className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)]"
            >
              <option value="all">همه دوره‌ها</option>
              {STATUTORY_PERIOD_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={filterAudience}
              onChange={(e) =>
                setFilterAudience(e.target.value as StatutoryAudience | 'all')
              }
              className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)]"
            >
              <option value="all">همه مشمولین</option>
              {STATUTORY_AUDIENCE_OPTIONS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
            <select
              value={filterPriority}
              onChange={(e) =>
                setFilterPriority(e.target.value as StatutoryPriority | 'all')
              }
              className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)]"
            >
              <option value="all">همه اولویت‌ها</option>
              {STATUTORY_PRIORITY_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(
                  e.target.value as 'all' | 'active' | 'inactive',
                )
              }
              className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs text-[var(--p-text)]"
            >
              <option value="all">فعال و غیرفعال</option>
              <option value="active">فقط فعال</option>
              <option value="inactive">فقط غیرفعال</option>
            </select>
          </div>

          {/* Month Navigation & Grid */}
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--p-border)]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="ماه قبل"
                  className="w-8 h-8 rounded-lg border border-[var(--p-border)] flex items-center justify-center hover:bg-[var(--p-surface-low)]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <h3 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] min-w-[130px] text-center">
                  {JALALI_MONTH_NAMES[viewMonth - 1]} {toPersianDigits(viewYear)}
                </h3>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="ماه بعد"
                  className="w-8 h-8 rounded-lg border border-[var(--p-border)] flex items-center justify-center hover:bg-[var(--p-surface-low)]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setViewYear(today.jy);
                    setViewMonth(today.jm);
                  }}
                  className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--p-surface-container)]"
                >
                  امروز
                </button>
                <span className="text-[11px] text-[var(--p-text-muted)]">
                  برای ثبت سررسید جدید روی هر روز کلیک کنید
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[var(--p-text-muted)]">
              {PERSIAN_WEEKDAYS_SHORT.map((wd) => (
                <div key={wd} className="py-1.5">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({length: firstWeekday}).map((_, idx) => (
                <div key={`empty_${idx}`} className="min-h-[82px]" />
              ))}
              {Array.from({length: daysInMonth}).map((_, idx) => {
                const day = idx + 1;
                const dateKey = formatJalaliDate(viewYear, viewMonth, day);
                const dayItems = deadlinesByDate.get(dateKey) ?? [];
                const isToday = dateKey === todayStr;

                return (
                  <div
                    key={dateKey}
                    onClick={() =>
                      setModalState({mode: 'create', initialDate: dateKey})
                    }
                    className={`min-h-[88px] rounded-xl border p-1.5 flex flex-col gap-1 cursor-pointer transition-colors ${
                      isToday
                        ? 'border-[var(--p-primary)] bg-[var(--p-primary)]/5'
                        : 'border-[var(--p-border)] bg-[var(--p-surface-low)]/40 hover:bg-[var(--p-surface-container)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-mono-num font-bold ${
                          isToday
                            ? 'text-[var(--p-primary-text)]'
                            : 'text-[var(--p-text)]'
                        }`}
                      >
                        {toPersianDigits(day)}
                      </span>
                      {dayItems.length > 0 && (
                        <span className="text-[10px] font-mono-num text-[var(--p-text-muted)]">
                          {toPersianDigits(dayItems.length)}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {dayItems.slice(0, 3).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalState({mode: 'edit', deadline: item});
                          }}
                          className={`w-full text-right rounded-md border px-1.5 py-0.5 text-[10px] font-semibold truncate ${priorityStyle(
                            item.priority,
                          )} ${item.status === 'inactive' ? 'opacity-50 line-through' : ''}`}
                          title={`${item.title}${item.revisionNumber > 1 ? ` (نسخه ${toPersianDigits(item.revisionNumber)})` : ''}`}
                        >
                          {item.title}
                        </button>
                      ))}
                      {dayItems.length > 3 && (
                        <span className="block text-[9px] text-[var(--p-text-muted)] text-center">
                          +{toPersianDigits(dayItems.length - 3)} مورد دیگر
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Flat Admin List for quick inspection & extension */}
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--p-border)] flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-[var(--p-text)]">
                فهرست سررسیدهای عمومی ({toPersianDigits(filteredDeadlines.length)})
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[760px]">
                <thead className="bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-b border-[var(--p-border)]">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">عنوان تعهد</th>
                    <th className="px-3 py-2.5 font-bold">حوزه</th>
                    <th className="px-3 py-2.5 font-bold">تاریخ سررسید</th>
                    <th className="px-3 py-2.5 font-bold">دوره</th>
                    <th className="px-3 py-2.5 font-bold">مشمولین</th>
                    <th className="px-3 py-2.5 font-bold">اولویت</th>
                    <th className="px-3 py-2.5 font-bold">وضعیت</th>
                    <th className="px-3 py-2.5 font-bold text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--p-border)]/60">
                  {filteredDeadlines.map((d) => (
                    <tr
                      key={d.id}
                      className="hover:bg-[var(--p-surface-low)]/50"
                    >
                      <td className="px-3 py-2.5 font-semibold text-[var(--p-text)]">
                        <div>{d.title}</div>
                        {d.circularRef && (
                          <div className="text-[10px] text-[var(--p-text-muted)]">
                            {d.circularRef}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">{d.category}</td>
                      <td className="px-3 py-2.5 font-mono-num whitespace-nowrap">
                        <span className="font-bold">
                          {toPersianDigits(d.currentDueDate)}
                        </span>
                        {d.revisionNumber > 1 && (
                          <span className="mr-1.5 text-[10px] text-[var(--p-warning-text)]">
                            (نسخه {toPersianDigits(d.revisionNumber)})
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {getStatutoryPeriodLabel(d.period)}
                      </td>
                      <td className="px-3 py-2.5">
                        {getStatutoryAudienceLabel(d.audience)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${priorityStyle(
                            d.priority,
                          )}`}
                        >
                          {getStatutoryPriorityLabel(d.priority)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`text-[11px] font-bold ${
                            d.status === 'active'
                              ? 'text-[var(--p-tertiary-text)]'
                              : 'text-[var(--p-text-muted)]'
                          }`}
                        >
                          {d.status === 'active' ? 'فعال' : 'غیرفعال'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setModalState({mode: 'extend', deadline: d})
                            }
                            className="rounded-lg border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] px-2 py-1 text-[11px] font-bold"
                          >
                            تمدید
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setModalState({mode: 'edit', deadline: d})
                            }
                            className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2 py-1 text-[11px] font-semibold"
                          >
                            ویرایش
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RULES & PREVIEW */}
      {tab === 'rules' && activeRule && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Right: 5 Locked Offsets + Quiet Hours */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[var(--p-text)] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--p-primary-text)]" />
                  <span>پله‌های پیش‌فرض قفل‌شده سیستم</span>
                </h3>
                <span className="text-[10px] text-[var(--p-text-muted)]">
                  غیرقابل حذف
                </span>
              </div>
              <div className="space-y-2">
                {rules.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRuleId(r.id)}
                    className={`w-full rounded-xl border p-3 text-right flex items-center justify-between gap-2 transition-colors ${
                      r.id === activeRule.id
                        ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)]'
                        : 'border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)]/60'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-extrabold text-[var(--p-text)]">
                        {r.offsetDays === 0
                          ? 'روز آخر (۰ روز مانده)'
                          : `${toPersianDigits(r.offsetDays)} روز مانده به سررسید`}
                      </div>
                      <div className="text-[10px] text-[var(--p-text-muted)] mt-0.5">
                        کانال‌ها:{' '}
                        {[
                          r.channels.sms ? 'پیامک' : null,
                          r.channels.push ? 'اعلان Push' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'هیچ‌کدام'}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        r.enabled
                          ? 'bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)]'
                          : 'bg-[var(--p-surface-card)] text-[var(--p-text-muted)]'
                      }`}
                    >
                      {r.enabled ? 'فعال' : 'غیرفعال'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Quiet Hours */}
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[var(--p-text)] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--p-primary-text)]" />
                  <span>ساعات مجاز ارسال (Quiet Hours)</span>
                </h3>
                <input
                  type="checkbox"
                  checked={quietHours.enabled}
                  onChange={(e) =>
                    updateGlobalQuietHours({enabled: e.target.checked})
                  }
                  className="rounded border-[var(--p-border)] accent-[var(--p-primary)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] text-[var(--p-text-muted)] mb-1">
                    شروع مجاز (تهران)
                  </label>
                  <input
                    type="time"
                    value={quietHours.start}
                    onChange={(e) =>
                      updateGlobalQuietHours({start: e.target.value})
                    }
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--p-text-muted)] mb-1">
                    پایان مجاز (تهران)
                  </label>
                  <input
                    type="time"
                    value={quietHours.end}
                    onChange={(e) =>
                      updateGlobalQuietHours({end: e.target.value})
                    }
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 font-mono-num"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Left: Rule Editor + Live Previews + Test Send */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--p-border)]">
                <h3 className="text-sm font-extrabold text-[var(--p-text)]">
                  ویرایش پله{' '}
                  {activeRule.offsetDays === 0
                    ? 'روز آخر'
                    : `${toPersianDigits(activeRule.offsetDays)} روز مانده`}
                </h3>
                <div className="flex items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeRule.enabled}
                      onChange={(e) =>
                        updateRule(activeRule.id, (r) => ({
                          ...r,
                          enabled: e.target.checked,
                        }))
                      }
                      className="rounded accent-[var(--p-primary)]"
                    />
                    <span>فعال</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeRule.channels.sms}
                      onChange={(e) =>
                        updateRule(activeRule.id, (r) => ({
                          ...r,
                          channels: {...r.channels, sms: e.target.checked},
                        }))
                      }
                      className="rounded accent-[var(--p-primary)]"
                    />
                    <span>SMS</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeRule.channels.push}
                      onChange={(e) =>
                        updateRule(activeRule.id, (r) => ({
                          ...r,
                          channels: {...r.channels, push: e.target.checked},
                        }))
                      }
                      className="rounded accent-[var(--p-primary)]"
                    />
                    <span>Push</span>
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--p-text)]">
                  الگوی متن پیامک (متغیرها: {'{title}'}، {'{dueDate}'}،{' '}
                  {'{daysLeft}'}، {'{circularRef}'})
                </label>
                <textarea
                  rows={2}
                  value={activeRule.smsTemplate}
                  onChange={(e) =>
                    updateRule(activeRule.id, (r) => ({
                      ...r,
                      smsTemplate: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] resize-none"
                />
                <div className="rounded-xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-[var(--p-sidebar-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      پیش‌نمایش پیامک فارسی
                    </span>
                    <span className="font-mono-num">
                      {toPersianDigits(smsSegments.charCount)} کاراکتر ·{' '}
                      {toPersianDigits(smsSegments.segments)} پارت
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">{previewSmsText}</p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--p-text)]">
                  الگوی اعلان Push
                </label>
                <input
                  type="text"
                  value={activeRule.pushTitleTemplate}
                  onChange={(e) =>
                    updateRule(activeRule.id, (r) => ({
                      ...r,
                      pushTitleTemplate: e.target.value,
                    }))
                  }
                  className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)]"
                />
                <textarea
                  rows={2}
                  value={activeRule.pushBodyTemplate}
                  onChange={(e) =>
                    updateRule(activeRule.id, (r) => ({
                      ...r,
                      pushBodyTemplate: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] resize-none"
                />
                <div className="rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] p-3 space-y-1">
                  <div className="text-xs font-extrabold text-[var(--p-text)]">
                    {previewPushTitle}
                  </div>
                  <p className="text-[11px] text-[var(--p-text-muted)]">
                    {previewPushBody}
                  </p>
                </div>
              </div>

              {/* Admin Test Send */}
              <div className="pt-3 border-t border-[var(--p-border)] flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-[11px] text-[var(--p-text-muted)] mb-1">
                    شماره موبایل تست (شبیه‌ساز پیامک)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs font-mono-num text-left"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleTestSend('sms')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] px-3.5 h-9 text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>تست پیامک</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTestSend('push')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)] px-3.5 h-9 text-xs font-bold"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>تست اعلان</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DISPATCH LOGS */}
      {tab === 'logs' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3.5">
              <div className="text-[11px] text-[var(--p-text-muted)]">
                ارسال‌شده
              </div>
              <div className="text-xl font-extrabold font-mono-num text-[var(--p-tertiary-text)] mt-1">
                {toPersianDigits(logStats.sent)}
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3.5">
              <div className="text-[11px] text-[var(--p-text-muted)]">
                در انتظار
              </div>
              <div className="text-xl font-extrabold font-mono-num text-[var(--p-primary-text)] mt-1">
                {toPersianDigits(logStats.pending)}
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3.5">
              <div className="text-[11px] text-[var(--p-text-muted)]">
                ناموفق
              </div>
              <div className="text-xl font-extrabold font-mono-num text-[var(--p-error-text)] mt-1">
                {toPersianDigits(logStats.failed)}
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3.5">
              <div className="text-[11px] text-[var(--p-text-muted)]">
                لغوشده (تمدید / غیرفعال)
              </div>
              <div className="text-xl font-extrabold font-mono-num text-[var(--p-warning-text)] mt-1">
                {toPersianDigits(logStats.cancelled)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3 flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="جستجو در عنوان سررسید، کاربر، شماره یا کلید یکتا..."
              className="flex-1 min-w-[200px] h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs"
            />
            <select
              value={logStatusFilter}
              onChange={(e) => setLogStatusFilter(e.target.value)}
              className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="sent">ارسال‌شده</option>
              <option value="pending">در انتظار</option>
              <option value="skipped_quiet_hours">ساعت سکوت</option>
              <option value="failed">ناموفق</option>
              <option value="cancelled_by_extension">لغوشده (تمدید)</option>
              <option value="cancelled_by_deactivation">لغوشده (غیرفعال)</option>
              <option value="skipped_preference">ردشده (تنظیمات کاربر)</option>
              <option value="skipped_inactive_user">ردشده (کاربر غیرفعال)</option>
            </select>
            <select
              value={logChannelFilter}
              onChange={(e) =>
                setLogChannelFilter(e.target.value as ReminderChannel | 'all')
              }
              className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs"
            >
              <option value="all">همه کانال‌ها</option>
              <option value="sms">پیامک (SMS)</option>
              <option value="push">اعلان (Push)</option>
            </select>
            <select
              value={logOffsetFilter}
              onChange={(e) => setLogOffsetFilter(e.target.value)}
              className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 text-xs"
            >
              <option value="all">همه پله‌ها</option>
              {[30, 14, 7, 3, 0].map((d) => (
                <option key={d} value={String(d)}>
                  {d === 0 ? 'روز آخر' : `${toPersianDigits(d)} روز`}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleRunDispatchCycle}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] px-3.5 h-9 text-xs font-bold"
            >
              <Play className="w-3.5 h-3.5" />
              <span>اجرای آزمایشی چرخه ارسال</span>
            </button>
          </div>

          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[820px]">
                <thead className="bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-b border-[var(--p-border)]">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">سررسید</th>
                    <th className="px-3 py-2.5 font-bold">کاربر / گیرنده</th>
                    <th className="px-3 py-2.5 font-bold">کانال</th>
                    <th className="px-3 py-2.5 font-bold">پله</th>
                    <th className="px-3 py-2.5 font-bold">تاریخ هدف</th>
                    <th className="px-3 py-2.5 font-bold">وضعیت</th>
                    <th className="px-3 py-2.5 font-bold">کلید یکتا / توضیحات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--p-border)]/60">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-[var(--p-text-muted)]"
                      >
                        هنوز رکورد ارسالی با این فیلترها ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((l) => (
                      <tr
                        key={l.id}
                        className="hover:bg-[var(--p-surface-low)]/50"
                      >
                        <td className="px-3 py-2.5 font-semibold text-[var(--p-text)]">
                          <div>{l.deadlineTitle}</div>
                          <div className="text-[10px] text-[var(--p-text-muted)]">
                            نسخه {toPersianDigits(l.deadlineRevision)}
                            {l.isTest ? ' · تست ادمین' : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div>{l.userName || l.userId}</div>
                          {l.recipientPhone && (
                            <div className="text-[10px] font-mono-num text-[var(--p-text-muted)]">
                              {toPersianDigits(l.recipientPhone)}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 uppercase font-bold">
                          {l.channel}
                        </td>
                        <td className="px-3 py-2.5 font-mono-num whitespace-nowrap">
                          {l.offsetDays === 0
                            ? 'روز آخر'
                            : `${toPersianDigits(l.offsetDays)} روز`}
                        </td>
                        <td className="px-3 py-2.5 font-mono-num whitespace-nowrap">
                          {toPersianDigits(l.scheduledForDate)}
                        </td>
                        <td className="px-3 py-2.5 font-bold whitespace-nowrap">
                          {getDispatchStatusLabel(l.status)}
                        </td>
                        <td className="px-3 py-2.5 max-w-[260px]">
                          <div
                            dir="ltr"
                            className="text-[10px] font-mono-num text-[var(--p-text-muted)] truncate text-left"
                            title={l.idempotencyKey}
                          >
                            {l.idempotencyKey}
                          </div>
                          {l.errorOrReason && (
                            <div className="text-[10px] text-[var(--p-warning-text)] mt-0.5">
                              {l.errorOrReason}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {modalState && (
        <StatutoryDeadlineModal
          mode={modalState.mode}
          initialDate={modalState.initialDate}
          deadline={modalState.deadline}
          revisions={revisions}
          rules={rules}
          logs={dispatchLogs}
          recipients={recipients}
          onClose={() => setModalState(null)}
          onSaveCreate={handleCreate}
          onSaveEdit={handleEdit}
          onConfirmExtend={handleExtend}
          onToggleDeactivate={handleDeactivate}
        />
      )}
    </div>
  );
};
