import React, {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion, useInView, useReducedMotion} from 'motion/react';
import {
  ArrowLeft,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileSpreadsheet,
  Layers,
  MessageSquareText,
  Quote,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
} from 'lucide-react';
import {toPersianDigits} from '../../../utils/jalali';
import {Reveal} from './Reveal';

const CARD = 'border border-[#1E3B2F]/15 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20';
const HEADING = 'text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]';
const MUTED = 'text-[#284A3C] dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75';
const ACCENT_BTN =
  'bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#090A10] aizome:text-[#12192E]';

interface SectionHeadingProps {
  kicker: string;
  title: string;
  description?: string;
}

const SectionHeading: React.FC<SectionHeadingProps> = ({
  kicker,
  title,
  description,
}) => (
  <Reveal className="max-w-3xl">
    <p className="text-xs sm:text-[13px] font-bold text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
      {kicker}
    </p>
    <h2
      style={{textWrap: 'balance'}}
      className={`mt-2 text-2xl sm:text-[2rem] font-extrabold leading-[1.5] ${HEADING}`}
    >
      {title}
    </h2>
    {description && (
      <p className={`mt-3 text-[15px] leading-8 ${MUTED}`}>{description}</p>
    )}
  </Reveal>
);

/* -------------------------------------------------------------------------- */
/*  Stats                                                                     */
/* -------------------------------------------------------------------------- */

const STATS = [
  {
    value: 6,
    label: 'پایه مالیاتی',
    hint: 'از عملکرد تا پایانه‌های فروشگاهی',
    icon: Layers,
  },
  {
    value: 121,
    label: 'سال مالی قابل انتخاب',
    hint: 'از سال ۱۳۸۰ تا ۱۵۰۰',
    icon: CalendarClock,
  },
  {
    value: 6,
    label: 'نوع برگ و دعوت‌نامه',
    hint: 'تشخیص، مطالبه، قطعی، استرداد، اجرایی',
    icon: FileCheck2,
  },
  {
    value: 3,
    label: 'تم رابط کاربری',
    hint: 'روشن، تاریک و آبی',
    icon: Sparkles,
  },
];

const StatCounter: React.FC<{value: number}> = ({value}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, {once: true, amount: 0.6});
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(reduced ? value : 0);

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 1300;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, value]);

  return (
    <span ref={ref} className="font-mono-num tabular-nums">
      {toPersianDigits(display)}
    </span>
  );
};

export const StatsSection: React.FC = () => (
  <section aria-label="آمار و پوشش سامانه" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <div
      className={`grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 rounded-3xl ${CARD} bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] p-4 sm:p-6`}
    >
      {STATS.map((stat, idx) => {
        const Icon = stat.icon;
        return (
          <Reveal
            key={stat.label}
            delay={idx * 0.08}
            y={16}
            className="flex items-start gap-3 rounded-2xl p-3 sm:p-4"
          >
            <span className="w-10 h-10 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5 text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]" />
            </span>
            <span className="min-w-0">
              <span className={`block text-2xl sm:text-3xl font-extrabold leading-tight ${HEADING}`}>
                <StatCounter value={stat.value} />
              </span>
              <span className={`mt-1 block text-xs sm:text-[13px] font-bold ${HEADING}`}>
                {stat.label}
              </span>
              <span className={`mt-0.5 block text-[11px] sm:text-xs leading-5 ${MUTED}`}>
                {stat.hint}
              </span>
            </span>
          </Reveal>
        );
      })}
    </div>
  </section>
);

/* -------------------------------------------------------------------------- */
/*  Capabilities                                                              */
/* -------------------------------------------------------------------------- */

interface CapabilitiesSectionProps {
  onNavigate: (page: 'home' | 'rules' | 'contact') => void;
}

