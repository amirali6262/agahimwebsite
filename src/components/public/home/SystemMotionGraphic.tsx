import React, {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {
  BarChart3,
  BellRing,
  Building2,
  Calculator,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {toPersianDigits} from '../../../utils/jalali';

const SCENE_MS = 5600;

const formatRials = (value: number): string =>
  `${toPersianDigits(Math.round(value).toLocaleString('en-US'))} ریال`;

type IconComponent = React.ComponentType<{className?: string}>;

interface SceneCallout {
  label: string;
  value: string;
  icon: IconComponent;
  className: string;
  tone?: 'glass' | 'accent';
  /** When set, the value animates from zero to this number (rials). */
  countTo?: number;
  hideOnMobile?: boolean;
}

interface Scene {
  id: string;
  tab: string;
  path: string;
  title: string;
  description: string;
  image: string;
  alt: string;
  icon: IconComponent;
  callouts: SceneCallout[];
}

const SCENES: Scene[] = [
  {
    id: 'dashboard',
    tab: 'داشبورد مدیریتی',
    path: 'dashboard',
    title: 'نمای کلی همه پرونده‌ها در یک نگاه',
    description:
      'خلاصه بدهی مالیاتی، پرونده‌های جاری، کارتابل اقدام فوری و وضعیت تفکیکی هر پایه مالیاتی؛ همه بر اساس آخرین مرحله هر پرونده.',
    image: '/assets/showcase/shot-dashboard.png',
    alt: 'اسکرین‌شات واقعی داشبورد مدیریتی آگاهیم',
    icon: LayoutDashboard,
    callouts: [
      {
        label: 'کل بدهی مالیاتی جاری و قطعی',
        value: '',
        countTo: 21780000000,
        icon: Calculator,
        tone: 'glass',
        className: 'bottom-3 right-3 sm:bottom-5 sm:right-5',
      },
      {
        label: 'کارتابل اقدام فوری',
        value: '۷ پرونده نیازمند پیگیری',
        icon: BellRing,
        tone: 'accent',
        className: 'top-3 left-3 sm:top-5 sm:left-5',
        hideOnMobile: true,
      },
    ],
  },
  {
    id: 'cases',
    tab: 'پرونده‌ها و اوراق',
    path: 'cases',
    title: 'لیست کامل اوراق با فیلتر سریع',
    description:
      'جستجو و فیلتر بر اساس سال مالی، نوع مالیات، نوع برگ، وضعیت و سررسید. خروجی اکسل و ویرایش سریع هر پرونده در همان صفحه.',
    image: '/assets/showcase/shot-cases.png',
    alt: 'اسکرین‌شات واقعی لیست پرونده‌ها و داده‌های مالیاتی آگاهیم',
    icon: FolderKanban,
    callouts: [
      {
        label: 'پرونده‌های ثبت‌شده',
        value: '۱۰ پرونده در سال‌های ۱۴۰۲ تا ۱۴۰۵',
        icon: FolderKanban,
        tone: 'glass',
        className: 'bottom-3 right-3 sm:bottom-5 sm:right-5',
      },
      {
        label: 'فیلتر سریع',
        value: 'سررسید نزدیک / معوق و خروجی اکسل',
        icon: BarChart3,
        tone: 'accent',
        className: 'top-3 left-3 sm:top-5 sm:left-5',
        hideOnMobile: true,
      },
    ],
  },
  {
    id: 'calendar',
    tab: 'تقویم و هشدار پیامکی',
    path: 'calendar',
    title: 'هیچ مهلت قانونی از دست نمی‌رود',
    description:
      'تقویم شمسی پیشرفته، لیست امور نزدیک به موعد و ارسال یادآور پیامکی بر اساس بازه روزهای دلخواه شما؛ پیش از پایان مهلت اعتراض یا اقدام.',
    image: '/assets/showcase/shot-calendar.png',
    alt: 'اسکرین‌شات واقعی تقویم سررسید و هشدارهای پیامکی آگاهیم',
    icon: CalendarClock,
    callouts: [
      {
        label: 'یادآور خودکار پیامکی',
        value: '۲ روز تا پایان مهلت اعتراض',
        icon: BellRing,
        tone: 'accent',
        className: 'bottom-3 right-3 sm:bottom-5 sm:right-5',
      },
      {
        label: 'آستانه هشدار',
        value: '۱۴ روز قبل از سررسید',
        icon: CalendarClock,
        tone: 'glass',
        className: 'top-3 left-3 sm:top-5 sm:left-5',
        hideOnMobile: true,
      },
    ],
  },
  {
    id: 'reports',
    tab: 'گزارش‌ها و نمودارها',
    path: 'reports',
    title: 'تحلیل بدهی و خروجی رسمی در چند ثانیه',
    description:
      'نمودار روند سالانه، توزیع تعهدات بر اساس نوع مالیات و تفکیک بر اساس نوع اوراق؛ همراه با خروجی اکسل و گزارش آماده چاپ برای جلسات حسابرسی.',
    image: '/assets/showcase/shot-reports.png',
    alt: 'اسکرین‌شات واقعی گزارش‌ها و نمودارهای مالیاتی آگاهیم',
    icon: BarChart3,
    callouts: [
      {
        label: 'توزیع تعهدات بر اساس نوع مالیات',
        value: '۶ پایه مالیاتی به صورت یکجا',
        icon: BarChart3,
        tone: 'glass',
        className: 'bottom-3 right-3 sm:bottom-5 sm:right-5',
      },
      {
        label: 'خروجی رسمی',
        value: 'اکسل (CSV) و چاپ گزارش',
        icon: FolderKanban,
        tone: 'accent',
        className: 'top-3 left-3 sm:top-5 sm:left-5',
        hideOnMobile: true,
      },
    ],
  },
  {
    id: 'businesses',
    tab: 'کسب‌وکارها',
    path: 'businesses',
    title: 'هر کسب‌وکار، داشبورد مستقل خودش را دارد',
    description:
      'اشخاص حقیقی و حقوقی را بدون محدودیت تعریف کنید. هر کسب‌وکار پرونده‌ها، گزارش‌ها و آمار جداگانه دارد و جابه‌جایی بین آن‌ها یک کلیک است.',
    image: '/assets/showcase/shot-businesses.png',
    alt: 'اسکرین‌شات واقعی لیست کسب‌وکارهای آگاهیم',
    icon: Building2,
    callouts: [
      {
        label: 'اشخاص حقوقی و حقیقی',
        value: 'داشبورد کاملاً مجزا برای هر کسب‌وکار',
        icon: Building2,
        tone: 'glass',
        className: 'bottom-3 right-3 sm:bottom-5 sm:right-5',
      },
      {
        label: 'تعریف کسب‌وکار',
        value: 'بدون محدودیت تعداد',
        icon: ShieldCheck,
        tone: 'accent',
        className: 'top-3 left-3 sm:top-5 sm:left-5',
        hideOnMobile: true,
      },
    ],
  },
];

const CountUpValue: React.FC<{target: number}> = ({target}) => {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? target : 0);

  useEffect(() => {
    if (reduced) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 1500;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced, target]);

  return <>{formatRials(value)}</>;
};

export const SystemMotionGraphic: React.FC = () => {
  const [current, setCurrent] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const reduced = useReducedMotion();
  const touchStartX = useRef<number | null>(null);

  const active = SCENES[current];
  const ActiveIcon = active.icon;

  useEffect(() => {
    if (!isPlaying || reduced) return;
    const timer = window.setTimeout(() => {
      setCurrent((prev) => (prev + 1) % SCENES.length);
    }, SCENE_MS);
    return () => window.clearTimeout(timer);
  }, [current, isPlaying, reduced]);

  const goPrev = () =>
    setCurrent((prev) => (prev - 1 + SCENES.length) % SCENES.length);
  const goNext = () => setCurrent((prev) => (prev + 1) % SCENES.length);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 40) return;
    if (dx < 0) goNext();
    else goPrev();
  };

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-[#2B5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 bg-[#152B22] dark:bg-[#090A10] aizome:bg-[#16203B] p-4 sm:p-7 lg:p-9 shadow-2xl">
      {/* Static decorative layers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 15% 10%, rgba(255,62,165,0.35), transparent 45%), radial-gradient(circle at 85% 90%, rgba(47,107,255,0.35), transparent 45%)',
        }}
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Scene tabs + text */}
        <div className="lg:col-span-5 order-1 min-w-0">
          <div
            className="no-scrollbar flex lg:flex-col gap-2 overflow-x-auto pb-2 lg:pb-0 -mx-1 px-1"
            role="tablist"
            aria-label="بخش‌های عملکرد سامانه"
          >
            {SCENES.map((scene, idx) => {
              const TabIcon = scene.icon;
              const isActive = idx === current;
              return (
                <button
                  key={scene.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setCurrent(idx)}
                  className={`shrink-0 lg:w-full inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors min-h-[44px] ${
                    isActive
                      ? 'bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14] text-[#090A10] aizome:text-[#12192E] border-transparent'
                      : 'bg-white/5 text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] border-white/10 hover:bg-white/10'
                  }`}
                >
                  <TabIcon className="w-4 h-4 shrink-0" />
                  <span>{scene.tab}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -12}}
              transition={{duration: 0.3, ease: [0.16, 1, 0.3, 1]}}
              className="mt-5"
            >
              <p className="inline-flex items-center gap-2 text-[11px] font-bold text-[#F4EAD5]/80 dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                <ActiveIcon className="w-4 h-4" />
                <span>مرحله {toPersianDigits(current + 1)} از {toPersianDigits(SCENES.length)}</span>
              </p>
              <h3 className="mt-2 text-xl sm:text-2xl font-extrabold leading-[1.5] text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]">
                {active.title}
              </h3>
              <p className="mt-3 text-sm sm:text-[15px] leading-8 text-[#F4EAD5]/85 dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/85">
                {active.description}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Real screenshots player */}
        <div className="lg:col-span-7 order-2 min-w-0">
          <div className="relative rounded-2xl border border-white/15 bg-[#0B1713] shadow-2xl overflow-hidden">
            {/* Browser bar */}
            <div className="flex items-center gap-3 px-3.5 sm:px-4 py-2.5 bg-white/5 border-b border-white/10">
              <span className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
              </span>
              <span className="flex-1 min-w-0 inline-flex items-center gap-1.5 rounded-lg bg-black/30 border border-white/10 px-3 py-1.5 text-[11px] text-[#F4EAD5]/85 dark:text-[#DCE5FF] aizome:text-[#DCDFE0]/85 font-mono-num ltr:direction-ltr" dir="ltr">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="truncate">portal.agahim.ir/{active.path}</span>
              </span>
              <span className="hidden sm:inline-flex items-center rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] whitespace-nowrap">
                اسکرین‌شات واقعی
              </span>
            </div>

            {/* Screenshot viewport */}
            <div
              className="relative aspect-[16/10] w-full overflow-hidden bg-[#F4EAD5]"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={active.id}
                  src={active.image}
                  alt={active.alt}
                  width={1440}
                  height={900}
                  loading={current === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  draggable={false}
                  initial={{opacity: 0, scale: 1.03}}
                  animate={{opacity: 1, scale: 1}}
                  exit={{opacity: 0, scale: 0.99}}
                  transition={{duration: 0.45, ease: [0.16, 1, 0.3, 1]}}
                  className="absolute inset-0 h-full w-full object-cover object-top select-none"
                />
              </AnimatePresence>

              {/* Moving light sweep */}
              <motion.div
                aria-hidden="true"
                key={`sweep-${active.id}`}
                initial={{x: '-120%'}}
                animate={{x: '120%'}}
                transition={{duration: 1.6, delay: 0.35, ease: 'easeInOut'}}
                className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/35 to-transparent z-10"
              />

              {/* Floating callouts over the real screenshot */}
              <AnimatePresence mode="wait">
                <motion.div key={`callouts-${active.id}`} className="absolute inset-0 z-20 pointer-events-none">
                  {active.callouts.map((callout, idx) => {
                    const CalloutIcon = callout.icon;
                    const isAccent = callout.tone === 'accent';
                    return (
                      <motion.div
                        key={`${active.id}-${idx}`}
                        initial={{opacity: 0, y: 12, scale: 0.94}}
                        animate={{opacity: 1, y: 0, scale: 1}}
                        exit={{opacity: 0, scale: 0.95}}
                        transition={{
                          duration: 0.4,
                          delay: 0.3 + idx * 0.15,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className={`absolute items-center gap-2.5 rounded-2xl px-3 py-2 shadow-xl backdrop-blur-md max-w-[78%] ${
                          isAccent
                            ? 'bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14] text-[#090A10] aizome:text-[#12192E] border border-white/25'
                            : 'bg-[#0B1713]/95 text-[#F4EAD5] border border-white/15'
                        } ${callout.hideOnMobile ? 'hidden sm:flex' : 'flex'} ${callout.className}`}
                      >
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isAccent
                              ? 'bg-[#090A10]/15 text-[#090A10] aizome:text-[#12192E]'
                              : 'bg-[#F4EAD5] text-[#1E3B2F]'
                          }`}
                        >
                          <motion.span
                            animate={
                              idx === 0 && active.id !== 'dashboard'
                                ? {rotate: [0, -8, 8, 0]}
                                : undefined
                            }
                            transition={{
                              duration: 2.2,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                            className="inline-flex"
                          >
                            <CalloutIcon className="w-4 h-4" />
                          </motion.span>
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[10px] font-medium opacity-75 truncate">
                            {callout.label}
                          </span>
                          <span className="block text-[11px] sm:text-xs font-extrabold whitespace-nowrap truncate">
                            {callout.countTo !== undefined ? (
                              <CountUpValue target={callout.countTo} />
                            ) : (
                              callout.value
                            )}
                          </span>
                        </span>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </AnimatePresence>

              {/* Auto-play progress bar (RTL: grows from the right) */}
              {isPlaying && !reduced && (
                <motion.div
                  key={`progress-${current}-${isPlaying}`}
                  initial={{width: '0%'}}
                  animate={{width: '100%'}}
                  transition={{duration: SCENE_MS / 1000, ease: 'linear'}}
                  className="absolute bottom-0 right-0 h-1 z-30 bg-gradient-to-l from-[#FF3EA5] via-[#FF9A6C] to-[#FF7A1A] dark:from-[#FF7A1A] dark:via-[#FFB37A] dark:to-[#FF5A9E] aizome:from-[#FF5B14] aizome:via-[#FFB38A] aizome:to-[#FF7A40]"
                />
              )}
            </div>
          </div>

          {/* Player controls */}
          <div className="mt-4 flex items-center justify-between gap-3">
            <span
              dir="ltr"
              className="text-[11px] sm:text-xs font-bold text-[#F4EAD5]/75 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75 font-mono-num"
            >
              {toPersianDigits(String(current + 1).padStart(2, '0'))} /{' '}
              {toPersianDigits(String(SCENES.length).padStart(2, '0'))}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((v) => !v)}
                aria-label={isPlaying ? 'توقف پخش خودکار' : 'پخش خودکار'}
                className="w-10 h-10 rounded-xl bg-white/5 border border-white/15 hover:border-[#FF3EA5] dark:hover:border-[#FF7A1A] aizome:hover:border-[#FF5B14] text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] flex items-center justify-center transition-colors"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={goPrev}
                aria-label="مرحله قبلی"
                className="w-10 h-10 rounded-xl bg-white/5 border border-white/15 hover:border-[#FF3EA5] dark:hover:border-[#FF7A1A] aizome:hover:border-[#FF5B14] text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="مرحله بعدی"
                className="w-10 h-10 rounded-xl bg-white/5 border border-white/15 hover:border-[#FF3EA5] dark:hover:border-[#FF7A1A] aizome:hover:border-[#FF5B14] text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
