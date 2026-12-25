import React, {useEffect, useState} from 'react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  Calculator,
  CheckCircle2,
  Clock,
  FileText,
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
import {Reveal} from './home/Reveal';

interface HomeSliderPageProps {
  onOpenPortal: () => void;
  onNavigate: (page: PublicPage) => void;
}

type IconComponent = React.ComponentType<{
  className?: string;
  'aria-hidden'?: boolean;
}>;

interface MotionScene {
  pill: string;
  badge: string;
  engineSub: string;
  alertSub: string;
  card1Icon: IconComponent;
  card1Title: string;
  card1Sub: string;
  card2Icon: IconComponent;
  card2Title: string;
  card2Sub: string;
  activeNode: 'doc' | 'engine' | 'alert';
}

const MOTION_SCENES: MotionScene[] = [
  {
    pill: '۱. ابلاغ برگ',
    badge: 'گام ۱ از ۴ · ابلاغ هوشمند',
    engineSub: 'ثبت در زنجیره',
    alertSub: 'مهلت ۳۰ روزه فعال شد',
    card1Icon: FileText,
    card1Title: 'برگ تشخیص عملکرد ۱۴۰۳ ثبت شد',
    card1Sub: 'اتصال خودکار به پرونده نیوشا · تهران',
    card2Icon: Clock,
    card2Title: 'شروع شمارش مهلت قانونی',
    card2Sub: 'تاریخ ابلاغ: ۱۴۰۳/۰۹/۰۵ · ۳۰ روز',
    activeNode: 'doc',
  },
  {
    pill: '۲. محاسبه آنی',
    badge: 'گام ۲ از ۴ · محاسبه لحظه‌ای',
    engineSub: 'ماده ۱۹۰ + ۲۳۸',
    alertSub: 'بدهی به‌روزرسانی شد',
    card1Icon: Calculator,
    card1Title: 'محاسبه آنی جرائم و بدهی',
    card1Sub: '۱۴۲٬۰۰۰٬۰۰۰ ریال · جریمه صفر',
    card2Icon: Wallet,
    card2Title: 'پایش تراز مالی ۶ پایه',
    card2Sub: 'همگام با آخرین بخشنامه مالیاتی',
    activeNode: 'engine',
  },
  {
    pill: '۳. هشدار پیامکی',
    badge: 'گام ۳ از ۴ · هشدار پیامکی',
    engineSub: 'ارسال خودکار SMS',
    alertSub: '۲ روز تا پایان مهلت',
    card1Icon: BellRing,
    card1Title: 'هشدار پیامکی ارسال شد',
    card1Sub: '۲ روز تا پایان مهلت اعتراض ماده ۲۳۸',
    card2Icon: MessageSquareText,
    card2Title: 'ثبت در صندوق پیامک پرتال',
    card2Sub: 'ارسال‌شده به مدیرعامل و مشاور مالی',
    activeNode: 'alert',
  },
  {
    pill: '۴. تعیین تکلیف',
    badge: 'گام ۴ از ۴ · تعیین تکلیف و تسویه',
    engineSub: 'پرونده مختومه شد',
    alertSub: 'گزارش تحلیلی آماده',
    card1Icon: Gavel,
    card1Title: 'اعتراض یا پرداخت ثبت شد',
    card1Sub: 'انتقال خودکار به مرحله بعدی زنجیره',
    card2Icon: CheckCircle2,
    card2Title: 'بایگانی و گزارش سالانه',
    card2Sub: 'پیشگیری ۱۰۰٪ از جریمه دیرکرد',
    activeNode: 'alert',
  },
];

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

