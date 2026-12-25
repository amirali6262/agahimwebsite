import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../../hooks/usePWAInstall';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'subtle',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const guideDialogRef = useModalAccessibility<HTMLDivElement>(
    showGuide,
    () => setShowGuide(false),
  );

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'primary'
            ? 'inline-flex items-center gap-2 rounded-xl bg-[var(--p-sidebar-surface)] border border-[var(--p-sidebar-border)] px-4 py-2.5 text-[13px] font-bold text-[var(--p-sidebar-text)] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 min-h-[44px]'
            : 'inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-[12px] font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors whitespace-nowrap shrink-0 min-h-[36px]'
        }
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>نصب اپلیکیشن (PWA)</span>
      </button>

      {showGuide && (
        <div
          ref={guideDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="راهنمای نصب اپلیکیشن"
        >
          <div className="w-full max-w-md rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--p-border)]">
              <h3 className="text-[16px] font-bold text-[var(--p-text)]">
                نصب نسخه اپلیکیشن آگاهیم
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-xl text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)] min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors"
                aria-label="بستن"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-[var(--p-text-muted)]">
              {isIOS ? (
                <>
                  <p className="flex items-center gap-2 font-bold text-[var(--p-text)]">
                    <Share className="w-4 h-4 text-[var(--p-primary-text)]" aria-hidden="true" />
                    <span>نصب در آیفون و آیپد (Safari):</span>
                  </p>
                  <ol className="list-decimal list-inside space-y-2">
                    <li>در نوار پایین مرورگر Safari روی دکمه Share (اشتراک‌گذاری) بزنید.</li>
                    <li>صفحه را به پایین بکشید و گزینه Add to Home Screen را انتخاب کنید.</li>
                    <li>در بالا روی Add بزنید تا آیکون اپلیکیشن به صفحه اصلی اضافه شود.</li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="font-bold text-[var(--p-text)]">
                    نصب مستقیم روی موبایل اندروید یا دسکتاپ:
                  </p>
                  <ol className="list-decimal list-inside space-y-2">
                    <li>در مرورگر Chrome یا Edge، از نوار آدرس یا منوی سه نقطه مرورگر وارد شوید.</li>
                    <li>گزینه «نصب برنامه» (Install App) یا «افزودن به صفحه اصلی» را انتخاب کنید.</li>
                    <li>پس از نصب، سامانه به صورت تمام‌صفحه و مستقل بدون نوار مرورگر اجرا می‌شود.</li>
                  </ol>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] py-2.5 text-[13px] font-bold transition-colors min-h-[44px]"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
};
