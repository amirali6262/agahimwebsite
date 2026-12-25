import React from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {TaxCaseEvent} from '../../../types/tax';
import {
  DerivedTaxCaseState,
  getCaseEventDisplayTitle,
} from '../../../utils/caseLifecycle';
import {toPersianDigits} from '../../../utils/jalali';

interface StepNavigationBarProps {
  goToCursor: (nextCursor: number) => void;
  isInsertBeforeMode: boolean;
  clampedCursor: number;
  targetAfterEvent: TaxCaseEvent | null;
  tipActiveEvents: TaxCaseEvent[];
  isEditingPastEvent: boolean;
  editingEvent: TaxCaseEvent | null;
  derived: DerivedTaxCaseState;
}

export const StepNavigationBar: React.FC<StepNavigationBarProps> = ({
  goToCursor,
  isInsertBeforeMode,
  clampedCursor,
  targetAfterEvent,
  tipActiveEvents,
  isEditingPastEvent,
  editingEvent,
  derived,
}) => (
  <div className="shrink-0 bg-[var(--p-surface-low)] border-b border-[var(--p-border)] px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
    <button
      type="button"
      onClick={() =>
        goToCursor(
          isInsertBeforeMode ? Math.max(0, clampedCursor - 1) : clampedCursor - 1,
        )
      }
      disabled={clampedCursor <= 0}
      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
    >
      <ChevronRight className="w-4 h-4 shrink-0" />
      <span>مرحلهٔ قبلی</span>
    </button>

    <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
      {isInsertBeforeMode && targetAfterEvent ? (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-tertiary-bg)] border border-[var(--p-tertiary)]/35 px-3 py-1 font-bold text-[var(--p-tertiary-text)]">
            <span>
              درج مرحلهٔ فراموش‌شده پیش از «
              {getCaseEventDisplayTitle(
                targetAfterEvent,
                tipActiveEvents.slice(0, clampedCursor),
              )}
              » ({toPersianDigits(targetAfterEvent.eventDate)})
            </span>
          </span>
          <button
            type="button"
            onClick={() => goToCursor(clampedCursor)}
            className="text-[11px] font-bold text-[var(--p-primary-text)] underline underline-offset-4 hover:opacity-80"
          >
            انصراف از درج و ویرایش همین مرحله
          </button>
        </>
      ) : isEditingPastEvent && editingEvent ? (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-warning-bg)] border border-[var(--p-warning)]/35 px-3 py-1 font-bold text-[var(--p-warning-text)]">
            <span>
              ویرایش:{' '}
              {getCaseEventDisplayTitle(
                editingEvent,
                tipActiveEvents.slice(0, clampedCursor),
              )}
            </span>
          </span>
          {tipActiveEvents.length - clampedCursor > 1 && (
            <button
              type="button"
              onClick={() => goToCursor(tipActiveEvents.length)}
              className="text-[11px] font-bold text-[var(--p-primary-text)] underline underline-offset-4 hover:opacity-80"
            >
              رفتن به مرحلهٔ فعلی
            </button>
          )}
        </>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3 py-1 font-bold text-[var(--p-text)]">
          {tipActiveEvents.length === 0
            ? `ثبت رویداد · ${derived.statusLabel}`
            : (derived.stageId === 'closed' ||
                  derived.stageId === 'awaiting_amended_assessment') &&
                derived.allowedActions.length === 0
              ? derived.stageId === 'awaiting_amended_assessment'
                ? 'در انتظار صدور برگ تشخیص یا مطالبه اصلاحی'
                : 'وضعیت نهایی پرونده (مختومه)'
              : `ثبت رویداد جدید · ${derived.statusLabel}`}
        </span>
      )}
    </div>

    <button
      type="button"
      onClick={() =>
        goToCursor(isInsertBeforeMode ? clampedCursor : clampedCursor + 1)
      }
      disabled={!isInsertBeforeMode && clampedCursor >= tipActiveEvents.length}
      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
    >
      <span>
        {isInsertBeforeMode
          ? 'مشاهده و ویرایش همین مرحله'
          : clampedCursor === tipActiveEvents.length - 1
            ? 'مرحلهٔ فعلی (ثبت جدید)'
            : 'مرحلهٔ بعدی'}
      </span>
      <ChevronLeft className="w-4 h-4 shrink-0" />
    </button>
  </div>
);
