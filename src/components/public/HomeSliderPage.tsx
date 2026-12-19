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

const AnimatedLogoStageHeader: React.FC<{subtitle: string; accentClass?: string}> = ({
  subtitle,
  accentClass = 'text-[#F4EAD5]/80 dark:text-[#749AFF] aizome:text-[#DCDFE0]/80',
}) => (
  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#F4EAD5]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20">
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
    <span className={`text-[11px] font-semibold truncate ${accentClass}`}>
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
          className="absolute w-64 h-64 sm:w-72 sm:h-72 rounded-full border border-dashed border-[#F4EAD5]/30 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30"
        />
        <motion.div
          aria-hidden="true"
          animate={{rotate: -360}}
          transition={{duration: 36, repeat: Infinity, ease: 'linear'}}
          className="absolute w-48 h-48 sm:w-56 sm:h-56 rounded-full border border-[#F4EAD5]/20 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20"
        />

        <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#152B22] dark:bg-[#090A10] aizome:bg-[#16203B] border border-[#2C5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-5 shadow-2xl space-y-4">
          {/* Animated Logo Centerpiece */}
          <div className="relative flex flex-col items-center py-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute w-28 h-12 rounded-full bg-[#F4EAD5]/10 dark:bg-[#2F6BFF]/25 aizome:bg-[#DCDFE0]/15 blur-xl"
            />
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
              className="relative h-14 sm:h-16 w-auto object-contain"
            />
          </div>

          {/* Multi-business cards */}
          <div className="space-y-2.5">
            <motion.div
              initial={{opacity: 0, x: 18}}
              animate={{opacity: 1, x: 0}}
              transition={{duration: 0.4, delay: 0.12}}
              className="rounded-2xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#2F5948] dark:border-[#2F6BFF]/50 aizome:border-[#DCDFE0]/25 px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#1C2747] aizome:border aizome:border-[#DCDFE0]/30 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]">
                    شخص حقوقی
                  </p>
                  <p className="text-[10px] text-[#F4EAD5]/75 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75 font-medium">
                    داشبورد مستقل شرکت‌ها
                  </p>
                </div>
              </div>
              <ShieldCheck className="w-4 h-4 text-[#F4EAD5] dark:text-[#749AFF] aizome:text-[#DCDFE0] shrink-0" />
            </motion.div>

            <motion.div
              initial={{opacity: 0, x: -18}}
              animate={{opacity: 1, x: 0}}
              transition={{duration: 0.4, delay: 0.22}}
              className="rounded-2xl bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0] border border-[#D7C7A8] dark:border-[#2F6BFF] aizome:border-[#DCDFE0] px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#1E3B2F] dark:bg-[#090A10] aizome:bg-[#1C2747] flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4 text-[#F4EAD5] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#1E3B2F] dark:text-white aizome:text-[#1C2747]">
                    شخص حقیقی
                  </p>
                  <p className="text-[10px] text-[#284A3C] dark:text-[#F6F4EE]/90 aizome:text-[#1C2747]/80 font-medium">
                    تعریف نامحدود کسب‌وکار
                  </p>
                </div>
              </div>
              <Layers className="w-4 h-4 text-[#1E3B2F] dark:text-white aizome:text-[#1C2747] shrink-0" />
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
        dotClass: 'bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0]',
        borderClass:
          'border-[#F4EAD5]/35 bg-[#1E3B2F] dark:border-[#2F6BFF]/50 dark:bg-[#0E1630] aizome:border-[#DCDFE0]/25 aizome:bg-[#222F55]',
        textClass: 'text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#DCDFE0]',
      },
      {
        label: 'نزدیک به آخرین مهلت',
        dotClass: 'bg-[#F4EAD5] dark:bg-[#749AFF] aizome:bg-[#FF5B14]',
        borderClass:
          'border-[#F4EAD5]/60 bg-[#25493A] dark:border-[#2F6BFF] dark:bg-[#2F6BFF]/25 aizome:border-[#FF5B14]/65 aizome:bg-[#FF5B14]/15',
        textClass: 'text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]',
      },
      {
        label: 'نیازمند اقدام فوری',
        dotClass: 'bg-rose-400',
        borderClass: 'border-rose-400/45 bg-rose-500/15',
        textClass: 'text-rose-200',
      },
    ];

    return (
      <div className="relative h-80 sm:h-[340px] w-full flex items-center justify-center">
        <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#152B22] dark:bg-[#090A10] aizome:bg-[#16203B] border border-[#2C5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-5 shadow-2xl space-y-3.5">
          <AnimatedLogoStageHeader subtitle="پایش مواعد و هشدار پیامکی" />

          {/* Status signals */}
          <div className="grid grid-cols-3 gap-2">
            {signals.map((sig, i) => (
              <motion.div
                key={sig.label}
                initial={{opacity: 0, y: 10}}
                animate={{opacity: 1, y: 0}}
                transition={{duration: 0.35, delay: i * 0.08}}
                className={`rounded-xl border ${sig.borderClass} p-2.5 text-center`}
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

          {/* Crisp Calendar Strip */}
          <div className="rounded-2xl bg-[#F4EAD5] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#D7C7A8] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-3">
            <div className="flex items-center justify-between text-[11px] pb-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                <CalendarClock className="w-3.5 h-3.5 text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#FF5B14]" />
                <span>تقویم شمسی</span>
              </span>
              <span className="text-[#284A3C] dark:text-[#90AEFF] aizome:text-[#DCDFE0]/80 font-bold">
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
                        ? 'bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#FF5B14] aizome:text-[#12192E] font-extrabold'
                        : 'bg-[#E3D5B7] text-[#1E3B2F] dark:bg-[#162657] dark:text-[#DCE5FF] aizome:bg-[#1C2747] aizome:text-[#DCDFE0] font-semibold'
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
            className="rounded-2xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#F4EAD5]/25 dark:border-[#2F6BFF]/50 aizome:border-[#DCDFE0]/25 px-3.5 py-2.5 flex items-center gap-3"
          >
            <motion.div
              animate={{rotate: [0, -10, 10, 0]}}
              transition={{duration: 2.5, repeat: Infinity, ease: 'easeInOut'}}
              className="w-8 h-8 rounded-xl bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14] flex items-center justify-center shrink-0"
            >
              <BellRing className="w-4 h-4 text-[#1E3B2F] dark:text-white aizome:text-[#12192E]" />
            </motion.div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] truncate">
                ارسال یادآور خودکار پیامکی
              </p>
              <p className="text-[10px] text-[#F4EAD5]/75 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75 truncate">
                یادآوری پیش از پایان مهلت قانونی اعتراض
              </p>
            </div>
            <MessageSquareText className="w-4 h-4 text-[#F4EAD5] dark:text-[#749AFF] aizome:text-[#DCDFE0] shrink-0" />
          </motion.div>
        </div>
      </div>
    );
  }

  if (slideId === 3) {
    const docs = [
      {
        title: 'برگ تشخیص',
        sub: 'مهلت ۳۰ روزه اعتراض',
        icon: Scale,
        rowClass:
          'bg-[#1E3B2F] border-[#2F5948] hover:border-[#F4EAD5]/60 dark:bg-[#0E1630] dark:border-[#2F6BFF]/45 dark:hover:border-[#2F6BFF] aizome:bg-[#222F55] aizome:border-[#DCDFE0]/20 aizome:hover:border-[#DCDFE0]/55',
        iconBoxClass: 'bg-[#F4EAD5] text-[#1E3B2F] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#1C2747] aizome:text-[#DCDFE0]',
        titleClass: 'text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]',
        subClass: 'text-[#F4EAD5]/75 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75',
        clipClass: 'text-[#F4EAD5] dark:text-[#749AFF] aizome:text-[#DCDFE0]',
      },
      {
        title: 'برگ قطعی',
        sub: 'پیگیری پرداخت و تقسیط',
        icon: FileCheck2,
        rowClass:
          'bg-[#1E3B2F] border-[#2F5948] hover:border-[#F4EAD5]/60 dark:bg-[#0E1630] dark:border-[#2F6BFF]/45 dark:hover:border-[#2F6BFF] aizome:bg-[#222F55] aizome:border-[#DCDFE0]/20 aizome:hover:border-[#DCDFE0]/55',
        iconBoxClass: 'bg-[#F4EAD5] text-[#1E3B2F] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#1C2747] aizome:text-[#DCDFE0]',
        titleClass: 'text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]',
        subClass: 'text-[#F4EAD5]/75 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75',
        clipClass: 'text-[#F4EAD5] dark:text-[#749AFF] aizome:text-[#DCDFE0]',
      },
      {
        title: 'برگ استرداد',
        sub: 'ثبت مطالبات مالیاتی',
        icon: FileText,
        rowClass:
          'bg-[#1E3B2F] border-[#2F5948] hover:border-[#F4EAD5]/60 dark:bg-[#0E1630] dark:border-[#2F6BFF]/45 dark:hover:border-[#2F6BFF] aizome:bg-[#222F55] aizome:border-[#DCDFE0]/20 aizome:hover:border-[#DCDFE0]/55',
        iconBoxClass: 'bg-[#F4EAD5] text-[#1E3B2F] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#1C2747] aizome:text-[#DCDFE0]',
        titleClass: 'text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]',
        subClass: 'text-[#F4EAD5]/75 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75',
        clipClass: 'text-[#F4EAD5] dark:text-[#749AFF] aizome:text-[#DCDFE0]',
      },
      {
        title: 'برگ اجرایی و دعوت‌نامه',
        sub: 'ضمیمه تصویر و PDF',
        icon: FolderArchive,
        rowClass:
          'bg-[#F4EAD5] border-[#D7C7A8] dark:bg-[#2F6BFF] dark:border-[#2F6BFF] aizome:bg-[#DCDFE0] aizome:border-[#DCDFE0]',
        iconBoxClass: 'bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#090A10] dark:text-white aizome:bg-[#1C2747] aizome:text-[#DCDFE0]',
        titleClass: 'text-[#1E3B2F] dark:text-white aizome:text-[#1C2747]',
        subClass: 'text-[#284A3C] dark:text-[#F6F4EE]/90 aizome:text-[#1C2747]/80',
        clipClass: 'text-[#1E3B2F] dark:text-white aizome:text-[#1C2747]',
      },
    ];
    return (
      <div className="relative h-80 sm:h-[340px] w-full flex items-center justify-center">
        <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#152B22] dark:bg-[#090A10] aizome:bg-[#16203B] border border-[#2C5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-5 shadow-2xl space-y-3">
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
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${item.rowClass}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconBoxClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-bold truncate ${item.titleClass}`}>
                        {item.title}
                      </p>
                      <p className={`text-[10px] truncate ${item.subClass}`}>
                        {item.sub}
                      </p>
                    </div>
                  </div>
                  <Paperclip className={`w-4 h-4 shrink-0 ${item.clipClass}`} />
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Slide 4: Analytics & Official Reports Motion Graphic
  const bars = [
    {pct: 44, barClass: 'bg-[#1E3B2F]/45 dark:bg-[#2F6BFF]/45 aizome:bg-[#DCDFE0]/35'},
    {pct: 66, barClass: 'bg-[#1E3B2F]/70 dark:bg-[#2F6BFF]/70 aizome:bg-[#DCDFE0]/55'},
    {pct: 52, barClass: 'bg-[#1E3B2F]/55 dark:bg-[#2F6BFF]/55 aizome:bg-[#DCDFE0]/45'},
    {pct: 86, barClass: 'bg-[#1E3B2F]/85 dark:bg-[#2F6BFF]/85 aizome:bg-[#DCDFE0]/75'},
    {pct: 74, barClass: 'bg-[#1E3B2F]/75 dark:bg-[#2F6BFF]/75 aizome:bg-[#DCDFE0]/65'},
    {pct: 96, barClass: 'bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14]'},
  ];
  return (
    <div className="relative h-80 sm:h-[340px] w-full flex items-center justify-center">
      <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#152B22] dark:bg-[#090A10] aizome:bg-[#16203B] border border-[#2C5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-5 shadow-2xl space-y-3.5">
        <AnimatedLogoStageHeader subtitle="گزارش‌های تحلیلی و رسمی" />

        <div className="rounded-2xl bg-[#F4EAD5] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#D7C7A8] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-4">
          <div className="flex items-center justify-between pb-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
              <BarChart3 className="w-4 h-4 text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#DCDFE0]" />
              <span>تحلیل تعهدات سال مالی</span>
            </span>
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14]">
              <TrendingUp className="w-3.5 h-3.5 text-[#F4EAD5] dark:text-white aizome:text-[#12192E]" />
            </span>
          </div>

          <div className="mt-2 h-24 flex items-end justify-between gap-2 px-1">
            {bars.map((bar, i) => (
              <motion.div
                key={i}
                initial={{scaleY: 0.15, opacity: 0.4}}
                animate={{scaleY: 1, opacity: 1}}
                transition={{
                  duration: 0.55,
                  delay: i * 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{height: `${bar.pct}%`, transformOrigin: 'bottom'}}
                className={`flex-1 rounded-t-lg ${bar.barClass}`}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <motion.div
            initial={{opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.35, delay: 0.25}}
            className="rounded-xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#2F5948] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 px-3 py-2.5 flex items-center gap-2.5"
          >
            <span className="w-7 h-7 rounded-lg bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#1C2747] aizome:border aizome:border-[#DCDFE0]/30 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]" />
            </span>
            <span className="text-xs font-semibold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]">
              خروجی اکسل
            </span>
          </motion.div>
          <motion.div
            initial={{opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.35, delay: 0.32}}
            className="rounded-xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#2F5948] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 px-3 py-2.5 flex items-center gap-2.5"
          >
            <span className="w-7 h-7 rounded-lg bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#1C2747] aizome:border aizome:border-[#DCDFE0]/30 flex items-center justify-center shrink-0">
              <Printer className="w-3.5 h-3.5 text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]" />
            </span>
            <span className="text-xs font-semibold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]">
              گزارش چاپی
            </span>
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
          <div className="relative overflow-hidden rounded-3xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#2B5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-6 sm:p-10 lg:p-14 shadow-xl">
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
                    <p className="text-xs sm:text-sm font-semibold tracking-tight text-[#F4EAD5]/80 dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                      {active.kicker}
                    </p>

                    <h1
                      style={{textWrap: 'balance'}}
                      className="mt-3 text-2xl sm:text-4xl lg:text-[2.6rem] font-extrabold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] leading-[1.35]"
                    >
                      {active.title}
                    </h1>

                    <p className="mt-4 text-sm sm:text-base text-[#F4EAD5]/85 dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/85 leading-relaxed max-w-2xl">
                      {active.description}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenPortal}
                    className="inline-flex items-center gap-2.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] px-6 py-3 text-sm font-bold text-[#090A10] aizome:text-[#12192E] transition-colors whitespace-nowrap shrink-0 min-h-[48px]"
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
            <div className="relative z-10 mt-8 pt-6 border-t border-[#F4EAD5]/15 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/20 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setCurrentSlide(idx)}
                    aria-label={`اسلاید ${idx + 1}: ${slide.kicker}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === currentSlide
                        ? 'w-10 bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14]'
                        : 'w-3 bg-[#F4EAD5]/30 dark:bg-[#2F6BFF]/40 aizome:bg-[#DCDFE0]/30 hover:bg-[#F4EAD5]/60 dark:hover:bg-[#2F6BFF]/75 aizome:hover:bg-[#DCDFE0]/65'
                    }`}
                  />
                ))}
                <span className="mr-3 text-xs text-[#F4EAD5]/80 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75 font-mono-num">
                  {String(currentSlide + 1).padStart(2, '0')} /{' '}
                  {String(HERO_SLIDES.length).padStart(2, '0')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((v) => !v)}
                  className="w-10 h-10 rounded-xl bg-[#152B22] border border-[#2C5242] hover:border-[#FF3EA5] text-[#F4EAD5] dark:bg-[#090A10] dark:border-[#2F6BFF]/45 dark:hover:border-[#FF7A1A] dark:text-[#F6F4EE] aizome:bg-[#16203B] aizome:border-[#DCDFE0]/25 aizome:hover:border-[#FF5B14] aizome:text-[#DCDFE0] flex items-center justify-center transition-colors"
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
                  className="w-10 h-10 rounded-xl bg-[#152B22] border border-[#2C5242] hover:border-[#FF3EA5] text-[#F4EAD5] dark:bg-[#090A10] dark:border-[#2F6BFF]/45 dark:hover:border-[#FF7A1A] dark:text-[#F6F4EE] aizome:bg-[#16203B] aizome:border-[#DCDFE0]/25 aizome:hover:border-[#FF5B14] aizome:text-[#DCDFE0] flex items-center justify-center transition-colors"
                  aria-label="اسلاید قبلی"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="w-10 h-10 rounded-xl bg-[#152B22] border border-[#2C5242] hover:border-[#FF3EA5] text-[#F4EAD5] dark:bg-[#090A10] dark:border-[#2F6BFF]/45 dark:hover:border-[#FF7A1A] dark:text-[#F6F4EE] aizome:bg-[#16203B] aizome:border-[#DCDFE0]/25 aizome:hover:border-[#FF5B14] aizome:text-[#DCDFE0] flex items-center justify-center transition-colors"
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
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#1E3B2F]/20 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20">
            <div>
              <p className="text-xs font-bold text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                ساختار یکپارچه مدیریت تعهدات مالیاتی آگاهیم
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                امکانات کلیدی اپلیکیشن برای مودیان و حسابداران
              </h2>
            </div>
            <p className="text-sm text-[#284A3C] dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75 max-w-md">
              مشاهده وب‌سایت و آشنایی با قوانین بدون نیاز به ثبت‌نام آزاد است؛ پس از ورود به پرتال مشتریان می‌توانید بی‌نهایت کسب‌وکار تعریف کنید.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Wide feature 01 */}
            <div className="md:col-span-2 rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#284A3C] dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                    ۰۱. ساختار چندکسب‌وکاری نامحدود
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]" />
                  </div>
                </div>
                <h3 className="mt-4 text-xl font-bold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                  تفکیک کامل اشخاص حقیقی و حقوقی با داشبورد مجزا
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#284A3C] dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/80 max-w-2xl">
                  پس از ثبت‌نام سریع با شماره موبایل و کد پیامکی، می‌توانید به تعداد نامحدود شرکت (حقوقی) یا واحد صنفی (حقیقی) تعریف کنید. با انتخاب هر کسب‌وکار از لیست، وارد داشبورد مالیاتی کاملاً مستقل آن می‌شوید.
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

            {/* Narrow feature 02: Solid Structural Card (30% role) */}
            <div className="rounded-2xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0] border border-[#1E3B2F] dark:border-[#2F6BFF] aizome:border-[#DCDFE0] p-7 flex flex-col justify-between">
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
                <p className="mt-3 text-sm leading-relaxed text-[#F4EAD5]/85 dark:text-[#F6F4EE]/95 aizome:text-[#1C2747]/85">
                  جستجوی فوری سال مالی، انتخاب دقیق نوع مالیات (با فصل‌بندی ارزش افزوده و پایانه‌های فروشگاهی) و ۵ نوع اوراق همراه با تاریخ صدور، ابلاغ و آخرین مهلت اعتراض.
                </p>
              </div>
            </div>

            {/* Narrow feature 03 */}
            <div className="rounded-2xl bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#273661] border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#284A3C] dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                    ۰۳. هشدار پیامکی و تقویم شمسی
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center">
                    <BellRing className="w-5 h-5 text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]" />
                  </div>
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                  پایش آخرین مهلت اعتراض و اقدام
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#284A3C] dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/80">
                  نمایش خودکار پرونده‌های نزدیک به موعد اعتراض یا اقدام روی تقویم پیشرفته شمسی و ارسال یادآور پیامکی بر اساس بازه روزهای دلخواه شما.
                </p>
              </div>
            </div>

            {/* Wide feature 04 */}
            <div className="md:col-span-2 rounded-2xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F] dark:border-[#2F6BFF]/50 aizome:border-[#DCDFE0]/25 p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F4EAD5]/80 dark:text-[#749AFF] aizome:text-[#DCDFE0]/80">
                    ۰۴. گزارش‌های تحلیلی، اکسل و چاپ رسمی
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5 text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]" />
                  </div>
                </div>
                <h3 className="mt-4 text-xl font-bold text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0]">
                  گزارش‌گیری ترکیبی و خروجی استاندارد برای مدیریت و حسابرسی
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#F4EAD5]/85 dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/80 max-w-2xl">
                  در هر لحظه گزارش‌های دقیق به تفکیک سال مالی، نوع مالیات و نوع اوراق تهیه کنید، نمودار توزیع تعهدات را ببینید و خروجی اکسل یا گزارش آماده چاپ دریافت نمایید.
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
                  className="px-4 py-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-xs font-bold text-[#090A10] aizome:text-[#12192E] transition-colors"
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
