import React, {useEffect, useState} from 'react';
import {
  ArrowRight,
  Building2,
  KeyRound,
  Landmark,
  Lock,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {Business, CustomerProfile, EntityType} from '../../types/tax';
import {toEnglishDigits, toPersianDigits} from '../../utils/jalali';

interface PortalAuthProps {
  customers: CustomerProfile[];
  portalPalette?: 'fintech' | 'emerald';
  onChangePortalPalette?: (palette: 'fintech' | 'emerald') => void;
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
  portalPalette = 'fintech',
  onChangePortalPalette,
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

  const inputClass =
    'w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 text-sm text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] transition-colors';

  return (
    <div className="min-h-screen bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col">
      {/* Minimal Auth Header */}
      <header className="sticky top-0 z-30 bg-[var(--p-surface-card)] border-b border-[var(--p-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] px-3 py-1.5 shrink-0">
              <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-sm font-extrabold">آگاهیم</span>
            </span>
            <span
              aria-hidden="true"
              className="hidden sm:inline text-[var(--p-border)] font-light"
            >
              /
            </span>
            <span className="hidden sm:inline-flex items-center rounded-lg bg-[var(--p-surface-low)] border border-[var(--p-border)]/60 px-2.5 py-1 text-[11px] font-bold text-[var(--p-text-muted)] whitespace-nowrap">
              پرتال مشتریان
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {onChangePortalPalette && (
              <div
                role="group"
                aria-label="انتخاب پالت رنگی پرتال"
                className="hidden sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)]"
              >
                <button
                  type="button"
                  onClick={() => onChangePortalPalette('fintech')}
                  aria-pressed={portalPalette === 'fintech'}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                    portalPalette === 'fintech'
                      ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] shadow-xs'
                      : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
                  }`}
                >
                  فین‌تک مدرن
                </button>
                <button
                  type="button"
                  onClick={() => onChangePortalPalette('emerald')}
                  aria-pressed={portalPalette === 'emerald'}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                    portalPalette === 'emerald'
                      ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] shadow-xs'
                      : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
                  }`}
                >
                  اعتماد مالی
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onBackToWebsite}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)] px-3 py-2 text-xs font-bold text-[var(--p-text)] transition-colors min-h-[40px] whitespace-nowrap"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به وب‌سایت</span>
            </button>
          </div>
        </div>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div
          className={`w-full ${
            mode === 'register' && step === 'form' ? 'max-w-xl' : 'max-w-md'
          } rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 sm:p-8 shadow-sm transition-all`}
        >
          <div className="pb-5 border-b border-[var(--p-border)]/70">
            <div className="w-12 h-12 rounded-xl bg-[var(--p-surface-container)] text-[var(--p-primary-text)] flex items-center justify-center mb-4">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-[var(--p-text)]">
              {step === 'otp'
                ? 'تایید کد پیامکی'
                : mode === 'register'
                  ? 'ایجاد پروفایل و ثبت اولین کسب‌وکار'
                  : 'ورود به پرتال مشتریان'}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--p-text-muted)]">
              {step === 'otp'
                ? `کد ۵ رقمی به شماره ${toPersianDigits(phone)} شبیه‌سازی و ارسال شد.`
                : 'پس از ورود می‌توانید به تعداد نامحدود کسب‌وکار تعریف و پرونده‌های مالیاتی را مدیریت کنید.'}
            </p>
          </div>

          {step === 'form' && (
            <div className="mt-5 grid grid-cols-2 gap-1 p-1 bg-[var(--p-surface-low)] border border-[var(--p-border)] rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] shadow-sm'
                    : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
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
                className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] shadow-sm'
                    : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
                }`}
              >
                ورود با شماره موبایل
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/30 px-4 py-3 text-xs font-semibold text-[var(--p-error-text)] leading-relaxed"
            >
              {error}
            </div>
          )}

          {step === 'form' ? (
            <form onSubmit={handleSendOtp} className="mt-5 space-y-4" noValidate>
              {mode === 'register' && (
                <>
                  {/* Entity Type Switch */}
                  <div>
                    <label className="block text-xs font-bold text-[var(--p-text)] mb-2">
                      نوع شخصیت کسب‌وکار *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(['حقوقی', 'حقیقی'] as EntityType[]).map((type) => {
                        const active = entityType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setEntityType(type)}
                            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors min-h-[44px] ${
                              active
                                ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)] shadow-xs'
                                : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text-muted)] hover:border-[var(--p-primary)]/60 hover:text-[var(--p-text)]'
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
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
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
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
                        className={`${inputClass} font-mono-num text-left`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                        کد اقتصادی (اختیاری)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={economicCode}
                        onChange={(e) => setEconomicCode(e.target.value)}
                        placeholder="411123456789"
                        className={`${inputClass} font-mono-num text-left`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                        شهر محل فعالیت
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="تهران"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                      نام و نام خانوادگی مدیر / مودی *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="نام کامل شما برای نمایش در پروفایل"
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                  شماره موبایل جهت ارسال کد تایید پیامکی *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[var(--p-primary-text)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09123456789"
                    className={`${inputClass} pl-4 pr-10 font-mono-num text-left`}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] py-3 text-sm font-bold transition-colors min-h-[44px] shadow-xs"
              >
                <Send className="w-4 h-4" />
                <span>ارسال کد تایید پیامکی</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-5">
              <div className="flex items-start gap-2.5 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-3.5 text-xs text-[var(--p-text)] font-medium leading-relaxed">
                <MessageSquare
                  className="w-4 h-4 text-[var(--p-primary-text)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  پیامک شبیه‌سازی‌شده در بالای صفحه نمایش داده شد. می‌توانید کد ۵
                  رقمی را از اعلان بالا با یک کلیک درج کنید یا مستقیماً تایپ
                  نمایید.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--p-text)] mb-1.5">
                  کد تایید ۵ رقمی
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[var(--p-primary-text)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={5}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="•••••"
                    className={`${inputClass} pl-4 pr-10 py-3 text-lg tracking-[0.4em] text-center font-mono-num`}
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
                  className="text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:underline font-medium"
                >
                  ویرایش اطلاعات و شماره تماس
                </button>
                <button
                  type="button"
                  disabled={countdown > 0}
                  onClick={handleResend}
                  className={`font-bold ${
                    countdown > 0
                      ? 'text-[var(--p-text-muted)]/60 cursor-not-allowed'
                      : 'text-[var(--p-primary-text)] hover:underline'
                  }`}
                >
                  {countdown > 0
                    ? `ارسال مجدد تا ${toPersianDigits(countdown)} ثانیه`
                    : 'ارسال مجدد کد'}
                </button>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] py-3 text-sm font-bold transition-colors min-h-[44px] shadow-xs"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>تایید کد و ورود به پرتال</span>
              </button>
            </form>
          )}

          {/* Security Footer */}
          <div className="mt-6 pt-4 border-t border-[var(--p-border)]/70 flex items-center justify-center gap-2 text-[11px] text-[var(--p-text-muted)]">
            <Lock
              className="w-3.5 h-3.5 text-[var(--p-tertiary)] shrink-0"
              aria-hidden="true"
            />
            <span>اطلاعات پرونده‌ها به‌صورت امن ذخیره می‌شود</span>
          </div>
        </div>
      </main>
    </div>
  );
};
