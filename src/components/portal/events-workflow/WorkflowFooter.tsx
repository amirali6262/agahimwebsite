import React from 'react';
import {AlertTriangle, ChevronRight, Trash2} from 'lucide-react';
import {CaseEventType, TaxCase, TaxCaseEvent} from '../../../types/tax';
import {
  CaseEventUpdateResult,
  DerivedTaxCaseState,
  EventDeletionImpact,
} from '../../../utils/caseLifecycle';
import {toPersianDigits} from '../../../utils/jalali';

interface WorkflowFooterProps {
  derived: DerivedTaxCaseState;
  tipActiveEvents: TaxCaseEvent[];
  goToCursor: (nextCursor: number) => void;
  onClose: () => void;
  confirmDeleteStep: boolean;
  editingEvent: TaxCaseEvent | null;
  editingDeleteImpact: EventDeletionImpact | null;
  onDeleteCaseEventWithHierarchy?: (
    taxCaseId: string,
    eventId: string,
    reason: string,
    options?: {cascadeDependent?: boolean; hardDelete?: boolean},
  ) => CaseEventUpdateResult;
  taxCase: TaxCase;
  setSubmitError: React.Dispatch<React.SetStateAction<string>>;
  setConfirmDeleteStep: React.Dispatch<React.SetStateAction<boolean>>;
  isSubmitting: boolean;
  selectedType: CaseEventType;
  isInsertBeforeMode: boolean;
  requiresPairedBoardReinvite: boolean;
  isEditingPastEvent: boolean;
}

export const WorkflowFooter: React.FC<WorkflowFooterProps> = ({
  derived,
  tipActiveEvents,
  goToCursor,
  onClose,
  confirmDeleteStep,
  editingEvent,
  editingDeleteImpact,
  onDeleteCaseEventWithHierarchy,
  taxCase,
  setSubmitError,
  setConfirmDeleteStep,
  isSubmitting,
  selectedType,
  isInsertBeforeMode,
  requiresPairedBoardReinvite,
  isEditingPastEvent,
}) => (
  <footer className="shrink-0 bg-[var(--p-surface-card)] border-t border-[var(--p-border)] px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
    {(derived.stageId === 'closed' || derived.stageId === 'awaiting_amended_assessment') && derived.allowedActions.length === 0 ? (
      <div className="w-full flex items-center justify-between gap-2">
        {tipActiveEvents.length > 0 ? (
          <button
            type="button"
            onClick={() => goToCursor(tipActiveEvents.length - 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-5 py-2 text-xs sm:text-sm font-bold transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
            <span>ویرایش مرحلهٔ قبلی</span>
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-6 py-2 text-xs sm:text-sm font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-low)]"
        >
          بستن
        </button>
      </div>
    ) : (
      <div className="w-full space-y-2.5">
        {confirmDeleteStep && editingEvent && editingDeleteImpact && onDeleteCaseEventWithHierarchy && (
          <div className="rounded-xl border border-[var(--p-error)]/35 bg-[var(--p-error-bg)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2 text-[var(--p-error-text)]">
              <AlertTriangle className="w-4 h-4 text-[var(--p-error)] shrink-0 mt-0.5" />
              <span>
                {editingDeleteImpact.dependentEventsCount > 0
                  ? `حذف این مرحله، ${toPersianDigits(editingDeleteImpact.dependentEventsCount)} مرحلهٔ بعدی را نیز حذف می‌کند (${editingDeleteImpact.dependentEventTitles.join(' ← ')}). ادامه می‌دهید؟`
                  : editingDeleteImpact.isLastActive
                    ? 'آیا مطمئن هستید که آخرین مرحله حذف شود؟ با حذف آن، وضعیت پرونده به مرحلهٔ قبلی بازمی‌گردد.'
                    : 'آیا مطمئن هستید که این مرحله حذف شود؟'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const res = onDeleteCaseEventWithHierarchy(
                    taxCase.id,
                    editingEvent.id,
                    'حذف مرحله از فرم پیگیری',
                    {
                      cascadeDependent:
                        editingDeleteImpact.dependentEventsCount > 0,
                      hardDelete: true,
                    },
                  );
                  if (!res.ok) {
                    setSubmitError(res.error || 'خطا در حذف مرحله.');
                    setConfirmDeleteStep(false);
                    return;
                  }
                  setConfirmDeleteStep(false);
                  onClose();
                }}
                className="rounded-lg bg-[var(--p-error)] hover:opacity-90 text-white px-3 py-1.5 text-xs font-bold"
              >
                {editingDeleteImpact.dependentEventsCount > 0
                  ? `حذف با ${toPersianDigits(editingDeleteImpact.dependentEventsCount)} مرحلهٔ بعدی`
                  : 'بله، حذف شود'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteStep(false)}
                className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)]"
              >
                انصراف
              </button>
            </div>
          </div>
        )}

        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={isSubmitting || !selectedType}
              className="rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-7 py-2 text-xs sm:text-sm font-extrabold transition-colors shadow-sm disabled:opacity-60 min-h-[40px]"
            >
              {isSubmitting
                ? 'در حال ذخیره...'
                : isInsertBeforeMode
                  ? requiresPairedBoardReinvite
                    ? 'ثبت قرار کارشناسی و جلسه استماع در سوابق'
                    : 'درج این مرحله در سوابق'
                  : isEditingPastEvent
                    ? 'ذخیرهٔ تغییرات مرحله'
                    : 'ثبت'}
            </button>
            {isEditingPastEvent &&
              editingEvent &&
              onDeleteCaseEventWithHierarchy && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteStep((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-error)]/35 bg-[var(--p-error-bg)] px-4 py-2 text-xs sm:text-sm font-bold text-[var(--p-error-text)] hover:opacity-90 transition-colors min-h-[40px]"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>حذف این مرحله</span>
                </button>
              )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-5 py-2 text-xs sm:text-sm font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors min-h-[40px]"
            >
              {isEditingPastEvent ? 'بستن' : 'انصراف'}
            </button>
          </div>
          {isInsertBeforeMode && (
            <span className="text-[11px] font-semibold text-[var(--p-tertiary-text)]">
              مرحلهٔ جدید دقیقاً پیش از مرحلهٔ انتخاب‌شده در خط زمانی ثبت می‌شود.
            </span>
          )}
          {isEditingPastEvent && (
            <span className="text-[11px] font-semibold text-[var(--p-warning-text)]">
              در حال ویرایش رویداد ثبت‌شده — پس از ذخیره می‌توانید با «مرحلهٔ قبلی / بعدی» مراحل دیگر را نیز ببینید.
            </span>
          )}
        </div>
      </div>
    )}
  </footer>
);
