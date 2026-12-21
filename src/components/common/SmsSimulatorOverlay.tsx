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
          className="fixed top-4 left-4 right-4 md:right-auto md:w-[400px] z-[60] rounded-2xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] border border-[var(--p-sidebar-border)] shadow-2xl p-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-[var(--p-sidebar-muted)] font-medium">
                  پیامک شبیه‌سازی‌شده جدید
                </p>
                <p className="text-sm font-bold text-[var(--p-sidebar-text)]">{activeToast.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissToast}
              className="p-1.5 rounded-lg text-[var(--p-sidebar-muted)] hover:text-[var(--p-sidebar-text)] hover:bg-white/10 transition-colors"
              aria-label="بستن پیامک"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[var(--p-sidebar-text)]/90">
            {activeToast.body}
          </p>

          <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--p-sidebar-border)]">
            <span className="text-[11px] text-[var(--p-sidebar-muted)] font-mono-num">
              گیرنده: {toPersianDigits(activeToast.phone)}
            </span>
            {activeToast.otpCode && (
              <button
                type="button"
                onClick={() => handleCopy(activeToast.id, activeToast.otpCode!)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] px-3 py-1.5 text-xs font-bold text-[var(--p-on-primary)] transition-colors"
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
          className="fixed inset-0 z-50 flex justify-end bg-[var(--p-sidebar-bg)]/65 backdrop-blur-sm focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="صندوق پیامک‌های شبیه‌سازی‌شده"
        >
          <div className="w-full max-w-md bg-[var(--p-surface-card)] text-[var(--p-text)] h-full flex flex-col border-r border-[var(--p-border)] shadow-2xl">
            <div className="px-5 py-4 border-b border-[var(--p-border)] bg-[var(--p-surface-low)] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--p-text)]">
                  صندوق پیامک‌های سیستم
                </h3>
                <p className="text-xs text-[var(--p-text-muted)] mt-0.5">
                  شبیه‌ساز کدهای تایید و هشدارهای سررسید مالیاتی
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-[var(--p-text-muted)] hover:bg-[var(--p-surface-container)] hover:text-[var(--p-text)] min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors"
                aria-label="بستن صندوق پیامک"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-2.5 bg-[var(--p-surface-low)]/75 border-b border-[var(--p-border)] flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-[var(--p-primary-text)] hover:underline font-medium"
              >
                علامت‌گذاری همه به عنوان خوانده‌شده
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="inline-flex items-center gap-1 text-[var(--p-error-text)] hover:underline font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>پاک کردن تاریخچه</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="py-16 text-center text-[var(--p-text-muted)]">
                  <MessageSquare className="w-10 h-10 mx-auto opacity-30 mb-3" />
                  <p className="text-sm font-medium text-[var(--p-text)]">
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
                        ? 'border-[var(--p-border)] bg-[var(--p-surface-card)]'
                        : 'border-[var(--p-primary)]/45 bg-[var(--p-surface-low)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--p-text-muted)]">
                      <span className="font-semibold text-[var(--p-text)]">
                        {msg.title}
                      </span>
                      <span className="font-mono-num">
                        {new Date(msg.createdAt).toLocaleTimeString('fa-IR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--p-text)]/85">
                      {msg.body}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-[var(--p-text-muted)]">
                      <span className="font-mono-num">
                        شماره: {toPersianDigits(msg.phone)}
                      </span>
                      {msg.otpCode && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.otpCode!)}
                          className="text-[var(--p-primary-text)] font-semibold hover:underline font-mono-num"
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
