import React from 'react';
import {BOARD_LEVEL_LABELS} from '../../../config/stageFlowConfig';
import {
  CaseEventValidationResult,
  DerivedTaxCaseState,
} from '../../../utils/caseLifecycle';
import {JalaliDatePicker} from '../../common/JalaliDatePicker';

interface BoardReinviteSectionProps {
  derived: DerivedTaxCaseState;
  reinviteNotificationDate: string;
  setReinviteNotificationDate: React.Dispatch<React.SetStateAction<string>>;
  showErrors: boolean;
  reinviteValidation: CaseEventValidationResult | null;
  reinviteHearingDate: string;
  setReinviteHearingDate: React.Dispatch<React.SetStateAction<string>>;
  reinviteHearingTime: string;
  setReinviteHearingTime: React.Dispatch<React.SetStateAction<string>>;
  reinviteHearingLocation: string;
  setReinviteHearingLocation: React.Dispatch<React.SetStateAction<string>>;
  reinviteDocumentNumber: string;
  setReinviteDocumentNumber: React.Dispatch<React.SetStateAction<string>>;
}

export const BoardReinviteSection: React.FC<BoardReinviteSectionProps> = ({
  derived,
  reinviteNotificationDate,
  setReinviteNotificationDate,
  showErrors,
  reinviteValidation,
  reinviteHearingDate,
  setReinviteHearingDate,
  reinviteHearingTime,
  setReinviteHearingTime,
  reinviteHearingLocation,
  setReinviteHearingLocation,
  reinviteDocumentNumber,
  setReinviteDocumentNumber,
}) => (
  <div className="rounded-2xl border border-[var(--p-tertiary)]/35 bg-[var(--p-tertiary-bg)] p-3.5 space-y-2.5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs font-extrabold text-[var(--p-tertiary-text)]">
        جلسه استماع {BOARD_LEVEL_LABELS[derived.boardLevel ?? 'primary']} پس از اجرای قرار کارشناسی (برای حفظ اعتبار رأی بعدی)
      </p>
      <span className="text-[11px] text-[var(--p-tertiary-text)]/85">
        با ثبت هم‌زمان، رأی هیأت و مراحل بعدی دست‌نخورده باقی می‌مانند
      </span>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
      <div>
        <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
          تاریخ ابلاغ جلسه استماع *
        </label>
        <JalaliDatePicker
          compact
          value={reinviteNotificationDate}
          onChange={setReinviteNotificationDate}
          ariaLabel="تاریخ ابلاغ جلسه استماع"
        />
        {showErrors &&
          reinviteValidation?.fieldErrors.notificationDate && (
            <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
              {reinviteValidation.fieldErrors.notificationDate}
            </p>
          )}
      </div>
      <div>
        <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
          تاریخ جلسه استماع *
        </label>
        <JalaliDatePicker
          compact
          value={reinviteHearingDate}
          onChange={setReinviteHearingDate}
          ariaLabel="تاریخ جلسه استماع"
        />
        {showErrors &&
          reinviteValidation?.fieldErrors.hearingDate && (
            <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
              {reinviteValidation.fieldErrors.hearingDate}
            </p>
          )}
      </div>
      <div>
        <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
          ساعت جلسه استماع *
        </label>
        <input
          type="text"
          dir="ltr"
          value={reinviteHearingTime}
          onChange={(e) => setReinviteHearingTime(e.target.value)}
          placeholder="10:30"
          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
        />
        {showErrors &&
          reinviteValidation?.fieldErrors.hearingTime && (
            <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
              {reinviteValidation.fieldErrors.hearingTime}
            </p>
          )}
      </div>
      <div>
        <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
          مکان جلسه استماع *
        </label>
        <input
          type="text"
          value={reinviteHearingLocation}
          onChange={(e) => setReinviteHearingLocation(e.target.value)}
          placeholder="شعبه رسیدگی هیأت"
          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
        />
        {showErrors &&
          reinviteValidation?.fieldErrors.hearingLocation && (
            <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
              {reinviteValidation.fieldErrors.hearingLocation}
            </p>
          )}
      </div>
      <div>
        <label className="block text-[11px] font-bold text-[var(--p-text)] mb-1">
          شماره دعوت‌نامه *
        </label>
        <input
          type="text"
          dir="ltr"
          value={reinviteDocumentNumber}
          onChange={(e) => setReinviteDocumentNumber(e.target.value)}
          placeholder="شماره دعوت"
          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
        />
        {showErrors &&
          reinviteValidation?.fieldErrors.documentNumber && (
            <p className="mt-1 text-[10px] text-[var(--p-error-text)]">
              {reinviteValidation.fieldErrors.documentNumber}
            </p>
          )}
      </div>
    </div>
  </div>
);
