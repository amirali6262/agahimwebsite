import React, {useState} from 'react';
import {CheckCircle2, Clock, Mail, MapPin, Phone, Send} from 'lucide-react';
import {toEnglishDigits, toPersianDigits} from '../../utils/jalali';

export const ContactPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('پشتیبانی پرتال مشتریان');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedPhone = toEnglishDigits(phone).replace(/\s|-/g, '');
    if (fullName.trim().length < 3) {
      setError('لطفاً نام و نام خانوادگی خود را به صورت کامل وارد کنید.');
      return;
    }
    if (!/^09\d{9}$/.test(normalizedPhone)) {
      setError('شماره تماس باید ۱۱ رقم و با ۰۹ شروع شود.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('فرمت ایمیل وارد شده معتبر نیست.');
      return;
    }
    if (message.trim().length < 10) {
      setError('لطفاً متن پیام خود را (حداقل ۱۰ کاراکتر) وارد نمایید.');
      return;
    }
    setSubmitted(true);
  };

  const resetForm = () => {
    setFullName('');
    setPhone('');
    setEmail('');
    setMessage('');
    setSubmitted(false);
  };

  return (
    <div className="max-w-6xl w-full mx-auto px-4 lg:px-6 py-10">
      <div className="pb-6 border-b border-[var(--p-border)]">
        <p className="text-[12px] font-bold text-[var(--p-primary-text)]">
          ارتباط با تیم پشتیبانی و مشاوره مالیاتی
        </p>
        <h1 className="mt-2 text-[26px] sm:text-[30px] leading-[40px] font-extrabold text-[var(--p-text)]">
          تماس با ما
        </h1>
        <p className="mt-2 text-[14px] leading-[24px] text-[var(--p-text-muted)] max-w-2xl">
          برای دریافت راهنمایی درباره نحوه ثبت پرونده‌های مالیاتی، تنظیم کسب‌وکارهای حقوقی و حقیقی یا پیشنهادهای فنی با ما در ارتباط باشید.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Contact Info Column */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 space-y-6">
            <h2 className="text-[18px] font-bold text-[var(--p-text)]">
              راه‌های ارتباطی مستقیم
            </h2>

            <div className="space-y-5 text-[14px]">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--p-surface-container)] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4 text-[var(--p-primary-text)]" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[12px] text-[var(--p-text-muted)]">
                    تلفن پشتیبانی سامانه
                  </p>
                  <p
                    className="mt-0.5 font-bold text-[var(--p-text)] font-mono-num"
                    dir="ltr"
                  >
                    {toPersianDigits('021-88904510')}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--p-surface-container)] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4 text-[var(--p-primary-text)]" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[12px] text-[var(--p-text-muted)]">
                    پست الکترونیک
                  </p>
                  <p className="mt-0.5 font-bold text-[var(--p-text)] font-mono-num">
                    support@agahim.ir
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--p-surface-container)] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-[var(--p-primary-text)]" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[12px] text-[var(--p-text-muted)]">
                    ساعات پاسخگویی
                  </p>
                  <p className="mt-0.5 font-semibold text-[var(--p-text)]">
                    شنبه تا چهارشنبه، ساعت ۸:۳۰ الی ۱۷:۰۰
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--p-surface-container)] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-[var(--p-primary-text)]" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[12px] text-[var(--p-text-muted)]">
                    نشانی دفتر مرکزی
                  </p>
                  <p className="mt-0.5 font-medium text-[var(--p-text)] leading-relaxed">
                    تهران، خیابان ولیعصر، بالاتر از میدان ونک، برج فناوری مالی، طبقه ۶
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form Column */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 sm:p-8">
            {submitted ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                </div>
                <h3 className="text-[20px] font-bold text-[var(--p-text)]">
                  پیام شما با موفقیت ثبت شد
                </h3>
                <p className="text-[14px] text-[var(--p-text-muted)] max-w-md mx-auto leading-relaxed">
                  کارشناسان ما در کوتاه‌ترین زمان با شماره{' '}
                  <span className="font-bold text-[var(--p-text)] font-mono-num">
                    {toPersianDigits(phone)}
                  </span>{' '}
                  تماس خواهند گرفت.
                </p>
                <button
                  type="button"
                  onClick={resetForm}
                  className="mt-2 px-5 py-2.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[13px] font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors min-h-[40px]"
                >
                  ارسال پیام جدید
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <h2 className="text-[18px] font-bold text-[var(--p-text)]">
                  فرم ارسال پیام و درخواست پشتیبانی
                </h2>

                {error && (
                  <div className="rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/30 px-4 py-3 text-[12px] font-semibold text-[var(--p-error-text)]">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] font-semibold text-[var(--p-text)] mb-1.5">
                      نام و نام خانوادگی *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثلاً: علی رضایی"
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 min-h-[42px] text-[14px] text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[var(--p-text)] mb-1.5">
                      شماره تماس (موبایل) *
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09123456789"
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 min-h-[42px] text-[14px] text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] font-semibold text-[var(--p-text)] mb-1.5">
                      ایمیل (اختیاری)
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.ir"
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 min-h-[42px] text-[14px] text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[var(--p-text)] mb-1.5">
                      موضوع پیام
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 min-h-[42px] text-[14px] text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                    >
                      <option value="پشتیبانی پرتال مشتریان">پشتیبانی پرتال مشتریان</option>
                      <option value="سوال درباره پرونده‌های مالیاتی">سوال درباره پرونده‌های مالیاتی</option>
                      <option value="گزارش خطای فنی">گزارش خطای فنی</option>
                      <option value="همکاری سازمانی">همکاری سازمانی</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[var(--p-text)] mb-1.5">
                    شرح درخواست یا پیام *
                  </label>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="پیام خود را بنویسید..."
                    className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 text-[14px] text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] text-[13px] font-bold transition-colors min-h-[44px]"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>ارسال پیام</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
