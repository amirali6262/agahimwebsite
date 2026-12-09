import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'subtle',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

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
            ? 'inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 px-5 py-3 text-sm font-medium text-white hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 min-h-[44px]'
            : 'inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>نصب اپلیکیشن (PWA)</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="راهنمای نصب اپلیکیشن"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                نصب نسخه اپلیکیشن آگاهیم
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[40px] min-h-[40px] flex items-center justify-center"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {isIOS ? (
                <>
                  <p className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                    <Share className="w-4 h-4 text-teal-600" />
                    <span>نصب در آیفون و آیپد (Safari):</span>
                  </p>
                  <ol className="list-decimal list-inside space-y-2 text-slate-600 dark:text-slate-300">
                    <li>در نوار پایین مرورگر Safari روی دکمه Share (اشتراک‌گذاری) بزنید.</li>
                    <li>صفحه را به پایین بکشید و گزینه Add to Home Screen را انتخاب کنید.</li>
                    <li>در بالا روی Add بزنید تا آیکون اپلیکیشن به صفحه اصلی اضافه شود.</li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="font-medium text-slate-900 dark:text-white">
                    نصب مستقیم روی موبایل اندروید یا دسکتاپ:
                  </p>
                  <ol className="list-decimal list-inside space-y-2 text-slate-600 dark:text-slate-300">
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
              className="mt-6 w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-white py-2.5 text-sm font-medium transition-colors min-h-[44px]"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
};
