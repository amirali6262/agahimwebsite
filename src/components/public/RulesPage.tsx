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
    <div className="max-w-5xl w-full mx-auto px-4 lg:px-6 py-10 space-y-6">
      <div className="pb-6 border-b border-[var(--p-border)]">
        <div className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--p-primary-text)]">
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>چارچوب حقوقی و انطباق مالیاتی</span>
        </div>
        <h1 className="mt-2 text-[26px] sm:text-[30px] leading-[40px] font-extrabold text-[var(--p-text)]">
          قوانین و مقررات استفاده از سامانه آگاهیم
        </h1>
        <p className="mt-2 text-[14px] leading-[24px] text-[var(--p-text-muted)] max-w-3xl">
          این مجموعه مقررات با هدف شفافیت در نحوه نگهداری اطلاعات مالیاتی، حدود مسئولیت‌ها و کارکرد سیستم هشدارهای سررسید تدوین شده است.
        </p>
      </div>

      <div className="space-y-4">
        {RULES_SECTIONS.map((sec) => (
          <section
            key={sec.number}
            className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6"
          >
            <div className="flex items-baseline gap-2.5">
              <span className="text-[14px] font-bold text-[var(--p-primary-text)] font-mono-num">
                {sec.number}.
              </span>
              <h2 className="text-[18px] leading-[28px] font-bold text-[var(--p-text)]">
                {sec.title}
              </h2>
            </div>
            <ul className="mt-3.5 space-y-2.5 text-[14px] leading-[24px] text-[var(--p-text-muted)]">
              {sec.points.map((pt, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[var(--p-primary)] shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="rounded-3xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] hero-grid-pattern border border-[var(--p-sidebar-border)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-[18px] font-bold text-[var(--p-sidebar-text)]">
            آماده ثبت کسب‌وکار و مدیریت پرونده‌های مالیاتی هستید؟
          </h3>
          <p className="mt-1 text-[13px] text-[var(--p-sidebar-muted)]">
            با ورود به پرتال مشتریان و تایید شماره تماس، بلافاصله فضای کاری خود را ایجاد کنید.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPortal}
          className="px-6 py-2.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          ورود به پرتال مشتریان
        </button>
      </div>
    </div>
  );
};
