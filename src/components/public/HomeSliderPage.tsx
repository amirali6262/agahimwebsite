import React, {useState} from 'react';
import {AnimatePresence, MotionConfig, motion} from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  Calculator,
  CheckCircle2,
  Gavel,
  GitBranch,
  MessageSquareText,
  MousePointerClick,
  PlayCircle,
  PlusCircle,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {PWAInstallButton} from '../common/PWAInstallButton';
import {PublicPage} from './PublicNavbar';
import {HeroMotionVideo} from './home/HeroMotionVideo';
import {Reveal} from './home/Reveal';

interface HomeSliderPageProps {
  onOpenPortal: () => void;
  onNavigate: (page: PublicPage) => void;
}

type IconComponent = React.ComponentType<{
  className?: string;
  'aria-hidden'?: boolean;
}>;

interface WorkflowStep {
  title: string;
  subtitle: string;
  icon: IconComponent;
  badge: string;
  meta: string;
  detailTitle: string;
  desc: string;
  stat1: string;
  stat2: string;
  stat3: string;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    title: 'ثبت برگ مالیاتی و تاریخ ابلاغ',
    subtitle: 'ورود اطلاعات برگ تشخیص، دعوت‌نامه یا قطعی',
    icon: PlusCircle,
    badge: 'مرحله اول · ورود اطلاعات',
    meta: 'زمان ثبت: کمتر از ۱ دقیقه',
    detailTitle: 'ثبت سریع برگ مالیاتی و اتصال به زنجیره پرونده',
    desc: 'تنها با وارد کردن پایه مالیاتی، سال عملکرد و تاریخ ابلاغ واقعی یا قانونی، آگاهیم پرونده را در کارپوشه کسب‌وکار ثبت کرده و به صورت خودکار به اوراق قبلی همان سال متصل می‌کند.',
    stat1: 'نیوشا · حقوقی تهران',
    stat2: 'تقویم مهلت ۳۰ روزه',
    stat3: 'ارسال پیامک زمان‌بندی‌شده',
  },
  {
    title: 'محاسبه خودکار مهلت قانونی و جرائم',
    subtitle: 'تعیین دقیق مهلت اعتراض و جریمه دیرکرد',
    icon: Calculator,
    badge: 'مرحله دوم · محاسبه هوشمند',
    meta: 'دقت ۱۰۰٪ مطابق بخشنامه',
    detailTitle: 'محاسبه خودکار مهلت‌های قانونی و جرائم دیرکرد',
    desc: 'سیستم بر اساس تاریخ ابلاغ و نوع برگ مالیاتی، مهلت اعتراض ماده ۲۳۸ یا تسلیم اظهارنامه و همچنین میزان جریمه احتمالی را لحظه‌ای محاسبه و در داشبورد نمایش می‌دهد.',
    stat1: 'ماده ۲۳۸ و ماده ۱۹۰',
    stat2: 'محاسبه آنی ریالی',
    stat3: 'نمایش روزشمار معکوس',
  },
  {
    title: 'تعیین تکلیف یا ارجاع به کارشناس',
    subtitle: 'ثبت اعتراض، تقسیط یا ارجاع مستقیم پرونده',
    icon: Gavel,
    badge: 'مرحله سوم · اقدام و پیگیری',
    meta: 'پاسخ‌گویی سریع کارشناسان',
    detailTitle: 'تعیین تکلیف پرونده یا ارجاع مستقیم به کارشناس رسمی',
    desc: 'مستقیماً از داخل داشبورد وضعیت پرونده را به «ثبت اعتراض»، «درخواست تقسیط» یا «ارجاع به کارشناس» تغییر دهید و تمام اسناد دفاعیه را یکجا نگهداری کنید.',
    stat1: 'تعیین تکلیف یک‌کلیکی',
    stat2: 'ارجاع به کارشناس رسمی',
    stat3: 'بایگانی لایحه و اسناد',
  },
  {
    title: 'ثبت پرداخت و دریافت گزارش تحلیلی',
    subtitle: 'بایگانی اسناد و پایش وضعیت مالی سالانه',
    icon: CheckCircle2,
    badge: 'مرحله چهارم · تسویه و تحلیل',
    meta: 'همگام با ۶ پایه مالیاتی',
    detailTitle: 'ثبت پرداخت‌ها و مشاهده گزارش تحلیلی سالانه',
    desc: 'با ثبت قبض‌های پرداختی یا بخشیده‌شدن جرائم، تراز مالی کسب‌وکار به‌روزرسانی می‌شود و نمودارهای مقایسه‌ای سال به سال در دسترس مدیران قرار می‌گیرد.',
    stat1: 'ثبت قبض و تسویه',
    stat2: 'گزارش ۶ پایه مالیاتی',
    stat3: 'خروجی مدیریتی دقیق',
  },
];

