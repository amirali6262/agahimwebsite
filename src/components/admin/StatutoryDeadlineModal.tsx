import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  History,
  Info,
  Power,
  Repeat,
  Save,
  X,
} from 'lucide-react';
import {
  DeadlineRevisionLog,
  getStatutoryAudienceLabel,
  GlobalStatutoryDeadline,
  NotificationDispatchLog,
  ReminderScheduleRule,
  STATUTORY_AUDIENCE_OPTIONS,
  STATUTORY_PERIOD_OPTIONS,
  STATUTORY_PRIORITY_OPTIONS,
  STATUTORY_TAX_CATEGORIES,
  StatutoryAudience,
  StatutoryPeriod,
  StatutoryPriority,
  StatutoryRecipientSnapshot,
  StatutoryTaxCategory,
} from '../../types/statutory';
import {
  getPeriodRecurrenceCountDefault,
  previewDeadlineExtension,
} from '../../utils/statutoryEngine';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {parseJalaliString, toPersianDigits} from '../../utils/jalali';
import {JalaliDatePicker} from '../common/JalaliDatePicker';

export type StatutoryModalMode = 'create' | 'edit' | 'extend';

interface StatutoryDeadlineModalProps {
  mode: StatutoryModalMode;
  initialDate?: string;
  deadline?: GlobalStatutoryDeadline | null;
  revisions: DeadlineRevisionLog[];
  rules: ReminderScheduleRule[];
  logs: NotificationDispatchLog[];
  recipients: StatutoryRecipientSnapshot[];
  onClose: () => void;
  onSaveCreate: (params: {
    title: string;
    category: StatutoryTaxCategory;
    dueDate: string;
    period: StatutoryPeriod;
    audience: StatutoryAudience;
    priority: StatutoryPriority;
    circularRef: string;
    notes: string;
    repeatCount: number;
  }) => void;
  onSaveEdit: (
    deadline: GlobalStatutoryDeadline,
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
  ) => void;
  onConfirmExtend: (params: {
    deadline: GlobalStatutoryDeadline;
    newDueDate: string;
    circularRef: string;
    reason: string;
    resendSentOffsets: boolean;
  }) => void;
  onToggleDeactivate?: (
    deadline: GlobalStatutoryDeadline,
    reason: string,
  ) => void;
}

