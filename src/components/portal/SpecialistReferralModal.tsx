import React, {useState} from 'react';
import {motion} from 'motion/react';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {createId} from '../../utils/ids';
import {
  CheckCircle2,
  FileSignature,
  PhoneCall,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  SPECIALIST_REFERRAL_TYPES,
  SpecialistReferralRecord,
  SpecialistReferralType,
  TaxCase,
} from '../../types/tax';
import {formatDocumentTitle} from '../../utils/caseChains';
import {toEnglishDigits, toPersianDigits} from '../../utils/jalali';

interface SpecialistReferralButtonProps {
  onClick: () => void;
  count?: number;
  compact?: boolean;
}

export const SpecialistReferralButton: React.FC<SpecialistReferralButtonProps> = ({
  onClick,
  count = 0,
  compact = false,
}) => {
  const isReferred = count > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex items-center gap-1.5 font-extrabold shadow-sm ring-1 transition-all whitespace-nowrap ${
        isReferred
          ? 'bg-[#49f23d] hover:bg-[#3ad92f] text-[#0B1C30] ring-[#2bc720]'
          : 'bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] ring-[var(--p-primary)]/25'
      } ${
        compact
          ? 'px-2.5 py-1.5 text-[11px] rounded-lg'
          : 'px-3.5 py-2 text-xs min-h-[38px] rounded-xl'
      }`}
      title={
        isReferred
          ? 'این پرونده قبلاً به متخصص ارجاع شده است (مشاهده سوابق یا ثبت درخواست جدید)'
          : 'ارجاع این پرونده به متخصص مالیاتی'
      }
    >
      {isReferred ? (
        <CheckCircle2
          className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'}
        />
      ) : (
        <UserCheck
          className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'}
        />
      )}
      <span>{isReferred ? 'ارجاع شده' : 'ارجاع به متخصص'}</span>
      {isReferred && (
        <span className="px-1.5 py-0.5 rounded-md bg-black/15 text-[#0B1C30] text-[10px] font-mono-num leading-none">
          {toPersianDigits(count)}
        </span>
      )}
    </button>
  );
};

const REFERRAL_DETAILS: Record<
  SpecialistReferralType,
  {numberLabel: string; subtitle: string; icon: React.ReactNode}
> = {
  'لایحه نویسی': {
    numberLabel: '۱',
    subtitle: 'تهیه و تنظیم لایحه دفاعیه مستند متناسب با مرحله فعلی پرونده',
    icon: <FileSignature className="w-5 h-5" />,
  },
  'حضور در هیات': {
    numberLabel: '۲',
    subtitle: 'حضور و دفاع تخصصی کارشناس مالیاتی در جلسه استماع یا رسیدگی هیأت',
    icon: <Scale className="w-5 h-5" />,
  },
  'واگذاری کل پرونده': {
    numberLabel: '۳',
    subtitle: 'واگذاری کامل پیگیری، لوایح، حضور در جلسات و مکاتبات تا ختم پرونده',
    icon: <ShieldCheck className="w-5 h-5" />,
  },
};

interface SpecialistReferralModalProps {
  taxCase: TaxCase;
  stageLabel: string;
  defaultContactName?: string;
  defaultContactPhone?: string;
  onClose: () => void;
  onSubmitReferral: (
    taxCaseId: string,
    referral: SpecialistReferralRecord,
  ) => void;
  onDeleteReferral?: (taxCaseId: string, referralId: string) => void;
}

export const SpecialistReferralModal: React.FC<SpecialistReferralModalProps> = ({
  taxCase,
  stageLabel,
  defaultContactName = '',
  defaultContactPhone = '',
  onClose,
  onSubmitReferral,
  onDeleteReferral,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, onClose);
  const [requestType, setRequestType] =
    useState<SpecialistReferralType>('لایحه نویسی');
  const [contactName, setContactName] = useState(defaultContactName);
  const [contactPhone, setContactPhone] = useState(defaultContactPhone);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submittedRecord, setSubmittedRecord] =
    useState<SpecialistReferralRecord | null>(null);

  const existingReferrals = taxCase.specialistReferrals ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = contactName.trim();
    const cleanPhone = toEnglishDigits(contactPhone).replace(/[\s\-()]/g, '');

    if (cleanName.length < 3) {
      setError('لطفاً نام و نام خانوادگی مسئول پرونده را وارد کنید.');
      return;
    }
    if (!/^0\d{7,10}$/.test(cleanPhone) && !/^\d{8,11}$/.test(cleanPhone)) {
      setError(
        'لطفاً شماره تماس معتبر مسئول (مثلاً 09123456789 یا تلفن ثابت با کد شهر) وارد کنید.',
      );
      return;
    }

    const record: SpecialistReferralRecord = {
      id: createId('ref'),
      requestType,
      stageLabel,
      contactName: cleanName,
      contactPhone: cleanPhone,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    onSubmitReferral(taxCase.id, record);
    setSubmittedRecord(record);
    setNotes('');
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="ارجاع پرونده به متخصص مالیاتی"
      className="fixed inset-0 z-[80] focus:outline-none bg-[var(--p-sidebar-bg)]/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-5"
    >
      <div className="min-h-full flex items-center justify-center">
        <div className="w-full max-w-2xl my-auto rounded-3xl bg-[var(--p-surface-card)] border border-[var(--p-border)] text-[var(--p-text)] shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-5 h-14 border-b border-[var(--p-sidebar-border)] flex items-center justify-between gap-3 bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold truncate">
                  ارجاع پرونده به متخصص مالیاتی
                </h2>
                <p className="text-[11px] text-[var(--p-sidebar-muted)] truncate">
                  {formatDocumentTitle(taxCase)} · سال مالی{' '}
                  {toPersianDigits(taxCase.fiscalYear)} · مرحله: {stageLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--p-sidebar-muted)] hover:text-[var(--p-sidebar-text)] hover:bg-white/10 transition-colors"
              aria-label="بستن"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-5">
            {submittedRecord ? (
              <motion.div
                initial={{opacity: 0, scale: 0.94, y: 10}}
                animate={{opacity: 1, scale: 1, y: 0}}
                transition={{duration: 0.35, ease: 'easeOut'}}
                className="relative overflow-hidden rounded-3xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-low)] px-6 py-8 sm:py-10 text-center space-y-5"
              >
                <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
                  <motion.div
                    initial={{scale: 0.5, opacity: 0}}
                    animate={{scale: 1, opacity: 1}}
                    transition={{delay: 0.08, type: 'spring', stiffness: 260, damping: 18}}
                    className="w-20 h-20 rounded-full bg-[var(--p-tertiary-bg)] border-2 border-[var(--p-tertiary)]/40 ring-8 ring-[var(--p-tertiary)]/10 flex items-center justify-center shadow-sm"
                  >
                    <CheckCircle2 className="w-10 h-10 text-[var(--p-tertiary-text)]" />
                  </motion.div>
                  <Sparkles className="w-5 h-5 text-[var(--p-primary-text)] absolute -top-1 -right-1" />
                  <Sparkles className="w-4 h-4 text-[var(--p-tertiary-text)] absolute bottom-0 -left-2" />
                </div>

                <div className="space-y-2 max-w-md mx-auto">
                  <h3 className="text-lg sm:text-xl font-extrabold text-[var(--p-text)] leading-snug">
                    ممنون از اعتماد شما به آگاهیم
                  </h3>
                  <p className="text-sm sm:text-base font-semibold text-[var(--p-primary-text)] leading-relaxed">
                    بزودی متخصصین ما با شما تماس میگیرند
                  </p>
                </div>

                <div className="max-w-md mx-auto rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-4 py-3 text-xs text-[var(--p-text-muted)] flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
                  <span className="font-bold text-[var(--p-primary-text)]">
                    درخواست: {submittedRecord.requestType}
                  </span>
                  <span aria-hidden="true" className="opacity-35">·</span>
                  <span>
                    مسئول: <strong className="text-[var(--p-text)]">{submittedRecord.contactName}</strong>
                  </span>
                  <span aria-hidden="true" className="opacity-35">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-num text-[var(--p-text)]" dir="ltr">
                    <PhoneCall className="w-3.5 h-3.5 text-[var(--p-tertiary-text)]" />
                    {toPersianDigits(submittedRecord.contactPhone)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-6 py-2.5 text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
                  >
                    <span>بازگشت به پرونده</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedRecord(null)}
                    className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 py-2.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] transition-colors"
                  >
                    ثبت درخواست جدید / مشاهده سوابق
                  </button>
                </div>
              </motion.div>
            ) : (
            <>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/35 px-3.5 py-2.5 text-xs font-medium text-[var(--p-error-text)]">
                  {error}
                </div>
              )}

              {/* Ordered Request Types: 1- لایحه نویسی 2- حضور در هیات 3- واگذاری کل پرونده */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[var(--p-text)]">
                  نوع درخواست ارجاع به متخصص را انتخاب کنید *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {SPECIALIST_REFERRAL_TYPES.map((type) => {
                    const meta = REFERRAL_DETAILS[type];
                    const active = requestType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setRequestType(type)}
                        className={`text-right rounded-2xl border p-3.5 transition-all flex flex-col gap-2 ${
                          active
                            ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] ring-2 ring-[var(--p-primary)]/25'
                            : 'border-[var(--p-border)] bg-[var(--p-surface-low)] hover:border-[var(--p-primary)]/60 hover:bg-[var(--p-surface-container)]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`w-6 h-6 rounded-lg text-xs font-extrabold flex items-center justify-center ${
                              active
                                ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                                : 'bg-[var(--p-surface-card)] border border-[var(--p-border)] text-[var(--p-text)]'
                            }`}
                          >
                            {meta.numberLabel}
                          </span>
                          <span
                            className={
                              active
                                ? 'text-[var(--p-primary-text)]'
                                : 'text-[var(--p-text-muted)]'
                            }
                          >
                            {meta.icon}
                          </span>
                        </div>
                        <div>
                          <p className={`text-xs sm:text-sm font-extrabold ${active ? 'text-[var(--p-primary-text)]' : 'text-[var(--p-text)]'}`}>
                            {type}
                          </p>
                          <p className="mt-1 text-[10px] leading-relaxed text-[var(--p-text-muted)]">
                            {meta.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Contact Person & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1.5">
                    نام و نام خانوادگی مسئول *
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="مثلاً: علی محمدی"
                    className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--p-text)] mb-1.5">
                    شماره تماس مسئول *
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="09123456789"
                    className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--p-text)] font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                  />
                </div>
              </div>

              {/* Optional Notes */}
              <div>
                <label className="block text-xs font-semibold text-[var(--p-text)] mb-1.5">
                  توضیحات تکمیلی (اختیاری)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="جزئیات مهم، مهلت جلسه، نکات کلیدی دفاع یا زمان مناسب تماس را بنویسید..."
                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 py-2.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] transition-colors"
                >
                  بستن
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-5 py-2.5 text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>ثبت درخواست ارجاع به متخصص</span>
                </button>
              </div>
            </form>

            {/* Previous Referrals on this Case */}
            {existingReferrals.length > 0 && (
              <div className="pt-4 border-t border-[var(--p-border)] space-y-2">
                <h3 className="text-xs font-bold text-[var(--p-text)]">
                  درخواست‌های ارجاع قبلی این پرونده (
                  {toPersianDigits(existingReferrals.length)})
                </h3>
                <div className="space-y-2 max-h-[160px] overflow-y-auto">
                  {[...existingReferrals].reverse().map((ref) => (
                    <div
                      key={ref.id}
                      className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-extrabold text-[var(--p-text)]">
                          {ref.requestType}{' '}
                          <span className="font-normal text-[11px] text-[var(--p-text-muted)]">
                            · در مرحله: {ref.stageLabel}
                          </span>
                        </p>
                        <p className="text-[11px] text-[var(--p-text-muted)]">
                          مسئول: {ref.contactName} ·{' '}
                          <span className="font-mono-num" dir="ltr">
                            {toPersianDigits(ref.contactPhone)}
                          </span>
                        </p>
                        {ref.notes && (
                          <p className="text-[11px] text-[var(--p-text-muted)]">
                            {ref.notes}
                          </p>
                        )}
                      </div>
                      {onDeleteReferral && (
                        <button
                          type="button"
                          onClick={() => onDeleteReferral(taxCase.id, ref.id)}
                          className="p-1.5 rounded-lg text-[var(--p-text-muted)] hover:text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] shrink-0 transition-colors"
                          title="حذف درخواست"
                          aria-label="حذف درخواست ارجاع"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
