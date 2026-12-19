import React, {useMemo, useState} from 'react';
import {
  AlertCircle,
  Calculator,
  Clock,
  FileText,
  Save,
  X,
} from 'lucide-react';
import {
  FinancialFieldKey,
  getTaxTypeFormConfig,
} from '../../config/taxCaseFormConfig';
import {
  Article193BooksPenaltyKind,
  isAssessmentDocument,
  NOTIFICATION_TYPES,
  NotificationType,
  PerformancePenaltyBreakdown,
  TAX_SEASONS,
  TAX_TYPES,
  TaxCase,
  TaxSeason,
  TaxType,
} from '../../types/tax';
import {
  computeFlatPercentOfTax,
  getArticle193BooksRate,
  sumPenaltyBreakdown,
} from '../../utils/performancePenalties';
import {findMatchingPrimaryCases} from '../../utils/caseChains';
import {
  addDaysToJalali,
  compareJalaliDates,
  formatRials,
  getTodayJalali,
  getTodayJalaliString,
  parseGroupedNumber,
  parseJalaliString,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {createId} from '../../utils/ids';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {FiscalYearCombobox} from './FiscalYearCombobox';

export const QUICK_ITEMS_OPTION_LABEL =
  'می‌توانید با ثبت جرائم و سایر موارد درج شده در برگ تشخیص، جرائم بروز و مبلغ کلی بدهی خود را به صورت لحظه‌ای داشته باشید';

interface TaxCaseQuickItemsModalProps {
  businessId: string;
  businessName: string;
  existingCases?: TaxCase[];
  onClose: () => void;
  onSave: (taxCase: TaxCase) => void;
  onCompleteLater: (draft: Partial<TaxCase>) => void;
}

type ErrorMap = Partial<Record<string, string>>;

const inputClass =
  'w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]';

export const TaxCaseQuickItemsModal: React.FC<TaxCaseQuickItemsModalProps> = ({
  businessId,
  businessName,
  existingCases = [],
  onClose,
  onSave,
  onCompleteLater,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, onClose);
  const todayStr = getTodayJalaliString();
  const currentYear = getTodayJalali().jy;

  const [fiscalYear, setFiscalYear] = useState<number | null>(currentYear);
  const [taxType, setTaxType] = useState<TaxType>('مالیات بر عملکرد');
  const [season, setSeason] = useState<TaxSeason | ''>('');
  const [notificationType, setNotificationType] = useState<NotificationType>(
    'قانونی',
  );
  const [documentNumber, setDocumentNumber] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [notificationDate, setNotificationDate] = useState('');

  // Financial items moved from the main tax case form
  const [assessedTaxInput, setAssessedTaxInput] = useState('');
  const [incentiveInput, setIncentiveInput] = useState('');
  const [exemptionInput, setExemptionInput] = useState('');
  const [paidTaxInput, setPaidTaxInput] = useState('');
  const [rewardInput, setRewardInput] = useState('');
  const [penaltiesInput, setPenaltiesInput] = useState('');

  // Statutory penalties breakdown (Article 190, 192, 193, 272) for عملکرد
  const [pen190Input, setPen190Input] = useState('');
  const [pen192Input, setPen192Input] = useState('');
  const [pen193BalanceInput, setPen193BalanceInput] = useState('');
  const [pen193BooksKind, setPen193BooksKind] =
    useState<Article193BooksPenaltyKind>('none');
  const [pen193BooksInput, setPen193BooksInput] = useState('');
  const [pen272Input, setPen272Input] = useState('');

  const [errors, setErrors] = useState<ErrorMap>({});
  const [saving, setSaving] = useState(false);

  const config = useMemo(() => getTaxTypeFormConfig(taxType), [taxType]);
  const isSeasonal = config?.periodType === 'seasonal';
  const isPerformance = taxType === 'مالیات بر عملکرد';
  const documentType = config?.defaultDocumentType ?? 'برگ تشخیص';
  const isAssessmentDoc = isAssessmentDocument(documentType);

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = {...prev};
      delete next[key];
      return next;
    });
  };

  const assessedTaxVal = parseGroupedNumber(assessedTaxInput) ?? 0;

  const breakdown: PerformancePenaltyBreakdown = {
    article190Rials: parseGroupedNumber(pen190Input),
    article192Rials: parseGroupedNumber(pen192Input),
    article193BalanceSheetRials: parseGroupedNumber(pen193BalanceInput),
    article193BooksKind: pen193BooksKind,
    article193BooksRials:
      pen193BooksKind === 'none'
        ? 0
        : parseGroupedNumber(pen193BooksInput),
    article272AuditRials: parseGroupedNumber(pen272Input),
  };

  const penaltiesSum = isPerformance
    ? sumPenaltyBreakdown(breakdown)
    : (parseGroupedNumber(penaltiesInput) ?? 0);

  const liveCalc = useMemo(() => {
    const values: Partial<Record<FinancialFieldKey, number>> = {
      taxableIncomeRials: 0,
      article105IncentiveRials: parseGroupedNumber(incentiveInput) ?? 0,
      assessedTaxRials: parseGroupedNumber(assessedTaxInput) ?? 0,
      taxPenaltiesRials: penaltiesSum,
      taxExemptionRials: parseGroupedNumber(exemptionInput) ?? 0,
      paidTaxRials: parseGroupedNumber(paidTaxInput) ?? 0,
      goodComplianceRewardRials: parseGroupedNumber(rewardInput) ?? 0,
    };
    return (
      config?.calculateDebt(values) ?? {
        grossLiability: 0,
        totalDeductions: 0,
        rawDebt: 0,
        finalDebt: 0,
        deductionsExceedDebt: false,
      }
    );
  }, [
    config,
    assessedTaxInput,
    incentiveInput,
    penaltiesSum,
    exemptionInput,
    paidTaxInput,
    rewardInput,
  ]);

  const booksRate = getArticle193BooksRate(pen193BooksKind);
  const objectionDays = config?.objectionDeadlineDays ?? 30;

  const buildPartialDraft = (): Partial<TaxCase> => ({
    businessId,
    fiscalYear: fiscalYear ?? undefined,
    taxType,
    season: isSeasonal ? (season || undefined) : undefined,
    documentType,
    documentNumber: toEnglishDigits(documentNumber).trim(),
    issueDate,
    notificationDate,
    notificationType,
    amountRials: liveCalc.finalDebt,
    taxableIncomeRials: 0,
    article105IncentiveRials: parseGroupedNumber(incentiveInput) ?? 0,
    assessedTaxRials: assessedTaxVal,
    taxPenaltiesRials: penaltiesSum,
    taxExemptionRials: parseGroupedNumber(exemptionInput) ?? 0,
    paidTaxRials: parseGroupedNumber(paidTaxInput) ?? 0,
    goodComplianceRewardRials: parseGroupedNumber(rewardInput) ?? 0,
    taxDebtRials: liveCalc.finalDebt,
    penaltyBreakdown: isPerformance ? breakdown : undefined,
  });

  const validate = (): ErrorMap => {
    const next: ErrorMap = {};
    if (!fiscalYear) next.fiscalYear = 'انتخاب سال مالی الزامی است.';
    if (!taxType || !config) next.taxType = 'انتخاب نوع مالیات الزامی است.';
    if (isSeasonal && !season) {
      next.season = 'انتخاب فصل الزامی است.';
    }
    if (!toEnglishDigits(documentNumber).trim()) {
      next.documentNumber = 'وارد کردن شماره برگه الزامی است.';
    }
    if (!issueDate) {
      next.issueDate = 'انتخاب تاریخ صدور الزامی است.';
    } else if (!parseJalaliString(issueDate)) {
      next.issueDate = 'تاریخ صدور معتبر نیست.';
    }
    if (!notificationDate) {
      next.notificationDate = 'انتخاب تاریخ ابلاغ الزامی است.';
    } else if (!parseJalaliString(notificationDate)) {
      next.notificationDate = 'تاریخ ابلاغ معتبر نیست.';
    } else {
      const cmpToday = compareJalaliDates(notificationDate, todayStr);
      if (cmpToday !== null && cmpToday > 0) {
        next.notificationDate = 'تاریخ ابلاغ نمی‌تواند بعد از تاریخ امروز باشد.';
      } else if (
        issueDate &&
        parseJalaliString(issueDate) &&
        (compareJalaliDates(notificationDate, issueDate) ?? 0) < 0
      ) {
        next.notificationDate =
          'تاریخ ابلاغ نمی‌تواند قبل از تاریخ صدور باشد.';
      }
    }
    if (parseGroupedNumber(assessedTaxInput) === undefined) {
      next.assessedTax = 'وارد کردن «مالیات متعلق» الزامی است (در صورت نداشتن، ۰).';
    }

    if (
      fiscalYear &&
      config &&
      (!isSeasonal || season) &&
      !next.documentNumber
    ) {
      const matches = findMatchingPrimaryCases(existingCases, {
        businessId,
        fiscalYear,
        taxType,
        season: isSeasonal ? (season as TaxSeason) : undefined,
        isSeasonal: Boolean(isSeasonal),
      });
      if (matches.length > 0) {
        next.documentNumber =
          'برای این سال مالی قبلاً برگه اصلی ثبت شده است. برای اصلاح جرائم، پرونده موجود را از لیست باز کنید.';
      }
    }
    return next;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const parsedNotif = parseJalaliString(notificationDate);
      const dueDate = parsedNotif
        ? addDaysToJalali(
            parsedNotif.jy,
            parsedNotif.jm,
            parsedNotif.jd,
            objectionDays,
          )
        : '';
      const defaultStatus =
        documentType === 'برگ مطالبه'
          ? 'برگ مطالبه اولیه'
          : documentType === 'برگ تشخیص'
            ? 'برگ تشخیص اولیه'
            : 'ثبت‌شده';
      const built: TaxCase = {
        ...(buildPartialDraft() as TaxCase),
        id: createId('case'),
        fiscalYear: fiscalYear!,
        taxType,
        documentType,
        documentNumber: toEnglishDigits(documentNumber).trim(),
        issueDate,
        notificationDate,
        notificationType,
        dueDate,
        amountRials: liveCalc.finalDebt,
        taxDebtRials: liveCalc.finalDebt,
        workflowStatus: defaultStatus,
        workflowStage: isAssessmentDoc ? 'initial_assessment' : undefined,
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      onSave(built);
    } finally {
      setSaving(false);
    }
  };

  const renderError = (key: string) => {
    const msg = errors[key];
    if (!msg) return null;
    return (
      <p
        data-field-error="true"
        className="mt-1 flex items-start gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 aizome:text-rose-400"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>{msg}</span>
      </p>
    );
  };

  const percentBtnClass =
    'shrink-0 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 whitespace-nowrap';

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      dir="rtl"
      className="fixed inset-0 z-[56] flex items-center justify-center bg-[#090A10]/55 p-2 sm:p-4 focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="ثبت جرائم و سایر موارد برگ تشخیص"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] flex flex-col rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 overflow-hidden shadow-2xl">
        {/* Header */}
        <header className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#16203B] border-b border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-4 py-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 aizome:bg-[#222F55] border border-[#1E3B2F] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4 text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#FF7A40]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] leading-6">
                ثبت جرائم، معافیت‌ها، جوائز و بخشودگی‌ها
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 mt-0.5">
                {businessName} · برگ تشخیص
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن فرم"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#222F55] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] h-8 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>بستن</span>
          </button>
        </header>

        {/* Live summary bar */}
        <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2 px-4 py-3 border-b border-slate-200/80 dark:border-[#2F6BFF]/20 aizome:border-[#DCDFE0]/15 bg-[#EDE0C6]/50 dark:bg-[#111B3D] aizome:bg-[#273661]/60">
          <div className="min-w-0">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
              اصل مالیات
            </p>
            <p className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] tabular-nums truncate">
              {formatRials(assessedTaxVal)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
              جمع جرائم
            </p>
            <p className="text-xs font-extrabold text-rose-700 dark:text-rose-300 aizome:text-rose-300 tabular-nums truncate">
              {formatRials(penaltiesSum)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
              جمع کسورات (بخشودگی، پرداختی، جوائز)
            </p>
            <p className="text-xs font-extrabold text-teal-700 dark:text-teal-300 aizome:text-[#FF7A40] tabular-nums truncate">
              {formatRials(liveCalc.totalDeductions)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
              مبلغ کلی بدهی (لحظه‌ای)
            </p>
            <p className="text-sm font-extrabold text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14] tabular-nums truncate">
              {formatRials(liveCalc.finalDebt)}
            </p>
            {liveCalc.deductionsExceedDebt && (
              <p className="mt-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                کسورات بیشتر از بدهی است
              </p>
            )}
          </div>
        </div>

        {/* Body */}
        <form
          id="quick-tax-items-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto px-4 py-4 space-y-5"
        >
          {/* Identification */}
          <section className="space-y-3">
            <h3 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              مشخصات برگ تشخیص
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  سال مالی <span className="text-rose-600">*</span>
                </label>
                <FiscalYearCombobox
                  compact
                  value={fiscalYear}
                  placeholder="انتخاب سال مالی..."
                  onChange={(yr) => {
                    setFiscalYear(yr);
                    clearError('fiscalYear');
                  }}
                />
                {renderError('fiscalYear')}
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  نوع مالیات <span className="text-rose-600">*</span>
                </label>
                <select
                  value={taxType}
                  onChange={(e) => {
                    setTaxType(e.target.value as TaxType);
                    clearError('taxType');
                    clearError('documentNumber');
                  }}
                  className={inputClass}
                >
                  {TAX_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                  نوع برگه: <strong>{documentType}</strong>
                </p>
                {renderError('taxType')}
              </div>

              {isSeasonal ? (
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                    فصل <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={season}
                    onChange={(e) => {
                      setSeason(e.target.value as TaxSeason | '');
                      clearError('season');
                      clearError('documentNumber');
                    }}
                    className={inputClass}
                  >
                    <option value="">انتخاب فصل...</option>
                    {TAX_SEASONS.map((s) => (
                      <option key={s} value={s}>
                        فصل {s}
                      </option>
                    ))}
                  </select>
                  {renderError('season')}
                </div>
              ) : (
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                    نوع ابلاغ <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={notificationType}
                    onChange={(e) =>
                      setNotificationType(e.target.value as NotificationType)
                    }
                    className={inputClass}
                  >
                    {NOTIFICATION_TYPES.map((nt) => (
                      <option key={nt} value={nt}>
                        ابلاغ {nt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  شماره برگ تشخیص <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={documentNumber}
                  onChange={(e) => {
                    setDocumentNumber(e.target.value);
                    clearError('documentNumber');
                  }}
                  aria-label="شماره برگ تشخیص"
                  className={inputClass}
                />
                {renderError('documentNumber')}
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  تاریخ صدور <span className="text-rose-600">*</span>
                </label>
                <JalaliDatePicker
                  compact
                  value={issueDate}
                  placeholder="تاریخ صدور..."
                  onChange={(val) => {
                    setIssueDate(val);
                    clearError('issueDate');
                  }}
                />
                {renderError('issueDate')}
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  تاریخ ابلاغ <span className="text-rose-600">*</span>
                </label>
                <JalaliDatePicker
                  compact
                  value={notificationDate}
                  placeholder="تاریخ ابلاغ..."
                  onChange={(val) => {
                    setNotificationDate(val);
                    clearError('notificationDate');
                  }}
                />
                {renderError('notificationDate')}
              </div>
            </div>
          </section>

          {/* Primary + deductions */}
          <section className="space-y-3 pt-4 border-t border-slate-200/80 dark:border-[#2F6BFF]/20 aizome:border-[#DCDFE0]/15">
            <h3 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
              ارقام مالی برگ تشخیص
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  مالیات متعلق <span className="text-rose-600">*</span>
                </label>
                <FormattedNumberInput
                  compact
                  value={assessedTaxInput}
                  onChange={(val) => {
                    setAssessedTaxInput(val);
                    clearError('assessedTax');
                  }}
                  ariaLabel="مالیات متعلق"
                />
                {renderError('assessedTax')}
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  معافیت‌ها / مشوق تبصره ۷ ماده ۱۰۵
                </label>
                <FormattedNumberInput
                  compact
                  value={incentiveInput}
                  onChange={(val) => setIncentiveInput(val)}
                  ariaLabel="مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  بخشودگی مالیاتی
                </label>
                <FormattedNumberInput
                  compact
                  value={exemptionInput}
                  onChange={(val) => setExemptionInput(val)}
                  ariaLabel="بخشودگی مالیاتی"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  مالیات پرداختی
                </label>
                <FormattedNumberInput
                  compact
                  value={paidTaxInput}
                  onChange={(val) => setPaidTaxInput(val)}
                  ariaLabel="مالیات پرداختی"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  جوائز خوش حسابی
                </label>
                <FormattedNumberInput
                  compact
                  value={rewardInput}
                  onChange={(val) => setRewardInput(val)}
                  ariaLabel="جوائز خوش حسابی"
                />
              </div>
            </div>
          </section>

          {/* Penalties */}
          <section className="space-y-3 pt-4 border-t border-slate-200/80 dark:border-[#2F6BFF]/20 aizome:border-[#DCDFE0]/15">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                {isPerformance
                  ? 'تفکیک جرائم قانونی (مواد ۱۹۰، ۱۹۲، ۱۹۳ و ۲۷۲)'
                  : 'جرائم مالیاتی'}
              </h3>
              <span className="text-xs font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                جمع جرائم: {formatRials(penaltiesSum)}
              </span>
            </div>

            {isPerformance ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 items-start">
                {/* Article 190 */}
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90">
                      ماده ۱۹۰ (تأخیر پرداخت)
                    </label>
                    <span className="text-[11px] text-amber-700 dark:text-amber-300 aizome:text-[#FF7A40]">
                      ۲.۵٪ ماهانه
                    </span>
                  </div>
                  <FormattedNumberInput
                    compact
                    value={pen190Input}
                    onChange={setPen190Input}
                    ariaLabel="جریمه ماده ۱۹۰"
                  />
                </div>

                {/* Article 192 */}
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90">
                      ماده ۱۹۲ (اظهارنامه / کتمان درآمد)
                    </label>
                    <span className="text-[11px] text-rose-700 dark:text-rose-300">
                      {fiscalYear && fiscalYear <= 1394 ? '۴۰٪' : '۳۰٪ / ۱۰٪'}{' '}
                      غیرقابل بخشودگی
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <FormattedNumberInput
                        compact
                        value={pen192Input}
                        onChange={setPen192Input}
                        ariaLabel="جریمه ماده ۱۹۲"
                      />
                    </div>
                    {assessedTaxVal > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const rate = fiscalYear && fiscalYear <= 1394 ? 40 : 30;
                          setPen192Input(
                            String(computeFlatPercentOfTax(assessedTaxVal, rate)),
                          );
                        }}
                        className={
                          'shrink-0 h-9 rounded-lg border border-rose-300/80 dark:border-rose-700/70 bg-rose-50/70 dark:bg-rose-950/40 px-2.5 text-[11px] font-bold text-rose-800 dark:text-rose-200 hover:bg-rose-100/80 whitespace-nowrap'
                        }
                      >
                        {fiscalYear && fiscalYear <= 1394 ? '۴۰٪' : '۳۰٪'} مالیات
                      </button>
                    )}
                  </div>
                </div>

                {/* Article 193 balance sheet */}
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90">
                      ماده ۱۹۳ — عدم تسلیم ترازنامه و سود و زیان
                    </label>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                      ۲۰٪ مقطوع
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <FormattedNumberInput
                        compact
                        value={pen193BalanceInput}
                        onChange={setPen193BalanceInput}
                        ariaLabel="جریمه ترازنامه ماده ۱۹۳"
                      />
                    </div>
                    {assessedTaxVal > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPen193BalanceInput(
                            String(computeFlatPercentOfTax(assessedTaxVal, 20)),
                          )
                        }
                        className={percentBtnClass}
                      >
                        ۲۰٪ مالیات
                      </button>
                    )}
                  </div>
                </div>

                {/* Article 193 books */}
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90">
                      ماده ۱۹۳ — جریمه دفاتر قانونی
                    </label>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                      ۲۰٪ یا ۱۰٪
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={pen193BooksKind}
                      onChange={(e) => {
                        const nextKind = e.target
                          .value as Article193BooksPenaltyKind;
                        setPen193BooksKind(nextKind);
                        if (nextKind === 'none') setPen193BooksInput('');
                      }}
                      className={`h-9 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-2.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] ${
                        pen193BooksKind === 'none'
                          ? 'w-full'
                          : 'w-[148px] shrink-0'
                      }`}
                      aria-label="نوع جریمه دفاتر ماده ۱۹۳"
                    >
                      <option value="none">بدون جریمه دفاتر</option>
                      <option value="not_provided_20">عدم ارائه (۲۰٪)</option>
                      <option value="rejected_10">رد دفاتر (۱۰٪)</option>
                    </select>
                    {pen193BooksKind !== 'none' && (
                      <>
                        <div className="flex-1 min-w-0">
                          <FormattedNumberInput
                            compact
                            value={pen193BooksInput}
                            onChange={setPen193BooksInput}
                            ariaLabel="جریمه دفاتر ماده ۱۹۳"
                          />
                        </div>
                        {assessedTaxVal > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPen193BooksInput(
                                String(
                                  computeFlatPercentOfTax(
                                    assessedTaxVal,
                                    booksRate,
                                  ),
                                ),
                              )
                            }
                            className={percentBtnClass}
                          >
                            {toPersianDigits(booksRate)}٪
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Article 272 */}
                <div className="min-w-0 space-y-1.5 md:col-span-2 lg:col-span-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90">
                      ماده ۲۷۲ (عدم ارائه گزارش حسابرسی)
                    </label>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                      ۲۰٪ مقطوع
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <FormattedNumberInput
                        compact
                        value={pen272Input}
                        onChange={setPen272Input}
                        ariaLabel="جریمه ماده ۲۷۲"
                      />
                    </div>
                    {assessedTaxVal > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPen272Input(
                            String(computeFlatPercentOfTax(assessedTaxVal, 20)),
                          )
                        }
                        className={percentBtnClass}
                      >
                        ۲۰٪ مالیات
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-sm">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  مبلغ جرائم مالیاتی
                </label>
                <FormattedNumberInput
                  compact
                  value={penaltiesInput}
                  onChange={setPenaltiesInput}
                  ariaLabel="جرائم مالیاتی"
                />
              </div>
            )}
          </section>

          {Object.keys(errors).length > 0 && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              لطفاً خطاهای مشخص‌شده را برطرف کنید.
            </p>
          )}
        </form>

        {/* Footer */}
        <footer className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#16203B] border-t border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-4 py-3 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onCompleteLater(buildPartialDraft())}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#222F55] px-4 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] min-h-[38px]"
          >
            <Clock className="w-4 h-4" />
            <span>بعداً تکمیل می‌کنم</span>
          </button>
          <button
            type="submit"
            form="quick-tax-items-form"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] disabled:opacity-60 px-5 py-1.5 text-xs sm:text-sm font-bold transition-colors min-h-[38px] shadow-sm"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'در حال ثبت...' : 'ثبت'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