const HeroMotionStage: React.FC = () => {
  const reduced = useReducedMotion();
  const [sceneIndex, setSceneIndex] = useState(0);
  const [userCycleToken, setUserCycleToken] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const timer = window.setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % MOTION_SCENES.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [reduced, userCycleToken]);

  const handlePickScene = (idx: number) => {
    setSceneIndex(idx);
    setUserCycleToken((t) => t + 1);
  };

  const scene = MOTION_SCENES[sceneIndex];
  const Card1Icon = scene.card1Icon;
  const Card2Icon = scene.card2Icon;

  return (
    <div
      id="demo"
      className="scroll-mt-24 rounded-2xl bg-[var(--p-sidebar-surface)] border border-[var(--p-sidebar-border)] p-4 sm:p-5 shadow-xl flex flex-col gap-4 overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--p-sidebar-bg)] border border-[var(--p-sidebar-border)] px-3 py-1">
          <span
            className="w-2 h-2 rounded-full bg-[var(--p-sidebar-tertiary)] animate-pulse"
            aria-hidden="true"
          />
          <span className="text-[11px] sm:text-[12px] font-semibold text-[var(--p-sidebar-text)]">
            موتور پردازش زنده پرتال آگاهیم
          </span>
        </div>
        <span className="text-[11px] sm:text-[12px] font-semibold text-[var(--p-sidebar-accent)] font-mono-num tabular-nums">
          {scene.badge}
        </span>
      </div>

      {/* Animated Vector Motion Canvas */}
      <div className="relative rounded-xl bg-[var(--p-sidebar-bg)] border border-[var(--p-sidebar-border)]/80 p-3 sm:p-4 overflow-hidden">
        <svg
          viewBox="0 0 520 260"
          className="w-full h-auto block"
          role="img"
          aria-label="انیمیشن عملکرد هوشمند پرتال آگاهیم از ثبت برگ مالیاتی تا هشدار پیامکی و تسویه"
        >
          {/* Concentric Orbits around Central Engine */}
          <circle
            cx="260"
            cy="118"
            r="82"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 6"
            className="text-[var(--p-sidebar-muted)]/30 svg-orbit"
          />
          <circle
            cx="260"
            cy="118"
            r="64"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="10 8"
            className="text-[var(--p-primary-container)]/70 svg-orbit-reverse"
          />
          <circle
            cx="260"
            cy="118"
            r="50"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-[var(--p-sidebar-tertiary)]/40"
          />

          {/* Flowing Data Paths */}
          <path
            d="M 382 118 L 306 118"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-[var(--p-primary-container)] svg-flow-line"
          />
          <path
            d="M 214 118 L 138 118"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-[var(--p-sidebar-tertiary)] svg-flow-line"
          />
          <path
            d="M 260 162 L 260 206"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-[var(--p-sidebar-accent)]/70 svg-flow-line"
          />

          {/* RIGHT NODE: Document Intake */}
          <g className={scene.activeNode === 'doc' ? 'motion-node-active' : undefined}>
            <rect
              x="382"
              y="68"
              width="118"
              height="100"
              rx="12"
              fill="currentColor"
              className="text-[var(--p-sidebar-surface)]"
            />
            <rect
              x="382"
              y="68"
              width="118"
              height="100"
              rx="12"
              fill="none"
              stroke="currentColor"
              strokeWidth={scene.activeNode === 'doc' ? '2' : '1.5'}
              className="text-[var(--p-primary-container)]"
            />
            <circle
              cx="441"
              cy="98"
              r="16"
              fill="currentColor"
              className="text-[var(--p-primary)]"
            />
            {/* Minimal document icon glyph */}
            <path
              d="M437 91h6l3 3v10h-9V91zm5 0v4h4"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="441"
              y="132"
              textAnchor="middle"
              fill="currentColor"
              className="text-[var(--p-sidebar-text)] text-[12px] font-bold"
            >
              ثبت برگ مالیاتی
            </text>
            <text
              x="441"
              y="150"
              textAnchor="middle"
              fill="currentColor"
              className="text-[var(--p-sidebar-muted)] text-[10px]"
            >
              تشخیص · عملکرد ۱۴۰۳
            </text>
          </g>

          {/* CENTER NODE: Agahim Smart Engine */}
          <g
            className={
              scene.activeNode === 'engine' ? 'motion-node-active' : undefined
            }
          >
            <circle
              cx="260"
              cy="118"
              r="44"
              fill="currentColor"
              className="text-[var(--p-sidebar-surface)]"
            />
            <circle
              cx="260"
              cy="118"
              r="44"
              fill="none"
              stroke="currentColor"
              strokeWidth={scene.activeNode === 'engine' ? '2.5' : '2'}
              className="text-[var(--p-sidebar-tertiary)]"
            />
            <text
              x="260"
              y="113"
              textAnchor="middle"
              fill="currentColor"
              className="text-[var(--p-sidebar-text)] text-[13px] font-bold"
            >
              آگاهیم
            </text>
            <text
              x="260"
              y="131"
              textAnchor="middle"
              fill="currentColor"
              className="text-[var(--p-sidebar-tertiary)] text-[9px] font-semibold"
            >
              {scene.engineSub}
            </text>
          </g>

          {/* LEFT NODE: Smart Action & SMS Alert */}
          <g
            className={
              scene.activeNode === 'alert' ? 'motion-node-active' : undefined
            }
          >
            <rect
              x="20"
              y="68"
              width="118"
              height="100"
              rx="12"
              fill="currentColor"
              className="text-[var(--p-sidebar-surface)]"
            />
            <rect
              x="20"
              y="68"
              width="118"
              height="100"
              rx="12"
              fill="none"
              stroke="currentColor"
              strokeWidth={scene.activeNode === 'alert' ? '2' : '1.5'}
              className="text-[var(--p-sidebar-tertiary)]"
            />
            <circle
              cx="79"
              cy="98"
              r="16"
              fill="currentColor"
              className="text-[var(--p-tertiary)]"
            />
            {/* Minimal bell icon glyph */}
            <path
              d="M79 90a4 4 0 0 0-4 4v3l-1.5 2h11L83 97v-3a4 4 0 0 0-4-4zm-1.5 11a1.5 1.5 0 0 0 3 0"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="79"
              y="132"
              textAnchor="middle"
              fill="currentColor"
              className="text-[var(--p-sidebar-text)] text-[12px] font-bold"
            >
              هشدار و اقدام
            </text>
            <text
              x="79"
              y="150"
              textAnchor="middle"
              fill="currentColor"
              className="text-[var(--p-sidebar-tertiary)] text-[10px]"
            >
              {scene.alertSub}
            </text>
          </g>

          {/* BOTTOM TIMELINE BAR */}
          <g transform="translate(36, 206)">
            <rect
              x="0"
              y="0"
              width="448"
              height="38"
              rx="10"
              fill="currentColor"
              className="text-[var(--p-sidebar-surface)]"
            />
            <rect
              x="0"
              y="0"
              width="448"
              height="38"
              rx="10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              className="text-[var(--p-sidebar-border)]"
            />
            <text
              x="382"
              y="23"
              textAnchor="middle"
              fill="currentColor"
              className={
                sceneIndex === 0
                  ? 'text-[var(--p-sidebar-text)] text-[11px] font-bold'
                  : 'text-[var(--p-sidebar-muted)] text-[11px]'
              }
            >
              ۱. ابلاغ برگ
            </text>
            <text
              x="278"
              y="23"
              textAnchor="middle"
              fill="currentColor"
              className={
                sceneIndex === 1
                  ? 'text-[var(--p-sidebar-accent)] text-[11px] font-bold'
                  : 'text-[var(--p-sidebar-muted)] text-[11px]'
              }
            >
              ۲. محاسبه مهلت
            </text>
            <text
              x="172"
              y="23"
              textAnchor="middle"
              fill="currentColor"
              className={
                sceneIndex === 2
                  ? 'text-[var(--p-sidebar-tertiary)] text-[11px] font-bold'
                  : 'text-[var(--p-sidebar-muted)] text-[11px]'
              }
            >
              ۳. هشدار پیامکی
            </text>
            <text
              x="66"
              y="23"
              textAnchor="middle"
              fill="currentColor"
              className={
                sceneIndex === 3
                  ? 'text-[var(--p-sidebar-text)] text-[11px] font-bold'
                  : 'text-[var(--p-sidebar-muted)] text-[11px]'
              }
            >
              ۴. تعیین تکلیف
            </text>
          </g>
        </svg>

        {/* Floating Live Telemetry Cards */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
          <div className="animate-float-slow rounded-xl bg-[var(--p-sidebar-surface)] border border-[var(--p-sidebar-border)] px-3.5 py-2.5 flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--p-primary)] text-[var(--p-on-primary)] flex items-center justify-center shrink-0">
              <Card1Icon className="w-4 h-4" aria-hidden={true} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-bold text-[var(--p-sidebar-text)] truncate">
                {scene.card1Title}
              </p>
              <p className="text-[11px] text-[var(--p-sidebar-muted)] tabular-nums truncate">
                {scene.card1Sub}
              </p>
            </div>
          </div>

          <div className="animate-float-reverse rounded-xl bg-[var(--p-sidebar-surface)] border border-[var(--p-sidebar-border)] px-3.5 py-2.5 flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--p-tertiary)] text-white flex items-center justify-center shrink-0">
              <Card2Icon className="w-4 h-4" aria-hidden={true} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-bold text-[var(--p-sidebar-text)] truncate">
                {scene.card2Title}
              </p>
              <p className="text-[11px] text-[var(--p-sidebar-tertiary)] tabular-nums truncate">
                {scene.card2Sub}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Scene Switcher */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
        role="group"
        aria-label="صحنه‌های موشن‌گرافی عملکرد پرتال"
      >
        {MOTION_SCENES.map((item, idx) => {
          const active = idx === sceneIndex;
          return (
            <button
              key={item.pill}
              type="button"
              onClick={() => handlePickScene(idx)}
              className={`rounded-lg px-2.5 py-2 text-[11px] sm:text-[12px] font-semibold transition-colors min-h-[36px] whitespace-nowrap ${
                active
                  ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] font-bold'
                  : 'bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-muted)] hover:text-[var(--p-sidebar-text)]'
              }`}
            >
              {item.pill}
            </button>
          );
        })}
      </div>
    </div>
  );
};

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

              {/* Left Column: Interactive Portal Motion Graphic Stage */}
              <div className="lg:col-span-6 min-w-0">
                <Reveal delay={0.1}>
                  <HeroMotionStage />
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
