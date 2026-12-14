import React, {useState} from 'react';
import {Check, Copy, MessageSquare, Trash2, X} from 'lucide-react';
import {SmsMessage} from '../../types/tax';
import {toPersianDigits} from '../../utils/jalali';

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
          className="fixed top-4 left-4 right-4 md:right-auto md:w-[400px] z-[60] rounded-2xl bg-[#1E3B2F] dark:bg-[#0E1630] text-[#F4EAD5] dark:text-white border border-[#2C5242] dark:border-[#2F6BFF]/50 shadow-2xl p-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F4EAD5] dark:bg-[#2F6BFF] flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4 text-[#1E3B2F] dark:text-white" />
              </div>
              <div>
                <p className="text-xs text-[#F4EAD5]/80 dark:text-[#90AEFF] font-medium">
                  پیامک شبیه‌سازی‌شده جدید
                </p>
                <p className="text-sm font-bold text-white">{activeToast.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissToast}
              className="p-1.5 rounded-lg text-[#F4EAD5]/70 hover:text-white hover:bg-white/10"
              aria-label="بستن پیامک"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#F4EAD5]/90 dark:text-[#F6F4EE]/90">
            {activeToast.body}
          </p>

          <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-white/10">
            <span className="text-[11px] text-[#F4EAD5]/70 dark:text-[#90AEFF] font-mono-num">
              گیرنده: {toPersianDigits(activeToast.phone)}
            </span>
            {activeToast.otpCode && (
              <button
                type="button"
                onClick={() => handleCopy(activeToast.id, activeToast.otpCode!)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] px-3 py-1.5 text-xs font-bold text-[#090A10] transition-colors"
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
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="صندوق پیامک‌های شبیه‌سازی‌شده"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  صندوق پیامک‌های سیستم
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  شبیه‌ساز کدهای تایید و هشدارهای سررسید مالیاتی
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[40px] min-h-[40px] flex items-center justify-center"
                aria-label="بستن صندوق پیامک"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-teal-700 dark:text-teal-400 hover:underline font-medium"
              >
                علامت‌گذاری همه به عنوان خوانده‌شده
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>پاک کردن تاریخچه</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="py-16 text-center text-slate-500 dark:text-slate-400">
                  <MessageSquare className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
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
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        : 'border-teal-300 dark:border-teal-700 bg-teal-50/40 dark:bg-teal-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {msg.title}
                      </span>
                      <span className="font-mono-num">
                        {new Date(msg.createdAt).toLocaleTimeString('fa-IR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {msg.body}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono-num">
                        شماره: {toPersianDigits(msg.phone)}
                      </span>
                      {msg.otpCode && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.otpCode!)}
                          className="text-teal-700 dark:text-teal-400 font-semibold hover:underline font-mono-num"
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
