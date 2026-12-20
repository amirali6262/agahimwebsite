import React, {useMemo, useState} from 'react';
import {
  Calculator,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  Edit3,
  Layers,
  Paperclip,
  Plus,
  Save,
  Square,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  AttachmentMeta,
  CasePaymentRecord,
  EntityType,
  PAYMENT_METHODS,
  PaymentMethod,
  PaymentStatus,
  TaxCase,
} from '../../types/tax';
import {formatDocumentTitle} from '../../utils/caseChains';
import {
  buildInstallmentSchedule,
  getCasePayments,
  getCasePaymentSummary,
} from '../../utils/casePayments';
import {
  addMonthsToJalaliString,
  compareJalaliDates,
  formatRials,
  getTodayJalaliString,
  parseGroupedNumber,
  toPersianDigits,
} from '../../utils/jalali';
import {
  deleteAttachmentBlob,
  saveAttachmentBlob,
  validateAttachmentFile,
} from '../../utils/storage';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {computeArticle190Penalty} from '../../utils/article190';
import {computeArticle192Penalty} from '../../utils/article192';
import {
  getArticle193BooksLabel,
  hasPenaltyBreakdownValues,
  sumPenaltyBreakdown,
} from '../../utils/performancePenalties';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {Article190PenaltyPanel} from './Article190PenaltyPanel';
import {Article192PenaltyPanel} from './Article192PenaltyPanel';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {createId} from '../../utils/ids';
import {parseJalaliString} from '../../utils/jalali';

interface CasePaymentsModalProps {
  taxCase: TaxCase;
  effectiveDebtRials: number;
  entityType?: EntityType;
  onClose: () => void;
  onUpdateCase: (updated: TaxCase) => void;
  onPreviewAttachment?: (meta: AttachmentMeta) => void;
}

type PanelMode = 'single' | 'installment' | 'bulk';
type ModalView = 'payments' | 'penalties';
type PenaltySubTab = '190' | '192';

