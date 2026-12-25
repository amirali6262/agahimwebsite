import React from 'react';
import {Eye} from 'lucide-react';
import {EVENT_ACTION_CATALOG} from '../../../config/stageFlowConfig';
import {AttachmentMeta, TaxCaseEvent} from '../../../types/tax';
import {DerivedTaxCaseState} from '../../../utils/caseLifecycle';
import {toPersianDigits} from '../../../utils/jalali';

interface WorkflowDrawersProps {
  voidPanelOpen: boolean;
  lastActiveEvent: TaxCaseEvent | null;
  voidReason: string;
  setVoidReason: React.Dispatch<React.SetStateAction<string>>;
  setVoidError: React.Dispatch<React.SetStateAction<string>>;
  handleConfirmVoid: () => void;
  setVoidPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  voidError: string;
  historyOpen: boolean;
  tipDerived: DerivedTaxCaseState;
  setHistoryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  tipActiveEvents: TaxCaseEvent[];
  goToCursor: (nextCursor: number) => void;
  clampedCursor: number;
  onPreviewAttachment: ((attachment: AttachmentMeta) => void) | undefined;
}

export const WorkflowDrawers: React.FC<WorkflowDrawersProps> = ({
  voidPanelOpen,
  lastActiveEvent,
  voidReason,
  setVoidReason,
  setVoidError,
  handleConfirmVoid,
  setVoidPanelOpen,
  voidError,
  historyOpen,
  tipDerived,
  setHistoryOpen,
  tipActiveEvents,
  goToCursor,
  clampedCursor,
  onPreviewAttachment,
}) => (
  <div className="shrink-0 space-y-2">
    {voidPanelOpen && lastActiveEvent && (
      <div className="rounded-2xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-bold text-[var(--p-warning-text)]">
          برگشت آخرین اقدام:{' '}
          {EVENT_ACTION_CATALOG[lastActiveEvent.type]?.title} (بدون
          حذف فیزیکی)
        </p>
        <div className="flex flex-1 min-w-[260px] items-center gap-2">
          <input
            type="text"
            value={voidReason}
            onChange={(e) => {
              setVoidReason(e.target.value);
              setVoidError('');
            }}
            placeholder="دلیل برگشت آخرین اقدام..."
            className="flex-1 rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-surface-card)] px-3 py-1.5 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-warning)]/40"
          />
          <button
            type="button"
            onClick={handleConfirmVoid}
            className="rounded-xl bg-[var(--p-warning)] hover:opacity-90 text-white px-3 py-1.5 text-xs font-bold shrink-0"
          >
            تأیید برگشت
          </button>
          <button
            type="button"
            onClick={() => setVoidPanelOpen(false)}
            className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] px-3 py-1.5 text-xs shrink-0 hover:bg-[var(--p-surface-low)]"
          >
            انصراف
          </button>
        </div>
        {voidError && (
          <p className="w-full text-xs font-bold text-[var(--p-error-text)]">
            {voidError}
          </p>
        )}
      </div>
    )}

    {historyOpen && tipDerived.allEventsNewestFirst.length > 0 && (
      <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-4 py-2.5 max-h-32 overflow-y-auto space-y-1">
        <div className="flex items-center justify-between text-[11px] font-bold text-[var(--p-text-muted)] pb-1">
          <span>سوابق رویدادهای پرونده (برای ویرایش روی مرحله کلیک کنید)</span>
          <button
            type="button"
            onClick={() => setHistoryOpen(false)}
            className="text-[var(--p-text-muted)] hover:text-[var(--p-text)]"
          >
            بستن
          </button>
        </div>
        {tipDerived.allEventsNewestFirst.map((evt, idx) => {
          const activeIdx = tipActiveEvents.findIndex(
            (a) => a.id === evt.id,
          );
          return (
            <div
              key={evt.id}
              className={`flex flex-wrap items-center justify-between gap-2 text-[11px] pb-1 last:pb-0 border-b last:border-b-0 border-[var(--p-border)]/60 ${
                evt.voided ? 'opacity-60 line-through' : ''
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-[var(--p-primary-text)] tabular-nums">
                  {toPersianDigits(
                    tipDerived.allEventsNewestFirst.length - idx,
                  )}
                  .
                </span>
                <span className="font-bold text-[var(--p-text)]">
                  {EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type}
                </span>
                <span className="font-mono-num text-[var(--p-text-muted)]">
                  · {toPersianDigits(evt.eventDate)}
                </span>
                {evt.voided && (
                  <span className="text-[10px] font-bold text-[var(--p-warning-text)] no-underline">
                    (برگشت‌خورده: {evt.voidReason})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                {activeIdx !== -1 && (
                  <button
                    type="button"
                    onClick={() => {
                      goToCursor(activeIdx);
                      setHistoryOpen(false);
                    }}
                    className="text-[10px] font-bold text-[var(--p-primary-text)] hover:underline"
                  >
                    {activeIdx === clampedCursor
                      ? 'در حال ویرایش'
                      : 'ویرایش این مرحله'}
                  </button>
                )}
                {evt.attachment && onPreviewAttachment && (
                  <button
                    type="button"
                    onClick={() => onPreviewAttachment(evt.attachment!)}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--p-tertiary-text)] hover:underline"
                  >
                    <Eye className="w-3 h-3" />
                    <span>مشاهده سند</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);