export const StatutoryDeadlineModal: React.FC<StatutoryDeadlineModalProps> = ({
  mode,
  initialDate,
  deadline,
  revisions,
  rules,
  logs,
  recipients,
  onClose,
  onSaveCreate,
  onSaveEdit,
  onConfirmExtend,
  onToggleDeactivate,
}) => {
  const modalRef = useModalAccessibility<HTMLDivElement>(true, onClose);

  const [activeMode, setActiveMode] = useState<StatutoryModalMode>(mode);
  const [title, setTitle] = useState(deadline?.title ?? '');
  const [category, setCategory] = useState<StatutoryTaxCategory>(
    deadline?.category ?? 'عملکرد',
  );
  const [dueDate, setDueDate] = useState(
    deadline?.currentDueDate ?? initialDate ?? '',
  );
  const [period, setPeriod] = useState<StatutoryPeriod>(
    deadline?.period ?? 'annual',
  );
  const [audience, setAudience] = useState<StatutoryAudience>(
    deadline?.audience ?? 'all',
  );
  const [priority, setPriority] = useState<StatutoryPriority>(
    deadline?.priority ?? 'important',
  );
  const [status, setStatus] = useState<'active' | 'inactive'>(
    deadline?.status ?? 'active',
  );
  const [circularRef, setCircularRef] = useState(deadline?.circularRef ?? '');
  const [notes, setNotes] = useState(deadline?.notes ?? '');
  const [repeatEnabled, setRepeatEnabled] = useState(false);
  const [repeatCount, setRepeatCount] = useState<number>(3);

  // Extension mode fields
  const [extendDate, setExtendDate] = useState(deadline?.currentDueDate ?? '');
  const [extendCircularRef, setExtendCircularRef] = useState('');
  const [extendReason, setExtendReason] = useState('');
  // Default MUST be false (do not resend already-sent offsets unless admin explicitly opts in)
  const [resendSentOffsets, setResendSentOffsets] = useState(false);

  const [error, setError] = useState('');

  const deadlineRevisions = useMemo(() => {
    if (!deadline) return [];
    return revisions
      .filter((r) => r.deadlineId === deadline.id)
      .sort((a, b) => b.newRevision - a.newRevision);
  }, [revisions, deadline]);

  const extensionPreview = useMemo(() => {
    if (activeMode !== 'extend' || !deadline || !parseJalaliString(extendDate)) {
      return null;
    }
    return previewDeadlineExtension({
      deadline,
      newDueDate: extendDate,
      resendSentOffsets,
      rules,
      logs,
      recipients,
    });
  }, [
    activeMode,
    deadline,
    extendDate,
    resendSentOffsets,
    rules,
    logs,
    recipients,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (activeMode === 'extend' && deadline) {
      if (!parseJalaliString(extendDate)) {
        setError('لطفاً تاریخ جدید سررسید را به‌درستی انتخاب کنید.');
        return;
      }
      if (extendDate === deadline.currentDueDate) {
        setError('تاریخ جدید باید با تاریخ فعلی سررسید متفاوت باشد.');
        return;
      }
      if (!extendReason.trim()) {
        setError('ثبت دلیل تمدید یا جابه‌جایی سررسید الزامی است.');
        return;
      }
      onConfirmExtend({
        deadline,
        newDueDate: extendDate,
        circularRef: extendCircularRef.trim() || deadline.circularRef,
        reason: extendReason.trim(),
        resendSentOffsets,
      });
      return;
    }

    if (!title.trim()) {
      setError('عنوان تعهد قانونی الزامی است.');
      return;
    }
    if (activeMode === 'create' && !parseJalaliString(dueDate)) {
      setError('لطفاً تاریخ سررسید شمسی را انتخاب کنید.');
      return;
    }

    if (activeMode === 'create') {
      onSaveCreate({
        title: title.trim(),
        category,
        dueDate,
        period,
        audience,
        priority,
        circularRef: circularRef.trim(),
        notes: notes.trim(),
        repeatCount:
          repeatEnabled && period !== 'none'
            ? Math.max(0, Math.min(24, repeatCount))
            : 0,
      });
    } else if (deadline) {
      onSaveEdit(deadline, {
        title: title.trim(),
        category,
        period,
        audience,
        priority,
        circularRef: circularRef.trim(),
        notes: notes.trim(),
        status,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="مدیریت سررسید عمومی قانونی"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        dir="rtl"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--p-border)] bg-[var(--p-surface-low)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--p-primary)]/12 text-[var(--p-primary-text)] flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
                {activeMode === 'create'
                  ? 'ثبت سررسید عمومی قانونی جدید'
                  : activeMode === 'extend'
                    ? 'تمدید / جابه‌جایی رسمی سررسید'
                    : 'ویرایش سررسید عمومی قانونی'}
              </h3>
              {deadline && (
                <p className="text-[11px] text-[var(--p-text-muted)] font-mono-num">
                  نسخه {toPersianDigits(deadline.revisionNumber)} · تاریخ فعلی:{' '}
                  {toPersianDigits(deadline.currentDueDate)}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--p-text-muted)] hover:bg-[var(--p-surface-container)] hover:text-[var(--p-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch for existing deadline */}
        {deadline && (
          <div className="shrink-0 px-5 pt-3 flex items-center gap-2 border-b border-[var(--p-border)]/70 pb-3">
            <button
              type="button"
              onClick={() => {
                setActiveMode('edit');
                setError('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeMode === 'edit'
                  ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                  : 'bg-[var(--p-surface-low)] text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
              }`}
            >
              اطلاعات و وضعیت
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMode('extend');
                setError('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeMode === 'extend'
                  ? 'bg-[var(--p-warning)] text-white'
                  : 'bg-[var(--p-surface-low)] text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
              }`}
            >
              تمدید و تغییر تاریخ
            </button>
            {deadline.status === 'active' && onToggleDeactivate && (
              <button
                type="button"
                onClick={() =>
                  onToggleDeactivate(
                    deadline,
                    'غیرفعال‌سازی مستقیم از پنل ادمین پلتفرم',
                  )
                }
                className="mr-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--p-error)]/30 text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] text-xs font-semibold transition-colors"
              >
                <Power className="w-3.5 h-3.5" />
                <span>غیرفعال‌سازی</span>
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4"
        >
          {error && (
            <div className="rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/30 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[var(--p-error-text)]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeMode === 'extend' && deadline ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-3 text-xs space-y-1">
                <div className="font-bold text-[var(--p-text)]">
                  {deadline.title}
                </div>
                <div className="text-[var(--p-text-muted)]">
                  تاریخ فعلی:{' '}
                  <span className="font-mono-num font-bold text-[var(--p-text)]">
                    {toPersianDigits(deadline.currentDueDate)}
                  </span>{' '}
                  · گروه مشمولین: {getStatutoryAudienceLabel(deadline.audience)}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    تاریخ جدید سررسید (شمسی){' '}
                    <span className="text-[var(--p-error)]">*</span>
                  </label>
                  <JalaliDatePicker
                    value={extendDate}
                    onChange={setExtendDate}
                    ariaLabel="تاریخ جدید سررسید"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    شماره بخشنامه تمدید
                  </label>
                  <input
                    type="text"
                    value={extendCircularRef}
                    onChange={(e) => setExtendCircularRef(e.target.value)}
                    placeholder="مثلاً: بخشنامه ۲۰۰/۱۴۰۴/۵۲"
                    className="w-full h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                  دلیل تمدید / شرح بخشنامه{' '}
                  <span className="text-[var(--p-error)]">*</span>
                </label>
                <textarea
                  rows={2}
                  value={extendReason}
                  onChange={(e) => setExtendReason(e.target.value)}
                  placeholder="مثلاً: تمدید مهلت تسلیم اظهارنامه بر اساس اطلاعیه سازمان امور مالیاتی..."
                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 resize-none"
                />
              </div>

              {/* Explicit opt-in checkbox for re-sending already-sent offsets */}
              <label className="flex items-start gap-2.5 rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)]/50 p-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={resendSentOffsets}
                  onChange={(e) => setResendSentOffsets(e.target.checked)}
                  className="mt-0.5 rounded border-[var(--p-border)] accent-[var(--p-primary)]"
                />
                <span className="text-xs leading-relaxed text-[var(--p-text)]">
                  <strong className="block font-bold">
                    ارسال مجدد برای تاریخ جدید (پله‌هایی که قبلاً ارسال شده‌اند)
                  </strong>
                  <span className="text-[11px] text-[var(--p-text-muted)]">
                    به‌طور پیش‌فرض خاموش است تا هشدارهای با وضعیت «ارسال‌شده» در نسخه قبلی دوباره ارسال نشوند. فقط در صورت فعال‌سازی صریح این گزینه، کلید یکتای نسخه جدید برای ارسال مجدد ساخته می‌شود.
                  </span>
                </span>
              </label>

              {/* Live Extension Impact Preview */}
              {extensionPreview && (
                <div className="rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)]/60 p-3.5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--p-primary-text)]">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>پیش‌نمایش تأثیر تغییر سررسید</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] p-2.5">
                      <div className="text-[10px] text-[var(--p-text-muted)]">
                        کاربران مشمول
                      </div>
                      <div className="text-sm font-extrabold font-mono-num text-[var(--p-text)]">
                        {toPersianDigits(extensionPreview.affectedUsersCount)}
                      </div>
                      <div className="text-[10px] text-[var(--p-text-muted)]">
                        حقیقی: {toPersianDigits(extensionPreview.realAffectedCount)}{' '}
                        · حقوقی: {toPersianDigits(extensionPreview.legalAffectedCount)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] p-2.5">
                      <div className="text-[10px] text-[var(--p-text-muted)]">
                        در انتظار (لغو و بازمحاسبه)
                      </div>
                      <div className="text-sm font-extrabold font-mono-num text-[var(--p-warning-text)]">
                        {toPersianDigits(extensionPreview.pendingToCancelCount)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] p-2.5">
                      <div className="text-[10px] text-[var(--p-text-muted)]">
                        ارسال‌شده قبلی (محفوظ)
                      </div>
                      <div className="text-sm font-extrabold font-mono-num text-[var(--p-tertiary-text)]">
                        {toPersianDigits(extensionPreview.preservedSentCount)}
                      </div>
                    </div>
                  </div>

                  {extensionPreview.skippedAlreadySentOffsets.length > 0 && (
                    <div className="text-[11px] text-[var(--p-text-muted)] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--p-tertiary-text)] shrink-0" />
                      <span>
                        پله‌های ارسال‌شده قبلی که دوباره ارسال نمی‌شوند:{' '}
                        <strong className="font-mono-num text-[var(--p-text)]">
                          {extensionPreview.skippedAlreadySentOffsets
                            .map((d) => `${toPersianDigits(d)} روز`)
                            .join('، ')}
                        </strong>
                      </span>
                    </div>
                  )}

                  {extensionPreview.newScheduledOffsets.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-[var(--p-text)]">
                        برنامه هشدار نسخه جدید:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {extensionPreview.newScheduledOffsets.map((pt) => (
                          <span
                            key={pt.offsetDays}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] px-2 py-1 text-[11px] font-mono-num"
                          >
                            <span className="font-bold text-[var(--p-primary-text)]">
                              {pt.offsetDays === 0
                                ? 'روز آخر'
                                : `${toPersianDigits(pt.offsetDays)} روز قبل`}
                            </span>
                            <span className="text-[var(--p-text-muted)]">
                              ({toPersianDigits(pt.scheduledDate)})
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                  عنوان تعهد قانونی{' '}
                  <span className="text-[var(--p-error)]">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: مهلت تسلیم اظهارنامه ارزش افزوده دوره پاییز ۱۴۰۴"
                  className="w-full h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    نوع مالیات / حوزه قانونی
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as StatutoryTaxCategory)
                    }
                    className="w-full h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                  >
                    {STATUTORY_TAX_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    تاریخ سررسید (شمسی){' '}
                    <span className="text-[var(--p-error)]">*</span>
                  </label>
                  {activeMode === 'edit' ? (
                    <div className="h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)]/60 px-3 flex items-center justify-between text-xs text-[var(--p-text-muted)]">
                      <span className="font-mono-num font-bold text-[var(--p-text)]">
                        {toPersianDigits(dueDate)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveMode('extend')}
                        className="text-[11px] font-bold text-[var(--p-primary-text)] hover:underline"
                      >
                        تمدید / تغییر تاریخ
                      </button>
                    </div>
                  ) : (
                    <JalaliDatePicker
                      value={dueDate}
                      onChange={setDueDate}
                      ariaLabel="تاریخ سررسید شمسی"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    دوره / الگوی تکرار
                  </label>
                  <select
                    value={period}
                    onChange={(e) => {
                      const next = e.target.value as StatutoryPeriod;
                      setPeriod(next);
                      setRepeatCount(getPeriodRecurrenceCountDefault(next));
                    }}
                    className="w-full h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                  >
                    {STATUTORY_PERIOD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    گروه مشمولین
                  </label>
                  <select
                    value={audience}
                    onChange={(e) =>
                      setAudience(e.target.value as StatutoryAudience)
                    }
                    className="w-full h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                  >
                    {STATUTORY_AUDIENCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    اولویت
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as StatutoryPriority)
                    }
                    className="w-full h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                  >
                    {STATUTORY_PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    بخشنامه / ماده قانونی مرجع
                  </label>
                  <input
                    type="text"
                    value={circularRef}
                    onChange={(e) => setCircularRef(e.target.value)}
                    placeholder="مثلاً: ماده ۱۱۰ ق.م.م"
                    className="w-full h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                  />
                </div>
              </div>

              {activeMode === 'create' && period !== 'none' && (
                <div className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] p-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-[var(--p-text)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={repeatEnabled}
                      onChange={(e) => setRepeatEnabled(e.target.checked)}
                      className="rounded border-[var(--p-border)] accent-[var(--p-primary)]"
                    />
                    <Repeat className="w-3.5 h-3.5 text-[var(--p-primary-text)]" />
                    <span>تولید خودکار سررسیدهای تکراری بعدی</span>
                  </label>
                  {repeatEnabled && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[var(--p-text-muted)]">
                        تعداد دوره‌های بعدی:
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={repeatCount}
                        onChange={(e) =>
                          setRepeatCount(
                            Math.max(1, Math.min(24, Number(e.target.value) || 1)),
                          )
                        }
                        className="w-20 h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2 text-center font-mono-num"
                      />
                      <span className="text-[11px] text-[var(--p-text-muted)]">
                        (۳۰ اسفند در سال غیرکبیسه به ۲۹ اسفند منتقل می‌شود)
                      </span>
                    </div>
                  )}
                </div>
              )}

              {activeMode === 'edit' && (
                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                    وضعیت سررسید
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as 'active' | 'inactive')
                    }
                    className="w-full h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                  >
                    <option value="active">فعال</option>
                    <option value="inactive">غیرفعال</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
                  یادداشت و توضیحات مرجع
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="توضیحات راهنما که به‌صورت خواندنی در تقویم کاربر نمایش داده می‌شود..."
                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 resize-none"
                />
              </div>
            </div>
          )}

          {/* Revision history timeline for existing deadline */}
          {deadline && deadlineRevisions.length > 0 && (
            <div className="pt-3 border-t border-[var(--p-border)] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--p-text)]">
                <History className="w-4 h-4 text-[var(--p-primary-text)]" />
                <span>تاریخچه نسخه‌ها و تمدیدها</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {deadlineRevisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-lg border border-[var(--p-border)]/80 bg-[var(--p-surface-low)] px-3 py-2 text-[11px] space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--p-text)]">
                        نسخه {toPersianDigits(rev.previousRevision)} ←{' '}
                        {toPersianDigits(rev.newRevision)} (
                        {rev.changeType === 'extended'
                          ? 'تمدید'
                          : rev.changeType === 'deactivated'
                            ? 'غیرفعال‌سازی'
                            : rev.changeType === 'reactivated'
                              ? 'فعال‌سازی مجدد'
                              : rev.changeType === 'created'
                                ? 'ایجاد'
                                : 'ویرایش'}
                        )
                      </span>
                      <span className="text-[var(--p-text-muted)]">
                        توسط {rev.actorName}
                      </span>
                    </div>
                    {rev.previousDueDate &&
                      rev.newDueDate &&
                      rev.previousDueDate !== rev.newDueDate && (
                        <div className="font-mono-num text-[var(--p-text-muted)]">
                          {toPersianDigits(rev.previousDueDate)} ←{' '}
                          <span className="text-[var(--p-primary-text)] font-bold">
                            {toPersianDigits(rev.newDueDate)}
                          </span>
                          {rev.resendSentOffsets
                            ? ' · با ارسال مجدد پله‌های قبلی'
                            : ' · بدون ارسال مجدد پله‌های ارسال‌شده'}
                        </div>
                      )}
                    <div className="text-[var(--p-text-muted)]">
                      {rev.reason}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="pt-3 border-t border-[var(--p-border)] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)] px-4 py-2 text-xs font-semibold text-[var(--p-text)]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition-colors ${
                activeMode === 'extend'
                  ? 'bg-[var(--p-warning)] hover:opacity-90'
                  : 'bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)]'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>
                {activeMode === 'extend'
                  ? 'ثبت تمدید و بازمحاسبه'
                  : activeMode === 'create'
                    ? 'ثبت سررسید عمومی'
                    : 'ذخیره تغییرات'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
