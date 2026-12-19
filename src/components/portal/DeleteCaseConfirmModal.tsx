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
      className="fixed inset-0 z-[60] focus:outline-none bg-slate-950/60 aizome:bg-[#12192E]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 aizome:bg-rose-950/45 border border-rose-200 dark:border-rose-800 aizome:border-rose-500/45 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 aizome:text-rose-300" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
              حذف پرونده مالیاتی
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 aizome:text-[#DCDFE0]/60 hover:text-slate-700 dark:hover:text-slate-200 aizome:hover:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
            aria-label="بستن پنجره تأیید"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 aizome:bg-[#151E3A] border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 p-3 space-y-1">
            <p className="font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
              {formatDocumentTitle(targetLatest)} —{' '}
              {formatTaxTypeLabel(targetLatest.taxType, targetLatest.season)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 font-mono-num">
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

          <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 aizome:border-rose-500/45 bg-rose-50/80 dark:bg-rose-950/35 aizome:bg-rose-950/45 p-3.5 text-xs leading-relaxed text-rose-900 dark:text-rose-200 space-y-1.5">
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
              <p className="text-amber-800 dark:text-amber-300 aizome:text-amber-300 font-semibold pt-1">
                توجه: {toPersianDigits(allCasesCountForSameYearTaxType)} برگ متمم
                ثبت‌شده برای این سال مالی در سامانه وجود دارد که پس از حذف، پیوند
                آن‌ها به این برگهٔ اصلی قطع خواهد شد.
              </p>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 aizome:bg-[#151E3A] border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-900 aizome:bg-[#16203B] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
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