export const CapabilitiesSection: React.FC<CapabilitiesSectionProps> = ({
  onNavigate,
}) => (
  <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
      <SectionHeading
        kicker="ساختار یکپارچه مدیریت تعهدات مالیاتی آگاهیم"
        title="امکانات کلیدی اپلیکیشن برای مودیان و حسابداران"
      />
      <Reveal delay={0.1} className="max-w-md">
        <p className={`text-[15px] leading-8 ${MUTED}`}>
          مشاهده وب‌سایت و آشنایی با قوانین بدون نیاز به ثبت‌نام آزاد است؛ پس از
          ورود به پرتال مشتریان می‌توانید بی‌نهایت کسب‌وکار تعریف کنید.
        </p>
      </Reveal>
    </div>

    <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
      {/* Wide feature 01 */}
      <Reveal className="md:col-span-2">
        <div
          className={`h-full rounded-2xl ${CARD} bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] p-6 sm:p-7 flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1`}
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#284A3C] dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                ۰۱. ساختار چندکسب‌وکاری نامحدود
              </span>
              <div className="w-10 h-10 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]" />
              </div>
            </div>
            <h3 className={`mt-4 text-lg sm:text-xl font-bold ${HEADING}`}>
              تفکیک کامل اشخاص حقیقی و حقوقی با داشبورد مجزا
            </h3>
            <p className={`mt-3 text-[15px] leading-8 ${MUTED} max-w-2xl`}>
              پس از ثبت‌نام سریع با شماره موبایل و کد پیامکی، می‌توانید به تعداد
              نامحدود شرکت (حقوقی) یا واحد صنفی (حقیقی) تعریف کنید. با انتخاب هر
              کسب‌وکار از لیست، وارد داشبورد مالیاتی کاملاً مستقل آن می‌شوید.
            </p>
          </div>
          <div className="mt-6 pt-5 border-t border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#355849] dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75">
            <span>تغییر سریع بین کسب‌وکارها</span>
            <span aria-hidden="true">·</span>
            <span>ثبت شناسه ملی و کد اقتصادی</span>
            <span aria-hidden="true">·</span>
            <span>آمار و گزارش‌های مستقل</span>
          </div>
        </div>
      </Reveal>

      {/* Narrow feature 02 */}
      <Reveal delay={0.08}>
        <div className="h-full rounded-2xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0] border border-[#1E3B2F] dark:border-[#2F6BFF] aizome:border-[#DCDFE0] p-6 sm:p-7 flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F4EAD5]/80 dark:text-white/90 aizome:text-[#1C2747]/80">
                ۰۲. سال مالی ۱۳۸۰ تا ۱۵۰۰
              </span>
              <div className="w-10 h-10 rounded-xl bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#1C2747] flex items-center justify-center">
                <FileCheck2 className="w-5 h-5 text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]" />
              </div>
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#F4EAD5] dark:text-white aizome:text-[#1C2747]">
              انتخابگر جستجوپذیر و ۶ پایه مالیاتی
            </h3>
            <p className="mt-3 text-[15px] leading-8 text-[#F4EAD5]/85 dark:text-[#F6F4EE]/95 aizome:text-[#1C2747]/85">
              جستجوی فوری سال مالی، انتخاب دقیق نوع مالیات (با فصل‌بندی ارزش
              افزوده و پایانه‌های فروشگاهی) و ۵ نوع اوراق همراه با تاریخ صدور،
              ابلاغ و آخرین مهلت اعتراض.
            </p>
          </div>
        </div>
      </Reveal>

      {/* Narrow feature 03 */}
      <Reveal delay={0.05}>
        <div
          className={`h-full rounded-2xl ${CARD} bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#273661] p-6 sm:p-7 flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1`}
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#284A3C] dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                ۰۳. هشدار پیامکی و تقویم شمسی
              </span>
              <div className="w-10 h-10 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center">
                <BellRing className="w-5 h-5 text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]" />
              </div>
            </div>
            <h3 className={`mt-4 text-lg font-bold ${HEADING}`}>
              پایش آخرین مهلت اعتراض و اقدام
            </h3>
            <p className={`mt-3 text-[15px] leading-8 ${MUTED}`}>
              نمایش خودکار پرونده‌های نزدیک به موعد اعتراض یا اقدام روی تقویم
              پیشرفته شمسی و ارسال یادآور پیامکی بر اساس بازه روزهای دلخواه شما.
            </p>
          </div>
        </div>
      </Reveal>

      {/* Wide feature 04 */}
      <Reveal delay={0.08} className="md:col-span-2">
        <div className="h-full rounded-2xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F] dark:border-[#2F6BFF]/50 aizome:border-[#DCDFE0]/25 p-6 sm:p-7 flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F4EAD5]/80 dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                ۰۴. گزارش‌های تحلیلی، اکسل و چاپ رسمی
              </span>
              <div className="w-10 h-10 rounded-xl bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5 text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]" />
              </div>
            </div>
            <h3 className="mt-4 text-lg sm:text-xl font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]">
              گزارش‌گیری ترکیبی و خروجی استاندارد برای مدیریت و حسابرسی
            </h3>
            <p className="mt-3 text-[15px] leading-8 text-[#F4EAD5]/85 dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/80 max-w-2xl">
              در هر لحظه گزارش‌های دقیق به تفکیک سال مالی، نوع مالیات و نوع اوراق
              تهیه کنید، نمودار توزیع تعهدات را ببینید و خروجی اکسل یا گزارش آماده
              چاپ دریافت نمایید.
            </p>
          </div>
          <div className="mt-6 pt-5 border-t border-[#F4EAD5]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-xs text-[#F4EAD5]/80 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75">
              <span>قابل نصب روی موبایل و دسکتاپ</span>
              <span aria-hidden="true">·</span>
              <span>دسترسی آفلاین به پرونده‌ها</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rules')}
              className={`px-4 py-2 rounded-xl ${ACCENT_BTN} text-xs font-bold transition-colors min-h-[40px]`}
            >
              مطالعه قوانین و ضوابط آگاهیم
            </button>
          </div>
        </div>
      </Reveal>
    </div>
  </section>
);

