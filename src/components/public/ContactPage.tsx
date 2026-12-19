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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-8 border-b border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20">
        <p className="text-xs font-semibold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40]">
          ارتباط با تیم پشتیبانی و مشاوره مالیاتی
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
          تماس با ما
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 max-w-2xl">
          برای دریافت راهنمایی درباره نحوه ثبت پرونده‌های مالیاتی، تنظیم کسب‌وکارهای حقوقی و حقیقی یا پیشنهادهای فنی با ما در ارتباط باشید.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Contact Info Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-6 space-y-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
              راه‌های ارتباطی مستقیم
            </h2>

            <div className="space-y-5 text-sm">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/20 flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4 text-teal-700 dark:text-teal-400 aizome:text-[#DCDFE0]" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                    تلفن پشتیبانی سامانه
                  </p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num" dir="ltr">
                    {toPersianDigits('021-88904510')}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/20 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4 text-teal-700 dark:text-teal-400 aizome:text-[#DCDFE0]" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                    پست الکترونیک
                  </p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num">
                    support@agahim.ir
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/20 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400 aizome:text-[#DCDFE0]" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                    ساعات پاسخگویی
                  </p>
                  <p className="mt-1 font-medium text-slate-800 dark:text-slate-200 aizome:text-[#DCDFE0]">
                    شنبه تا چهارشنبه، ساعت ۸:۳۰ الی ۱۷:۰۰
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/20 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-teal-700 dark:text-teal-400 aizome:text-[#DCDFE0]" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                    نشانی دفتر مرکزی
                  </p>
                  <p className="mt-1 font-medium text-slate-800 dark:text-slate-200 aizome:text-[#DCDFE0] leading-relaxed">
                    تهران، خیابان ولیعصر، بالاتر از میدان ونک، برج فناوری مالی، طبقه ۶
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form Column */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-6 sm:p-8">
            {submitted ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-[#F4EAD5] dark:text-white aizome:text-[#12192E]" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                  پیام شما با موفقیت ثبت شد
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 max-w-md mx-auto leading-relaxed">
                  کارشناسان ما در کوتاه‌ترین زمان با شماره{' '}
                  <span className="font-semibold font-mono-num">
                    {toPersianDigits(phone)}
                  </span>{' '}
                  تماس خواهند گرفت.
                </p>
                <button
                  type="button"
                  onClick={resetForm}
                  className="mt-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 text-sm font-medium text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] transition-colors"
                >
                  ارسال پیام جدید
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                  فرم ارسال پیام و درخواست پشتیبانی
                </h2>

                {error && (
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/40 border border-rose-200 dark:border-rose-900 aizome:border-rose-700/60 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 aizome:text-rose-200">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                      نام و نام خانوادگی *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثلاً: علی رضایی"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                      شماره تماس (موبایل) *
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09123456789"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                      ایمیل (اختیاری)
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.ir"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                      موضوع پیام
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                    >
                      <option value="پشتیبانی پرتال مشتریان">پشتیبانی پرتال مشتریان</option>
                      <option value="سوال درباره پرونده‌های مالیاتی">سوال درباره پرونده‌های مالیاتی</option>
                      <option value="گزارش خطای فنی">گزارش خطای فنی</option>
                      <option value="همکاری سازمانی">همکاری سازمانی</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90 mb-1.5">
                    شرح درخواست یا پیام *
                  </label>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="پیام خود را بنویسید..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#090A10] aizome:text-[#12192E] text-sm font-bold transition-colors min-h-[44px]"
                >
                  <Send className="w-4 h-4" />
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
