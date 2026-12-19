import React, {useEffect, useState} from 'react';
import {
  ArrowRight,
  Building2,
  KeyRound,
  MessageSquare,
  Phone,
  UserCheck,
} from 'lucide-react';
import {Business, CustomerProfile, EntityType} from '../../types/tax';
import {toEnglishDigits, toPersianDigits} from '../../utils/jalali';

interface PortalAuthProps {
  customers: CustomerProfile[];
  onBackToWebsite: () => void;
  onSendOtpSms: (phone: string, otpCode: string, contextTitle: string) => void;
  onCompleteRegister: (payload: {
    customer: Omit<CustomerProfile, 'id' | 'createdAt'>;
    initialBusiness: Omit<Business, 'id' | 'customerId' | 'createdAt'>;
  }) => void;
  onCompleteLogin: (customer: CustomerProfile) => void;
  autoFillOtp?: string | null;
  onClearAutoFillOtp?: () => void;
}

export const PortalAuth: React.FC<PortalAuthProps> = ({
  customers,
  onBackToWebsite,
  onSendOtpSms,
  onCompleteRegister,
  onCompleteLogin,
  autoFillOtp,
  onClearAutoFillOtp,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [step, setStep] = useState<'form' | 'otp'>('form');

  // Form states
  const [entityType, setEntityType] = useState<EntityType>('حقوقی');
  const [businessName, setBusinessName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [economicCode, setEconomicCode] = useState('');
  const [city, setCity] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // OTP state
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState('');
  const [matchedCustomer, setMatchedCustomer] = useState<CustomerProfile | null>(
    null,
  );

  useEffect(() => {
    if (autoFillOtp && step === 'otp') {
      setOtpInput(autoFillOtp);
      onClearAutoFillOtp?.();
    }
  }, [autoFillOtp, step, onClearAutoFillOtp]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const generateCode = (): string => {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return String(10000 + (buf[0] % 90000));
    }
    return String(Math.floor(10000 + Math.random() * 90000));
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedPhone = toEnglishDigits(phone).replace(/\s|-/g, '');

    if (!/^09\d{9}$/.test(normalizedPhone)) {
      setError('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود (مثلاً 09123456789).');
      return;
    }

    if (mode === 'login') {
      const existing = customers.find((c) => c.phone === normalizedPhone);
      if (!existing) {
        setError(
          'حسابی با این شماره تماس ثبت نشده است. لطفاً از تب «ثبت‌نام مشتری جدید» اقدام کنید.',
        );
        return;
      }
      setMatchedCustomer(existing);
      const code = generateCode();
      setGeneratedOtp(code);
      setOtpInput('');
      setCountdown(90);
      setStep('otp');
      onSendOtpSms(normalizedPhone, code, 'کد ورود به پرتال مشتریان');
      return;
    }

    // Register validation
    if (businessName.trim().length < 2) {
      setError('لطفاً نام کسب‌وکار یا شرکت را وارد کنید.');
      return;
    }

    const cleanNational = toEnglishDigits(nationalId).replace(/\s|-/g, '');
    if (entityType === 'حقیقی' && !/^\d{10}$/.test(cleanNational)) {
      setError('کد ملی شخص حقیقی باید ۱۰ رقم باشد.');
      return;
    }
    if (entityType === 'حقوقی' && !/^\d{11}$/.test(cleanNational)) {
      setError('شناسه ملی شخص حقوقی باید ۱۱ رقم باشد.');
      return;
    }

    if (fullName.trim().length < 2) {
      setError('لطفاً نام و نام خانوادگی نماینده یا مودی را وارد کنید.');
      return;
    }

    const alreadyExists = customers.find((c) => c.phone === normalizedPhone);
    if (alreadyExists) {
      setError(
        'این شماره موبایل قبلاً ثبت‌نام شده است. لطفاً به تب «ورود با شماره موبایل» بروید.',
      );
      return;
    }

    const code = generateCode();
    setGeneratedOtp(code);
    setOtpInput('');
    setCountdown(90);
    setStep('otp');
    onSendOtpSms(normalizedPhone, code, 'کد تایید ثبت‌نام در آگاهیم');
  };

  const handleResend = () => {
    if (countdown > 0) return;
    const normalizedPhone = toEnglishDigits(phone).replace(/\s|-/g, '');
    const code = generateCode();
    setGeneratedOtp(code);
    setCountdown(90);
    onSendOtpSms(
      normalizedPhone,
      code,
      mode === 'login' ? 'ارسال مجدد کد ورود' : 'ارسال مجدد کد ثبت‌نام',
    );
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedOtp = toEnglishDigits(otpInput).trim();
    if (normalizedOtp !== generatedOtp) {
      setError('کد تایید واردشده صحیح نیست. کد نمایشی داخل پیامک را بررسی کنید.');
      return;
    }

    const normalizedPhone = toEnglishDigits(phone).replace(/\s|-/g, '');

    if (mode === 'login' && matchedCustomer) {
      onCompleteLogin(matchedCustomer);
      return;
    }

    onCompleteRegister({
      customer: {
        fullName: fullName.trim(),
        phone: normalizedPhone,
      },
      initialBusiness: {
        entityType,
        name: businessName.trim(),
        nationalId: toEnglishDigits(nationalId).trim(),
        economicCode: toEnglishDigits(economicCode).trim(),
        city: city.trim() || 'تهران',
        address: '',
      },
    });
  };

  return (
    <div className="min-h-screen bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#1C2747] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToWebsite}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1E3B2F]/80 dark:text-[#F6F4EE]/80 aizome:text-[#DCDFE0]/80 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0] transition-colors min-h-[40px]"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به وب‌سایت عمومی</span>
          </button>
          <span className="inline-flex items-center rounded-xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#16203B] px-2.5 py-1 border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25">
            <img
              src="/assets/aistudio/download_4bf2ed15.png"
              alt="آگاهیم"
              className="h-7 w-auto object-contain"
            />
          </span>
        </div>

        <div className="rounded-3xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-6 sm:p-8 shadow-sm">
          <div className="pb-6 border-b border-slate-200/80 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/20">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
              {step === 'otp'
                ? 'تایید کد پیامکی'
                : mode === 'register'
                  ? 'ایجاد پروفایل و ثبت اولین کسب‌وکار'
                  : 'ورود به پرتال مشتریان'}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/75">
              {step === 'otp'
                ? `کد ۵ رقمی به شماره ${toPersianDigits(phone)} شبیه‌سازی و ارسال شد.`
                : 'پس از ورود می‌توانید به تعداد نامحدود کسب‌وکار تعریف و پرونده‌های مالیاتی را مدیریت کنید.'}
            </p>
          </div>

          {step === 'form' && (
            <div className="mt-5 grid grid-cols-2 gap-1 p-1 bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#151E3A] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] shadow-sm'
                    : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0]'
                }`}
              >
                ثبت‌نام مشتری جدید
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] shadow-sm'
                    : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0]'
                }`}
              >
                ورود با شماره موبایل
              </button>
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-xl bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/40 border border-rose-200 dark:border-rose-900 aizome:border-rose-700/60 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 aizome:text-rose-200 leading-relaxed">
              {error}
            </div>
          )}

          {step === 'form' ? (
            <form onSubmit={handleSendOtp} className="mt-6 space-y-5" noValidate>
              {mode === 'register' && (
                <>
                  {/* Entity Type Switch */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-2">
                      نوع شخصیت کسب‌وکار *
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {(['حقوقی', 'حقیقی'] as EntityType[]).map((type) => {
                        const active = entityType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setEntityType(type)}
                            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors min-h-[46px] ${
                              active
                                ? 'border-[#1E3B2F] dark:border-[#2F6BFF] aizome:border-[#DCDFE0] bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0] text-[#F4EAD5] dark:text-white aizome:text-[#1C2747]'
                                : 'border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/25 bg-[#F4EAD5]/60 dark:bg-[#090A10] aizome:bg-[#151E3A] text-slate-600 dark:text-slate-400 aizome:text-[#DCDFE0]/75 hover:border-slate-300 aizome:hover:border-[#DCDFE0]/45'
                            }`}
                          >
                            {type === 'حقوقی' ? (
                              <Building2 className="w-4 h-4 shrink-0" />
                            ) : (
                              <UserCheck className="w-4 h-4 shrink-0" />
                            )}
                            <span>
                              {type === 'حقوقی'
                                ? 'شخص حقوقی (شرکت)'
                                : 'شخص حقیقی (صنفی)'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                        {entityType === 'حقوقی'
                          ? 'نام شرکت / موسسه *'
                          : 'نام کسب‌وکار / فروشگاه *'}
                      </label>
                      <input
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder={
                          entityType === 'حقوقی'
                            ? 'مثلاً: شرکت توسعه فناوری البرز'
                            : 'مثلاً: بازرگانی محمدی'
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                        {entityType === 'حقوقی'
                          ? 'شناسه ملی (۱۱ رقم) *'
                          : 'کد ملی (۱۰ رقم) *'}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={nationalId}
                        onChange={(e) => setNationalId(e.target.value)}
                        placeholder={
                          entityType === 'حقوقی' ? '14001234567' : '0012345678'
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                        کد اقتصادی (اختیاری)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={economicCode}
                        onChange={(e) => setEconomicCode(e.target.value)}
                        placeholder="411123456789"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                        شهر محل فعالیت
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="تهران"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                      نام و نام خانوادگی مدیر / مودی *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="نام کامل شما برای نمایش در پروفایل"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                  شماره موبایل جهت ارسال کد تایید پیامکی *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#1E3B2F] dark:text-[#2F6BFF] aizome:text-[#DCDFE0]/75 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09123456789"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] pl-4 pr-10 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] py-3 text-sm font-bold transition-colors min-h-[48px] shadow-sm"
              >
                <MessageSquare className="w-4 h-4" />
                <span>ارسال کد تایید پیامکی</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
              <div className="rounded-xl bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#16203B] border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-4 text-xs text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] font-medium leading-relaxed">
                پیامک شبیه‌سازی‌شده در بالای صفحه نمایش داده شد. می‌توانید کد ۵ رقمی را از اعلان بالا با یک کلیک درج کنید یا مستقیماً تایپ نمایید.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                  کد تایید ۵ رقمی
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#1E3B2F] dark:text-[#2F6BFF] aizome:text-[#DCDFE0]/75 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={5}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="•••••"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] pl-4 pr-10 py-3 text-lg tracking-[0.4em] text-center text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setError('');
                  }}
                  className="text-slate-600 dark:text-slate-400 aizome:text-[#DCDFE0]/75 hover:underline"
                >
                  ویرایش اطلاعات و شماره تماس
                </button>
                <button
                  type="button"
                  disabled={countdown > 0}
                  onClick={handleResend}
                  className={`font-medium ${
                    countdown > 0
                      ? 'text-slate-400 aizome:text-[#DCDFE0]/45 cursor-not-allowed'
                      : 'text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] hover:underline'
                  }`}
                >
                  {countdown > 0
                    ? `ارسال مجدد تا ${toPersianDigits(countdown)} ثانیه`
                    : 'ارسال مجدد کد'}
                </button>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] py-3 text-sm font-bold transition-colors min-h-[48px] shadow-sm"
              >
                تایید کد و ورود به پرتال
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