/* -------------------------------------------------------------------------- */
/*  How it works                                                              */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    title: 'ثبت‌نام سریع',
    description:
      'با شماره موبایل و کد پیامکی در کمتر از یک دقیقه وارد پرتال شوید. بدون نیاز به نصب برنامه.',
    icon: Smartphone,
  },
  {
    title: 'تعریف کسب‌وکار و ثبت اوراق',
    description:
      'کسب‌وکار حقیقی یا حقوقی را اضافه کنید و برگ تشخیص، مطالبه، قطعی یا استرداد را همراه با ارقام ثبت کنید.',
    icon: Building2,
  },
  {
    title: 'پایش مهلت‌ها و اقدام به‌موقع',
    description:
      'داشبورد و تقویم، پرونده‌های فوری را نشان می‌دهند و پیش از پایان مهلت، یادآور پیامکی ارسال می‌شود.',
    icon: BellRing,
  },
];

export const HowItWorksSection: React.FC = () => (
  <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <SectionHeading
      kicker="شروع در سه قدم"
      title="چطور کار می‌کند؟"
      description="از ثبت‌نام تا اولین هشدار پیامکی، مسیر کوتاهی در پیش دارید."
    />
    <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
        return (
          <Reveal key={step.title} delay={idx * 0.1}>
            <div
              className={`relative h-full overflow-hidden rounded-2xl ${CARD} bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] p-6`}
            >
              <span
                aria-hidden="true"
                className="absolute top-1 left-4 text-6xl leading-none font-extrabold text-[#1E3B2F]/10 dark:text-[#2F6BFF]/20 aizome:text-[#DCDFE0]/10 select-none"
              >
                {toPersianDigits(idx + 1)}
              </span>
              <div className="relative z-10">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]" />
                  </span>
                  <span className={`text-xs font-bold ${MUTED}`}>
                    گام {toPersianDigits(idx + 1)}
                  </span>
                </div>
                <h3 className={`mt-4 text-lg font-bold ${HEADING}`}>
                  {step.title}
                </h3>
                <p className={`mt-2 text-[15px] leading-8 ${MUTED}`}>
                  {step.description}
                </p>
              </div>
            </div>
          </Reveal>
        );
      })}
    </div>
  </section>
);

/* -------------------------------------------------------------------------- */
/*  Testimonials                                                              */
/* -------------------------------------------------------------------------- */

const TESTIMONIALS = [
  {
    quote:
      'قبلاً مهلت اعتراض برگه‌های تشخیص را در فایل اکسل پیگیری می‌کردم. حالا هشدار پیامکی آگاهیم باعث شده هیچ پرونده‌ای دیر نشود.',
    name: 'سارا محمدی',
    role: 'حسابدار ارشد، شرکت بازرگانی',
    initials: 'س‌م',
  },
  {
    quote:
      'داشبورد چندکسب‌وکاری کار را خیلی راحت کرده؛ بدهی هر شرکت را جدا می‌بینم و گزارش آماده چاپ را در چند ثانیه می‌گیرم.',
    name: 'رضا کاظمی',
    role: 'مدیر مالی، مجموعه تولیدی',
    initials: 'ر‌ک',
  },
  {
    quote:
      'محاسبه لحظه‌ای جرائم و بدهی کمک کرد قبل از مراجعه به اداره مالیات، تصویر دقیقی از بدهی‌ام داشته باشم.',
    name: 'مریم احمدی',
    role: 'صاحب کسب‌وکار',
    initials: 'م‌ا',
  },
];

