import React from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {ArrowRight, CalendarClock, Check, Edit3} from 'lucide-react';
import {TaxCase} from '../../../types/tax';
import {toPersianDigits} from '../../../utils/jalali';
import {CaseRowDraft} from './formDrafts';

interface TaxCaseFormHeaderProps {
  onClose: () => void;
  initialCase: TaxCase | null | undefined;
  businessName: string;
  isSeasonalTax: boolean;
  headerSingleDue: string;
  objectionDays: number;
  isEditing: boolean;
  setIsEditing: React.Dispatch<React.SetStateAction<boolean>>;
  pendingSavePayload: TaxCase[] | null;
  hasCompletedSaveRef: React.RefObject<boolean>;
  onSave: (taxCaseOrList: TaxCase | TaxCase[]) => void;
  saving: boolean;
  formStep: 'basic' | 'details';
  rows: CaseRowDraft[];
}

export const TaxCaseFormHeader: React.FC<TaxCaseFormHeaderProps> = ({
  onClose,
  initialCase,
  businessName,
  isSeasonalTax,
  headerSingleDue,
  objectionDays,
  isEditing,
  setIsEditing,
  pendingSavePayload,
  hasCompletedSaveRef,
  onSave,
  saving,
  formStep,
  rows,
}) => (
  <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)]">
    <div className="max-w-7xl mx-auto px-4 lg:px-6 h-14 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="بازگشت به داشبورد"
          className="w-9 h-9 inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] hover:bg-[var(--p-surface-low)] shrink-0 transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex items-center gap-2">
          <h1 className="text-sm sm:text-[15px] font-extrabold text-[var(--p-text)] truncate">
            {initialCase
              ? 'مشاهده و ویرایش پرونده مالیاتی'
              : 'ثبت پرونده مالیاتی جدید'}
          </h1>
          <span className="hidden sm:inline text-[var(--p-border)]" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-xs font-semibold text-[var(--p-text-muted)] truncate">
            {businessName}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!isSeasonalTax && headerSingleDue && (
          <div className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-warning-bg)]/70 border border-[var(--p-warning)]/40 px-2.5 py-1">
            <CalendarClock className="w-3.5 h-3.5 text-[var(--p-warning-text)] shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold text-[var(--p-warning-text)] font-mono-num tabular-nums">
              مهلت اعتراض: {toPersianDigits(headerSingleDue)} ({toPersianDigits(objectionDays)} روز)
            </span>
          </div>
        )}

        {initialCase && !isEditing ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3.5 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
            >
              بستن
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 h-9 text-xs sm:text-[13px] font-bold transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              <span>ویرایش پرونده</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={initialCase ? () => setIsEditing(false) : onClose}
              className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3.5 h-9 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
            >
              {initialCase ? 'حالت مشاهده' : 'انصراف'}
            </button>
            <div className="relative inline-flex items-center">
              <AnimatePresence>
                {pendingSavePayload && (
                  <motion.div
                    key="save-logo-flight"
                    aria-hidden="true"
                    initial={{opacity: 0, scale: 0.45, y: 12, x: 0}}
                    animate={{
                      opacity: [0, 1, 1, 0],
                      scale: [0.45, 0.95, 0.95, 0.6],
                      y: [12, 48, 54, 420],
                      x: [0, 0, 0, 180],
                    }}
                    transition={{
                      duration: 1.85,
                      times: [0, 0.14, 0.68, 1],
                      ease: 'easeInOut',
                    }}
                    onAnimationComplete={() => {
                      if (
                        !hasCompletedSaveRef.current &&
                        pendingSavePayload
                      ) {
                        hasCompletedSaveRef.current = true;
                        onSave(
                          pendingSavePayload.length === 1
                            ? pendingSavePayload[0]
                            : pendingSavePayload,
                        );
                      }
                    }}
                    className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[var(--p-sidebar-bg)] border border-[var(--p-sidebar-border)] px-4 py-2.5 shadow-2xl flex items-center gap-2.5"
                  >
                    <img
                      src="/logo.png"
                      alt="آگاهیم"
                      className="h-8 w-auto object-contain rounded"
                    />
                    <span className="text-xs font-bold text-[var(--p-sidebar-text)] whitespace-nowrap">
                      {pendingSavePayload.length > 1
                        ? `تعداد ${toPersianDigits(pendingSavePayload.length)} پرونده با موفقیت ثبت شد`
                        : 'پرونده با موفقیت ثبت شد'}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
              <button
                type="submit"
                form="full-screen-tax-case-form"
                disabled={saving || !!pendingSavePayload}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] disabled:opacity-60 px-4 h-9 text-xs sm:text-[13px] font-bold transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {saving || pendingSavePayload
                    ? 'در حال ذخیره...'
                    : initialCase
                      ? 'ذخیره تغییرات'
                      : formStep === 'basic'
                        ? 'ثبت'
                        : rows.length > 1
                          ? `ذخیره ${toPersianDigits(rows.length)} پرونده`
                          : 'ذخیره پرونده'}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  </header>
);
