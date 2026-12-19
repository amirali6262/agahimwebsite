import React from 'react';
import {
  MotionConfig,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import {
  ArrowLeft,
  BellRing,
  Calculator,
  CheckCircle2,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import {PWAInstallButton} from '../common/PWAInstallButton';
import {PublicPage} from './PublicNavbar';
import {Reveal} from './home/Reveal';
import {SystemMotionGraphic} from './home/SystemMotionGraphic';
import {
  CapabilitiesSection,
  FaqSection,
  FinalCtaSection,
  HowItWorksSection,
  MobileCtaBar,
  StatsSection,
  TestimonialsSection,
} from './home/HomeSections';

interface HomeSliderPageProps {
  onOpenPortal: () => void;
  onNavigate: (page: PublicPage) => void;
}

const ACCENT_BTN =
  'bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#090A10] aizome:text-[#12192E]';

const HERO_CHIPS = [
  'ثبت‌نام با کد پیامکی',
  'بدون محدودیت تعداد کسب‌وکار',
  'قابل نصب روی موبایل و دسکتاپ',
  'دسترسی آفلاین',
];

const HeroSection: React.FC<HomeSliderPageProps> = ({onOpenPortal}) => {
  const reduced = useReducedMotion();

  // Soft mouse parallax on the real dashboard screenshot (disabled for reduced motion).
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const parallaxX = useSpring(rawX, {stiffness: 80, damping: 18, mass: 0.6});
  const parallaxY = useSpring(rawY, {stiffness: 80, damping: 18, mass: 0.6});

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    rawX.set(x * 14);
    rawY.set(y * 10);
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <section
      aria-label="معرفی آگاهیم"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8"
    >
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="relative overflow-hidden rounded-[2rem] border border-[#2B5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] p-6 sm:p-10 lg:p-12 shadow-2xl"
      >
        {/* Animated background grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(244,234,213,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(244,234,213,0.35) 1px, transparent 1px)',
            backgroundSize: '46px 46px',
            maskImage:
              'radial-gradient(ellipse at 35% 25%, black 5%, transparent 72%)',
            WebkitMaskImage:
              'radial-gradient(ellipse at 35% 25%, black 5%, transparent 72%)',
          }}
        />

        {/* Slow moving glow blobs */}
        <motion.div
          aria-hidden="true"
          animate={{x: [0, 34, 0], y: [0, -22, 0], scale: [1, 1.12, 1]}}
          transition={{duration: 14, repeat: Infinity, ease: 'easeInOut'}}
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl"
          style={{background: 'rgba(255,62,165,0.22)'}}
        />
        <motion.div
          aria-hidden="true"
          animate={{x: [0, -26, 0], y: [0, 18, 0], scale: [1, 1.08, 1]}}
          transition={{duration: 17, repeat: Infinity, ease: 'easeInOut'}}
          className="pointer-events-none absolute -bottom-28 -left-20 w-96 h-96 rounded-full blur-3xl"
          style={{background: 'rgba(47,107,255,0.24)'}}
        />

        {/* Subtle rotating dashed ring */}
        <motion.div
          aria-hidden="true"
          animate={{rotate: 360}}
          transition={{duration: 60, repeat: Infinity, ease: 'linear'}}
          className="pointer-events-none absolute -left-24 top-1/2 -translate-y-1/2 w-[26rem] h-[26rem] rounded-full border border-dashed border-[#F4EAD5]/15 hidden lg:block"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Text column */}
          <div className="lg:col-span-7 min-w-0">
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-[11px] sm:text-xs font-bold text-[#F4EAD5] dark:text-[#DCE5FF] aizome:text-[#DCDFE0]">
                <motion.span
                  aria-hidden="true"
                  animate={{scale: [1, 1.35, 1], opacity: [1, 0.6, 1]}}
                  transition={{duration: 2.2, repeat: Infinity, ease: 'easeInOut'}}
                  className="w-2 h-2 rounded-full bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14]"
                />
                <span>سامانه هوشمند مدیریت تعهدات مالیاتی آگاهیم</span>
              </span>
            </Reveal>

            <Reveal delay={0.08}>
              <h1
                style={{textWrap: 'balance'}}
                className="mt-5 text-[1.7rem] sm:text-4xl lg:text-[2.7rem] font-extrabold leading-[1.6] text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]"
              >
                همه پرونده‌های مالیاتی کسب‌وکار شما، یکجا؛{' '}
                <span className="text-[#FF6BB8] dark:text-[#FF9A4D] aizome:text-[#FF8A5C]">
                  هیچ مهلتی از دست نمی‌رود.
                </span>
              </h1>
            </Reveal>

            <Reveal delay={0.16}>
              <p className="mt-5 text-[15px] sm:text-base leading-8 text-[#F4EAD5]/85 dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/85 max-w-2xl">
                پرونده‌ها، اوراق و مهلت‌های قانونی همه کسب‌وکارها را در یک داشبورد
                ببینید. بدهی و جرائم را لحظه‌ای محاسبه کنید و پیش از پایان مهلت
                اعتراض یا اقدام، هشدار پیامکی بگیرید.
              </p>
            </Reveal>

            <Reveal delay={0.24}>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className={`inline-flex items-center gap-2.5 rounded-xl ${ACCENT_BTN} px-6 py-3 text-sm font-bold transition-colors whitespace-nowrap shrink-0 min-h-[48px]`}
                >
                  <span>ورود یا ثبت‌نام در پرتال مشتریان</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <a
                  href="#demo"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#F4EAD5]/35 dark:border-[#2F6BFF]/60 aizome:border-[#DCDFE0]/35 px-5 py-3 text-sm font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 min-h-[48px]"
                >
                  <PlayCircle className="w-5 h-5" />
                  <span>تماشای عملکرد سامانه</span>
                </a>
                <PWAInstallButton variant="primary" />
              </div>
            </Reveal>

            <Reveal delay={0.32}>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
                {HERO_CHIPS.map((chip) => (
                  <li
                    key={chip}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F4EAD5]/80 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/80"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{chip}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          {/* Real dashboard screenshot with floating chips */}
          <div className="lg:col-span-5 min-w-0">
            <motion.div
              style={{x: parallaxX, y: parallaxY}}
              className="relative"
            >
              <div
                aria-hidden="true"
                className="absolute -inset-5 rounded-[2rem] bg-gradient-to-tr from-[#FF3EA5]/25 via-transparent to-[#2F6BFF]/25 blur-2xl"
              />

              <motion.div
                initial={{opacity: 0, y: 24, rotate: 2}}
                animate={{opacity: 1, y: 0, rotate: 0}}
                transition={{duration: 0.7, delay: 0.15, ease: [0.16, 1, 0.3, 1]}}
                className="relative rounded-2xl border border-white/15 bg-[#0B1713] shadow-2xl overflow-hidden lg:-rotate-1"
              >
                <div className="flex items-center gap-3 px-3.5 py-2.5 bg-white/5 border-b border-white/10">
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
                  </span>
                  <span
                    dir="ltr"
                    className="flex-1 min-w-0 inline-flex items-center gap-1.5 rounded-lg bg-black/30 border border-white/10 px-3 py-1.5 text-[11px] text-[#F4EAD5]/85 font-mono-num"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="truncate">portal.agahim.ir/dashboard</span>
                  </span>
                </div>
                <img
                  src="/assets/showcase/shot-dashboard.png"
                  alt="داشبورد واقعی پرتال مشتریان آگاهیم"
                  width={1440}
                  height={900}
                  fetchPriority="high"
                  decoding="async"
                  draggable={false}
                  className="block w-full aspect-[16/10] object-cover object-top select-none"
                />
              </motion.div>

              {/* Floating SMS alert chip */}
              <motion.div
                initial={{opacity: 0, y: -10, scale: 0.94}}
                animate={{opacity: 1, y: 0, scale: 1}}
                transition={{duration: 0.5, delay: 0.55, ease: [0.16, 1, 0.3, 1]}}
                className="absolute -top-3 right-2 sm:-right-3 z-20 flex items-center gap-2.5 rounded-2xl bg-[#0B1713]/95 border border-white/15 px-3 py-2.5 shadow-xl backdrop-blur-md"
              >
                <motion.span
                  animate={{rotate: [0, -12, 12, 0]}}
                  transition={{duration: 2.4, repeat: Infinity, ease: 'easeInOut'}}
                  className="w-8 h-8 rounded-xl bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14] flex items-center justify-center shrink-0"
                >
                  <BellRing className="w-4 h-4 text-[#090A10] aizome:text-[#12192E]" />
                </motion.span>
                <span className="min-w-0">
                  <span className="block text-[10px] text-[#F4EAD5]/75">
                    هشدار پیامکی ارسال شد
                  </span>
                  <span className="block text-xs font-extrabold text-[#F4EAD5] whitespace-nowrap">
                    ۲ روز تا پایان مهلت اعتراض
                  </span>
                </span>
              </motion.div>

              {/* Floating instant debt chip */}
              <motion.div
                initial={{opacity: 0, y: 10, scale: 0.94}}
                animate={{opacity: 1, y: 0, scale: 1}}
                transition={{duration: 0.5, delay: 0.75, ease: [0.16, 1, 0.3, 1]}}
                className="absolute -bottom-4 left-1 sm:-left-4 z-20 flex items-center gap-2.5 rounded-2xl bg-[#F4EAD5] text-[#1E3B2F] border border-[#1E3B2F]/10 px-3 py-2.5 shadow-xl"
              >
                <motion.span
                  animate={{scale: [1, 1.1, 1]}}
                  transition={{duration: 2.6, repeat: Infinity, ease: 'easeInOut'}}
                  className="w-8 h-8 rounded-xl bg-[#1E3B2F] text-[#F4EAD5] flex items-center justify-center shrink-0"
                >
                  <Calculator className="w-4 h-4" />
                </motion.span>
                <span>
                  <span className="block text-[10px] font-medium text-[#284A3C]">
                    محاسبه لحظه‌ای جرائم و بدهی
                  </span>
                  <span className="block text-xs font-extrabold whitespace-nowrap">
                    ۲۱٬۷۸۰٬۰۰۰٬۰۰۰ ریال
                  </span>
                </span>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const HomeSliderPage: React.FC<HomeSliderPageProps> = ({
  onOpenPortal,
  onNavigate,
}) => {
  return (
    <MotionConfig reducedMotion="user">
      <div className="pb-24 sm:pb-20 space-y-16 sm:space-y-24">
        <HeroSection onOpenPortal={onOpenPortal} onNavigate={onNavigate} />

        <StatsSection />

        {/* System motion graphic with real screenshots */}
        <section
          id="demo"
          aria-label="موشن گرافیک عملکرد سامانه"
          className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-3xl">
            <Reveal>
              <p className="text-xs sm:text-[13px] font-bold text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                موشن گرافیک عملکرد سامانه
              </p>
              <h2
                style={{textWrap: 'balance'}}
                className="mt-2 text-2xl sm:text-[2rem] font-extrabold leading-[1.5] text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]"
              >
                از ثبت پرونده تا هشدار پیامکی؛ همه‌چیز را زنده ببینید
              </h2>
              <p className="mt-3 text-[15px] leading-8 text-[#284A3C] dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75">
                پنج صحنه از کار واقعی با آگاهیم؛ تصاویر داخل قاب، اسکرین‌شات واقعی
                از پرتال مشتریان است. بین صحنه‌ها جابه‌جا شوید یا پخش خودکار را
                تماشا کنید.
              </p>
            </Reveal>
          </div>

          <Reveal delay={0.1} className="mt-8">
            <SystemMotionGraphic />
          </Reveal>

          <Reveal delay={0.1}>
            <p className="mt-4 text-xs leading-6 text-[#284A3C] dark:text-[#90AEFF] aizome:text-[#DCDFE0]/70">
              تصاویر این بخش، اسکرین‌شات واقعی از پرتال آگاهیم با داده‌های نمونه
              است.
            </p>
          </Reveal>
        </section>

        <CapabilitiesSection onNavigate={onNavigate} />

        <HowItWorksSection />

        <TestimonialsSection />

        <FaqSection />

        <FinalCtaSection
          onOpenPortal={onOpenPortal}
          onNavigate={onNavigate}
        />
      </div>

      <MobileCtaBar onOpenPortal={onOpenPortal} />
    </MotionConfig>
  );
};