export const TestimonialsSection: React.FC = () => (
  <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <SectionHeading
      kicker="بازخورد کاربران"
      title="از زبان کسانی که هر روز با آن کار می‌کنند"
    />
    <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
      {TESTIMONIALS.map((item, idx) => (
        <Reveal key={item.name} delay={idx * 0.1}>
          <figure
            className={`h-full rounded-2xl ${CARD} bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] p-6 flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1`}
          >
            <div>
              <div className="flex items-center justify-between">
                <Quote className="w-7 h-7 text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14]" />
                <span
                  className="flex items-center gap-0.5 text-amber-500"
                  aria-label="امتیاز ۵ از ۵"
                >
                  {Array.from({length: 5}).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5" fill="currentColor" />
                  ))}
                </span>
              </div>
              <blockquote className={`mt-4 text-[15px] leading-8 ${HEADING}`}>
                «{item.quote}»
              </blockquote>
            </div>
            <figcaption className="mt-6 pt-4 border-t border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center text-xs font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] shrink-0">
                {item.initials}
              </span>
              <span>
                <span className={`block text-sm font-bold ${HEADING}`}>
                  {item.name}
                </span>
                <span className={`block text-xs ${MUTED}`}>{item.role}</span>
              </span>
            </figcaption>
          </figure>
        </Reveal>
      ))}
    </div>
    <Reveal delay={0.1}>
      <p className={`mt-4 text-xs ${MUTED}`}>
        این بازخوردها نمونه‌اند و پس از دریافت نظرات واقعی مشتریان جایگزین
        می‌شوند.
      </p>
    </Reveal>
  </section>
);

/* -------------------------------------------------------------------------- */
/*  FAQ                                                                       */
/* -------------------------------------------------------------------------- */

const FAQ_ITEMS = [
  {
    question: 'آگاهیم چه اوراق و پرونده‌هایی را پشتیبانی می‌کند؟',
    answer:
      'برگ تشخیص، برگ مطالبه، برگ قطعی، برگ استرداد، برگ اجرایی و دعوت‌نامه ارائه مدارک؛ برای شش پایه مالیاتی شامل عملکرد، حقوق، تکلیفی، ارزش افزوده، ماده ۱۶۹ مکرر و قانون پایانه‌های فروشگاهی.',
  },
  {
    question: 'آیا تعداد کسب‌وکارها محدود است؟',
    answer:
      'خیر. می‌توانید به تعداد نامحدود کسب‌وکار حقیقی یا حقوقی تعریف کنید. هر کسب‌وکار داشبورد، پرونده‌ها و گزارش‌های مستقل خودش را دارد.',
  },
  {
    question: 'محاسبه جرائم و بدهی مالیاتی چگونه انجام می‌شود؟',
    answer:
      'با ثبت ارقام برگ تشخیص، بخش جرائم (مواد ۱۹۰، ۱۹۲، ۱۹۳ و ۲۷۲) و کسوراتی مانند مالیات پرداختی، بخشودگی و جوایز خوش‌حسابی، بدهی نهایی به صورت لحظه‌ای محاسبه و در کارت خلاصه پرونده نمایش داده می‌شود.',
  },
  {
    question: 'هشدار پیامکی چطور کار می‌کند؟',
    answer:
      'پس از تعیین بازه هشدار (۱۴، ۷ یا ۳ روز قبل از سررسید یا روز سررسید)، پرونده‌های نزدیک به مهلت اعتراض یا اقدام در تقویم و داشبورد مشخص می‌شوند و یادآور پیامکی ارسال می‌شود.',
  },
  {
    question: 'داده‌های من کجا ذخیره می‌شود؟',
    answer:
      'داده‌ها روی همان دستگاه و مرورگر شما ذخیره می‌شوند و برای کار با سامانه نیازی به ارسال آن‌ها به سرور نیست. به همین دلیل حتی در حالت آفلاین هم می‌توانید پرونده‌هایتان را ببینید.',
  },
  {
    question: 'آیا باید برنامه‌ای نصب کنم؟',
    answer:
      'نه، آگاهیم در مرورگر موبایل و دسکتاپ کار می‌کند. اگر بخواهید، می‌توانید آن را به صورت اپلیکیشن (PWA) روی صفحه اصلی گوشی یا دسکتاپ نصب کنید.',
  },
];

