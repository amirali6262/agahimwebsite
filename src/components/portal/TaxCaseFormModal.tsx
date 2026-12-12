import React, {useState} from 'react';
import {
  Calculator,
  CalendarClock,
  Check,
  Copy,
  Edit3,
  Eye,
  FileText,
  FolderOpen,
  History,
  Lock,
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
  formatGroupedDigits,
  formatRials,
  getTodayJalali,
  getTodayJalaliString,
  parseGroupedNumber,
  parseJalaliString,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {saveAttachmentBlob} from '../../utils/storage';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {FiscalYearCombobox} from './FiscalYearCombobox';

interface TaxCaseFormModalProps {
  businessId: string;
  businessName: string;
  initialCase?: TaxCase | null;
  draftTemplate?: Partial<TaxCase> | null;
  initialEditMode?: boolean;
  deleteBlockedReason?: string;
  onClose: () => void;
  onSave: (taxCase: TaxCase) => void;
  onDelete?: (caseId: string) => void;
  onPreviewAttachment?: (attachment: AttachmentMeta) => void;
}

function computeDuePlus30Days(notificationStr: string): string {
  const parsed = parseJalaliString(notificationStr);
  if (!parsed) {
    const today = getTodayJalali();
    return addDaysToJalali(today.jy, today.jm, today.jd, 30);
  }
  return addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, 30);
}

