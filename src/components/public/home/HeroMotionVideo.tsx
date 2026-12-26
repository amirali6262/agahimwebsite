import React, {useEffect, useRef} from 'react';
import {useReducedMotion} from 'motion/react';

interface MotionVideoScene {
  image: string;
  alt: string;
  title: string;
  subtitle: string;
  /** Focal point inside the cropped screenshot (percentage 0..100). */
  focusX: number;
  focusY: number;
  maxZoom: number;
}

const SCENES: MotionVideoScene[] = [
  {
    image: '/assets/showcase/shot-cases.png',
    alt: 'ثبت برگ تشخیص و فهرست پرونده‌های مالیاتی در آگاهیم',
    title: 'ثبت برگ تشخیص، ساده و مرحله‌به‌مرحله',
    subtitle: 'ارقام مالیاتی را یک‌جا وارد کنید',
    focusX: 68,
    focusY: 42,
    maxZoom: 1.42,
  },
  {
    image: '/assets/showcase/shot-calendar.png',
    alt: 'تقویم شمسی و مهلت‌های اعتراض در آگاهیم',
    title: 'مهلت‌های اعتراض پیش چشم شماست',
    subtitle: 'وضعیت برگ را انتخاب کنید و قدم بعدی را ببینید',
    focusX: 64,
    focusY: 48,
    maxZoom: 1.38,
  },
  {
    image: '/assets/showcase/shot-reports.png',
    alt: 'محاسبه بدهی و گزارش‌های مالیاتی در آگاهیم',
    title: 'محاسبه بدهی مالیاتی',
    subtitle: 'اصل مالیات، کسورات و جمع بدهی در یک صفحه',
    focusX: 28,
    focusY: 44,
    maxZoom: 1.42,
  },
  {
    image: '/assets/showcase/shot-dashboard.png',
    alt: 'مسیر پرونده و نمای کلی داشبورد آگاهیم',
    title: 'مسیر پرونده در یک نگاه',
    subtitle: 'از برگ تشخیص تا برگ قطعی',
    focusX: 50,
    focusY: 44,
    maxZoom: 1.14,
  },
  {
    image: '/assets/showcase/shot-businesses.png',
    alt: 'مدیریت کسب‌وکارها و ارجاع پرونده به متخصص مالیاتی در آگاهیم',
    title: 'ارجاع پرونده به متخصص مالیاتی',
    subtitle: 'لایحه‌نویسی، حضور در هیأت یا واگذاری کامل',
    focusX: 50,
    focusY: 50,
    maxZoom: 1.24,
  },
];

const INTRO_SEC = 3.0;
const SCENE_SEC = 4.6;
const OUTRO_SEC = 4.0;
const TOTAL_SEC = INTRO_SEC + SCENE_SEC * SCENES.length + OUTRO_SEC;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/**
 * Pure React + requestAnimationFrame port of agahim_motion_87a8dcd2.py.
 * Plays the full 30-second intro -> 5 real-screenshot zoom scenes -> outro
 * sequence on an infinite seamless loop using GPU-composited transforms only.
 */
