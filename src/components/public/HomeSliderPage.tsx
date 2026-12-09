import React, {useEffect, useState} from 'react';
import {AnimatePresence, MotionConfig, motion} from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  Building2,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  Layers,
  MessageSquareText,
  Paperclip,
  Pause,
  Play,
  Printer,
  Scale,
  ShieldCheck,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {PWAInstallButton} from '../common/PWAInstallButton';
import {PublicPage} from './PublicNavbar';

interface HomeSliderPageProps {
  onOpenPortal: () => void;
  onNavigate: (page: PublicPage) => void;
}

interface SlideItem {
  id: number;
  kicker: string;
  title: string;
  description: string;
}

const LOGO_SRC = '/assets/aistudio/download_4bf2ed15.png';

const HERO_SLIDES: SlideItem[] = [
  {
    id: 1,
    kicker: 'سامانه هوشمند مدیریت تعهدات مالیاتی آگاهیم',
    title: 'تمامی پرونده‌ها و اوراق مالیاتی کسب‌وکارهای خود را یکجا مدیریت کنید',
    description:
      'ثبت و طبقه‌بندی پرونده‌های اشخاص حقیقی و حقوقی از سال مالی ۱۳۸۰ تا ۱۵۰۰ با داشبورد مجزا برای هر کسب‌وکار و بدون محدودیت تعداد.',
  },
  {
    id: 2,
    kicker: 'پایش هوشمند مواعد قانونی در آگاهیم',
    title: 'هشدار پیامکی پیش از آخرین مهلت اعتراض؛ پایان جرایم و تاخیرهای مالیاتی',
    description:
      'تقویم شمسی پیشرفته و ارسال یادآور پیامکی برای آخرین مهلت اعتراض به برگ تشخیص، پرداخت برگ قطعی و حضور در جلسات دعوت‌نامه.',
  },
  {
    id: 3,
    kicker: 'آرشیو دیجیتال اوراق مالیاتی',
    title: 'بایگانی امن تصویر و فایل برگه‌های تشخیص، قطعی، استرداد و اجرایی',
    description:
      'پوشش کامل مالیات بر عملکرد، حقوق، تکلیفی، ارزش افزوده، ماده ۱۶۹ مکرر و قانون پایانه‌های فروشگاهی همراه با پیوست مستقیم اسناد.',
  },
  {
    id: 4,
    kicker: 'گزارش‌گیری و خروجی رسمی',
    title: 'تحلیل نموداری بدهی‌ها و دریافت خروجی اکسل و چاپی در چند ثانیه',
    description:
      'فیلتر دقیق بر اساس سال مالی، نوع مالیات و نوع برگه همراه با گزارش‌های قابل چاپ و فایل اکسل استاندارد برای جلسات حسابرسی.',
  },
];

const AnimatedLogoStageHeader: React.FC<{subtitle: string}> = ({subtitle}) => (
  <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
    <motion.div
      initial={{opacity: 0, scale: 0.92}}
      animate={{opacity: 1, scale: 1}}
      transition={{duration: 0.45, ease: [0.16, 1, 0.3, 1]}}
      className="flex items-center gap-2.5"
    >
      <motion.img
        src={LOGO_SRC}
        alt="لوگوی آگاهیم"
        animate={{y: [0, -2, 0]}}
        transition={{duration: 3.6, repeat: Infinity, ease: 'easeInOut'}}
        className="h-9 sm:h-10 w-auto object-contain select-none"
      />
    </motion.div>
    <span className="text-[11px] font-medium text-slate-300 truncate">
      {subtitle}
    </span>
  </div>
);

