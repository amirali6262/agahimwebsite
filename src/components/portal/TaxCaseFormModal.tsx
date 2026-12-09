import React, {useState} from 'react';
import {
  Check,
  Edit3,
  Paperclip,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AttachmentMeta,
  SEASONAL_TAX_TYPES,
  TAX_DOCUMENT_TYPES,
  TAX_SEASONS,
  TAX_TYPES,
  TaxCase,
  TaxDocumentType,
  TaxSeason,
  TaxType,
} from '../../types/tax';
import {
  addDaysToJalali,
  getTodayJalali,
  getTodayJalaliString,
  parseJalaliString,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {saveAttachmentBlob} from '../../utils/storage';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {FiscalYearCombobox} from './FiscalYearCombobox';

interface TaxCaseFormModalProps {
  businessId: string;
  businessName: string;
  initialCase?: TaxCase | null;
  initialEditMode?: boolean;
  onClose: () => void;
  onSave: (taxCase: TaxCase) => void;
  onDelete?: (caseId: string) => void;
}

export const TaxCaseFormModal: React.FC<TaxCaseFormModalProps> = ({
  businessId,
  businessName,
  initialCase,
  initialEditMode = true,
  onClose,
  onSave,
  onDelete,
}) => {
  const today = getTodayJalali();
  const defaultDue = addDaysToJalali(today.jy, today.jm, today.jd, 30);

  const [isEditing, setIsEditing] = useState<boolean>(
    initialCase ? initialEditMode : true,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Field 1: Fiscal year (1380..1500)
  const [fiscalYear, setFiscalYear] = useState<number>(
    initialCase?.fiscalYear ?? Math.min(1500, Math.max(1380, today.jy)),
  );
  // Field 2: Tax type
  const [taxType, setTaxType] = useState<TaxType>(
    initialCase?.taxType ?? TAX_TYPES[0],
  );
  // Conditional Season for VAT & POS Law
  const [season, setSeason] = useState<TaxSeason>(
    initialCase?.season ?? TAX_SEASONS[0],
  );
  // Field 3: Document type
  const [documentType, setDocumentType] = useState<TaxDocumentType>(
    initialCase?.documentType ?? TAX_DOCUMENT_TYPES[0],
  );
  const [documentNumber, setDocumentNumber] = useState(
    initialCase?.documentNumber ?? '',
  );
  const [issueDate, setIssueDate] = useState(
    initialCase?.issueDate ?? getTodayJalaliString(),
  );
  const [notificationDate, setNotificationDate] = useState(
    initialCase?.notificationDate ??
      initialCase?.issueDate ??
      getTodayJalaliString(),
  );
  const [dueDate, setDueDate] = useState(initialCase?.dueDate ?? defaultDue);
  const [amountInput, setAmountInput] = useState(
    initialCase ? String(initialCase.amountRials) : '',
  );
  const [notes, setNotes] = useState(initialCase?.notes ?? '');

  // Attachment
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<
    AttachmentMeta | undefined
  >(initialCase?.attachment);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isSeasonalTax = SEASONAL_TAX_TYPES.includes(taxType);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isEditing) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError('حجم فایل پیوست نباید بیشتر از ۱۵ مگابایت باشد.');
      return;
    }
    setError('');
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditing) return;
    setError('');

    const parsedIssue = parseJalaliString(issueDate);
    if (!parsedIssue) {
      setError('تاریخ صدور معتبر انتخاب نشده است.');
      return;
    }

    const parsedNotification = parseJalaliString(notificationDate);
    if (!parsedNotification) {
      setError('تاریخ ابلاغ معتبر انتخاب نشده است.');
      return;
    }

    const parsedDue = parseJalaliString(dueDate);
    if (!parsedDue) {
      setError('تاریخ آخرین مهلت اعتراض / اقدام معتبر انتخاب نشده است.');
      return;
    }

    const numericAmount = Number(
      toEnglishDigits(amountInput).replace(/[,\s]/g, '') || '0',
    );
    if (Number.isNaN(numericAmount) || numericAmount < 0) {
      setError('مبلغ مالیات باید عدد معتبر غیرمنفی باشد.');
      return;
    }

    setSaving(true);
    try {
      let attachmentMeta = existingAttachment;
      if (selectedFile) {
        const attachmentId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await saveAttachmentBlob(attachmentId, selectedFile);
        attachmentMeta = {
          id: attachmentId,
          fileName: selectedFile.name,
          mimeType: fileMimeFallback(selectedFile),
          size: selectedFile.size,
          uploadedAt: new Date().toISOString(),
        };
      }

      const nowIso = new Date().toISOString();
      const formatParsed = (p: {jy: number; jm: number; jd: number}) =>
        `${p.jy}/${String(p.jm).padStart(2, '0')}/${String(p.jd).padStart(2, '0')}`;

      onSave({
        id:
          initialCase?.id ??
          `case_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        businessId,
        fiscalYear,
        taxType,
        season: isSeasonalTax ? season : undefined,
        documentType,
        documentNumber: toEnglishDigits(documentNumber).trim(),
        issueDate: formatParsed(parsedIssue),
        notificationDate: formatParsed(parsedNotification),
        dueDate: formatParsed(parsedDue),
        amountRials: numericAmount,
        notes: notes.trim(),
        attachment: attachmentMeta,
        createdAt: initialCase?.createdAt ?? nowIso,
        updatedAt: nowIso,
      });
    } catch {
      setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-screen bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={initialCase ? 'پرونده مالیاتی' : 'ثبت پرونده مالیاتی جدید'}
    >
      {/* Full-Screen Top Header */}
      <header className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">{businessName}</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-teal-700 dark:text-teal-400">
              {initialCase
                ? isEditing
                  ? 'ویرایش پرونده'
                  : 'مشاهده پرونده'
                : 'پرونده جدید'}
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
            {initialCase
              ? 'مدیریت پرونده و اوراق مالیاتی'
              : 'ثبت پرونده و اوراق مالیاتی جدید'}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] shrink-0"
          aria-label="بستن صفحه ثبت پرونده"
        >
          <X className="w-4 h-4" />
          <span>بستن</span>
        </button>
      </header>

      {/* Scrollable Full-Screen Form Body */}
      <form
        id="full-screen-tax-case-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div
            className={`rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 space-y-6 ${
              !isEditing ? 'opacity-95' : ''
            }`}
          >
            {/* Field 1: Fiscal Year Searchable Dropdown */}
            <div className={!isEditing ? 'pointer-events-none opacity-80' : ''}>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                ۱. انتخاب سال مالی *
              </label>
              <FiscalYearCombobox
                value={fiscalYear}
                onChange={(yr) => setFiscalYear(yr)}
              />
            </div>

            {/* Field 2 & Field 3: Tax Type + Document Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  ۲. نوع مالیات *
                </label>
                <select
                  disabled={!isEditing}
                  value={taxType}
                  onChange={(e) => setTaxType(e.target.value as TaxType)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900 min-h-[46px]"
                >
                  {TAX_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  ۳. نوع اوراق مالیاتی *
                </label>
                <select
                  disabled={!isEditing}
                  value={documentType}
                  onChange={(e) =>
                    setDocumentType(e.target.value as TaxDocumentType)
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900 min-h-[46px]"
                >
                  {TAX_DOCUMENT_TYPES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Conditional Season Selector for Value Added Tax & POS Terminals Law */}
            {isSeasonalTax && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  انتخاب فصل ({taxType}) *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {TAX_SEASONS.map((s) => {
                    const active = season === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={!isEditing}
                        onClick={() => setSeason(s)}
                        className={`rounded-xl border py-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors min-h-[44px] ${
                          active
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                        } disabled:opacity-75`}
                      >
                        فصل {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Document Number & Amount */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  شماره برگه / ابلاغیه
                </label>
                <input
                  type="text"
                  dir="ltr"
                  disabled={!isEditing}
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="مثلاً: 1405-98241"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900 min-h-[46px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  مبلغ مالیات / استرداد (ریال)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  disabled={!isEditing}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900 min-h-[46px]"
                />
              </div>
            </div>

            {/* 3 Advanced Jalali Date Pickers */}
            <div
              className={`grid grid-cols-1 sm:grid-cols-3 gap-5 ${
                !isEditing ? 'pointer-events-none opacity-80' : ''
              }`}
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  تاریخ صدور *
                </label>
                <JalaliDatePicker
                  value={issueDate}
                  onChange={setIssueDate}
                  ariaLabel="انتخاب تاریخ صدور شمسی"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  تاریخ ابلاغ *
                </label>
                <JalaliDatePicker
                  value={notificationDate}
                  onChange={setNotificationDate}
                  ariaLabel="انتخاب تاریخ ابلاغ شمسی"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  آخرین مهلت اعتراض / اقدام *
                </label>
                <JalaliDatePicker
                  value={dueDate}
                  onChange={setDueDate}
                  ariaLabel="انتخاب آخرین مهلت اعتراض یا اقدام شمسی"
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                توضیحات و اقدامات لازم
              </label>
              <textarea
                rows={3}
                disabled={!isEditing}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="شرح خلاصه، نام ممیز یا مدارک مورد نیاز..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900"
              />
            </div>

            {/* Document / Image Attachment */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                ۴. ضمیمه تصویر یا فایل اوراق مالیاتی (JPG, PNG, PDF)
              </label>

              {selectedFile || existingAttachment ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/30 px-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Paperclip className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {selectedFile
                          ? selectedFile.name
                          : existingAttachment?.fileName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                        {toPersianDigits(
                          (
                            (selectedFile?.size ??
                              existingAttachment?.size ??
                              0) / 1024
                          ).toFixed(1),
                        )}{' '}
                        کیلوبایت
                      </p>
                    </div>
                  </div>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setExistingAttachment(undefined);
                      }}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/40"
                      aria-label="حذف فایل پیوست"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ) : (
                <label
                  className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-6 transition-colors ${
                    isEditing
                      ? 'cursor-pointer hover:border-teal-600'
                      : 'opacity-70 cursor-not-allowed'
                  }`}
                >
                  <Upload className="w-6 h-6 text-slate-400" />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {isEditing
                      ? 'برای انتخاب تصویر یا فایل PDF اوراق کلیک کنید'
                      : 'فایلی ضمیمه نشده است'}
                  </span>
                  {isEditing && (
                    <span className="text-[11px] text-slate-500">
                      حداکثر حجم مجاز: ۱۵ مگابایت
                    </span>
                  )}
                  <input
                    type="file"
                    disabled={!isEditing}
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </form>

      {/* Full-Screen Sticky Bottom Action Bar (Save / Edit / Delete) */}
      <footer className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-4">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Delete Action (available for existing cases) */}
          <div className="flex items-center gap-2">
            {initialCase && onDelete && (
              confirmDelete ? (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-3 py-1.5">
                  <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                    حذف قطعی پرونده؟
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(initialCase.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تایید حذف</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                  >
                    لغو
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف پرونده</span>
                </button>
              )
            )}
          </div>

          {/* Save / Edit / Cancel Actions */}
          <div className="flex items-center gap-2.5 mr-auto">
            {initialCase && !isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-6 py-2.5 text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
              >
                <Edit3 className="w-4 h-4" />
                <span>ویرایش پرونده</span>
              </button>
            ) : (
              <>
                {initialCase && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>حالت مشاهده</span>
                  </button>
                )}
                <button
                  type="submit"
                  form="full-screen-tax-case-form"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white px-6 py-2.5 text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'در حال ذخیره...'
                      : initialCase
                        ? 'ذخیره تغییرات'
                        : 'ذخیره پرونده'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
            >
              بستن
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

function fileMimeFallback(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}
