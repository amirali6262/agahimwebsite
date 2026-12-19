import React from 'react';
import {ShieldCheck} from 'lucide-react';

interface RulesPageProps {
  onOpenPortal: () => void;
}

const RULES_SECTIONS = [
  {
    number: '۰۱',
    title: 'شرایط ثبت‌نام و احراز هویت در پرتال مشتریان',
    points: [
      'مرور صفحات عمومی وب‌سایت (معرفی، قوانین و تماس با ما) برای عموم آزاد بوده و نیازی به ثبت‌نام ندارد.',
      'دسترسی به پرتال مشتریان و ثبت پرونده‌های مالیاتی مستلزم وارد کردن اطلاعات هویتی کسب‌وکار (تعیین وضعیت حقیقی یا حقوقی) و تایید شماره تلفن همراه از طریق کد پیامکی است.',
      'کاربر متعهد می‌شود شماره تماس معتبر متعلق به خود یا نماینده مجاز کسب‌وکار را جهت دریافت هشدارهای سررسید وارد نماید.',
    ],
  },
  {
    number: '۰۲',
    title: 'مدیریت کسب‌وکارهای متعدد و تفکیک حساب‌ها',
    points: [
      'هر کاربر پس از ورود می‌تواند بدون محدودیت، کسب‌وکارهای جدید (حقیقی یا حقوقی) را با شناسه/کد ملی مجزا تعریف کند.',
      'اطلاعات، اوراق مالیاتی، فایل‌های پیوست و گزارش‌های هر کسب‌وکار در داشبوردی کاملاً مستقل نگهداری می‌شوند.',
      'مسئولیت صحت سال مالی انتخابی (۱۳۸۰ الی ۱۵۰۰)، نوع مالیات و مبالغ ثبت‌شده بر عهده کاربر ثبت‌کننده است.',
    ],
  },
  {
    number: '۰۳',
    title: 'محرمانگی اوراق مالیاتی و اسناد پیوست',
    points: [
      'تصاویر و فایل‌های اوراق مالیاتی (برگ تشخیص، برگ قطعی، برگ استرداد، برگ اجرایی و دعوت‌نامه ارائه مدارک) به صورت محلی در حافظه ایمن مرورگر شما نگهداری می‌شوند.',
      'هیچ‌یک از اسناد بارگذاری‌شده به اشخاص ثالث یا سرورهای تبلیغاتی ارسال نمی‌شود و کاربر در هر زمان امکان دانلود یا حذف کامل پرونده‌ها را دارد.',
    ],
  },
  {
    number: '۰۴',
    title: 'ضوابط هشدارهای سررسید و مواعد قانونی مالیاتی',
    points: [
      'هشدارهای پیامکی و تقویم سررسید بر پایه تاریخ ابلاغ و مهلت قانونی ثبت‌شده توسط کاربر محاسبه و نمایش داده می‌شوند.',
      'مطابق قانون مالیات‌های مستقیم، مهلت اعتراض به برگ تشخیص معمولاً ۳۰ روز از تاریخ ابلاغ است؛ سامانه این مواعد را به عنوان ابزار کمکی یادآوری می‌کند و جایگزین پیگیری رسمی در درگاه سازمان امور مالیاتی نیست.',
    ],
  },
  {
    number: '۰۵',
    title: 'استفاده از نسخه اپلیکیشن (PWA) و دسترسی آفلاین',
    points: [
      'امکان نصب سامانه روی گوشی‌های هوشمند و رایانه‌های شخصی بدون نیاز به فروشگاه‌های اپلیکیشن فراهم شده است.',
      'در صورت قطع موقت اینترنت، پرونده‌های ذخیره‌شده و تقویم سررسیدها همچنان قابل مشاهده و بررسی هستند.',
    ],
  },
];

export const RulesPage: React.FC<RulesPageProps> = ({onOpenPortal}) => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="pb-8 border-b border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20">
        <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40]">
          <ShieldCheck className="w-4 h-4" />
          <span>چارچوب حقوقی و انطباق مالیاتی</span>
        </div>
        <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
          قوانین و مقررات استفاده از سامانه آگاهیم
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 leading-relaxed max-w-3xl">
          این مجموعه مقررات با هدف شفافیت در نحوه نگهداری اطلاعات مالیاتی، حدود مسئولیت‌ها و کارکرد سیستم هشدارهای سررسید تدوین شده است.
        </p>
      </div>

      <div className="space-y-6">
        {RULES_SECTIONS.map((sec) => (
          <section
            key={sec.number}
            className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-6 sm:p-8"
          >
            <div className="flex items-baseline gap-3">
              <span className="text-sm font-bold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] font-mono-num">
                {sec.number}.
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                {sec.title}
              </h2>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/85">
              {sec.points.map((pt, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-600 aizome:bg-[#DCDFE0]/60 shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="rounded-2xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#16203B] border border-[#2B5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]">
            آماده ثبت کسب‌وکار و مدیریت پرونده‌های مالیاتی هستید؟
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-[#F4EAD5]/85 dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/80">
            با ورود به پرتال مشتریان و تایید شماره تماس، بلافاصله فضای کاری خود را ایجاد کنید.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPortal}
          className="px-5 py-2.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#090A10] aizome:text-[#12192E] text-sm font-bold transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          ورود به پرتال مشتریان
        </button>
      </div>
    </div>
  );
};