export const HomeSliderPage: React.FC<HomeSliderPageProps> = ({
  onOpenPortal,
  onNavigate,
}) => {
  const [workflowIndex, setWorkflowIndex] = useState(0);
  const currentStep = WORKFLOW_STEPS[workflowIndex];

  const scrollToWorkflow = () => {
    document
      .getElementById('workflow')
      ?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-10 lg:gap-12 pb-12">
        {/* 1. Hero Section (Dark-Navy Fintech Showcase Card) */}
        <section
          aria-label="معرفی سامانه آگاهیم"
          className="max-w-7xl w-full mx-auto px-4 lg:px-6 pt-6"
        >
          <div className="relative rounded-3xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] hero-grid-pattern border border-[var(--p-sidebar-border)] p-6 sm:p-8 lg:p-10 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Right Column: Value Proposition & Actions */}
              <div className="lg:col-span-6 flex flex-col gap-5">
                <Reveal>
                  <div className="inline-flex items-center gap-2 self-start rounded-full bg-[var(--p-sidebar-surface)] border border-[var(--p-sidebar-border)] px-3.5 py-1.5">
                    <span
                      className="w-2 h-2 rounded-full bg-[var(--p-sidebar-tertiary)]"
                      aria-hidden="true"
                    />
                    <span className="text-[12px] font-semibold text-[var(--p-sidebar-text)]">
                      سامانه هوشمند مدیریت تعهدات مالیاتی آگاهیم
                    </span>
                  </div>
                </Reveal>

                <Reveal delay={0.06}>
                  <h1 className="text-2xl sm:text-[30px] leading-[42px] font-extrabold text-[var(--p-sidebar-text)] text-balance">
                    همه پرونده‌های مالیاتی کسب‌وکار شما، یکجا؛{' '}
                    <span className="text-[var(--p-sidebar-accent)]">
                      هیچ مهلتی از دست نمی‌رود.
                    </span>
                  </h1>
                </Reveal>

                <Reveal delay={0.12}>
                  <p className="text-[14px] leading-[26px] text-[var(--p-sidebar-muted)] max-w-prose">
                    پرونده‌ها، اوراق و مهلت‌های قانونی همه کسب‌وکارها را در یک
                    داشبورد ببینید. بدهی و جرائم را لحظه‌ای محاسبه کنید و پیش از
                    پایان مهلت اعتراض یا اقدام، هشدار پیامکی دقیق بگیرید.
                  </p>
                </Reveal>

                <Reveal delay={0.18}>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={onOpenPortal}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] px-6 py-2.5 min-h-[44px] text-[13px] font-bold hover:bg-[var(--p-primary-hover)] transition-colors whitespace-nowrap"
                    >
                      <span>ورود یا ثبت‌نام در پرتال مشتریان</span>
                      <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={scrollToWorkflow}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-sidebar-surface)] text-[var(--p-sidebar-text)] border border-[var(--p-sidebar-border)] px-5 py-2.5 min-h-[44px] text-[13px] font-bold hover:bg-white/10 transition-colors whitespace-nowrap"
                    >
                      <PlayCircle
                        className="w-[18px] h-[18px] text-[var(--p-sidebar-accent)]"
                        aria-hidden="true"
                      />
                      <span>تماشای عملکرد سامانه</span>
                    </button>

                    <PWAInstallButton variant="primary" />
                  </div>
                </Reveal>

                {/* Trust Metrics Strip */}
                <Reveal delay={0.24}>
                  <div className="pt-5 border-t border-[var(--p-sidebar-border)] grid grid-cols-3 gap-4 tabular-nums">
                    <div>
                      <p className="text-[18px] sm:text-[20px] font-extrabold text-[var(--p-sidebar-text)]">
                        ۱۲٬۴۰۰+
                      </p>
                      <p className="text-[12px] text-[var(--p-sidebar-muted)]">
                        پرونده مالیاتی فعال
                      </p>
                    </div>
                    <div>
                      <p className="text-[18px] sm:text-[20px] font-extrabold text-[var(--p-sidebar-tertiary)]">
                        ۹۹٫۴٪
                      </p>
                      <p className="text-[12px] text-[var(--p-sidebar-muted)]">
                        پیشگیری از جریمه دیرکرد
                      </p>
                    </div>
                    <div>
                      <p className="text-[18px] sm:text-[20px] font-extrabold text-[var(--p-sidebar-text)]">
                        ۴٬۲۰۰+
                      </p>
                      <p className="text-[12px] text-[var(--p-sidebar-muted)]">
                        هشدار پیامکی به‌موقع
                      </p>
                    </div>
                  </div>
                </Reveal>
              </div>

              {/* Left Column: Infinite Auto-Playing Motion Graphic */}
              <div className="lg:col-span-6 min-w-0">
                <Reveal delay={0.1}>
                  <HeroMotionVideo />
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Capabilities Bento Grid */}
        <section
          id="capabilities"
          aria-label="امکانات کلیدی آگاهیم"
          className="scroll-mt-24 max-w-7xl w-full mx-auto px-4 lg:px-6 flex flex-col gap-6"
        >
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl flex flex-col gap-1.5">
                <span className="text-[12px] font-bold text-[var(--p-primary-text)]">
                  امکانات یکپارچه پرتال
                </span>
                <h2 className="text-[22px] leading-[32px] font-extrabold text-[var(--p-text)] text-balance">
                  چرا مدیران مالی و صاحبان کسب‌وکار آگاهیم را انتخاب می‌کنند؟
                </h2>
              </div>
              <p className="text-[14px] leading-[22px] text-[var(--p-text-muted)] max-w-md">
                تمامی ابزارهای پایش اوراق، محاسبه جرائم و زمان‌بندی سررسیدها
                بدون پیچیدگی‌های نرم‌افزارهای قدیمی.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            {/* Bento Card 1 (Wide) */}
            <Reveal className="md:col-span-7">
              <article className="h-full rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 flex flex-col justify-between gap-5 hover:-translate-y-0.5 transition-transform duration-200">
                <div className="flex flex-col gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[var(--p-surface-container)] text-[var(--p-primary-text)] flex items-center justify-center">
                    <GitBranch className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-[18px] leading-[28px] font-bold text-[var(--p-text)]">
                    مدیریت زنجیره پرونده‌ها و چند کسب‌وکار در یک حساب
                  </h3>
                  <p className="text-[14px] leading-[24px] text-[var(--p-text-muted)]">
                    از برگ تشخیص تا اعتراض، دعوت‌نامه هیئت بدوی، تجدیدنظر و برگ
                    قطعی؛ هر مرحله با خط زمانی دقیق به هم متصل است تا بدون شمارش
                    تکراری، تصویر واقعی بدهی را ببینید.
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 flex flex-wrap items-center gap-2 text-[12px] font-semibold">
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] text-[var(--p-text)]">
                    ۱. برگ تشخیص
                  </span>
                  <ArrowLeft
                    className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]">
                    ۲. مهلت اعتراض (۳ روز)
                  </span>
                  <ArrowLeft
                    className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--p-surface-container)] text-[var(--p-primary-text)]">
                    ۳. هیئت حل اختلاف
                  </span>
                  <ArrowLeft
                    className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)]">
                    ۴. قطعی و تسویه
                  </span>
                </div>
              </article>
            </Reveal>

            {/* Bento Card 2 (Narrow) */}
            <Reveal delay={0.06} className="md:col-span-5">
              <article className="h-full rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 flex flex-col justify-between gap-5 hover:-translate-y-0.5 transition-transform duration-200">
                <div className="flex flex-col gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] flex items-center justify-center">
                    <MessageSquareText className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-[18px] leading-[28px] font-bold text-[var(--p-text)]">
                    هشدار خودکار پیامکی پیش از سررسید
                  </h3>
                  <p className="text-[14px] leading-[24px] text-[var(--p-text-muted)]">
                    زمان‌بندی هوشمند برای مهلت‌های اعتراض ماده ۲۳۸، جلسات هیئت
                    و تکالیف فصلی ارزش افزوده.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="rounded-xl bg-[var(--p-surface-low)] px-4 py-2.5 flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[var(--p-text)]">
                      یادآور اول پیش از سررسید
                    </span>
                    <span className="font-bold text-[var(--p-primary-text)] font-mono-num tabular-nums">
                      ۵ روز قبل
                    </span>
                  </div>
                  <div className="rounded-xl bg-[var(--p-warning-bg)]/80 px-4 py-2.5 flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[var(--p-warning-text)]">
                      هشدار فوری اقدام
                    </span>
                    <span className="font-bold text-[var(--p-warning-text)] font-mono-num tabular-nums">
                      ۴۸ ساعت قبل
                    </span>
                  </div>
                </div>
              </article>
            </Reveal>

            {/* Bento Card 3 (Narrow) */}
            <Reveal delay={0.1} className="md:col-span-5">
              <article className="h-full rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 flex flex-col justify-between gap-5 hover:-translate-y-0.5 transition-transform duration-200">
                <div className="flex flex-col gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] flex items-center justify-center">
                    <Wallet className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-[18px] leading-[28px] font-bold text-[var(--p-text)]">
                    محاسبه لحظه‌ای بدهی و جرائم ماده ۱۹۰
                  </h3>
                  <p className="text-[14px] leading-[24px] text-[var(--p-text-muted)]">
                    تخمین دقیق جرائم دیرکرد، پیش‌پرداخت‌های انجام‌شده و مانده
                    نهایی پرونده در لحظه.
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 flex items-center justify-between gap-2 tabular-nums">
                  <div>
                    <p className="text-[12px] font-semibold text-[var(--p-text-muted)]">
                      مانده قابل پرداخت
                    </p>
                    <p className="text-[15px] font-bold text-[var(--p-text)]">
                      ۱۴۲٬۰۰۰٬۰۰۰ ریال
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] text-[12px] font-semibold whitespace-nowrap">
                    به‌روزرسانی آنی
                  </span>
                </div>
              </article>
            </Reveal>

            {/* Bento Card 4 (Wide) */}
            <Reveal delay={0.14} className="md:col-span-7">
              <article className="h-full rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 flex flex-col justify-between gap-5 hover:-translate-y-0.5 transition-transform duration-200">
                <div className="flex flex-col gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[var(--p-surface-container)] text-[var(--p-primary-text)] flex items-center justify-center">
                    <BarChart3 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-[18px] leading-[28px] font-bold text-[var(--p-text)]">
                    گزارش‌های تحلیلی به تفکیک ۶ پایه مالیاتی
                  </h3>
                  <p className="text-[14px] leading-[24px] text-[var(--p-text-muted)]">
                    تحلیل مقایسه‌ای مالیات عملکرد، ارزش افزوده، حقوق، تکلیفی و
                    اجاره در سال‌های مالی مختلف همراه با ارجاع مستقیم به کارشناس
                    رسمی.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                  <div className="rounded-xl bg-[var(--p-surface-low)] p-3">
                    <p className="text-[12px] text-[var(--p-text-muted)]">
                      عملکرد
                    </p>
                    <p className="text-[13px] font-bold text-[var(--p-primary-text)] mt-0.5">
                      ۳ پرونده
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--p-surface-low)] p-3">
                    <p className="text-[12px] text-[var(--p-text-muted)]">
                      ارزش افزوده
                    </p>
                    <p className="text-[13px] font-bold text-[var(--p-primary-text)] mt-0.5">
                      ۳ پرونده
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--p-surface-low)] p-3">
                    <p className="text-[12px] text-[var(--p-text-muted)]">
                      حقوق
                    </p>
                    <p className="text-[13px] font-bold text-[var(--p-text)] mt-0.5">
                      ۲ پرونده
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--p-surface-low)] p-3">
                    <p className="text-[12px] text-[var(--p-text-muted)]">
                      تکلیفی و اجاره
                    </p>
                    <p className="text-[13px] font-bold text-[var(--p-text)] mt-0.5">
                      تسویه‌شده
                    </p>
                  </div>
                </div>
              </article>
            </Reveal>
          </div>
        </section>

        {/* 3. Interactive Workflow Steps */}
        <section
          id="workflow"
          aria-label="نحوه کار با سامانه"
          className="scroll-mt-24 max-w-7xl w-full mx-auto px-4 lg:px-6"
        >
          <Reveal>
            <div className="rounded-3xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 sm:p-8 flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[12px] font-bold text-[var(--p-primary-text)]">
                    تجربه کاربری استاندارد
                  </span>
                  <h2 className="text-[22px] leading-[32px] font-extrabold text-[var(--p-text)] mt-1">
                    در ۴ مرحله ساده بر همه تعهدات مالیاتی مسلط شوید
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--p-surface-low)] text-[var(--p-text-muted)] text-[12px] font-semibold self-start sm:self-auto">
                  <MousePointerClick
                    className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>روی هر مرحله کلیک کنید</span>
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Step Selector List */}
                <div
                  className="lg:col-span-5 flex flex-col gap-2.5"
                  role="tablist"
                  aria-label="مراحل کار در آگاهیم"
                >
                  {WORKFLOW_STEPS.map((step, idx) => {
                    const active = idx === workflowIndex;
                    const Icon = step.icon;
                    return (
                      <button
                        key={step.title}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setWorkflowIndex(idx)}
                        className={`text-right rounded-2xl border p-4 flex items-center gap-3.5 transition-colors ${
                          active
                            ? 'bg-[var(--p-surface-container)] border-[var(--p-primary)]'
                            : 'bg-[var(--p-surface-low)] border-[var(--p-border)] hover:bg-[var(--p-surface-container)]/70'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                              : 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] border border-[var(--p-border)]'
                          }`}
                        >
                          <Icon className="w-[18px] h-[18px]" aria-hidden={true} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] sm:text-[15px] font-bold text-[var(--p-text)]">
                            {step.title}
                          </span>
                          <span className="block text-[12px] text-[var(--p-text-muted)] mt-0.5">
                            {step.subtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Step Detail Panel */}
                <div className="lg:col-span-7 rounded-2xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-6 flex flex-col justify-between gap-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={workflowIndex}
                      initial={{opacity: 0, y: 10}}
                      animate={{opacity: 1, y: 0}}
                      exit={{opacity: 0, y: -10}}
                      transition={{duration: 0.22, ease: [0.2, 0, 0, 1]}}
                      className="flex flex-col justify-between gap-6 h-full"
                    >
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="px-3.5 py-1 rounded-full bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-[12px] font-semibold">
                            {currentStep.badge}
                          </span>
                          <span className="text-[12px] font-semibold text-[var(--p-text-muted)] font-mono-num">
                            {currentStep.meta}
                          </span>
                        </div>
                        <h3 className="text-[20px] sm:text-[22px] leading-[32px] font-extrabold text-[var(--p-text)]">
                          {currentStep.detailTitle}
                        </h3>
                        <p className="text-[14px] leading-[26px] text-[var(--p-text-muted)] max-w-prose">
                          {currentStep.desc}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <p className="text-[12px] text-[var(--p-text-muted)]">
                            کسب‌وکار متصل
                          </p>
                          <p className="text-[13px] font-bold text-[var(--p-text)] mt-0.5">
                            {currentStep.stat1}
                          </p>
                        </div>
                        <div>
                          <p className="text-[12px] text-[var(--p-text-muted)]">
                            خروجی خودکار
                          </p>
                          <p className="text-[13px] font-bold text-[var(--p-primary-text)] mt-0.5">
                            {currentStep.stat2}
                          </p>
                        </div>
                        <div>
                          <p className="text-[12px] text-[var(--p-text-muted)]">
                            اطلاع‌رسانی
                          </p>
                          <p className="text-[13px] font-bold text-[var(--p-tertiary-text)] mt-0.5">
                            {currentStep.stat3}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* 4. Security & Final CTA Banner */}
        <section
          aria-label="امنیت و شروع استفاده"
          className="max-w-7xl w-full mx-auto px-4 lg:px-6"
        >
          <Reveal>
            <div className="rounded-3xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] hero-grid-pattern border border-[var(--p-sidebar-border)] p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="flex flex-col gap-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 text-[var(--p-sidebar-tertiary)]">
                  <ShieldCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span className="text-[12px] font-semibold">
                    امنیت بانکی اسناد و به‌روزرسانی مستمر قوانین
                  </span>
                </div>
                <h2 className="text-[22px] leading-[34px] font-extrabold text-[var(--p-sidebar-text)] text-balance">
                  همین امروز مدیریت پرونده‌های مالیاتی خود را هوشمند کنید
                </h2>
                <p className="text-[14px] leading-[24px] text-[var(--p-sidebar-muted)]">
                  بدون نیاز به نصب نرم‌افزار؛ در کمتر از دو دقیقه وارد پرتال
                  مشتریان آگاهیم شوید و اولین پرونده خود را ثبت کنید.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] px-6 py-2.5 min-h-[44px] text-[13px] font-bold hover:bg-[var(--p-primary-hover)] transition-colors whitespace-nowrap"
                >
                  <span>ورود به پرتال مشتریان</span>
                  <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="inline-flex items-center justify-center rounded-xl bg-[var(--p-sidebar-surface)] text-[var(--p-sidebar-text)] border border-[var(--p-sidebar-border)] px-6 py-2.5 min-h-[44px] text-[13px] font-bold hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  مشاوره تخصصی
                </button>
              </div>
            </div>
          </Reveal>
        </section>
      </div>
    </MotionConfig>
  );
};