export const CasePaymentsModal: React.FC<CasePaymentsModalProps> = ({
  taxCase,
  effectiveDebtRials,
  entityType,
  onClose,
  onUpdateCase,
  onPreviewAttachment,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, onClose);
  const today = useMemo(() => getTodayJalaliString(), []);
  const payments = useMemo(() => getCasePayments(taxCase), [taxCase]);
  const summary = useMemo(
    () => getCasePaymentSummary(taxCase, effectiveDebtRials, today),
    [taxCase, effectiveDebtRials, today],
  );
  const isPerformanceTax = taxCase.taxType === 'مالیات بر عملکرد';
  const [view, setView] = useState<ModalView>('payments');
  const [penaltySubTab, setPenaltySubTab] = useState<PenaltySubTab>('190');

  const article190LiveTotal = useMemo(
    () =>
      isPerformanceTax
        ? computeArticle190Penalty({
            taxCase,
            effectiveDebtRials,
            entityType,
            asOfDate: today,
          }).totalPenaltyRials
        : 0,
    [isPerformanceTax, taxCase, effectiveDebtRials, entityType, today],
  );

  const article192LiveTotal = useMemo(
    () =>
      isPerformanceTax
        ? computeArticle192Penalty({
            taxCase,
            entityType,
          }).penaltyRials
        : 0,
    [isPerformanceTax, taxCase, entityType],
  );

  const [mode, setMode] = useState<PanelMode>('single');

  // Single create / individual edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [paymentDate, setPaymentDate] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>('نقدی / فیش بانکی');
  const [status, setStatus] = useState<PaymentStatus>('paid');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingAttachment, setRemoveExistingAttachment] = useState(false);

  // Installment builder state
  const [instTotalInput, setInstTotalInput] = useState(() =>
    summary.remainingDebtRials > 0 ? String(summary.remainingDebtRials) : '',
  );
  const [instCount, setInstCount] = useState(4);
  const [instInterval, setInstInterval] = useState(1);
  const [instFirstDate, setInstFirstDate] = useState(today);
  const [instNotes, setInstNotes] = useState('');

  // Selection & Bulk Edit state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkStatus, setBulkStatus] = useState<'keep' | PaymentStatus>('keep');
  const [bulkMethod, setBulkMethod] = useState<'keep' | PaymentMethod>('keep');
  const [bulkAmountMode, setBulkAmountMode] = useState<
    'keep' | 'same' | 'split_total'
  >('keep');
  const [bulkAmountInput, setBulkAmountInput] = useState('');
  const [bulkDateMode, setBulkDateMode] = useState<
    'keep' | 'shift_months' | 'reschedule'
  >('keep');
  const [bulkShiftMonths, setBulkShiftMonths] = useState(1);
  const [bulkRescheduleStart, setBulkRescheduleStart] = useState(today);
  const [bulkRescheduleInterval, setBulkRescheduleInterval] = useState(1);
  const [bulkNotesMode, setBulkNotesMode] = useState<
    'keep' | 'replace' | 'append'
  >('keep');
  const [bulkNotesInput, setBulkNotesInput] = useState('');
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const editingRecord = useMemo(
    () => (editingId ? payments.find((p) => p.id === editingId) ?? null : null),
    [editingId, payments],
  );

  const resetSingleForm = () => {
    setEditingId(null);
    setAmountInput('');
    setPaymentDate(today);
    setMethod('نقدی / فیش بانکی');
    setStatus('paid');
    setReceiptNumber('');
    setNotes('');
    setSelectedFile(null);
    setRemoveExistingAttachment(false);
  };

  const startEditPayment = (record: CasePaymentRecord) => {
    setError('');
    setFeedback('');
    setEditingId(record.id);
    setAmountInput(String(record.amountRials));
    setPaymentDate(record.paymentDate);
    setMethod(record.method);
    setStatus(record.status);
    setReceiptNumber(record.receiptNumber || '');
    setNotes(record.notes || '');
    setSelectedFile(null);
    setRemoveExistingAttachment(false);
    setMode('single');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateAttachmentFile(file);
    if (err) {
      setError(err);
      e.target.value = '';
      return;
    }
    setError('');
    setSelectedFile(file);
    setRemoveExistingAttachment(false);
  };

  const handleSubmitSingleOrEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    const amount = parseGroupedNumber(amountInput);
    if (!amount || amount <= 0) {
      setError('لطفاً مبلغ معتبر (بزرگ‌تر از صفر) وارد کنید.');
      return;
    }
    if (!paymentDate.trim()) {
      setError('لطفاً تاریخ پرداخت یا سررسید را مشخص کنید.');
      return;
    }

    setSaving(true);
    try {
      let nextAttachment = editingRecord?.attachment;
      if (removeExistingAttachment && editingRecord?.attachment?.id) {
        deleteAttachmentBlob(editingRecord.attachment.id).catch(() => {});
        nextAttachment = undefined;
      }
      if (selectedFile) {
        const attachmentId = createId('att_pay');
        // Save the new file first; only delete the old one after a successful save.
        await saveAttachmentBlob(attachmentId, selectedFile);
        if (editingRecord?.attachment?.id) {
          deleteAttachmentBlob(editingRecord.attachment.id).catch(() => {});
        }
        nextAttachment = {
          id: attachmentId,
          fileName: selectedFile.name,
          mimeType: selectedFile.type || 'application/octet-stream',
          size: selectedFile.size,
          uploadedAt: new Date().toISOString(),
          stageLabel: 'فیش پرداخت / قسط',
        };
      }

      if (editingRecord) {
        const nextPayments = (taxCase.payments ?? []).map((p) =>
          p.id === editingRecord.id
            ? {
                ...p,
                amountRials: amount,
                paymentDate,
                status,
                method,
                receiptNumber: receiptNumber.trim() || undefined,
                notes: notes.trim() || undefined,
                attachment: nextAttachment,
              }
            : p,
        );
        onUpdateCase({
          ...taxCase,
          payments: nextPayments,
          updatedAt: new Date().toISOString(),
        });
        setFeedback('تغییرات رکورد پرداخت با موفقیت ذخیره شد.');
        resetSingleForm();
      } else {
        const newRecord: CasePaymentRecord = {
          id: createId('pay'),
          amountRials: amount,
          paymentDate,
          status,
          method,
          receiptNumber: receiptNumber.trim() || undefined,
          notes: notes.trim() || undefined,
          attachment: nextAttachment,
          createdAt: new Date().toISOString(),
        };
        onUpdateCase({
          ...taxCase,
          payments: [...(taxCase.payments ?? []), newRecord],
          updatedAt: new Date().toISOString(),
        });
        setFeedback('پرداخت جدید با موفقیت ثبت شد.');
        resetSingleForm();
      }
    } catch {
      setError('خطا در ذخیرهٔ اطلاعات پرداخت یا فایل پیوست.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateInstallments = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    const total = parseGroupedNumber(instTotalInput);
    if (!total || total <= 0) {
      setError('لطفاً مبلغ کل تقسیط را وارد کنید.');
      return;
    }
    if (!instFirstDate.trim() || !parseJalaliString(instFirstDate)) {
      setError('لطفاً تاریخ سررسید قسط اول را به‌صورت معتبر انتخاب کنید.');
      return;
    }
    const schedule = buildInstallmentSchedule({
      totalAmountRials: total,
      count: instCount,
      firstDueDate: instFirstDate,
      intervalMonths: instInterval,
      notes: instNotes,
    });
    if (schedule.length === 0) {
      setError('امکان تولید برنامه اقساطی با این مقادیر وجود ندارد.');
      return;
    }

    onUpdateCase({
      ...taxCase,
      payments: [...(taxCase.payments ?? []), ...schedule],
      updatedAt: new Date().toISOString(),
    });
    setInstNotes('');
    setFeedback(`برنامه ${toPersianDigits(schedule.length)} قسط با موفقیت ایجاد شد.`);
  };

  const effectiveSelectedIds = useMemo(() => {
    const valid = new Set(payments.map((p) => p.id));
    const next = new Set<string>();
    selectedIds.forEach((id) => {
      if (valid.has(id)) next.add(id);
    });
    return next;
  }, [selectedIds, payments]);

  const toggleSelect = (id: string) => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setConfirmBulkDelete(false);
    setSelectedIds(new Set(payments.map((p) => p.id)));
  };

  const selectPendingOnly = () => {
    setConfirmBulkDelete(false);
    setSelectedIds(
      new Set(payments.filter((p) => p.status === 'pending').map((p) => p.id)),
    );
  };

  const clearSelection = () => {
    setConfirmBulkDelete(false);
    setSelectedIds(new Set());
  };

  // Bulk edit only applies to rows the user explicitly selected.
  const bulkTargetIds = effectiveSelectedIds;

  const handleApplyBulkEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    const targetList = payments.filter((p) => bulkTargetIds.has(p.id));
    if (targetList.length === 0) {
      setError(
        'ابتدا ردیف‌ها را انتخاب کنید (همه، فقط اقساط در انتظار، یا انتخاب دستی) و سپس ویرایش کلی را اعمال نمایید.',
      );
      return;
    }

    const hasAnyChange =
      bulkStatus !== 'keep' ||
      bulkMethod !== 'keep' ||
      bulkAmountMode !== 'keep' ||
      bulkDateMode !== 'keep' ||
      bulkNotesMode !== 'keep';

    if (!hasAnyChange) {
      setError('حداقل یک فیلد را برای ویرایش کلی تغییر دهید.');
      return;
    }

    const amountById = new Map<string, number>();
    if (bulkAmountMode === 'same' || bulkAmountMode === 'split_total') {
      const val = parseGroupedNumber(bulkAmountInput);
      if (!val || val <= 0) {
        setError('لطفاً مبلغ معتبر برای ویرایش کلی وارد کنید.');
        return;
      }
      if (bulkAmountMode === 'same') {
        targetList.forEach((p) => amountById.set(p.id, val));
      } else {
        const base = Math.floor(val / targetList.length);
        const rem = val - base * targetList.length;
        targetList.forEach((p, idx) =>
          amountById.set(p.id, idx === targetList.length - 1 ? base + rem : base),
        );
      }
    }

    const dateById = new Map<string, string>();
    if (bulkDateMode === 'shift_months') {
      if (!Number.isFinite(bulkShiftMonths) || bulkShiftMonths === 0) {
        setError('مقدار جابه‌جایی ماه را وارد کنید (مثلاً ۱ یا -۱).');
        return;
      }
      targetList.forEach((p) => {
        const shifted = addMonthsToJalaliString(p.paymentDate, bulkShiftMonths);
        if (shifted) dateById.set(p.id, shifted);
      });
    } else if (bulkDateMode === 'reschedule') {
      if (!bulkRescheduleStart.trim() || !parseJalaliString(bulkRescheduleStart)) {
        setError('تاریخ شروع بازچینی را به‌صورت معتبر انتخاب کنید.');
        return;
      }
      targetList.forEach((p, idx) => {
        const nextDate =
          idx === 0
            ? bulkRescheduleStart
            : (addMonthsToJalaliString(
                bulkRescheduleStart,
                idx * Math.max(1, bulkRescheduleInterval),
              ) ?? bulkRescheduleStart);
        dateById.set(p.id, nextDate);
      });
    }

    const nextPayments = (taxCase.payments ?? []).map((p) => {
      if (!bulkTargetIds.has(p.id)) return p;
      let nextNotes = p.notes;
      if (bulkNotesMode === 'replace') {
        nextNotes = bulkNotesInput.trim() || undefined;
      } else if (bulkNotesMode === 'append' && bulkNotesInput.trim()) {
        nextNotes = p.notes
          ? `${p.notes} · ${bulkNotesInput.trim()}`
          : bulkNotesInput.trim();
      }
      return {
        ...p,
        status: bulkStatus === 'keep' ? p.status : bulkStatus,
        method: bulkMethod === 'keep' ? p.method : bulkMethod,
        amountRials: amountById.get(p.id) ?? p.amountRials,
        paymentDate: dateById.get(p.id) ?? p.paymentDate,
        notes: nextNotes,
      };
    });

    onUpdateCase({
      ...taxCase,
      payments: nextPayments,
      updatedAt: new Date().toISOString(),
    });
    setBulkAmountInput('');
    setBulkNotesInput('');
    setBulkStatus('keep');
    setBulkMethod('keep');
    setBulkAmountMode('keep');
    setBulkDateMode('keep');
    setBulkNotesMode('keep');
    setFeedback(
      `ویرایش کلی روی ${toPersianDigits(targetList.length)} رکورد با موفقیت اعمال شد.`,
    );
  };

  const handleBulkDelete = () => {
    const toDelete = payments.filter((p) => effectiveSelectedIds.has(p.id));
    if (toDelete.length === 0) return;
    toDelete.forEach((p) => {
      if (p.attachment?.id) {
        deleteAttachmentBlob(p.attachment.id).catch(() => {});
      }
    });
    const deleteSet = new Set(toDelete.map((p) => p.id));
    onUpdateCase({
      ...taxCase,
      payments: (taxCase.payments ?? []).filter((p) => !deleteSet.has(p.id)),
      updatedAt: new Date().toISOString(),
    });
    if (editingId && deleteSet.has(editingId)) resetSingleForm();
    setSelectedIds(new Set());
    setConfirmBulkDelete(false);
    setFeedback(`${toPersianDigits(toDelete.length)} رکورد پرداخت حذف شد.`);
  };

  const handleTogglePaymentStatus = (paymentId: string) => {
    const nextPayments = (taxCase.payments ?? []).map((p) =>
      p.id === paymentId
        ? {
            ...p,
            status: (p.status === 'paid' ? 'pending' : 'paid') as PaymentStatus,
          }
        : p,
    );
    onUpdateCase({
      ...taxCase,
      payments: nextPayments,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeletePayment = (payment: CasePaymentRecord) => {
    if (payment.attachment?.id) {
      deleteAttachmentBlob(payment.attachment.id).catch(() => {});
    }
    const nextPayments = (taxCase.payments ?? []).filter(
      (p) => p.id !== payment.id,
    );
    onUpdateCase({
      ...taxCase,
      payments: nextPayments,
      updatedAt: new Date().toISOString(),
    });
    if (editingId === payment.id) resetSingleForm();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(payment.id);
      return next;
    });
  };

  const previewInstallmentAmount = useMemo(() => {
    const total = parseGroupedNumber(instTotalInput);
    if (!total || total <= 0 || instCount < 2) return 0;
    return Math.round(total / instCount);
  }, [instTotalInput, instCount]);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="مدیریت پرداخت‌های جزئی و اقساط پرونده"
      className="fixed inset-0 z-[60] bg-slate-950/70 focus:outline-none aizome:bg-[#12192E]/85 backdrop-blur-sm p-2 sm:p-3 flex flex-col"
    >
      <div className="w-full h-full rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 shadow-2xl overflow-hidden flex flex-col">
        {/* Compact Full-Width Header */}
        <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14] flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 text-[#F4EAD5] dark:text-white aizome:text-[#12192E]" />
            </div>
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5">
              <h2 className="text-sm sm:text-base font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
                پرداخت‌های جزئی و اقساط پرونده
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 truncate font-mono-num">
                {formatDocumentTitle(taxCase)} · سال مالی{' '}
                {toPersianDigits(taxCase.fiscalYear)}
                {taxCase.documentNumber
                  ? ` · شماره ${toPersianDigits(taxCase.documentNumber)}`
                  : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isPerformanceTax && (
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#151E3A] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20">
                <button
                  type="button"
                  onClick={() => setView('payments')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                    view === 'payments'
                      ? 'bg-[#1E3B2F] text-[#FAF4E6] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                      : 'text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">پرداخت‌ها و اقساط</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('penalties')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                    view === 'penalties'
                      ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                      : 'text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75'
                  }`}
                >
                  <Calculator className="w-3.5 h-3.5 shrink-0" />
                  <span>جرایم مالیاتی</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-[#EDE0C6] dark:hover:bg-[#111B3D] aizome:hover:bg-[#273661]"
              aria-label="بستن"
            >
              <X className="w-4 h-4" />
              <span>بستن</span>
            </button>
          </div>
        </div>

        {/* Compact KPI Summary Strip + Slim Progress Bar */}
        <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-slate-200/70 dark:border-[#2F6BFF]/20 aizome:border-[#DCDFE0]/15 bg-[#F4EAD5]/55 dark:bg-[#090A10]/60 aizome:bg-[#151E3A]/65 space-y-2">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15 px-3 py-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                  بدهی مؤثر
                </span>
                <span className="text-xs sm:text-sm font-extrabold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0] tabular-nums">
                  {formatRials(effectiveDebtRials)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
                <span>اصل مالیات</span>
                <span className="font-bold tabular-nums">
                  {formatRials(taxCase.assessedTaxRials ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
                <span>اصل بدهی مالیاتی</span>
                <span className="font-bold tabular-nums">
                  {formatRials(Math.max(0, (taxCase.assessedTaxRials ?? 0) - (taxCase.article105IncentiveRials ?? 0) - (taxCase.paidTaxRials ?? 0) - summary.totalPaidRials))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
                <span>جمع کل جرایم</span>
                <span className="font-bold tabular-nums">
                  {formatRials((taxCase.taxPenaltiesRials ?? 0) > 0 ? (taxCase.taxPenaltiesRials ?? 0) : sumPenaltyBreakdown(taxCase.penaltyBreakdown))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
                <span>جمع کل بدهی اصل و جرایم</span>
                <span className="font-bold tabular-nums">
                  {formatRials(Math.max(0, (taxCase.assessedTaxRials ?? 0) - (taxCase.article105IncentiveRials ?? 0) - (taxCase.paidTaxRials ?? 0) - summary.totalPaidRials) + ((taxCase.taxPenaltiesRials ?? 0) > 0 ? (taxCase.taxPenaltiesRials ?? 0) : sumPenaltyBreakdown(taxCase.penaltyBreakdown)))}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/35 aizome:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 aizome:border-emerald-500/35 px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
                پرداخت‌شده ({toPersianDigits(summary.paidCount)})
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-emerald-800 dark:text-emerald-200 tabular-nums">
                {formatRials(summary.totalPaidRials)}
              </span>
            </div>
            <div className="rounded-xl bg-rose-50/85 dark:bg-rose-950/30 aizome:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 aizome:border-rose-500/35 px-3 py-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-rose-700 dark:text-rose-300">
                  ماندهٔ واقعی
                </span>
                <span className="text-xs sm:text-sm font-extrabold text-rose-800 dark:text-rose-200 tabular-nums">
                  {formatRials(summary.remainingDebtRials)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-rose-700/70 dark:text-rose-300/70 aizome:text-rose-200/70 font-mono-num">
                <span>اصل مالیات</span>
                <span className="font-bold tabular-nums">
                  {formatRials(taxCase.assessedTaxRials ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-rose-700/70 dark:text-rose-300/70 aizome:text-rose-200/70 font-mono-num">
                <span>اصل بدهی مالیاتی</span>
                <span className="font-bold tabular-nums">
                  {formatRials(Math.max(0, (taxCase.assessedTaxRials ?? 0) - (taxCase.article105IncentiveRials ?? 0) - (taxCase.paidTaxRials ?? 0) - summary.totalPaidRials))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-rose-700/70 dark:text-rose-300/70 aizome:text-rose-200/70 font-mono-num">
                <span>جمع کل جرایم</span>
                <span className="font-bold tabular-nums">
                  {formatRials((taxCase.taxPenaltiesRials ?? 0) > 0 ? (taxCase.taxPenaltiesRials ?? 0) : sumPenaltyBreakdown(taxCase.penaltyBreakdown))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-rose-700/70 dark:text-rose-300/70 aizome:text-rose-200/70 font-mono-num">
                <span>جمع کل بدهی اصل و جرایم</span>
                <span className="font-bold tabular-nums">
                  {formatRials(Math.max(0, (taxCase.assessedTaxRials ?? 0) - (taxCase.article105IncentiveRials ?? 0) - (taxCase.paidTaxRials ?? 0) - summary.totalPaidRials) + ((taxCase.taxPenaltiesRials ?? 0) > 0 ? (taxCase.taxPenaltiesRials ?? 0) : sumPenaltyBreakdown(taxCase.penaltyBreakdown)))}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/30 aizome:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 aizome:border-amber-500/35 px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[11px] text-amber-800 dark:text-amber-300">
                اقساط در انتظار
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-amber-900 dark:text-amber-200 tabular-nums">
                {summary.pendingCount > 0
                  ? `${toPersianDigits(summary.pendingCount)} مورد (${formatRials(summary.pendingAmountRials)})`
                  : 'ندارد'}
              </span>
            </div>
          </div>

          {effectiveDebtRials > 0 && (
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 whitespace-nowrap">
                پیشرفت تسویه:
              </span>
              <div className="h-2 flex-1 rounded-full bg-[#EDE0C6] dark:bg-[#090A10] aizome:bg-[#151E3A] overflow-hidden border border-slate-200/70 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    summary.isFullyPaid
                      ? 'bg-emerald-500'
                      : 'bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14]'
                  }`}
                  style={{width: `${summary.progressPercent}%`}}
                />
              </div>
              <span className="text-[11px] font-bold font-mono-num text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] whitespace-nowrap">
                {toPersianDigits(summary.progressPercent)}٪
              </span>
            </div>
          )}
        </div>

        {/* Full-Width 2-Column Workspace (Zero Vertical Page Scroll on Desktop) */}
        {isPerformanceTax && view === 'penalties' ? (
          <div className="flex-1 min-h-0 flex flex-col gap-3 p-3 sm:p-4 overflow-hidden">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#151E3A] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20">
                <button
                  type="button"
                  onClick={() => setPenaltySubTab('190')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    penaltySubTab === '190'
                      ? 'bg-[#1E3B2F] text-[#FAF4E6] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                      : 'text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/75'
                  }`}
                >
                  ماده ۱۹۰ (تأخیر ماهانه ۲.۵٪)
                </button>
                <button
                  type="button"
                  onClick={() => setPenaltySubTab('192')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    penaltySubTab === '192'
                      ? 'bg-[#1E3B2F] text-[#FAF4E6] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                      : 'text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/75'
                  }`}
                >
                  ماده ۱۹۲ (کتمان درآمد / هزینه غیرواقعی)
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                <span>
                  ۱۹۰: <strong className="text-amber-700 dark:text-amber-300 aizome:text-[#FF7A40]">{formatRials(article190LiveTotal)}</strong>
                </span>
                <span aria-hidden="true" className="opacity-40">+</span>
                <span>
                  ۱۹۲: <strong className="text-rose-700 dark:text-rose-300">{formatRials(article192LiveTotal)}</strong>
                </span>
                <span aria-hidden="true" className="opacity-40">=</span>
                <span>
                  جمع جرایم: <strong className="text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">{formatRials(article190LiveTotal + article192LiveTotal)}</strong>
                </span>
              </div>
            </div>

            {hasPenaltyBreakdownValues(taxCase.penaltyBreakdown) && (() => {
              const bd = taxCase.penaltyBreakdown!;
              const art193Balance = Math.max(0, bd.article193BalanceSheetRials ?? 0);
              const art193Books = Math.max(0, bd.article193BooksRials ?? 0);
              const art193Total = art193Balance + art193Books;
              const art272 = Math.max(0, bd.article272AuditRials ?? 0);
              const savedTotal = sumPenaltyBreakdown(bd);
              return (
                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 bg-[#F4EAD5]/70 dark:bg-[#090A10]/65 aizome:bg-[#151E3A]/75 px-3 py-2 text-[11px]">
                  <span className="font-bold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0] whitespace-nowrap">
                    جرائم ثبت‌شده در برگ تشخیص:
                  </span>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85">
                    <span>
                      ماده ۱۹۰:{' '}
                      <strong className="text-amber-800 dark:text-amber-300">
                        {formatRials(bd.article190Rials ?? 0)}
                      </strong>
                    </span>
                    <span>
                      ماده ۱۹۲:{' '}
                      <strong className="text-rose-700 dark:text-rose-300">
                        {formatRials(bd.article192Rials ?? 0)}
                      </strong>
                    </span>
                    <span
                      title={
                        art193Books > 0
                          ? `ترازنامه: ${formatRials(art193Balance)} | ${getArticle193BooksLabel(bd.article193BooksKind)}: ${formatRials(art193Books)}`
                          : undefined
                      }
                    >
                      ماده ۱۹۳ (ترازنامه + دفاتر):{' '}
                      <strong className="text-indigo-700 dark:text-indigo-300 aizome:text-[#90AEFF]">
                        {formatRials(art193Total)}
                      </strong>
                    </span>
                    <span>
                      ماده ۲۷۲:{' '}
                      <strong className="text-violet-700 dark:text-violet-300">
                        {formatRials(art272)}
                      </strong>
                    </span>
                    <span className="border-r border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 pr-2.5 font-extrabold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                      جمع: {formatRials(savedTotal)}
                    </span>
                  </div>
                </div>
              );
            })()}

            {penaltySubTab === '190' ? (
              <Article190PenaltyPanel
                taxCase={taxCase}
                effectiveDebtRials={effectiveDebtRials}
                entityType={entityType}
                onUpdateCase={onUpdateCase}
              />
            ) : (
              <Article192PenaltyPanel
                taxCase={taxCase}
                entityType={entityType}
                article190TotalPenaltyRials={article190LiveTotal}
                onUpdateCase={onUpdateCase}
              />
            )}
          </div>
        ) : (
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Right Column: Action Panel (Single / Installment / Bulk Edit) */}
          <div className="lg:col-span-5 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto">
            {/* 3-Mode Tab Bar */}
            <div className="shrink-0 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#151E3A] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20">
              <button
                type="button"
                onClick={() => {
                  setMode('single');
                  setError('');
                  setFeedback('');
                }}
                className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                  mode === 'single'
                    ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                    : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white'
                }`}
              >
                {editingRecord ? (
                  <Edit3 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{editingRecord ? 'ویرایش موردی' : 'ثبت پرداخت'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('installment');
                  setError('');
                  setFeedback('');
                  if (!instTotalInput && summary.remainingDebtRials > 0) {
                    setInstTotalInput(String(summary.remainingDebtRials));
                  }
                }}
                className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                  mode === 'installment'
                    ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                    : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                <span>ساخت اقساط</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('bulk');
                  setError('');
                  setFeedback('');
                }}
                className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                  mode === 'bulk'
                    ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                    : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>ویرایش کلی</span>
              </button>
            </div>

            {error && (
              <div className="shrink-0 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}
            {feedback && (
              <div className="shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {feedback}
              </div>
            )}

            {/* Mode 1: Single Payment / Individual Edit */}
            {mode === 'single' && (
              <form
                onSubmit={handleSubmitSingleOrEdit}
                className="rounded-2xl bg-[#F4EAD5]/65 dark:bg-[#090A10]/70 aizome:bg-[#151E3A]/85 border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 p-3.5 space-y-3"
              >
                {editingRecord && (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                    <span>
                      در حال ویرایش{' '}
                      {editingRecord.installmentIndex && editingRecord.installmentTotal
                        ? `قسط ${toPersianDigits(editingRecord.installmentIndex)} از ${toPersianDigits(editingRecord.installmentTotal)}`
                        : 'رکورد پرداخت انتخاب‌شده'}
                    </span>
                    <button
                      type="button"
                      onClick={resetSingleForm}
                      className="text-[10px] underline hover:opacity-80"
                    >
                      انصراف
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85">
                        مبلغ (ریال) *
                      </label>
                      {!editingRecord && summary.remainingDebtRials > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setAmountInput(String(summary.remainingDebtRials))
                          }
                          className="text-[10px] font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] hover:underline"
                        >
                          کل مانده
                        </button>
                      )}
                    </div>
                    <FormattedNumberInput
                      value={amountInput}
                      onChange={setAmountInput}
                      placeholder="مثلاً ۵۰,۰۰۰,۰۰۰"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      تاریخ پرداخت / سررسید *
                    </label>
                    <JalaliDatePicker
                      value={paymentDate}
                      onChange={setPaymentDate}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      روش پرداخت
                    </label>
                    <select
                      value={method}
                      onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      وضعیت
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    >
                      <option value="paid">پرداخت و تسویه‌شده</option>
                      <option value="pending">در انتظار پرداخت (چک / قسط)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      شماره فیش / چک (اختیاری)
                    </label>
                    <input
                      type="text"
                      value={receiptNumber}
                      onChange={(e) => setReceiptNumber(e.target.value)}
                      placeholder="مثلاً 123456"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      توضیحات (اختیاری)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="توضیح کوتاه..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 aizome:border-[#DCDFE0]/30 bg-white/80 dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] cursor-pointer hover:border-[#1E3B2F] dark:hover:border-[#2F6BFF] truncate">
                    <Paperclip className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {selectedFile
                        ? selectedFile.name
                        : editingRecord?.attachment && !removeExistingAttachment
                          ? `جایگزینی پیوست: ${editingRecord.attachment.fileName}`
                          : 'پیوست فیش / تصویر رسید (اختیاری)'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  {editingRecord?.attachment &&
                    !removeExistingAttachment &&
                    !selectedFile && (
                      <button
                        type="button"
                        onClick={() => setRemoveExistingAttachment(true)}
                        className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                      >
                        حذف پیوست قبلی ({editingRecord.attachment.fileName})
                      </button>
                    )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#2F6BFF] dark:hover:bg-[#1F56E0] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] px-4 py-2.5 text-xs font-bold disabled:opacity-60 shadow-sm"
                >
                  {editingRecord ? (
                    <Save className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {saving
                      ? 'در حال ذخیره...'
                      : editingRecord
                        ? 'ذخیره تغییرات پرداخت'
                        : 'ثبت پرداخت / قسط جدید'}
                  </span>
                </button>
              </form>
            )}

            {/* Mode 2: Installment Schedule Builder */}
            {mode === 'installment' && (
              <form
                onSubmit={handleCreateInstallments}
                className="rounded-2xl bg-[#F4EAD5]/65 dark:bg-[#090A10]/70 aizome:bg-[#151E3A]/85 border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85">
                        مبلغ کل تقسیط (ریال) *
                      </label>
                      {summary.remainingDebtRials > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setInstTotalInput(String(summary.remainingDebtRials))
                          }
                          className="text-[10px] font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] hover:underline"
                        >
                          ماندهٔ فعلی
                        </button>
                      )}
                    </div>
                    <FormattedNumberInput
                      value={instTotalInput}
                      onChange={setInstTotalInput}
                      placeholder="مبلغ کل برای تقسیم"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      سررسید قسط اول *
                    </label>
                    <JalaliDatePicker
                      value={instFirstDate}
                      onChange={setInstFirstDate}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      تعداد اقساط (۲ تا ۲۴)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={24}
                      value={instCount}
                      onChange={(e) =>
                        setInstCount(
                          Math.max(2, Math.min(24, Number(e.target.value) || 2)),
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      فاصله هر قسط
                    </label>
                    <select
                      value={instInterval}
                      onChange={(e) => setInstInterval(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    >
                      <option value={1}>ماهانه (هر ۱ ماه)</option>
                      <option value={2}>هر ۲ ماه</option>
                      <option value={3}>فصلی (هر ۳ ماه)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                    توضیح مشترک اقساط (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={instNotes}
                    onChange={(e) => setInstNotes(e.target.value)}
                    placeholder="مثلاً تقسیط ماده ۱۶۷"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                  />
                </div>

                <div className="rounded-xl bg-white/70 dark:bg-[#0E1630] aizome:bg-[#16203B] border border-slate-200 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                  {previewInstallmentAmount > 0 ? (
                    <>
                      پیش‌نمایش: {toPersianDigits(instCount)} قسط تقریباً هر کدام{' '}
                      <strong className="font-mono-num text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                        {formatRials(previewInstallmentAmount)}
                      </strong>
                    </>
                  ) : (
                    'برای مشاهده مبلغ هر قسط، مبلغ کل تقسیط را وارد کنید.'
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#2F6BFF] dark:hover:bg-[#1F56E0] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] px-4 py-2.5 text-xs font-bold shadow-sm"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>ایجاد جدول اقساط</span>
                </button>
              </form>
            )}

            {/* Mode 3: Bulk Edit */}
            {mode === 'bulk' && (
              <form
                onSubmit={handleApplyBulkEdit}
                className="rounded-2xl bg-[#F4EAD5]/65 dark:bg-[#090A10]/70 aizome:bg-[#151E3A]/85 border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 p-3.5 space-y-2.5"
              >
                <div className="rounded-lg bg-[#EDE0C6]/75 dark:bg-[#111B3D] aizome:bg-[#273661] px-3 py-1.5 text-[11px] font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#DCDFE0]">
                  {effectiveSelectedIds.size > 0
                    ? `ویرایش کلی روی ${toPersianDigits(effectiveSelectedIds.size)} مورد انتخاب‌شده`
                    : payments.length > 0
                      ? 'هیچ ردیفی انتخاب نشده است؛ ابتدا از جدول، ردیف‌ها را انتخاب کنید'
                      : 'ابتدا حداقل یک پرداخت یا قسط ثبت کنید'}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      تغییر وضعیت
                    </label>
                    <select
                      value={bulkStatus}
                      onChange={(e) =>
                        setBulkStatus(e.target.value as 'keep' | PaymentStatus)
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    >
                      <option value="keep">تغییر نکند</option>
                      <option value="paid">همه تسویه‌شده</option>
                      <option value="pending">همه در انتظار</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      تغییر روش پرداخت
                    </label>
                    <select
                      value={bulkMethod}
                      onChange={(e) =>
                        setBulkMethod(e.target.value as 'keep' | PaymentMethod)
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    >
                      <option value="keep">تغییر نکند</option>
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      تغییر مبلغ
                    </label>
                    <select
                      value={bulkAmountMode}
                      onChange={(e) =>
                        setBulkAmountMode(
                          e.target.value as 'keep' | 'same' | 'split_total',
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    >
                      <option value="keep">تغییر نکند</option>
                      <option value="same">مبلغ یکسان برای همه</option>
                      <option value="split_total">تقسیم مجدد مبلغ کل</option>
                    </select>
                  </div>
                  {bulkAmountMode !== 'keep' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                        {bulkAmountMode === 'same'
                          ? 'مبلغ جدید هر مورد'
                          : 'مبلغ کل برای تقسیم'}
                      </label>
                      <FormattedNumberInput
                        value={bulkAmountInput}
                        onChange={setBulkAmountInput}
                        placeholder="ریال"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1">
                      تغییر تاریخ سررسیدها
                    </label>
                    <select
                      value={bulkDateMode}
                      onChange={(e) =>
                        setBulkDateMode(
                          e.target.value as
                            | 'keep'
                            | 'shift_months'
                            | 'reschedule',
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    >
                      <option value="keep">تغییر نکند</option>
                      <option value="shift_months">جابه‌جایی همه تاریخ‌ها (± ماه)</option>
                      <option value="reschedule">بازچینی منظم از تاریخ جدید</option>
                    </select>
                  </div>

                  {bulkDateMode === 'shift_months' && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                        تعداد ماه (+ جلو / - عقب):
                      </span>
                      <input
                        type="number"
                        min={-24}
                        max={24}
                        value={bulkShiftMonths}
                        onChange={(e) => setBulkShiftMonths(Number(e.target.value))}
                        className="w-20 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1 text-xs font-mono-num text-center text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                      />
                    </div>
                  )}

                  {bulkDateMode === 'reschedule' && (
                    <div className="grid grid-cols-2 gap-2">
                      <JalaliDatePicker
                        value={bulkRescheduleStart}
                        onChange={setBulkRescheduleStart}
                      />
                      <select
                        value={bulkRescheduleInterval}
                        onChange={(e) =>
                          setBulkRescheduleInterval(Number(e.target.value))
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                      >
                        <option value={1}>ماهانه</option>
                        <option value={2}>هر ۲ ماه</option>
                        <option value={3}>فصلی</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={bulkNotesMode}
                    onChange={(e) =>
                      setBulkNotesMode(
                        e.target.value as 'keep' | 'replace' | 'append',
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                  >
                    <option value="keep">توضیحات تغییر نکند</option>
                    <option value="replace">جایگزینی توضیحات</option>
                    <option value="append">افزودن به انتهای توضیحات</option>
                  </select>
                  {bulkNotesMode !== 'keep' && (
                    <input
                      type="text"
                      value={bulkNotesInput}
                      onChange={(e) => setBulkNotesInput(e.target.value)}
                      placeholder="متن توضیح مشترک..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={bulkTargetIds.size === 0}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#2F6BFF] dark:hover:bg-[#1F56E0] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] px-4 py-2 text-xs font-bold disabled:opacity-50"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    اعمال ویرایش کلی ({toPersianDigits(bulkTargetIds.size)} مورد)
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* Left Column: Full-Height Scrollable Payments & Installments Table */}
          <div className="lg:col-span-7 flex flex-col min-h-0 rounded-2xl bg-[#F4EAD5]/50 dark:bg-[#090A10]/60 aizome:bg-[#151E3A]/75 border border-slate-200/80 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 overflow-hidden">
            {/* List Toolbar */}
            <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-200/80 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                  فهرست پرداخت‌ها و اقساط ({toPersianDigits(payments.length)})
                </h3>
                {payments.length > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={
                        effectiveSelectedIds.size === payments.length
                          ? clearSelection
                          : selectAll
                      }
                      className="rounded-lg border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/20 px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-white dark:hover:bg-slate-800"
                    >
                      {effectiveSelectedIds.size === payments.length
                        ? 'لغو انتخاب'
                        : 'انتخاب همه'}
                    </button>
                    {summary.pendingCount > 0 && (
                      <button
                        type="button"
                        onClick={selectPendingOnly}
                        className="rounded-lg border border-amber-300 dark:border-amber-700/60 px-2 py-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/35"
                      >
                        اقساط در انتظار
                      </button>
                    )}
                  </div>
                )}
              </div>

              {effectiveSelectedIds.size > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMode('bulk')}
                    className="rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] px-2.5 py-1 text-[10px] font-bold"
                  >
                    ویرایش کلی ({toPersianDigits(effectiveSelectedIds.size)})
                  </button>
                  {!confirmBulkDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(true)}
                      className="rounded-lg border border-rose-300 dark:border-rose-700 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35"
                    >
                      حذف گروهی
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleBulkDelete}
                        className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-[10px] font-bold"
                      >
                        تأیید حذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmBulkDelete(false)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                      >
                        انصراف
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* List Body */}
            <div className="flex-1 min-h-[200px] overflow-y-auto p-3 space-y-2">
              {payments.length === 0 ? (
                <div className="h-full min-h-[180px] flex items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 text-center text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 px-4">
                  هنوز پرداخت یا برنامه اقساطی برای این پرونده ثبت نشده است. از
                  پنل سمت راست ثبت پرداخت یا ساخت جدول اقساط را آغاز کنید.
                </div>
              ) : (
                payments.map((p) => {
                  const isSelected = effectiveSelectedIds.has(p.id);
                  const isEditingThis = editingId === p.id;
                  const isOverdue =
                    p.status === 'pending' &&
                    (compareJalaliDates(today, p.paymentDate) ?? 0) > 0;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2.5 transition-colors ${
                        isEditingThis
                          ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-400 dark:border-amber-500'
                          : isSelected
                            ? 'bg-[#EDE0C6]/70 dark:bg-[#111B3D] aizome:bg-[#273661] border-[#1E3B2F]/40 dark:border-[#2F6BFF]/60 aizome:border-[#FF5B14]/60'
                            : 'bg-white/85 dark:bg-[#0E1630] aizome:bg-[#222F55] border-slate-200 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleSelect(p.id)}
                          className="mt-0.5 text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 hover:text-[#1E3B2F] dark:hover:text-white shrink-0"
                          aria-label={isSelected ? 'لغو انتخاب' : 'انتخاب'}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0] tabular-nums">
                              {formatRials(p.amountRials)}
                            </span>
                            {p.status === 'paid' ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" />
                                تسویه‌شده
                              </span>
                            ) : isOverdue ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-1.5 py-0.5 text-[10px] font-bold text-rose-800 dark:text-rose-300">
                                <Clock className="w-3 h-3" />
                                معوق
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-300">
                                <Clock className="w-3 h-3" />
                                در انتظار
                              </span>
                            )}
                            {p.installmentIndex && p.installmentTotal && (
                              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                                قسط {toPersianDigits(p.installmentIndex)} از{' '}
                                {toPersianDigits(p.installmentTotal)}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
                            {toPersianDigits(p.paymentDate)} · {p.method}
                            {p.receiptNumber
                              ? ` · رسید: ${toPersianDigits(p.receiptNumber)}`
                              : ''}
                            {p.notes ? ` · ${p.notes}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.attachment && onPreviewAttachment && (
                          <button
                            type="button"
                            onClick={() => onPreviewAttachment(p.attachment!)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/20 text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800"
                            title={`مشاهده پیوست: ${p.attachment.fileName}`}
                            aria-label="مشاهده پیوست پرداخت"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditPayment(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/20 px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="ویرایش این مورد"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>ویرایش</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTogglePaymentStatus(p.id)}
                          className={`rounded-lg px-2 py-1 text-[10px] font-bold transition-colors ${
                            p.status === 'paid'
                              ? 'border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/20 text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {p.status === 'paid' ? 'لغو تسویه' : 'تسویه شد'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePayment(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/35"
                          title="حذف این رکورد"
                          aria-label="حذف پرداخت"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
