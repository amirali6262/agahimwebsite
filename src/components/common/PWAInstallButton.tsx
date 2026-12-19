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
            ? 'inline-flex items-center gap-2 rounded-xl bg-[#152B22] border border-[#F4EAD5]/35 px-5 py-3 text-sm font-medium text-[#F4EAD5] hover:bg-[#25493A] hover:border-[#FF3EA5] dark:bg-[#090A10] dark:border-[#2F6BFF]/50 dark:text-[#F6F4EE] dark:hover:border-[#FF7A1A] aizome:bg-[#16203B] aizome:border-[#DCDFE0]/30 aizome:text-[#DCDFE0] aizome:hover:bg-[#273661] aizome:hover:border-[#FF5B14] transition-colors whitespace-nowrap shrink-0 min-h-[44px]'
            : 'inline-flex items-center gap-2 rounded-lg border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] px-3.5 py-2 text-xs font-medium text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] hover:bg-[#EDE0C6] dark:hover:bg-[#2F6BFF]/20 aizome:hover:bg-[#2C3C69] transition-colors whitespace-nowrap shrink-0 min-h-[40px]'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>نصب اپلیکیشن (PWA)</span>
      </button>

      {showGuide && (
        <div
          ref={guideDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E3B2F]/70 dark:bg-[#090A10]/80 aizome:bg-[#12192E]/80 backdrop-blur-sm p-4 focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="راهنمای نصب اپلیکیشن"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20">
              <h3 className="text-base font-bold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                نصب نسخه اپلیکیشن آگاهیم
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg text-[#284A3C] dark:text-[#90AEFF] aizome:text-[#DCDFE0]/80 hover:bg-[#EDE0C6] dark:hover:bg-[#2F6BFF]/20 aizome:hover:bg-[#2C3C69] min-w-[40px] min-h-[40px] flex items-center justify-center"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#284A3C] dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/85">
              {isIOS ? (
                <>
                  <p className="flex items-center gap-2 font-medium text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                    <Share className="w-4 h-4 text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#FF7A40]" />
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
                  <p className="font-medium text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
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
              className="mt-6 w-full rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#090A10] aizome:text-[#12192E] py-2.5 text-sm font-bold transition-colors min-h-[44px]"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
};