export const FaqSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
        <div className="lg:col-span-4">
          <SectionHeading
            kicker="پرسش‌های پرتکرار"
            title="شاید شما هم این را بپرسید"
            description="اگر پاسخ سوالتان اینجا نبود، از صفحه تماس با ما بپرسید."
          />
        </div>
        <div className="lg:col-span-8 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <Reveal key={item.question} delay={idx * 0.04} y={14}>
                <div
                  className={`rounded-2xl ${CARD} bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] overflow-hidden ${
                    isOpen ? 'ring-1 ring-[#FF3EA5]/40 dark:ring-[#FF7A1A]/40 aizome:ring-[#FF5B14]/40' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-right min-h-[56px]"
                  >
                    <span className={`text-sm sm:text-[15px] font-bold leading-7 ${HEADING}`}>
                      {item.question}
                    </span>
                    <motion.span
                      animate={{rotate: isOpen ? 180 : 0}}
                      transition={{duration: 0.25}}
                      className="w-8 h-8 rounded-lg bg-[#1E3B2F]/10 dark:bg-[#2F6BFF]/20 aizome:bg-[#DCDFE0]/10 flex items-center justify-center shrink-0"
                    >
                      <ChevronDown className={`w-4 h-4 ${HEADING}`} />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="content"
                        initial={{height: 0, opacity: 0}}
                        animate={{height: 'auto', opacity: 1}}
                        exit={{height: 0, opacity: 0}}
                        transition={{duration: 0.3, ease: [0.16, 1, 0.3, 1]}}
                        className="overflow-hidden"
                      >
                        <p className={`px-5 pb-5 text-sm sm:text-[15px] leading-8 ${MUTED}`}>
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/*  Final CTA + mobile sticky bar                                             */
/* -------------------------------------------------------------------------- */

interface FinalCtaSectionProps {
  onOpenPortal: () => void;
  onNavigate: (page: 'home' | 'rules' | 'contact') => void;
}

export const FinalCtaSection: React.FC<FinalCtaSectionProps> = ({
  onOpenPortal,
  onNavigate,
}) => (
  <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <Reveal>
      <div className="relative overflow-hidden rounded-[2rem] border border-[#2B5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] p-7 sm:p-10 lg:p-12 shadow-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 85% 20%, rgba(255,62,165,0.45), transparent 45%), radial-gradient(circle at 10% 90%, rgba(47,107,255,0.4), transparent 45%)',
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-[13px] font-bold text-[#F4EAD5]/80 dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
              شروع سریع، بدون پیچیدگی
            </p>
            <h2
              style={{textWrap: 'balance'}}
              className="mt-2 text-2xl sm:text-[2rem] font-extrabold leading-[1.5] text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]"
            >
              همین حالا پرونده‌های مالیاتی خود را ساماندهی کنید
            </h2>
            <p className="mt-3 text-[15px] leading-8 text-[#F4EAD5]/85 dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/85">
              با شماره موبایل و کد پیامکی وارد شوید؛ اولین کسب‌وکار و اولین
              پرونده را ثبت کنید و بگذارید آگاهیم مهلت‌ها را برایتان یادآوری کند.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#F4EAD5]/80 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/80">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                ثبت‌نام با کد پیامکی
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                بدون محدودیت کسب‌وکار
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                ذخیره‌سازی روی دستگاه خودتان
              </span>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenPortal}
              className={`inline-flex items-center justify-center gap-2.5 rounded-xl ${ACCENT_BTN} px-6 py-3 text-sm font-bold transition-colors min-h-[48px] whitespace-nowrap`}
            >
              <span>ورود یا ثبت‌نام در پرتال مشتریان</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#F4EAD5]/35 dark:border-[#2F6BFF]/60 aizome:border-[#DCDFE0]/35 px-6 py-3 text-sm font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] hover:bg-white/10 transition-colors min-h-[48px] whitespace-nowrap"
            >
              <MessageSquareText className="w-4 h-4" />
              <span>تماس با ما</span>
            </button>
          </div>
        </div>
      </div>
    </Reveal>
  </section>
);

export const MobileCtaBar: React.FC<{onOpenPortal: () => void}> = ({
  onOpenPortal,
}) => (
  <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#1E3B2F]/15 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 bg-[#F4EAD5]/95 dark:bg-[#090A10]/95 aizome:bg-[#1C2747]/95 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-3">
    <span className={`text-xs font-bold ${HEADING}`}>
      آماده شروع هستید؟
    </span>
    <button
      type="button"
      onClick={onOpenPortal}
      className={`inline-flex items-center gap-2 rounded-xl ${ACCENT_BTN} px-4 py-2.5 text-xs font-bold min-h-[44px] whitespace-nowrap`}
    >
      <span>ورود به پرتال</span>
      <ArrowLeft className="w-4 h-4" />
    </button>
  </div>
);
