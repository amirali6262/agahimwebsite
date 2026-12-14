import React, {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Calculator,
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

  // Section 3: Notes & Attachment (optional)
  const [notes, setNotes] = useState(initialCase?.notes ?? '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<
    AttachmentMeta | undefined
  >(initialCase?.attachment);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingSaveCase, setPendingSaveCase] = useState<TaxCase | null>(null);
  const hasCompletedSaveRef = useRef(false);

  useEffect(() => {
    if (!pendingSaveCase) return;
    const timer = window.setTimeout(() => {
      if (!hasCompletedSaveRef.current) {
        hasCompletedSaveRef.current = true;
        onSave(pendingSaveCase);
      }
    }, 2050);
    return () => window.clearTimeout(timer);
  }, [pendingSaveCase, onSave]);

  const isSeasonalTax = SEASONAL_TAX_TYPES.includes(taxType);
  const isDetailedAssessmentDoc =
    documentType === 'برگ تشخیص' || documentType === 'برگ قطعی';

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
    if (!isEditing || saving || pendingSaveCase) return;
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

    let parsedIncome: number | undefined;
    let parsedIncentive: number | undefined;
    let parsedAssessed: number | undefined;
    let parsedPenalties: number | undefined;
    let parsedExemption: number | undefined;
    let parsedPaid: number | undefined;
    let parsedReward: number | undefined;
    let parsedTaxDebt: number;

    if (isDetailedAssessmentDoc) {
      parsedIncome = parseGroupedNumber(taxableIncomeInput);
      if (parsedIncome === undefined) {
        setError(
          'وارد کردن مبلغ درآمد مشمول مالیات الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
        );
        return;
      }

      parsedIncentive = parseGroupedNumber(article105IncentiveInput);
      if (parsedIncentive === undefined) {
        setError(
          'وارد کردن مبلغ مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
        );
        return;
      }

      parsedAssessed = parseGroupedNumber(assessedTaxInput);
      if (parsedAssessed === undefined) {
        setError(
          'وارد کردن مبلغ مالیات متعلق الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
        );
        return;
      }

      parsedPenalties = parseGroupedNumber(taxPenaltiesInput);
      if (parsedPenalties === undefined) {
        setError(
          'وارد کردن مبلغ جرائم مالیاتی تا تاریخ صدور برگه تشخیص الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
        );
        return;
      }

      parsedExemption = parseGroupedNumber(taxExemptionInput);
      if (parsedExemption === undefined) {
        setError(
          'وارد کردن مبلغ بخشودگی مالیاتی الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
        );
        return;
      }

      parsedPaid = parseGroupedNumber(paidTaxInput);
      if (parsedPaid === undefined) {
        setError(
          'وارد کردن مبلغ مالیات پرداختی الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
        );
        return;
      }

      parsedReward = parseGroupedNumber(goodComplianceRewardInput);
      if (parsedReward === undefined) {
        setError(
          'وارد کردن مبلغ جوائز خوش حسابی الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
        );
        return;
      }

      const debtVal = parseGroupedNumber(taxDebtInput);
      if (debtVal === undefined) {
        setError(
          'وارد کردن مبلغ بدهی مالیاتی الزامی است (در صورت نداشتن، عدد ۰ وارد کنید).',
        );
        return;
      }
      parsedTaxDebt = debtVal;
    } else if (documentType === 'برگ استرداد') {
      const refundVal = parseGroupedNumber(taxDebtInput);
      if (refundVal === undefined) {
        setError('وارد کردن مبلغ استرداد الزامی است.');
        return;
      }
      parsedTaxDebt = refundVal;
    } else if (documentType === 'برگ اجرایی') {
      const execVal = parseGroupedNumber(taxDebtInput);
      if (execVal === undefined) {
        setError('وارد کردن مبلغ بدهی برگه اجرایی الزامی است.');
        return;
      }
      parsedTaxDebt = execVal;
      parsedPenalties = parseGroupedNumber(taxPenaltiesInput);
    } else {
      // دعوت‌نامه ارائه مدارک
      parsedTaxDebt = parseGroupedNumber(taxDebtInput) ?? 0;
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

      const builtCase: TaxCase = {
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
        boardInviteNumber:
          initialCase?.boardInviteNumber ?? draftTemplate?.boardInviteNumber,
        boardInviteNotificationDate:
          initialCase?.boardInviteNotificationDate ??
          draftTemplate?.boardInviteNotificationDate,
        boardHearingDate:
          initialCase?.boardHearingDate ?? draftTemplate?.boardHearingDate,
        boardHearingTime:
          initialCase?.boardHearingTime ?? draftTemplate?.boardHearingTime,
        expertOrderNumber:
          initialCase?.expertOrderNumber ?? draftTemplate?.expertOrderNumber,
        expertOrderDate:
          initialCase?.expertOrderDate ?? draftTemplate?.expertOrderDate,
        expertName: initialCase?.expertName ?? draftTemplate?.expertName,
        boardVerdictNumber:
          initialCase?.boardVerdictNumber ?? draftTemplate?.boardVerdictNumber,
        boardVerdictDate:
          initialCase?.boardVerdictDate ?? draftTemplate?.boardVerdictDate,
        parentCaseId:
          initialCase?.parentCaseId ?? draftTemplate?.parentCaseId,
        previousAssessment,
        notes: notes.trim(),
        attachment: attachmentMeta,
        stageAttachments:
          initialCase?.stageAttachments ?? draftTemplate?.stageAttachments,
        createdAt: initialCase?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      hasCompletedSaveRef.current = false;
      setPendingSaveCase(builtCase);
    } catch {
      setError('ذخیره‌سازی فایل پیوست با خطا مواجه شد.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-dvh bg-slate-100/95 dark:bg-slate-950 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={initialCase ? 'پرونده مالیاتی' : 'ثبت پرونده مالیاتی جدید'}
    >
      {/* Full-Width Ultra-Compact Header (44px) */}
      <header className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 lg:px-6 h-11 flex items-center justify-between gap-3">
        <div className="w-full flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0 min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {initialCase
                  ? 'مدیریت پرونده و اوراق مالیاتی'
                  : 'ثبت پرونده و اوراق مالیاتی جدید'}
              </h2>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">
                |
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {businessName} ·{' '}
                <span className="font-semibold text-teal-700 dark:text-teal-400">
                  {initialCase
                    ? isEditing
                      ? 'در حال ویرایش'
                      : 'حالت مشاهده'
                    : 'پرونده جدید'}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isEditing && (
              <span className="hidden md:inline-block text-[11px] text-slate-500 dark:text-slate-400">
                تکمیل تمامی فیلدهای ستاره‌دار (<span className="text-rose-600">*</span>) الزامی است
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 h-7"
              aria-label="بستن صفحه ثبت پرونده"
            >
              <X className="w-3.5 h-3.5" />
              <span>بستن</span>
            </button>
          </div>
        </div>
      </header>

      {/* Single-Page Full-Width Cockpit Workspace (All fields visible without vertical scroll on desktop) */}
      <form
        id="full-screen-tax-case-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col"
      >
        <div
          className={`w-full flex-1 px-3 sm:px-5 lg:px-6 py-2 flex flex-col gap-2 ${
            !isEditing ? 'opacity-95' : ''
          }`}
        >
          {error && (
            <div className="shrink-0 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {previousAssessment && (
            <div className="shrink-0 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/25 px-3 py-1.5 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                  <h3 className="text-[11px] font-extrabold text-slate-900 dark:text-white">
                    ارقام حفظ‌شده برگ تشخیص قبلی (شماره:{' '}
                    {previousAssessment.documentNumber
                      ? toPersianDigits(previousAssessment.documentNumber)
                      : '—'}
                    {' · '}صدور: {toPersianDigits(previousAssessment.issueDate)})
                  </h3>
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
                    className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100/60"
                  >
                    <Copy className="w-3 h-3" />
                    <span>کپی ارقام قبلی</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-x-2 gap-y-0.5 text-[10px]">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">درآمد مشمول: </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {previousAssessment.taxableIncomeRials !== undefined
                      ? formatRials(previousAssessment.taxableIncomeRials)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">مشوق م ۱۰۵: </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {previousAssessment.article105IncentiveRials !== undefined
                      ? formatRials(previousAssessment.article105IncentiveRials)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">مالیات متعلق: </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {previousAssessment.assessedTaxRials !== undefined
                      ? formatRials(previousAssessment.assessedTaxRials)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">جرائم: </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {previousAssessment.taxPenaltiesRials !== undefined
                      ? formatRials(previousAssessment.taxPenaltiesRials)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">بخشودگی: </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {previousAssessment.taxExemptionRials !== undefined
                      ? formatRials(previousAssessment.taxExemptionRials)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">پرداختی: </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {previousAssessment.paidTaxRials !== undefined
                      ? formatRials(previousAssessment.paidTaxRials)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">جوائز: </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {previousAssessment.goodComplianceRewardRials !== undefined
                      ? formatRials(previousAssessment.goodComplianceRewardRials)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">بدهی قبلی: </span>
                  <span className="font-extrabold text-amber-800 dark:text-amber-300 tabular-nums">
                    {formatRials(
                      previousAssessment.taxDebtRials ??
                        previousAssessment.amountRials,
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* BAND 1: Unified Classification & Legal Dates in a Single 7-Column Row (~96px height) */}
          <section className="shrink-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2.5 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5 min-w-0">
                <FolderOpen className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  ۱. مشخصات پایه، طبقه‌بندی پرونده و تاریخ‌های قانونی
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {isSeasonalTax && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      انتخاب فصل <span className="text-rose-600">*</span>:
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {TAX_SEASONS.map((s) => {
                        const active = season === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            disabled={!isEditing}
                            onClick={() => setSeason(s)}
                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                            } disabled:opacity-75`}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <span className="hidden sm:inline text-[10px] font-semibold text-teal-700 dark:text-teal-400">
                  مهلت خودکار: ۳۰ روز پس از تاریخ ابلاغ
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
              <div
                className={`min-w-0 ${!isEditing ? 'pointer-events-none opacity-80' : ''}`}
              >
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                  انتخاب سال مالی <span className="text-rose-600">*</span>
                </label>
                <FiscalYearCombobox
                  compact
                  value={fiscalYear}
                  onChange={(yr) => setFiscalYear(yr)}
                />
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                  نوع مالیات <span className="text-rose-600">*</span>
                </label>
                <select
                  disabled={!isEditing}
                  value={taxType}
                  onChange={(e) => setTaxType(e.target.value as TaxType)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900 min-h-[36px]"
                >
                  {TAX_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                  نوع اوراق مالیاتی <span className="text-rose-600">*</span>
                </label>
                <select
                  disabled={!isEditing}
                  value={documentType}
                  onChange={(e) =>
                    setDocumentType(e.target.value as TaxDocumentType)
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900 min-h-[36px]"
                >
                  {TAX_DOCUMENT_TYPES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                  شماره برگه / ابلاغیه <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  disabled={!isEditing}
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="1405-98241"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900 min-h-[36px]"
                />
              </div>

              <div
                className={`min-w-0 ${!isEditing ? 'pointer-events-none opacity-80' : ''}`}
              >
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                  تاریخ صدور <span className="text-rose-600">*</span>
                </label>
                <JalaliDatePicker
                  compact
                  value={issueDate}
                  onChange={setIssueDate}
                  ariaLabel="انتخاب تاریخ صدور شمسی"
                />
              </div>

              <div
                className={`min-w-0 ${!isEditing ? 'pointer-events-none opacity-80' : ''}`}
              >
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                  تاریخ ابلاغ <span className="text-rose-600">*</span>
                </label>
                <JalaliDatePicker
                  compact
                  popoverAlign="left"
                  value={notificationDate}
                  onChange={handleNotificationDateChange}
                  ariaLabel="انتخاب تاریخ ابلاغ شمسی"
                />
              </div>

              <div className="min-w-0">
                <label
                  title="آخرین مهلت اعتراض / اقدام"
                  className="block text-[11px] font-semibold text-teal-800 dark:text-teal-300 mb-1 truncate"
                >
                  آخرین مهلت اعتراض / اقدام <span className="text-rose-600">*</span>
                </label>
                <div
                  aria-label="آخرین مهلت اعتراض یا اقدام محاسبه شده"
                  className="w-full rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/35 px-2.5 py-1.5 min-h-[36px] flex items-center justify-between gap-1.5"
                >
                  <span className="font-mono-num text-xs sm:text-sm font-extrabold text-teal-950 dark:text-teal-200 tabular-nums truncate">
                    {toPersianDigits(dueDate)}
                  </span>
                  <span className="hidden xl:inline text-[10px] font-bold text-teal-700 dark:text-teal-400 shrink-0">
                    ۳۰ روزه
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* BAND 2: Financials (9 cols) + Notes & Attachment (3 cols) Side by Side (~215px height) */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch w-full min-h-0">
            {/* Group 2: Smart Progressive Financial Panel by Document Type (9 cols on lg) */}
            <section className="lg:col-span-9 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2.5 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {isDetailedAssessmentDoc
                      ? '۲. اقلام مالی و جدول محاسبه بدهی مالیاتی'
                      : `۲. اطلاعات مالی مختص «${documentType}»`}
                  </h3>
                </div>
                <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                  {isDetailedAssessmentDoc
                    ? 'مبالغ به ریال با جداکننده سه‌رقمی (در صورت نداشتن، عدد ۰ وارد کنید)'
                    : 'فقط اقلام مرتبط با این نوع برگه نمایش داده می‌شوند'}
                </span>
              </div>

              {isDetailedAssessmentDoc ? (
                <>
                  {/* Row A: All 4 Primary Assessment & Additions in a single 4-column row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <div className="min-w-0">
                      <label className="flex items-end min-h-[26px] text-[11px] leading-tight font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        <span>
                          درآمد مشمول مالیات{' '}
                          <span className="text-rose-600">*</span>
                        </span>
                      </label>
                      <FormattedNumberInput
                        compact
                        value={taxableIncomeInput}
                        onChange={setTaxableIncomeInput}
                        disabled={!isEditing}
                        ariaLabel="درآمد مشمول مالیات"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="flex items-end min-h-[26px] text-[11px] leading-tight font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        <span>
                          مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم{' '}
                          <span className="text-rose-600">*</span>
                        </span>
                      </label>
                      <FormattedNumberInput
                        compact
                        value={article105IncentiveInput}
                        onChange={setArticle105IncentiveInput}
                        disabled={!isEditing}
                        ariaLabel="مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="flex items-end min-h-[26px] text-[11px] leading-tight font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        <span>
                          مالیات متعلق <span className="text-rose-600">*</span>
                        </span>
                      </label>
                      <FormattedNumberInput
                        compact
                        value={assessedTaxInput}
                        onChange={(val) => updateDebtComponent('assessed', val)}
                        disabled={!isEditing}
                        ariaLabel="مالیات متعلق"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="flex items-end min-h-[26px] text-[11px] leading-tight font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        <span>
                          اضافه می‌شود: جرائم مالیاتی تا تاریخ صدور برگه تشخیص{' '}
                          <span className="text-rose-600">*</span>
                        </span>
                      </label>
                      <FormattedNumberInput
                        compact
                        value={taxPenaltiesInput}
                        onChange={(val) =>
                          updateDebtComponent('penalties', val)
                        }
                        disabled={!isEditing}
                        ariaLabel="اضافه می‌شود جرائم مالیاتی تا تاریخ صدور برگه تشخیص"
                      />
                    </div>
                  </div>

                  {/* Row B: Deductions (8 cols) + Final Tax Debt (4 cols) Side by Side */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch">
                    {/* Deductions Group: کسر می‌شود */}
                    <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-2.5 py-2 flex flex-col justify-between gap-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-rose-700 dark:text-rose-400">
                          کسر می‌شود:
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          مجموع اقلام کاهنده مالیات
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="min-w-0">
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                            بخشودگی مالیاتی{' '}
                            <span className="text-rose-600">*</span>
                          </label>
                          <FormattedNumberInput
                            compact
                            value={taxExemptionInput}
                            onChange={(val) =>
                              updateDebtComponent('exemption', val)
                            }
                            disabled={!isEditing}
                            ariaLabel="بخشودگی مالیاتی"
                          />
                        </div>

                        <div className="min-w-0">
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                            مالیات پرداختی{' '}
                            <span className="text-rose-600">*</span>
                          </label>
                          <FormattedNumberInput
                            compact
                            value={paidTaxInput}
                            onChange={(val) => updateDebtComponent('paid', val)}
                            disabled={!isEditing}
                            ariaLabel="مالیات پرداختی"
                          />
                        </div>

                        <div className="min-w-0">
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 truncate">
                            جوائز خوش حسابی{' '}
                            <span className="text-rose-600">*</span>
                          </label>
                          <FormattedNumberInput
                            compact
                            value={goodComplianceRewardInput}
                            onChange={(val) =>
                              updateDebtComponent('reward', val)
                            }
                            disabled={!isEditing}
                            ariaLabel="جوائز خوش حسابی"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Final Tax Debt Card */}
                    <div className="lg:col-span-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/75 dark:bg-teal-950/35 px-2.5 py-2 flex flex-col justify-between gap-1.5 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <label className="text-xs font-extrabold text-teal-950 dark:text-teal-200">
                          بدهی مالیاتی <span className="text-rose-600">*</span>
                        </label>
                        {isEditing && calculatedTaxDebtPreview !== '' && (
                          <button
                            type="button"
                            onClick={() => {
                              setTaxDebtManualOverride(false);
                              setTaxDebtInput(calculatedTaxDebtPreview);
                            }}
                            className="rounded-md bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 dark:text-teal-300 hover:bg-teal-100/60"
                          >
                            خودکار (
                            {formatGroupedDigits(calculatedTaxDebtPreview)})
                          </button>
                        )}
                      </div>

                      <FormattedNumberInput
                        compact
                        value={taxDebtInput}
                        onChange={(val) => {
                          setTaxDebtManualOverride(val !== '');
                          setTaxDebtInput(val);
                        }}
                        disabled={!isEditing}
                        ariaLabel="بدهی مالیاتی"
                        className="font-extrabold border-teal-300 dark:border-teal-800"
                      />

                      <p className="text-[10px] text-teal-800/80 dark:text-teal-400 truncate">
                        مالیات متعلق + جرائم − (بخشودگی + پرداختی + جوائز)
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col justify-center gap-3 py-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/30 px-3.5 py-3 space-y-1.5">
                      <label className="block text-xs font-extrabold text-teal-950 dark:text-teal-200">
                        {documentType === 'برگ استرداد'
                          ? 'مبلغ درخواستی استرداد (ریال)'
                          : documentType === 'برگ اجرایی'
                            ? 'مبلغ بدهی موضوع برگه اجرایی (ریال)'
                            : 'مبلغ برآوردی / مورد بررسی (ریال)'}{' '}
                        {documentType !== 'دعوت‌نامه ارائه مدارک' ? (
                          <span className="text-rose-600">*</span>
                        ) : (
                          <span className="text-[10px] font-normal text-slate-500">
                            (اختیاری)
                          </span>
                        )}
                      </label>
                      <FormattedNumberInput
                        compact
                        value={taxDebtInput}
                        onChange={(val) => {
                          setTaxDebtManualOverride(val !== '');
                          setTaxDebtInput(val);
                        }}
                        disabled={!isEditing}
                        ariaLabel="مبلغ برگه مالیاتی"
                        className="font-extrabold border-teal-300 dark:border-teal-800"
                      />
                    </div>

                    {documentType === 'برگ اجرایی' ? (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3.5 py-3 space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          هزینه و جرائم اجرایی{' '}
                          <span className="text-[10px] font-normal text-slate-400">
                            (اختیاری)
                          </span>
                        </label>
                        <FormattedNumberInput
                          compact
                          value={taxPenaltiesInput}
                          onChange={(val) => setTaxPenaltiesInput(val)}
                          disabled={!isEditing}
                          ariaLabel="هزینه و جرائم اجرایی"
                        />
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3.5 py-3 flex flex-col justify-center">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {documentType === 'برگ استرداد'
                            ? 'ثبت سریع مطالبه استرداد مالیات'
                            : 'یادآور خودکار مهلت ارائه مدارک'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {documentType === 'برگ استرداد'
                            ? 'فیلدهای غیرمرتبط با استرداد به‌صورت هوشمند پنهان شده‌اند تا ثبت برگه سریع‌تر انجام شود.'
                            : 'تاریخ حضور یا مهلت قانونی ۳۰ روزه بر اساس تاریخ ابلاغ محاسبه شده و در کارتابل هشدار نمایش داده می‌شود.'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Group 3: Notes & Optional File Attachment (3 cols on lg) */}
            <section className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2.5 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 pb-1 border-b border-slate-100 dark:border-slate-800 shrink-0">
                <Paperclip className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  ۳. توضیحات و پیوست اوراق
                </h3>
              </div>

              <div className="flex-1 flex flex-col min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  توضیحات و اقدامات لازم{' '}
                  <span className="text-[10px] font-normal text-slate-400">
                    (اختیاری)
                  </span>
                </label>
                <textarea
                  rows={2}
                  disabled={!isEditing}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="نام ممیز، شماره پرونده یا مدارک مورد نیاز..."
                  className="w-full flex-1 min-h-[60px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 dark:disabled:bg-slate-900 resize-none"
                />
              </div>

              <div className="shrink-0 flex flex-col min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  ضمیمه تصویر یا فایل اوراق{' '}
                  <span className="text-[10px] font-normal text-slate-400">
                    (اختیاری)
                  </span>
                </label>

                {selectedFile || existingAttachment ? (
                  <div className="min-h-[56px] flex items-center justify-between gap-1.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/30 px-2.5 py-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Paperclip className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                          {selectedFile
                            ? selectedFile.name
                            : existingAttachment?.fileName}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num">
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
                    <div className="flex items-center gap-1 shrink-0">
                      {existingAttachment &&
                        !selectedFile &&
                        onPreviewAttachment && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewAttachment(existingAttachment)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 px-2 py-1 text-[10px] font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50"
                          >
                            <Eye className="w-3 h-3" />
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
                          className="p-1 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/40"
                          aria-label="حذف فایل پیوست"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <label
                    className={`min-h-[56px] flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 transition-colors ${
                      isEditing
                        ? 'cursor-pointer hover:border-teal-600'
                        : 'opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                    <div className="min-w-0 text-right">
                      <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                        {isEditing
                          ? 'انتخاب تصویر یا PDF (اختیاری)'
                          : 'فایلی ضمیمه نشده'}
                      </p>
                      {isEditing && (
                        <p className="text-[10px] text-slate-500 truncate">
                          حداکثر ۱۵ مگابایت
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
        </div>
      </form>

      {/* Full-Width Compact Sticky Bottom Action Bar (48px) */}
      <footer className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-3 sm:px-5 lg:px-6 py-1.5">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          {/* Delete Action (only when allowed by tax chain rules) */}
          <div className="flex items-center gap-2">
            {initialCase && deleteBlockedReason ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1 text-xs text-slate-500 dark:text-slate-400">
                <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{deleteBlockedReason}</span>
              </div>
            ) : (
              initialCase &&
              onDelete &&
              (confirmDelete ? (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-3 py-1">
                  <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                    حذف قطعی پرونده؟
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(initialCase.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تایید حذف</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs text-slate-700 dark:text-slate-300"
                  >
                    لغو
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors min-h-[36px]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف پرونده</span>
                </button>
              ))
            )}
          </div>

          {/* Save / Edit / Cancel Actions */}
          <div className="flex items-center gap-2 mr-auto">
            {initialCase && !isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-5 py-1.5 text-xs sm:text-sm font-semibold transition-colors min-h-[36px]"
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[36px]"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>حالت مشاهده</span>
                  </button>
                )}
                <div className="relative inline-flex items-center">
                  <AnimatePresence>
                    {pendingSaveCase && (
                      <motion.div
                        key="save-logo-flight"
                        aria-hidden="true"
                        initial={{
                          opacity: 0,
                          scale: 0.45,
                          y: 12,
                          x: 0,
                        }}
                        animate={{
                          opacity: [0, 1, 1, 0],
                          scale: [0.45, 0.95, 0.95, 0.6],
                          y: [12, -48, -54, -680],
                          x: [0, 0, 0, 180],
                        }}
                        transition={{
                          duration: 1.85,
                          times: [0, 0.14, 0.68, 1],
                          ease: 'easeInOut',
                        }}
                        onAnimationComplete={() => {
                          if (!hasCompletedSaveRef.current && pendingSaveCase) {
                            hasCompletedSaveRef.current = true;
                            onSave(pendingSaveCase);
                          }
                        }}
                        className="pointer-events-none absolute bottom-full inset-x-0 mx-auto w-fit mb-1 z-[70]"
                      >
                        <div className="rounded-xl bg-[#021024] border border-teal-400/70 shadow-xl px-3 py-2 flex items-center justify-center">
                          <img
                            src="/assets/aistudio/download_4bf2ed15.png"
                            alt="آگاهیم"
                            className="h-6 w-auto object-contain"
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button
                    type="submit"
                    form="full-screen-tax-case-form"
                    disabled={saving || Boolean(pendingSaveCase)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white px-5 py-1.5 text-xs sm:text-sm font-semibold transition-colors min-h-[36px]"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {saving || pendingSaveCase
                        ? 'در حال ذخیره...'
                        : initialCase
                          ? 'ذخیره تغییرات'
                          : 'ذخیره پرونده'}
                    </span>
                  </button>
                </div>
              </>
            )}

            <button
              type="button"
              disabled={Boolean(pendingSaveCase)}
              onClick={onClose}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[36px] disabled:opacity-60"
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
