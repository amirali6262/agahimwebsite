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
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF3EA5] to-[#E62B8F] hover:from-[#F22B96] hover:to-[#CF1F7D] dark:from-[#FF7A1A] dark:to-[#E8690E] dark:hover:from-[#FF8933] dark:hover:to-[#D95E08] aizome:from-[#FF5B14] aizome:to-[#E04D0D] text-[#090A10] aizome:text-[#12192E] font-extrabold shadow-md ring-2 ring-[#FF3EA5]/35 dark:ring-[#FF7A1A]/40 aizome:ring-[#FF5B14]/45 transition-all whitespace-nowrap ${
      compact
        ? 'px-2.5 py-1.5 text-[11px] rounded-lg'
        : 'px-3.5 py-2 text-xs min-h-[38px]'
    }`}
    title="ارجاع این پرونده به متخصص مالیاتی"
  >
    <UserCheck className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
    <span>ارجاع به متخصص</span>
    {count > 0 && (
      <span className="px-1.5 py-0.5 rounded-md bg-[#1E3B2F] text-[#FAF4E6] dark:bg-[#090A10] dark:text-[#FF7A1A] aizome:bg-[#1C2747] aizome:text-[#DCDFE0] text-[10px] font-mono-num leading-none">
        {toPersianDigits(count)}
      </span>
    )}
  </button>
);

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
      className="fixed inset-0 z-[80] focus:outline-none bg-slate-950/70 aizome:bg-[#12192E]/85 backdrop-blur-sm overflow-y-auto p-3 sm:p-5"
    >
      <div className="min-h-full flex items-center justify-center">
        <div className="w-full max-w-2xl my-auto rounded-3xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 flex items-center justify-between gap-3 bg-[#1E3B2F] dark:bg-[#090A10] aizome:bg-[#16203B] text-[#FAF4E6] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14] flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5 text-[#090A10] aizome:text-[#12192E]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold truncate">
                  ارجاع پرونده به متخصص مالیاتی
                </h2>
                <p className="text-[11px] opacity-80 truncate">
                  {formatDocumentTitle(taxCase)} · سال مالی{' '}
                  {toPersianDigits(taxCase.fiscalYear)} · مرحله: {stageLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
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
                className="relative overflow-hidden rounded-3xl border border-[#FF3EA5]/35 dark:border-[#FF7A1A]/40 aizome:border-[#FF5B14]/45 bg-gradient-to-b from-white via-[#FAF4E6] to-[#F4EAD5]/90 dark:from-[#162247] dark:via-[#0E1630] dark:to-[#090A10] aizome:from-[#2A3966] aizome:via-[#222F55] aizome:to-[#16203B] px-6 py-8 sm:py-10 text-center space-y-5 shadow-inner"
              >
                <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
                  <motion.div
                    initial={{scale: 0.5, opacity: 0}}
                    animate={{scale: 1, opacity: 1}}
                    transition={{delay: 0.08, type: 'spring', stiffness: 260, damping: 18}}
                    className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 dark:from-[#FF7A1A] dark:to-[#E8690E] aizome:from-[#FF5B14] aizome:to-[#E04D0D] ring-8 ring-emerald-500/15 dark:ring-[#FF7A1A]/20 aizome:ring-[#FF5B14]/25 flex items-center justify-center shadow-lg"
                  >
                    <CheckCircle2 className="w-10 h-10 text-white dark:text-[#090A10] aizome:text-[#12192E]" />
                  </motion.div>
                  <Sparkles className="w-5 h-5 text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF7A40] absolute -top-1 -right-1" />
                  <Sparkles className="w-4 h-4 text-emerald-500 dark:text-[#90AEFF] aizome:text-[#DCDFE0] absolute bottom-0 -left-2" />
                </div>

                <div className="space-y-2 max-w-md mx-auto">
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] leading-snug">
                    ممنون از اعتماد شما به آگاهیم
                  </h3>
                  <p className="text-sm sm:text-base font-semibold text-[#1E3B2F]/85 dark:text-[#FF7A1A] aizome:text-[#FF7A40] leading-relaxed">
                    بزودی متخصصین ما با شما تماس میگیرند
                  </p>
                </div>

                <div className="max-w-md mx-auto rounded-2xl bg-white/85 dark:bg-[#090A10]/70 aizome:bg-[#151E3A]/85 border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15 px-4 py-3 text-xs text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
                  <span className="font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                    درخواست: {submittedRecord.requestType}
                  </span>
                  <span aria-hidden="true" className="opacity-35">·</span>
                  <span>
                    مسئول: <strong>{submittedRecord.contactName}</strong>
                  </span>
                  <span aria-hidden="true" className="opacity-35">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-num" dir="ltr">
                    <PhoneCall className="w-3.5 h-3.5 text-emerald-600 dark:text-[#FF7A1A] aizome:text-[#FF5B14]" />
                    {toPersianDigits(submittedRecord.contactPhone)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] text-[#FAF4E6] px-6 py-2.5 text-xs sm:text-sm font-extrabold shadow-md transition-colors"
                  >
                    <span>بازگشت به پرونده</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedRecord(null)}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white/80 dark:bg-[#090A10]/60 aizome:bg-[#16203B] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    ثبت درخواست جدید / مشاهده سوابق
                  </button>
                </div>
              </motion.div>
            ) : (
            <>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              {/* Ordered Request Types: 1- لایحه نویسی 2- حضور در هیات 3- واگذاری کل پرونده */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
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
                            ? 'border-[#FF3EA5] bg-[#FF3EA5]/12 ring-2 ring-[#FF3EA5]/30 dark:border-[#FF7A1A] dark:bg-[#FF7A1A]/15 dark:ring-[#FF7A1A]/35 aizome:border-[#FF5B14] aizome:bg-[#FF5B14]/15 aizome:ring-[#FF5B14]/35'
                            : 'border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 bg-white/75 dark:bg-[#090A10]/65 aizome:bg-[#151E3A] hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`w-6 h-6 rounded-lg text-xs font-extrabold flex items-center justify-center ${
                              active
                                ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                                : 'bg-[#EDE0C6] text-[#1E3B2F] dark:bg-[#111B3D] dark:text-[#90AEFF] aizome:bg-[#273661] aizome:text-[#DCDFE0]'
                            }`}
                          >
                            {meta.numberLabel}
                          </span>
                          <span
                            className={
                              active
                                ? 'text-[#C21872] dark:text-[#FF9D52] aizome:text-[#FF7A40]'
                                : 'text-slate-400 dark:text-slate-500 aizome:text-[#DCDFE0]/55'
                            }
                          >
                            {meta.icon}
                          </span>
                        </div>
                        <div>
                          <p className="text-xs sm:text-sm font-extrabold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                            {type}
                          </p>
                          <p className="mt-1 text-[10px] leading-relaxed text-slate-600 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                    نام و نام خانوادگی مسئول *
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="مثلاً: علی محمدی"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-[#FF3EA5] dark:focus:ring-[#FF7A1A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                    شماره تماس مسئول *
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="09123456789"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[#FF3EA5] dark:focus:ring-[#FF7A1A]"
                  />
                </div>
              </div>

              {/* Optional Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                  توضیحات تکمیلی (اختیاری)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="جزئیات مهم، مهلت جلسه، نکات کلیدی دفاع یا زمان مناسب تماس را بنویسید..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-[#FF3EA5] dark:focus:ring-[#FF7A1A]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-[#EDE0C6] dark:hover:bg-[#111B3D]"
                >
                  بستن
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF3EA5] to-[#E62B8F] hover:from-[#F22B96] hover:to-[#CF1F7D] dark:from-[#FF7A1A] dark:to-[#E8690E] aizome:from-[#FF5B14] aizome:to-[#E04D0D] text-[#090A10] aizome:text-[#12192E] px-5 py-2.5 text-xs sm:text-sm font-extrabold shadow-md"
                >
                  <Send className="w-4 h-4" />
                  <span>ثبت درخواست ارجاع به متخصص</span>
                </button>
              </div>
            </form>

            {/* Previous Referrals on this Case */}
            {existingReferrals.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 space-y-2">
                <h3 className="text-xs font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                  درخواست‌های ارجاع قبلی این پرونده (
                  {toPersianDigits(existingReferrals.length)})
                </h3>
                <div className="space-y-2 max-h-[160px] overflow-y-auto">
                  {[...existingReferrals].reverse().map((ref) => (
                    <div
                      key={ref.id}
                      className="rounded-xl bg-white/80 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] border border-slate-200 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-extrabold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                          {ref.requestType}{' '}
                          <span className="font-normal text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                            · در مرحله: {ref.stageLabel}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                          مسئول: {ref.contactName} ·{' '}
                          <span className="font-mono-num" dir="ltr">
                            {toPersianDigits(ref.contactPhone)}
                          </span>
                        </p>
                        {ref.notes && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                            {ref.notes}
                          </p>
                        )}
                      </div>
                      {onDeleteReferral && (
                        <button
                          type="button"
                          onClick={() => onDeleteReferral(taxCase.id, ref.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/35 shrink-0"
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