const SlideMotionGraphic: React.FC<{slideId: number}> = ({slideId}) => {
  if (slideId === 1) {
    return (
      <div className="relative h-80 sm:h-[340px] w-full flex items-center justify-center">
        {/* Concentric rotating architectural rings */}
        <motion.div
          aria-hidden="true"
          animate={{rotate: 360}}
          transition={{duration: 28, repeat: Infinity, ease: 'linear'}}
          className="absolute w-64 h-64 sm:w-72 sm:h-72 rounded-full border border-dashed border-teal-400/20"
        />
        <motion.div
          aria-hidden="true"
          animate={{rotate: -360}}
          transition={{duration: 36, repeat: Infinity, ease: 'linear'}}
          className="absolute w-48 h-48 sm:w-56 sm:h-56 rounded-full border border-emerald-400/15"
        />

        <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#041630]/90 backdrop-blur-md border border-white/10 p-5 shadow-2xl space-y-4">
          {/* Animated Logo Centerpiece */}
          <div className="flex flex-col items-center py-2">
            <motion.img
              src={LOGO_SRC}
              alt="آگاهیم"
              initial={{opacity: 0, scale: 0.85}}
              animate={{opacity: 1, scale: 1, y: [0, -4, 0]}}
              transition={{
                opacity: {duration: 0.4},
                scale: {duration: 0.45, ease: [0.16, 1, 0.3, 1]},
                y: {duration: 4, repeat: Infinity, ease: 'easeInOut'},
              }}
              className="h-14 sm:h-16 w-auto object-contain"
            />
          </div>

          {/* Multi-business cards */}
          <div className="space-y-2.5">
            <motion.div
              initial={{opacity: 0, x: 18}}
              animate={{opacity: 1, x: 0}}
              transition={{duration: 0.4, delay: 0.12}}
              className="rounded-2xl bg-slate-900/90 border border-teal-500/35 px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-teal-300" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">شخص حقوقی</p>
                  <p className="text-[10px] text-teal-300">داشبورد مستقل شرکت‌ها</p>
                </div>
              </div>
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            </motion.div>

            <motion.div
              initial={{opacity: 0, x: -18}}
              animate={{opacity: 1, x: 0}}
              transition={{duration: 0.4, delay: 0.22}}
              className="rounded-2xl bg-slate-900/75 border border-white/10 px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">شخص حقیقی</p>
                  <p className="text-[10px] text-slate-300">تعریف نامحدود کسب‌وکار</p>
                </div>
              </div>
              <Layers className="w-4 h-4 text-amber-300 shrink-0" />
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  if (slideId === 2) {
    const signals = [
      {
        label: 'ثبت‌شده و ایمن',
        dotClass: 'bg-emerald-500',
        borderClass: 'border-emerald-500/30',
        textClass: 'text-emerald-300',
      },
      {
        label: 'نزدیک به آخرین مهلت',
        dotClass: 'bg-amber-400',
        borderClass: 'border-amber-400/35',
        textClass: 'text-amber-300',
      },
      {
        label: 'نیازمند اقدام فوری',
        dotClass: 'bg-rose-500',
        borderClass: 'border-rose-500/35',
        textClass: 'text-rose-300',
      },
    ];

    return (
      <div className="relative h-80 sm:h-[340px] w-full flex items-center justify-center">
        <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#041630]/95 border border-white/10 p-5 shadow-2xl space-y-3.5">
          <AnimatedLogoStageHeader subtitle="پایش مواعد و هشدار پیامکی" />

          {/* Traffic-light motif matching the Agahim logo */}
          <div className="grid grid-cols-3 gap-2">
            {signals.map((sig, i) => (
              <motion.div
                key={sig.label}
                initial={{opacity: 0, y: 10}}
                animate={{opacity: 1, y: 0}}
                transition={{duration: 0.35, delay: i * 0.08}}
                className={`rounded-xl bg-slate-900/90 border ${sig.borderClass} p-2.5 text-center`}
              >
                <motion.div
                  animate={{scale: [1, 1.18, 1]}}
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    delay: i * 0.4,
                    ease: 'easeInOut',
                  }}
                  className={`w-3 h-3 rounded-full mx-auto ${sig.dotClass}`}
                />
                <p className={`mt-2 text-[10px] font-semibold ${sig.textClass}`}>
                  {sig.label}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Animated Calendar Strip */}
          <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-300 pb-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <CalendarClock className="w-3.5 h-3.5 text-teal-400" />
                <span>تقویم شمسی</span>
              </span>
              <span className="text-amber-300 font-medium">
                آخرین مهلت اعتراض / اقدام
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-mono-num">
              {Array.from({length: 7}, (_, i) => i + 15).map((day) => {
                const isTarget = day === 18;
                return (
                  <motion.div
                    key={day}
                    animate={isTarget ? {scale: [1, 1.1, 1]} : undefined}
                    transition={
                      isTarget
                        ? {duration: 2, repeat: Infinity, ease: 'easeInOut'}
                        : undefined
                    }
                    className={`h-7 rounded-lg flex items-center justify-center ${
                      isTarget
                        ? 'bg-amber-400 text-slate-950 font-extrabold'
                        : 'bg-slate-800/70 text-slate-300'
                    }`}
                  >
                    {day}
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Sliding SMS notification */}
          <motion.div
            initial={{opacity: 0, x: -16}}
            animate={{opacity: 1, x: 0}}
            transition={{duration: 0.45, delay: 0.2}}
            className="rounded-2xl bg-teal-950/90 border border-teal-500/40 px-3.5 py-2.5 flex items-center gap-3"
          >
            <motion.div
              animate={{rotate: [0, -10, 10, 0]}}
              transition={{duration: 2.5, repeat: Infinity, ease: 'easeInOut'}}
              className="w-8 h-8 rounded-xl bg-amber-400/20 flex items-center justify-center shrink-0"
            >
              <BellRing className="w-4 h-4 text-amber-300" />
            </motion.div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-white truncate">
                ارسال یادآور خودکار پیامکی
              </p>
              <p className="text-[10px] text-teal-200 truncate">
                یادآوری پیش از پایان مهلت قانونی اعتراض
              </p>
            </div>
            <MessageSquareText className="w-4 h-4 text-teal-300 shrink-0" />
          </motion.div>
        </div>
      </div>
    );
  }

  if (slideId === 3) {
    const docs = [
      {title: 'برگ تشخیص', sub: 'مهلت ۳۰ روزه اعتراض', icon: Scale},
      {title: 'برگ قطعی', sub: 'پیگیری پرداخت و تقسیط', icon: FileCheck2},
      {title: 'برگ استرداد', sub: 'ثبت مطالبات مالیاتی', icon: FileText},
      {title: 'برگ اجرایی و دعوت‌نامه', sub: 'ضمیمه تصویر و PDF', icon: FolderArchive},
    ];
    return (
      <div className="relative h-80 sm:h-[340px] w-full flex items-center justify-center">
        <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#041630]/95 border border-white/10 p-5 shadow-2xl space-y-3">
          <AnimatedLogoStageHeader subtitle="بایگانی دیجیتال اوراق" />

          <div className="space-y-2">
            {docs.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{opacity: 0, x: 18}}
                  animate={{opacity: 1, x: 0}}
                  transition={{
                    duration: 0.35,
                    delay: idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{x: -4}}
                  className="rounded-xl bg-slate-900/90 border border-white/10 hover:border-teal-400/40 px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-teal-500/15 border border-teal-400/25 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-teal-300" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {item.sub}
                      </p>
                    </div>
                  </div>
                  <Paperclip className="w-4 h-4 text-emerald-400 shrink-0" />
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Slide 4: Analytics & Official Reports Motion Graphic
  const bars = [44, 66, 52, 86, 74, 96];
  return (
    <div className="relative h-80 sm:h-[340px] w-full flex items-center justify-center">
      <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#041630]/95 border border-white/10 p-5 shadow-2xl space-y-3.5">
        <AnimatedLogoStageHeader subtitle="گزارش‌های تحلیلی و رسمی" />

        <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4">
          <div className="flex items-center justify-between pb-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
              <BarChart3 className="w-4 h-4 text-teal-400" />
              <span>تحلیل تعهدات سال مالی</span>
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>

          <div className="mt-2 h-24 flex items-end justify-between gap-2 px-1">
            {bars.map((pct, i) => (
              <motion.div
                key={i}
                initial={{scaleY: 0.15, opacity: 0.4}}
                animate={{scaleY: 1, opacity: 1}}
                transition={{
                  duration: 0.55,
                  delay: i * 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{height: `${pct}%`, transformOrigin: 'bottom'}}
                className={`flex-1 rounded-t-lg ${
                  i === bars.length - 1
                    ? 'bg-emerald-400'
                    : i === bars.length - 3
                      ? 'bg-amber-400/90'
                      : 'bg-teal-500/80'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <motion.div
            initial={{opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.35, delay: 0.25}}
            className="rounded-xl bg-slate-900/90 border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-semibold text-white">خروجی اکسل</span>
          </motion.div>
          <motion.div
            initial={{opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.35, delay: 0.32}}
            className="rounded-xl bg-slate-900/90 border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5"
          >
            <Printer className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="text-xs font-semibold text-white">گزارش چاپی</span>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export const HomeSliderPage: React.FC<HomeSliderPageProps> = ({
  onOpenPortal,
  onNavigate,
}) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const goPrev = () => {
    setCurrentSlide(
      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length,
    );
  };

  const goNext = () => {
    setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const active = HERO_SLIDES[currentSlide];

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-20 pb-20">
        {/* Interactive Full-Width Branded Motion-Graphic Slider */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="relative overflow-hidden rounded-3xl bg-[#021024] border border-slate-800 p-6 sm:p-10 lg:p-14">
            {/* Subtle Atmospheric Glow matching Agahim Brand Palette */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.14),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(245,158,11,0.08),transparent_45%)]"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Text & Primary CTA Column */}
              <div className="lg:col-span-7">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active.id}
                    initial={{opacity: 0, y: 12}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -12}}
                    transition={{duration: 0.3, ease: [0.16, 1, 0.3, 1]}}
                  >
                    <p className="text-xs sm:text-sm font-semibold text-emerald-400 tracking-tight">
                      {active.kicker}
                    </p>

                    <h1
                      style={{textWrap: 'balance'}}
                      className="mt-3 text-2xl sm:text-4xl lg:text-[2.6rem] font-extrabold text-white leading-[1.35]"
                    >
                      {active.title}
                    </h1>

                    <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                      {active.description}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenPortal}
                    className="inline-flex items-center gap-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-3 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 min-h-[48px]"
                  >
                    <span>ورود یا ثبت‌نام در پرتال مشتریان</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <PWAInstallButton variant="primary" />
                </div>
              </div>

              {/* Motion Graphic Column with Animated Agahim Logo */}
              <div className="lg:col-span-5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active.id}
                    initial={{opacity: 0, scale: 0.97}}
                    animate={{opacity: 1, scale: 1}}
                    exit={{opacity: 0, scale: 0.97}}
                    transition={{duration: 0.3}}
                  >
                    <SlideMotionGraphic slideId={active.id} />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Slide Controls & Progress */}
            <div className="relative z-10 mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setCurrentSlide(idx)}
                    aria-label={`اسلاید ${idx + 1}: ${slide.kicker}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === currentSlide
                        ? 'w-10 bg-emerald-400'
                        : 'w-3 bg-white/30 hover:bg-white/55'
                    }`}
                  />
                ))}
                <span className="mr-3 text-xs text-slate-300 font-mono-num">
                  {String(currentSlide + 1).padStart(2, '0')} /{' '}
                  {String(HERO_SLIDES.length).padStart(2, '0')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((v) => !v)}
                  className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  aria-label={isPlaying ? 'توقف اسلایدر' : 'پخش خودکار اسلایدر'}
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
                  className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  aria-label="اسلاید قبلی"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  aria-label="اسلاید بعدی"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Asymmetric Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                ساختار یکپارچه مدیریت تعهدات مالیاتی آگاهیم
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                امکانات کلیدی اپلیکیشن برای مودیان و حسابداران
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">
              مشاهده وب‌سایت و آشنایی با قوانین بدون نیاز به ثبت‌نام آزاد است؛ پس از ورود به پرتال مشتریان می‌توانید بی‌نهایت کسب‌وکار تعریف کنید.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Wide feature */}
            <div className="md:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ۰۱. ساختار چندکسب‌وکاری نامحدود
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  </div>
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
                  تفکیک کامل اشخاص حقیقی و حقوقی با داشبورد مجزا
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
                  پس از ثبت‌نام سریع با شماره موبایل و کد پیامکی، می‌توانید به تعداد نامحدود شرکت (حقوقی) یا واحد صنفی (حقیقی) تعریف کنید. با انتخاب هر کسب‌وکار از لیست، وارد داشبورد مالیاتی کاملاً مستقل آن می‌شوید.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>تغییر سریع بین کسب‌وکارها</span>
                <span aria-hidden="true">·</span>
                <span>ثبت شناسه ملی و کد اقتصادی</span>
                <span aria-hidden="true">·</span>
                <span>آمار و گزارش‌های مستقل</span>
              </div>
            </div>

            {/* Narrow feature */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ۰۲. سال مالی ۱۳۸۰ تا ۱۵۰۰
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center">
                    <FileCheck2 className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  </div>
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  انتخابگر جستجوپذیر و ۶ پایه مالیاتی
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  جستجوی فوری سال مالی، انتخاب دقیق نوع مالیات (با فصل‌بندی ارزش افزوده و پایانه‌های فروشگاهی) و ۵ نوع اوراق همراه با تاریخ صدور، ابلاغ و آخرین مهلت اعتراض.
                </p>
              </div>
            </div>

            {/* Narrow feature */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ۰۳. هشدار پیامکی و تقویم شمسی
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center">
                    <BellRing className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  </div>
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  پایش آخرین مهلت اعتراض و اقدام
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  نمایش خودکار پرونده‌های نزدیک به موعد اعتراض یا اقدام روی تقویم پیشرفته شمسی و ارسال یادآور پیامکی بر اساس بازه روزهای دلخواه شما.
                </p>
              </div>
            </div>

            {/* Wide feature */}
            <div className="md:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ۰۴. گزارش‌های تحلیلی، اکسل و چاپ رسمی
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  </div>
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
                  گزارش‌گیری ترکیبی و خروجی استاندارد برای مدیریت و حسابرسی
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
                  در هر لحظه گزارش‌های دقیق به تفکیک سال مالی، نوع مالیات و نوع اوراق تهیه کنید، نمودار توزیع تعهدات را ببینید و خروجی اکسل یا گزارش آماده چاپ دریافت نمایید.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <span>قابل نصب روی موبایل و دسکتاپ</span>
                  <span aria-hidden="true">·</span>
                  <span>دسترسی آفلاین به پرونده‌ها</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('rules')}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  مطالعه قوانین و ضوابط آگاهیم
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
};