export const TaxCaseFormModal: React.FC<TaxCaseFormModalProps> = ({
  businessId,
  businessName,
  initialCase,
  draftTemplate,
  initialEditMode = true,
  deleteBlockedReason,
  onClose,
  onSave,
  onDelete,
  onPreviewAttachment,
}) => {
  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();
  const seed = initialCase ?? draftTemplate ?? undefined;
  const previousAssessment =
    initialCase?.previousAssessment ?? draftTemplate?.previousAssessment;

  const initialNotification =
    initialCase?.notificationDate ??
    initialCase?.issueDate ??
    draftTemplate?.notificationDate ??
    todayStr;

  const [isEditing, setIsEditing] = useState<boolean>(
    initialCase ? initialEditMode : true,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Section 1: Identity & Classification
  const [fiscalYear, setFiscalYear] = useState<number>(
    seed?.fiscalYear ?? Math.min(1500, Math.max(1380, today.jy)),
  );
  const [taxType, setTaxType] = useState<TaxType>(
    seed?.taxType ?? TAX_TYPES[0],
  );
  const [season, setSeason] = useState<TaxSeason>(
    seed?.season ?? TAX_SEASONS[0],
  );
  const [documentType, setDocumentType] = useState<TaxDocumentType>(
    seed?.documentType ?? TAX_DOCUMENT_TYPES[0],
  );
  const [documentNumber, setDocumentNumber] = useState(
    initialCase?.documentNumber ?? draftTemplate?.documentNumber ?? '',
  );

  // Section 2: Dates (dueDate auto-calculated = notificationDate + 30 days)
  const [issueDate, setIssueDate] = useState(
    initialCase?.issueDate ?? draftTemplate?.issueDate ?? todayStr,
  );
  const [notificationDate, setNotificationDate] = useState(initialNotification);
  const [dueDate, setDueDate] = useState(
    computeDuePlus30Days(initialNotification),
  );

  // Section 4: Detailed Tax Assessment Calculation Fields (all mandatory, formatted 3-digit)
  const [taxableIncomeInput, setTaxableIncomeInput] = useState(
    initialCase?.taxableIncomeRials !== undefined
      ? String(initialCase.taxableIncomeRials)
      : '',
  );
  const [article105IncentiveInput, setArticle105IncentiveInput] = useState(
    initialCase?.article105IncentiveRials !== undefined
      ? String(initialCase.article105IncentiveRials)
      : '',
  );
  const [assessedTaxInput, setAssessedTaxInput] = useState(
    initialCase?.assessedTaxRials !== undefined
      ? String(initialCase.assessedTaxRials)
      : '',
  );
  const [taxPenaltiesInput, setTaxPenaltiesInput] = useState(
    initialCase?.taxPenaltiesRials !== undefined
      ? String(initialCase.taxPenaltiesRials)
      : '',
  );
  const [taxExemptionInput, setTaxExemptionInput] = useState(
    initialCase?.taxExemptionRials !== undefined
      ? String(initialCase.taxExemptionRials)
      : '',
  );
  const [paidTaxInput, setPaidTaxInput] = useState(
    initialCase?.paidTaxRials !== undefined
      ? String(initialCase.paidTaxRials)
      : '',
  );
  const [goodComplianceRewardInput, setGoodComplianceRewardInput] = useState(
    initialCase?.goodComplianceRewardRials !== undefined
      ? String(initialCase.goodComplianceRewardRials)
      : '',
  );
  const [taxDebtInput, setTaxDebtInput] = useState(
    initialCase?.taxDebtRials !== undefined
      ? String(initialCase.taxDebtRials)
      : initialCase?.amountRials !== undefined
        ? String(initialCase.amountRials)
        : '',
  );
  const [taxDebtManualOverride, setTaxDebtManualOverride] = useState<boolean>(
    initialCase?.taxDebtRials !== undefined,
  );

  // Section 3: Notes & Attachment (mandatory)
  const [notes, setNotes] = useState(initialCase?.notes ?? '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<
    AttachmentMeta | undefined
  >(initialCase?.attachment);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isSeasonalTax = SEASONAL_TAX_TYPES.includes(taxType);

  const handleNotificationDateChange = (nextDate: string) => {
    setNotificationDate(nextDate);
    setDueDate(computeDuePlus30Days(nextDate));
  };

  const computeTaxDebtDigits = (vals: {
    assessed: string;
    penalties: string;
    exemption: string;
    paid: string;
    reward: string;
  }) => {
    const hasAnyComponent = Boolean(
      vals.assessed ||
        vals.penalties ||
        vals.exemption ||
        vals.paid ||
        vals.reward,
    );
    if (!hasAnyComponent) return '';
    const total =
      (parseGroupedNumber(vals.assessed) ?? 0) +
      (parseGroupedNumber(vals.penalties) ?? 0) -
      ((parseGroupedNumber(vals.exemption) ?? 0) +
        (parseGroupedNumber(vals.paid) ?? 0) +
        (parseGroupedNumber(vals.reward) ?? 0));
    return String(Math.max(0, total));
  };

  const updateDebtComponent = (
    field: 'assessed' | 'penalties' | 'exemption' | 'paid' | 'reward',
    nextVal: string,
  ) => {
    const nextState = {
      assessed: field === 'assessed' ? nextVal : assessedTaxInput,
      penalties: field === 'penalties' ? nextVal : taxPenaltiesInput,
      exemption: field === 'exemption' ? nextVal : taxExemptionInput,
      paid: field === 'paid' ? nextVal : paidTaxInput,
      reward: field === 'reward' ? nextVal : goodComplianceRewardInput,
    };
    if (field === 'assessed') setAssessedTaxInput(nextVal);
    if (field === 'penalties') setTaxPenaltiesInput(nextVal);
    if (field === 'exemption') setTaxExemptionInput(nextVal);
    if (field === 'paid') setPaidTaxInput(nextVal);
    if (field === 'reward') setGoodComplianceRewardInput(nextVal);

    if (!taxDebtManualOverride) {
      setTaxDebtInput(computeTaxDebtDigits(nextState));
    }
  };

  const calculatedTaxDebtPreview = computeTaxDebtDigits({
    assessed: assessedTaxInput,
    penalties: taxPenaltiesInput,
    exemption: taxExemptionInput,
    paid: paidTaxInput,
    reward: goodComplianceRewardInput,
  });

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

    if (!fiscalYear || fiscalYear < 1380 || fiscalYear > 1500) {
      setError('انتخاب سال مالی معتبر الزامی است.');
      return;
    }

    if (isSeasonalTax && !season) {
      setError('انتخاب فصل برای این نوع مالیات الزامی است.');
      return;
    }

    if (!toEnglishDigits(documentNumber).trim()) {
      setError('وارد کردن شماره برگه / ابلاغیه الزامی است.');
      return;
    }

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

    const computedDue = computeDuePlus30Days(notificationDate);
    const parsedDue = parseJalaliString(computedDue);
    if (!parsedDue) {
      setError('تاریخ آخرین مهلت اعتراض / اقدام معتبر نیست.');
      return;
    }

    const parsedIncome = parseGroupedNumber(taxableIncomeInput);
    if (parsedIncome === undefined) {
      setError(
        'وارد کردن مبلغ درآمد مشمول مالیات الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
      );
      return;
    }

    const parsedIncentive = parseGroupedNumber(article105IncentiveInput);
    if (parsedIncentive === undefined) {
      setError(
        'وارد کردن مبلغ مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
      );
      return;
    }

    const parsedAssessed = parseGroupedNumber(assessedTaxInput);
    if (parsedAssessed === undefined) {
      setError(
        'وارد کردن مبلغ مالیات متعلق الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
      );
      return;
    }

    const parsedPenalties = parseGroupedNumber(taxPenaltiesInput);
    if (parsedPenalties === undefined) {
      setError(
        'وارد کردن مبلغ جرائم مالیاتی تا تاریخ صدور برگه تشخیص الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
      );
      return;
    }

    const parsedExemption = parseGroupedNumber(taxExemptionInput);
    if (parsedExemption === undefined) {
      setError(
        'وارد کردن مبلغ بخشودگی مالیاتی الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
      );
      return;
    }

    const parsedPaid = parseGroupedNumber(paidTaxInput);
    if (parsedPaid === undefined) {
      setError(
        'وارد کردن مبلغ مالیات پرداختی الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
      );
      return;
    }

    const parsedReward = parseGroupedNumber(goodComplianceRewardInput);
    if (parsedReward === undefined) {
      setError(
        'وارد کردن مبلغ جوائز خوش حسابی الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
      );
      return;
    }

    const parsedTaxDebt = parseGroupedNumber(taxDebtInput);
    if (parsedTaxDebt === undefined) {
      setError(
        'وارد کردن مبلغ بدهی مالیاتی الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
      );
      return;
    }

    if (!notes.trim()) {
      setError('وارد کردن توضیحات و اقدامات لازم الزامی است.');
      return;
    }

    if (!selectedFile && !existingAttachment) {
      setError('ضمیمه کردن تصویر یا فایل اوراق مالیاتی الزامی است.');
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

      const defaultStatus =
        documentType === 'برگ تشخیص'
          ? 'برگ تشخیص اولیه'
          : documentType === 'برگ قطعی'
            ? 'برگ قطعی صادره'
            : 'ثبت‌شده';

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
        amountRials: parsedTaxDebt,
        taxableIncomeRials: parsedIncome,
        article105IncentiveRials: parsedIncentive,
        assessedTaxRials: parsedAssessed,
        taxPenaltiesRials: parsedPenalties,
        taxExemptionRials: parsedExemption,
        paidTaxRials: parsedPaid,
        goodComplianceRewardRials: parsedReward,
        taxDebtRials: parsedTaxDebt,
        workflowStatus:
          initialCase?.workflowStatus ??
          draftTemplate?.workflowStatus ??
          defaultStatus,
        article238ObjectionDate:
          initialCase?.article238ObjectionDate ??
          draftTemplate?.article238ObjectionDate,
        boardObjectionDate:
          initialCase?.boardObjectionDate ?? draftTemplate?.boardObjectionDate,
        parentCaseId:
          initialCase?.parentCaseId ?? draftTemplate?.parentCaseId,
        previousAssessment,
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
      className="fixed inset-0 z-50 w-screen h-screen bg-slate-100/90 dark:bg-slate-950 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={initialCase ? 'پرونده مالیاتی' : 'ثبت پرونده مالیاتی جدید'}
    >
      {/* Full-Width Top Header */}
      <header className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        <div className="w-full max-w-[1520px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            </div>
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
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isEditing && (
              <span className="hidden md:inline-block text-xs text-slate-500 dark:text-slate-400">
                تکمیل تمامی فیلدهای ستاره‌دار (<span className="text-rose-600">*</span>) الزامی است
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
              aria-label="بستن صفحه ثبت پرونده"
            >
              <X className="w-4 h-4" />
              <span>بستن</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Full-Width Workspace */}
      <form
        id="full-screen-tax-case-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto"
      >
        <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-10 py-6 space-y-6">
          {error && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-5 py-3.5 text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {previousAssessment && (
            <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/25 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-amber-200 dark:border-amber-800/70">
                <div className="flex items-center gap-2.5">
                  <History className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      ارقام حفظ‌شده برگ تشخیص قبلی (مبنای توافق ماده ۲۳۸)
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 font-mono-num">
                      شماره برگه قبلی:{' '}
                      {previousAssessment.documentNumber
                        ? toPersianDigits(previousAssessment.documentNumber)
                        : '—'}{' '}
                      · صدور: {toPersianDigits(previousAssessment.issueDate)}
                      {previousAssessment.article238ObjectionDate
                        ? ` · تاریخ اعتراض ۲۳۸: ${toPersianDigits(previousAssessment.article238ObjectionDate)}`
                        : ''}
                    </p>
                  </div>
                </div>

                {isEditing && !initialCase && (
                  <button
                    type="button"
                    onClick={() => {
                      if (previousAssessment.taxableIncomeRials !== undefined) {
                        setTaxableIncomeInput(
                          String(previousAssessment.taxableIncomeRials),
                        );
                      }
                      if (
                        previousAssessment.article105IncentiveRials !== undefined
                      ) {
                        setArticle105IncentiveInput(
                          String(previousAssessment.article105IncentiveRials),
                        );
                      }
                      if (previousAssessment.assessedTaxRials !== undefined) {
                        setAssessedTaxInput(
                          String(previousAssessment.assessedTaxRials),
                        );
                      }
                      if (previousAssessment.taxPenaltiesRials !== undefined) {
                        setTaxPenaltiesInput(
                          String(previousAssessment.taxPenaltiesRials),
                        );
                      }
                      if (previousAssessment.taxExemptionRials !== undefined) {
                        setTaxExemptionInput(
                          String(previousAssessment.taxExemptionRials),
                        );
                      }
                      if (previousAssessment.paidTaxRials !== undefined) {
                        setPaidTaxInput(String(previousAssessment.paidTaxRials));
                      }
                      if (
                        previousAssessment.goodComplianceRewardRials !==
                        undefined
                      ) {
                        setGoodComplianceRewardInput(
                          String(previousAssessment.goodComplianceRewardRials),
                        );
                      }
                      if (previousAssessment.taxDebtRials !== undefined) {
                        setTaxDebtManualOverride(false);
                        setTaxDebtInput(String(previousAssessment.taxDebtRials));
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 px-3 py-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100/60"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی ارقام قبلی برای اصلاح</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    درآمد مشمول قبلی
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {previousAssessment.taxableIncomeRials !== undefined
                      ? formatRials(previousAssessment.taxableIncomeRials)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    مشوق تبصره ۷ م ۱۰۵
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {previousAssessment.article105IncentiveRials !== undefined
                      ? formatRials(previousAssessment.article105IncentiveRials)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    مالیات متعلق قبلی
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {previousAssessment.assessedTaxRials !== undefined
                      ? formatRials(previousAssessment.assessedTaxRials)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    جرائم مالیاتی قبلی
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {previousAssessment.taxPenaltiesRials !== undefined
                      ? formatRials(previousAssessment.taxPenaltiesRials)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    بخشودگی قبلی
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {previousAssessment.taxExemptionRials !== undefined
                      ? formatRials(previousAssessment.taxExemptionRials)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    مالیات پرداختی قبلی
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {previousAssessment.paidTaxRials !== undefined
                      ? formatRials(previousAssessment.paidTaxRials)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    جوائز خوش حسابی
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {previousAssessment.goodComplianceRewardRials !== undefined
                      ? formatRials(previousAssessment.goodComplianceRewardRials)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    بدهی مالیاتی قبلی
                  </p>
                  <p className="font-extrabold text-amber-800 dark:text-amber-300 tabular-nums mt-0.5">
                    {formatRials(
                      previousAssessment.taxDebtRials ??
                        previousAssessment.amountRials,
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Full-Width Responsive Two-Zone Enterprise Layout */}
          <div
            className={`grid grid-cols-1 xl:grid-cols-12 gap-6 items-start ${
              !isEditing ? 'opacity-95' : ''
            }`}
          >
            {/* RIGHT COLUMN (5/12 on xl): Identity, Dates, Notes & Attachment */}
            <div className="xl:col-span-5 space-y-6">
              {/* Group 1: Classification & Document Metadata */}
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      ۱. مشخصات پایه و طبقه‌بندی پرونده
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className={!isEditing ? 'pointer-events-none opacity-80' : ''}>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      انتخاب سال مالی <span className="text-rose-600">*</span>
                    </label>
                    <FiscalYearCombobox
                      value={fiscalYear}
                      onChange={(yr) => setFiscalYear(yr)}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      نوع مالیات <span className="text-rose-600">*</span>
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
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      نوع اوراق مالیاتی <span className="text-rose-600">*</span>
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

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      شماره برگه / ابلاغیه <span className="text-rose-600">*</span>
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
                </div>

                {/* Conditional Season Selector */}
                {isSeasonalTax && (
                  <div className="pt-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      انتخاب فصل ({taxType}) <span className="text-rose-600">*</span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {TAX_SEASONS.map((s) => {
                        const active = season === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            disabled={!isEditing}
                            onClick={() => setSeason(s)}
                            className={`rounded-xl border py-2 px-3 text-xs font-semibold transition-colors min-h-[42px] ${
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
              </section>

              {/* Group 2: Legal Dates & Auto-Calculated 30-Day Objection Deadline */}
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      ۲. تاریخ‌های قانونی و مهلت اعتراض
                    </h3>
                  </div>
                </div>

                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${
                    !isEditing ? 'pointer-events-none opacity-80' : ''
                  }`}
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      تاریخ صدور <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      value={issueDate}
                      onChange={setIssueDate}
                      ariaLabel="انتخاب تاریخ صدور شمسی"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      تاریخ ابلاغ <span className="text-rose-600">*</span>
                    </label>
                    <JalaliDatePicker
                      value={notificationDate}
                      onChange={handleNotificationDateChange}
                      ariaLabel="انتخاب تاریخ ابلاغ شمسی"
                    />
                  </div>
                </div>

                {/* Auto-calculated 30-day Deadline */}
                <div className="rounded-xl border border-teal-200 dark:border-teal-800/80 bg-teal-50/60 dark:bg-teal-950/30 p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-teal-900 dark:text-teal-300">
                      آخرین مهلت اعتراض / اقدام <span className="text-rose-600">*</span>
                    </p>
                    <p className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                      محاسبه خودکار بر اساس مهلت قانونی ۳۰ روز پس از تاریخ ابلاغ
                    </p>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 px-3.5 py-2 font-mono-num text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {toPersianDigits(dueDate)}
                  </div>
                </div>
              </section>

              {/* Group 3: Notes & Mandatory File Attachment */}
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Paperclip className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      ۳. توضیحات و پیوست اوراق مالیاتی
                    </h3>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    توضیحات و اقدامات لازم <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={3}
                    disabled={!isEditing}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="شرح خلاصه، نام ممیز، شماره پرونده مالیاتی یا مدارک مورد نیاز..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    ضمیمه تصویر یا فایل اوراق مالیاتی (JPG, PNG, PDF){' '}
                    <span className="text-rose-600">*</span>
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
                      <div className="flex items-center gap-2 shrink-0">
                        {existingAttachment &&
                          !selectedFile &&
                          onPreviewAttachment && (
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewAttachment(existingAttachment)
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>مشاهده</span>
                            </button>
                          )}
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
                    </div>
                  ) : (
                    <label
                      className={`flex items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-4 transition-colors ${
                        isEditing
                          ? 'cursor-pointer hover:border-teal-600'
                          : 'opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <Upload className="w-5 h-5 text-slate-400 shrink-0" />
                      <div className="text-right">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {isEditing
                            ? 'انتخاب تصویر یا فایل PDF اوراق مالیاتی (الزامی)'
                            : 'فایلی ضمیمه نشده است'}
                        </p>
                        {isEditing && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            حداکثر حجم مجاز: ۱۵ مگابایت
                          </p>
                        )}
                      </div>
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
              </section>
            </div>

            {/* LEFT COLUMN (7/12 on xl): Detailed Financial & Tax Assessment Calculation */}
            <div className="xl:col-span-7">
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      ۴. اقلام مالی و جدول محاسبه بدهی مالیاتی
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    تمامی مبالغ به ریال و با جداکننده سه‌رقمی (در صورت نداشتن، عدد ۰ وارد کنید)
                  </span>
                </div>

                {/* Primary Assessment & Additions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      درآمد مشمول مالیات <span className="text-rose-600">*</span>
                    </label>
                    <FormattedNumberInput
                      value={taxableIncomeInput}
                      onChange={setTaxableIncomeInput}
                      disabled={!isEditing}
                      ariaLabel="درآمد مشمول مالیات"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم{' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <FormattedNumberInput
                      value={article105IncentiveInput}
                      onChange={setArticle105IncentiveInput}
                      disabled={!isEditing}
                      ariaLabel="مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      مالیات متعلق <span className="text-rose-600">*</span>
                    </label>
                    <FormattedNumberInput
                      value={assessedTaxInput}
                      onChange={(val) => updateDebtComponent('assessed', val)}
                      disabled={!isEditing}
                      ariaLabel="مالیات متعلق"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      اضافه می‌شود: جرائم مالیاتی تا تاریخ صدور برگه تشخیص{' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <FormattedNumberInput
                      value={taxPenaltiesInput}
                      onChange={(val) => updateDebtComponent('penalties', val)}
                      disabled={!isEditing}
                      ariaLabel="اضافه می‌شود جرائم مالیاتی تا تاریخ صدور برگه تشخیص"
                    />
                  </div>
                </div>

                {/* Deductions Group: کسر می‌شود */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-rose-700 dark:text-rose-400">
                      کسر می‌شود:
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      مجموع موارد کاهنده مالیات
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        بخشودگی مالیاتی <span className="text-rose-600">*</span>
                      </label>
                      <FormattedNumberInput
                        value={taxExemptionInput}
                        onChange={(val) =>
                          updateDebtComponent('exemption', val)
                        }
                        disabled={!isEditing}
                        ariaLabel="بخشودگی مالیاتی"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        مالیات پرداختی <span className="text-rose-600">*</span>
                      </label>
                      <FormattedNumberInput
                        value={paidTaxInput}
                        onChange={(val) => updateDebtComponent('paid', val)}
                        disabled={!isEditing}
                        ariaLabel="مالیات پرداختی"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        جوائز خوش حسابی <span className="text-rose-600">*</span>
                      </label>
                      <FormattedNumberInput
                        value={goodComplianceRewardInput}
                        onChange={(val) => updateDebtComponent('reward', val)}
                        disabled={!isEditing}
                        ariaLabel="جوائز خوش حسابی"
                      />
                    </div>
                  </div>
                </div>

                {/* Final Tax Debt Row */}
                <div className="rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="block text-sm font-extrabold text-teal-950 dark:text-teal-200">
                        بدهی مالیاتی <span className="text-rose-600">*</span>
                      </label>
                      <p className="text-[11px] text-teal-800/80 dark:text-teal-400 mt-0.5">
                        مالیات متعلق + جرائم مالیاتی − (بخشودگی + پرداختی + جوائز خوش حسابی)
                      </p>
                    </div>
                    {isEditing && calculatedTaxDebtPreview !== '' && (
                      <button
                        type="button"
                        onClick={() => {
                          setTaxDebtManualOverride(false);
                          setTaxDebtInput(calculatedTaxDebtPreview);
                        }}
                        className="rounded-lg bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 px-3 py-1.5 text-[11px] font-bold text-teal-800 dark:text-teal-300 hover:bg-teal-100/60"
                      >
                        محاسبه خودکار ({formatGroupedDigits(calculatedTaxDebtPreview)} ریال)
                      </button>
                    )}
                  </div>
                  <FormattedNumberInput
                    value={taxDebtInput}
                    onChange={(val) => {
                      setTaxDebtManualOverride(val !== '');
                      setTaxDebtInput(val);
                    }}
                    disabled={!isEditing}
                    ariaLabel="بدهی مالیاتی"
                    className="font-extrabold border-teal-300 dark:border-teal-800"
                  />
                </div>
              </section>
            </div>
          </div>
        </div>
      </form>

      {/* Full-Width Sticky Bottom Action Bar */}
      <footer className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-10 py-3.5">
        <div className="w-full max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Delete Action (only when allowed by tax chain rules) */}
          <div className="flex items-center gap-2">
            {initialCase && deleteBlockedReason ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs text-slate-500 dark:text-slate-400">
                <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{deleteBlockedReason}</span>
              </div>
            ) : (
              initialCase &&
              onDelete &&
              (confirmDelete ? (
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
              ))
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
