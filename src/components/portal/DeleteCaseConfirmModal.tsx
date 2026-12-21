import React from 'react';
import {AlertTriangle, Trash2, X} from 'lucide-react';
import {
  formatDocumentTitle,
  formatTaxTypeLabel,
  TaxCaseChain,
} from '../../utils/caseChains';
import {toPersianDigits} from '../../utils/jalali';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';

interface DeleteCaseConfirmModalProps {
  chain: TaxCaseChain | null;
  allCasesCountForSameYearTaxType: number;
  onCancel: () => void;
  onConfirmDelete: (nodeIds: string[]) => void;
}

export const DeleteCaseConfirmModal: React.FC<DeleteCaseConfirmModalProps> = ({
  chain,
  allCasesCountForSameYearTaxType,
  onCancel,
  onConfirmDelete,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(Boolean(chain), onCancel);

  if (!chain) return null;

  const targetLatest = chain.latestCase;
  const nodeIds = chain.nodes.map((n) => n.id);
  const totalEvents = chain.nodes.reduce(
    (sum, n) => sum + (n.workflowEvents?.length ?? 0) + (n.events?.length ?? 0),
    0,
  );
  const totalDocs = chain.nodes.reduce(
    (sum, n) =>
      sum +
      (n.attachment ? 1 : 0) +
      (n.stageAttachments?.length ?? 0) +
      (n.events?.reduce((eSum, ev) => eSum + (ev.attachment ? 1 : 0), 0) ?? 0) +
      (n.payments?.reduce((pSum, p) => pSum + (p.attachment ? 1 : 0), 0) ?? 0),
    0,
  );

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="تأیید حذف کامل پرونده مالیاتی"
      className="fixed inset-0 z-[60] focus:outline-none bg-[var(--p-sidebar-bg)]/70 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] text-[var(--p-text)] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--p-border)] bg-[var(--p-surface-low)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/35 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-[var(--p-error-text)]" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--p-text)]">
              حذف پرونده مالیاتی
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-container)] transition-colors"
            aria-label="بستن پنجره تأیید"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
          <div className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-3 space-y-1">
            <p className="font-extrabold text-[var(--p-text)]">
              {formatDocumentTitle(targetLatest)} —{' '}
              {formatTaxTypeLabel(targetLatest.taxType, targetLatest.season)}
            </p>
            <p className="text-[11px] text-[var(--p-text-muted)] font-mono-num">
              سال مالی {toPersianDigits(targetLatest.fiscalYear)}
              {targetLatest.documentNumber
                ? ` · شماره برگه ${toPersianDigits(targetLatest.documentNumber)}`
                : ''}
              {' · '}
              {toPersianDigits(chain.nodes.length)} مرحله
              {totalEvents > 0
                ? ` · ${toPersianDigits(totalEvents)} رویداد روند`
                : ''}
              {totalDocs > 0 ? ` · ${toPersianDigits(totalDocs)} سند پیوست` : ''}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--p-error)]/35 bg-[var(--p-error-bg)] p-3.5 text-xs leading-relaxed text-[var(--p-error-text)] space-y-1.5">
            <p className="font-bold">آیا مطمئن هستید که این پرونده حذف شود؟</p>
            <p>
              با حذف این پرونده،{' '}
              <strong>
                کلیه روندها، ابلاغ‌ها، قرارهای کارشناسی، آرای هیأت، پرداخت‌ها،
                برگه‌های قطعی/تعدیلی و تمامی اسناد پیوست
              </strong>{' '}
              مرتبط با آن برای همیشه پاک می‌شوند و قابل بازگشت نخواهند بود.
            </p>
            {allCasesCountForSameYearTaxType > 0 && (
              <p className="text-[var(--p-warning-text)] bg-[var(--p-warning-bg)] rounded-lg px-2.5 py-1.5 border border-[var(--p-warning)]/30 font-semibold mt-1">
                توجه: {toPersianDigits(allCasesCountForSameYearTaxType)} برگ متمم
                ثبت‌شده برای این سال مالی در سامانه وجود دارد که پس از حذف، پیوند
                آن‌ها به این برگهٔ اصلی قطع خواهد شد.
              </p>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[var(--p-surface-low)] border-t border-[var(--p-border)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 py-2 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] transition-colors"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={() => onConfirmDelete(nodeIds)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>بله، حذف کامل پرونده</span>
          </button>
        </div>
      </div>
    </div>
  );
};