export const HeroMotionVideo: React.FC = () => {
  const reduced = useReducedMotion();

  const introRef = useRef<HTMLDivElement>(null);
  const introBrandRef = useRef<HTMLDivElement>(null);
  const introLineRef = useRef<HTMLDivElement>(null);
  const introTagRef = useRef<HTMLDivElement>(null);

  const outroRef = useRef<HTMLDivElement>(null);
  const outroLine1Ref = useRef<HTMLDivElement>(null);
  const outroLine2Ref = useRef<HTMLDivElement>(null);

  const progressRef = useRef<HTMLDivElement>(null);

  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sceneTitleRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sceneSubRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sceneCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sceneImgRefs = useRef<(HTMLImageElement | null)[]>([]);

  useEffect(() => {
    // Preload all showcase screenshots once for stutter-free transitions.
    SCENES.forEach((s) => {
      const img = new Image();
      img.src = s.image;
    });
  }, []);

  useEffect(() => {
    if (reduced) {
      // Static accessible frame showing the overview scene when reduced motion is requested.
      if (introRef.current) introRef.current.style.opacity = '0';
      if (outroRef.current) outroRef.current.style.opacity = '0';
      if (progressRef.current) progressRef.current.style.transform = 'scaleX(0)';
      SCENES.forEach((_, idx) => {
        const layer = sceneRefs.current[idx];
        const title = sceneTitleRefs.current[idx];
        const sub = sceneSubRefs.current[idx];
        const card = sceneCardRefs.current[idx];
        const img = sceneImgRefs.current[idx];
        if (!layer || !title || !sub || !card || !img) return;
        const show = idx === 3;
        layer.style.opacity = show ? '1' : '0';
        layer.style.visibility = show ? 'visible' : 'hidden';
        title.style.opacity = show ? '1' : '0';
        title.style.transform = 'translate3d(0,0,0)';
        sub.style.opacity = show ? '1' : '0';
        card.style.opacity = show ? '1' : '0';
        card.style.transform = 'translate3d(0,0,0)';
        img.style.transform = 'translate3d(0,0,0) scale(1)';
      });
      return;
    }

    let rafId = 0;
    const startMs = performance.now();

    const frame = (nowMs: number) => {
      const tGlobal = ((nowMs - startMs) / 1000) % TOTAL_SEC;
      const scenesEnd = INTRO_SEC + SCENE_SEC * SCENES.length;

      // 1. INTRO (0 -> 3.0s)
      if (introRef.current && introBrandRef.current && introLineRef.current && introTagRef.current) {
        if (tGlobal < INTRO_SEC) {
          const t = tGlobal;
          const fo = 1 - ease((t - (INTRO_SEC - 0.4)) / 0.4);
          const a = ease(t / 0.7);
          const b = ease((t - 0.6) / 0.7);
          const w = ease((t - 0.4) / 0.9) * fo;

          introRef.current.style.visibility = 'visible';
          introRef.current.style.opacity = '1';

          introBrandRef.current.style.opacity = String(a * fo);
          introBrandRef.current.style.transform = `translate3d(0, ${(1 - a) * 28}px, 0)`;

          introLineRef.current.style.transform = `scaleX(${w})`;
          introLineRef.current.style.opacity = String(w > 0.01 ? 1 : 0);

          introTagRef.current.style.opacity = String(b * fo);
          introTagRef.current.style.transform = `translate3d(0, ${(1 - b) * 18}px, 0)`;
        } else {
          introRef.current.style.opacity = '0';
          introRef.current.style.visibility = 'hidden';
        }
      }

      // 2. FIVE SHOWCASE SCENES (3.0 -> 26.0s)
      for (let k = 0; k < SCENES.length; k++) {
        const layer = sceneRefs.current[k];
        const title = sceneTitleRefs.current[k];
        const sub = sceneSubRefs.current[k];
        const card = sceneCardRefs.current[k];
        const img = sceneImgRefs.current[k];
        if (!layer || !title || !sub || !card || !img) continue;

        const st = INTRO_SEC + k * SCENE_SEC;
        const en = st + SCENE_SEC;

        if (tGlobal >= st && tGlobal < en) {
          const t = tGlobal - st;
          const inn = ease(t / 0.55);
          const outa = ease((t - (SCENE_SEC - 0.4)) / 0.4);
          const a = inn * (1 - outa);
          const subA = ease((t - 0.25) / 0.5) * (1 - outa);

          // Ken Burns zoom-in toward scene focal point then smoothly pull back
          const u =
            ease((t - 0.9) / 1.2) * (1 - ease((t - (SCENE_SEC - 1.3)) / 0.9));
          const scene = SCENES[k];
          const z = 1 + (scene.maxZoom - 1) * u;

          // Pan offset so the focal point moves toward center without ever exposing card edges.
          // With `translate3d(...) scale(z)`, each edge expands outward by (z - 1) * 50%.
          const maxShift = (z - 1) * 50;
          const shiftX = Math.max(
            -maxShift,
            Math.min(maxShift, (50 - scene.focusX) * (z - 1) * 1.15),
          );
          const shiftY = Math.max(
            -maxShift,
            Math.min(maxShift, (50 - scene.focusY) * (z - 1) * 1.15),
          );

          const dxPct = (1 - inn) * 18 - outa * 18;

          layer.style.visibility = 'visible';
          layer.style.opacity = '1';

          title.style.opacity = String(a);
          title.style.transform = `translate3d(0, ${(1 - inn) * 14}px, 0)`;

          sub.style.opacity = String(subA);

          card.style.opacity = String(a);
          card.style.transform = `translate3d(${dxPct}%, 0, 0)`;

          img.style.transform = `translate3d(${shiftX.toFixed(2)}%, ${shiftY.toFixed(2)}%, 0) scale(${z.toFixed(4)})`;
        } else {
          layer.style.opacity = '0';
          layer.style.visibility = 'hidden';
        }
      }

      // 3. OUTRO (26.0 -> 30.0s)
      if (outroRef.current && outroLine1Ref.current && outroLine2Ref.current) {
        if (tGlobal >= scenesEnd) {
          const t = tGlobal - scenesEnd;
          const fo = 1 - ease((t - (OUTRO_SEC - 0.4)) / 0.4);
          const a = ease(t / 0.7);
          const b = ease((t - 0.5) / 0.7);

          outroRef.current.style.visibility = 'visible';
          outroRef.current.style.opacity = '1';

          outroLine1Ref.current.style.opacity = String(a * fo);
          outroLine1Ref.current.style.transform = `translate3d(0, ${(1 - a) * 22}px, 0)`;

          outroLine2Ref.current.style.opacity = String(b * fo);
          outroLine2Ref.current.style.transform = `translate3d(0, ${(1 - b) * 22}px, 0)`;
        } else {
          outroRef.current.style.opacity = '0';
          outroRef.current.style.visibility = 'hidden';
        }
      }

      // 4. CONTINUOUS RTL PROGRESS BAR (during showcase scenes)
      if (progressRef.current) {
        if (tGlobal >= INTRO_SEC && tGlobal < scenesEnd) {
          const g = clamp01(tGlobal / TOTAL_SEC);
          progressRef.current.style.transform = `scaleX(${g.toFixed(4)})`;
          progressRef.current.style.opacity = '1';
        } else {
          progressRef.current.style.opacity = '0';
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [reduced]);

  return (
    <div
      id="demo"
      role="region"
      aria-label="موشن‌گرافی معرفی عملکرد سامانه آگاهیم"
      className="scroll-mt-24 relative w-full aspect-[16/9] rounded-2xl overflow-hidden border border-white/15 shadow-2xl select-none"
      style={{
        backgroundColor: '#091028',
        backgroundImage:
          'radial-gradient(circle at 86% 8%, rgba(10, 50, 130, 0.92), transparent 56%), radial-gradient(circle at 8% 92%, rgba(0, 55, 80, 0.9), transparent 52%)',
      }}
    >
      {/* INTRO LAYER (0 -> 3.0s) */}
      <div
        ref={introRef}
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center overflow-hidden"
      >
        <img
          src="/assets/showcase/shot-dashboard.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-bottom scale-110 blur-[5px] opacity-[0.16] pointer-events-none"
        />
        <div className="relative z-10 flex flex-col items-center">
          <div
            ref={introBrandRef}
            className="text-4xl sm:text-5xl lg:text-[3.5rem] font-black text-white tracking-tight leading-none"
          >
            آگاهیم
          </div>
          <div
            ref={introLineRef}
            aria-hidden="true"
            className="mt-3 sm:mt-4 h-[3px] w-40 sm:w-52 rounded-full bg-[#22D3EE] origin-center"
            style={{transform: 'scaleX(0)'}}
          />
          <div
            ref={introTagRef}
            className="mt-3 sm:mt-4 text-sm sm:text-lg font-medium text-[#AACDFF]"
          >
            سامانه مدیریت تعهدات مالیاتی
          </div>
        </div>
      </div>

      {/* 5 SHOWCASE SCENE LAYERS (3.0 -> 26.0s) */}
      {SCENES.map((scene, idx) => (
        <div
          key={scene.image}
          ref={(el) => {
            sceneRefs.current[idx] = el;
          }}
          style={{opacity: 0, visibility: 'hidden'}}
          className="absolute inset-0 flex flex-col items-center justify-between pt-[4.5%] pb-[4.5%] px-[5%] overflow-hidden"
        >
          {/* Scene Title & Subtitle */}
          <div className="text-center shrink-0 max-w-full">
            <div
              ref={(el) => {
                sceneTitleRefs.current[idx] = el;
              }}
              className="text-[14px] sm:text-[18px] lg:text-[20px] font-extrabold text-white leading-snug"
            >
              {scene.title}
            </div>
            <div
              ref={(el) => {
                sceneSubRefs.current[idx] = el;
              }}
              className="mt-0.5 text-[10px] sm:text-[12px] lg:text-[13px] font-normal text-[#A5C3F5] leading-snug"
            >
              {scene.subtitle}
            </div>
          </div>

          {/* Rounded Screenshot Card with Slide & Focal Zoom */}
          <div
            ref={(el) => {
              sceneCardRefs.current[idx] = el;
            }}
            className="relative w-full mt-[2.5%] flex-1 min-h-0 rounded-xl overflow-hidden bg-[#0F172A]"
            style={{
              boxShadow: '0 18px 42px rgba(0, 0, 0, 0.58)',
            }}
          >
            {/* Crop top header bar to hide old chrome and sample user name */}
            <div className="absolute inset-x-0 -top-[9%] h-[112%] overflow-hidden">
              <img
                ref={(el) => {
                  sceneImgRefs.current[idx] = el;
                }}
                src={scene.image}
                alt={scene.alt}
                draggable={false}
                className="w-full h-full object-cover object-top will-change-transform"
                style={{transformOrigin: 'center center'}}
              />
            </div>
          </div>
        </div>
      ))}

      {/* OUTRO LAYER (26.0 -> 30.0s) */}
      <div
        ref={outroRef}
        style={{opacity: 0, visibility: 'hidden'}}
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center overflow-hidden"
      >
        <img
          src="/assets/showcase/shot-dashboard.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-bottom scale-110 blur-[5px] opacity-[0.16] pointer-events-none"
        />
        <div className="relative z-10 flex flex-col items-center gap-2 sm:gap-3">
          <div
            ref={outroLine1Ref}
            className="text-xl sm:text-2xl lg:text-[1.75rem] font-extrabold text-white leading-snug"
          >
            تعهدات مالیاتی‌تان را مدیریت کنید
          </div>
          <div
            ref={outroLine2Ref}
            className="text-3xl sm:text-4xl lg:text-[2.75rem] font-black text-[#22D3EE] leading-none"
          >
            با آگاهیم
          </div>
        </div>
      </div>

      {/* Bottom RTL Cyan Progress Bar */}
      <div
        ref={progressRef}
        aria-hidden="true"
        className="absolute bottom-0 inset-x-0 h-[3px] bg-[#22D3EE] origin-right pointer-events-none"
        style={{transform: 'scaleX(0)', opacity: 0}}
      />
    </div>
  );
};
