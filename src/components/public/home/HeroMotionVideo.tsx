import React, {useEffect, useRef} from 'react';
import {useReducedMotion} from 'motion/react';

const HERO_VIDEO_SRC = '/assets/aistudio/agahim-hero-40s_b494d69f.mp4';

/**
 * Displays the uploaded 40-second Agahim hero motion graphic video with
 * silent infinite autoplay inside the hero showcase slot (#demo).
 */
export const HeroMotionVideo: React.FC = () => {
  const reduced = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || reduced) return;
    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser autoplay guard; will stay ready cleanly.
      });
    }
  }, [reduced]);

  return (
    <div
      id="demo"
      role="region"
      aria-label="موشن‌گرافی معرفی عملکرد سامانه آگاهیم"
      className="scroll-mt-24 relative w-full aspect-[16/9] rounded-2xl overflow-hidden border border-white/15 bg-[#091028] shadow-2xl"
    >
      <video
        ref={videoRef}
        src={HERO_VIDEO_SRC}
        autoPlay={!reduced}
        loop
        muted
        playsInline
        preload="auto"
        controls={Boolean(reduced)}
        disablePictureInPicture
        aria-label="ویدئوی موشن‌گرافی معرفی سامانه مدیریت تعهدات مالیاتی آگاهیم"
        className="w-full h-full object-cover block"
      />
    </div>
  );
};
