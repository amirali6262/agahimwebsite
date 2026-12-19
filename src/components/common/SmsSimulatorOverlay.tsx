import React, {useState} from 'react';
import {Check, Copy, MessageSquare, Trash2, X} from 'lucide-react';
import {SmsMessage} from '../../types/tax';
import {toPersianDigits} from '../../utils/jalali';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';

interface SmsSimulatorDrawerProps {
  messages: SmsMessage[];
  activeToast: SmsMessage | null;
  onDismissToast: () => void;
  isOpen: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onUseOtp?: (code: string) => void;
}

export const SmsSimulatorOverlay: React.FC<SmsSimulatorDrawerProps> = ({
  messages,
  activeToast,
  onDismissToast,
  isOpen,
  onClose,
  onMarkAllRead,
  onClearAll,
  onUseOtp,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const drawerRef = useModalAccessibility<HTMLDivElement>(isOpen, onClose);

  const handleCopy = (id: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
    if (onUseOtp) {
      onUseOtp(code);
    }
  };

  return (
    <>
      {/* Live Simulated SMS Banner Toast */}
      {activeToast && (
        <div
          className="fixed top-4 left-4 right-4 md:right-auto md:w-[400px] z-[60] rounded-2xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#222F55] text-[#F4EAD5] dark:text-white aizome:text-[#DCDFE0] border border-[#2C5242] dark:border-[#2F6BFF]/50 aizome:border-[#DCDFE0]/30 shadow-2xl p-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F4EAD5] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14] flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4 text-[#1E3B2F] dark:text-white aizome:text-[#12192E]" />
              </div>
              <div>
                <p className="text-xs text-[#F4EAD5]/80 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75 font-medium">
                  پیامک شبیه‌سازی‌شده جدید
                </p>
                <p className="text-sm font-bold text-white aizome:text-[#DCDFE0]">{activeToast.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissToast}
              className="p-1.5 rounded-lg text-[#F4EAD5]/70 aizome:text-[#DCDFE0]/70 hover:text-white hover:bg-white/10"
              aria-label="بستن پیامک"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#F4EAD5]/90 dark:text-[#F6F4EE]/90 aizome:text-[#DCDFE0]/90">
            {activeToast.body}
          </p>

          <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-white/10 aizome:border-[#DCDFE0]/15">
            <span className="text-[11px] text-[#F4EAD5]/70 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/70 font-mono-num">
              گیرنده: {toPersianDigits(activeToast.phone)}
            </span>
            {activeToast.otpCode && (
              <button
                type="button"
                onClick={() => handleCopy(activeToast.id, activeToast.otpCode!)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] px-3 py-1.5 text-xs font-bold text-[#090A10] aizome:text-[#12192E] transition-colors"
              >
                {copiedId === activeToast.id ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>اعمال شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span className="font-mono-num">
                      کد: {toPersianDigits(activeToast.otpCode)} (درج خودکار)
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Full Simulated SMS Inbox Modal/Drawer */}
      {isOpen && (
        <div
          ref={drawerRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 aizome:bg-[#12192E]/70 backdrop-blur-sm focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="صندوق پیامک‌های شبیه‌سازی‌شده"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 aizome:bg-[#1C2747] h-full flex flex-col border-r border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                  صندوق پیامک‌های سیستم
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5">
                  شبیه‌ساز کدهای تایید و هشدارهای سررسید مالیاتی
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-500 aizome:text-[#DCDFE0]/75 hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#222F55] min-w-[40px] min-h-[40px] flex items-center justify-center"
                aria-label="بستن صندوق پیامک"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/50 aizome:bg-[#16203B] border-b border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] hover:underline font-medium"
              >
                علامت‌گذاری همه به عنوان خوانده‌شده
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 aizome:text-rose-300 hover:underline font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>پاک کردن تاریخچه</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="py-16 text-center text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                  <MessageSquare className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30 mb-3" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]">
                    هنوز پیامکی در صندوق ثبت نشده است
                  </p>
                  <p className="text-xs mt-1">
                    کدهای تایید ورود و هشدارهای سررسید پرونده‌ها اینجا نمایش داده می‌شوند.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      msg.read
                        ? 'border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 bg-white dark:bg-slate-900 aizome:bg-[#222F55]'
                        : 'border-teal-300 dark:border-teal-700 aizome:border-[#FF5B14]/65 bg-teal-50/40 dark:bg-teal-950/20 aizome:bg-[#273661]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 aizome:text-[#DCDFE0]">
                        {msg.title}
                      </span>
                      <span className="font-mono-num">
                        {new Date(msg.createdAt).toLocaleTimeString('fa-IR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85">
                      {msg.body}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                      <span className="font-mono-num">
                        شماره: {toPersianDigits(msg.phone)}
                      </span>
                      {msg.otpCode && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.otpCode!)}
                          className="text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] font-semibold hover:underline font-mono-num"
                        >
                          کد تایید: {toPersianDigits(msg.otpCode)}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
