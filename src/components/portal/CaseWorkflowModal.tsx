import React, {useState} from 'react';
import {
  ArrowLeftRight,
  CalendarCheck2,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileText,
  Gavel,
  History,
  Scale,
  Sparkles,
  X,
} from 'lucide-react';
import {TaxCase} from '../../types/tax';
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
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';

export type WorkflowPath = 'accept_final' | 'article_238';
export type Article238Outcome =
  | 'pending_238'
  | 'agree_new_assessment'
  | 'disagree_final'
  | 'disagree_board';

export interface NewAssessmentPayload {
  documentNumber: string;
  issueDate: string;
  notificationDate: string;
  dueDate: string;
  amountRials: number;
  taxableIncomeRials?: number;
  article105IncentiveRials?: number;
  assessedTaxRials?: number;
  taxPenaltiesRials?: number;
  taxExemptionRials?: number;
  paidTaxRials?: number;
  goodComplianceRewardRials?: number;
  taxDebtRials?: number;
  notes: string;
}

export interface WorkflowSubmissionPayload {
  path: WorkflowPath;
  article238ObjectionDate?: string;
  article238Outcome?: Article238Outcome;
  boardObjectionDate?: string;
  finalDocNumber?: string;
  finalIssueDate?: string;
  finalNotificationDate?: string;
  finalDueDate?: string;
  newAssessment?: NewAssessmentPayload;
}

interface CaseWorkflowModalProps {
  businessName: string;
  taxCase: TaxCase;
  onClose: () => void;
  onSubmit: (payload: WorkflowSubmissionPayload) => void;
}

export const CaseWorkflowModal: React.FC<CaseWorkflowModalProps> = ({
  businessName,
  taxCase,
  onClose,
  onSubmit,
}) => {
  const today = getTodayJalali();
  const todayStr = getTodayJalaliString();
  const defaultDue = addDaysToJalali(today.jy, today.jm, today.jd, 30);

  const initialPath: WorkflowPath =
    taxCase.workflowStatus === 'اعتراض ماده ۲۳۸ ق.م.م' ||
    taxCase.workflowStatus === 'توافق ممیز کل - صدور برگ تشخیص جدید' ||
    taxCase.workflowStatus === 'عدم توافق - صدور برگ قطعی' ||
    taxCase.workflowStatus === 'عدم توافق - ثبت اعتراض به هیأت'
      ? 'article_238'
      : 'accept_final';

  const initialOutcome: Article238Outcome =
    taxCase.workflowStatus === 'توافق ممیز کل - صدور برگ تشخیص جدید'
      ? 'agree_new_assessment'
      : taxCase.workflowStatus === 'عدم توافق - صدور برگ قطعی'
        ? 'disagree_final'
        : taxCase.workflowStatus === 'عدم توافق - ثبت اعتراض به هیأت'
          ? 'disagree_board'
          : 'pending_238';

  const [path, setPath] = useState<WorkflowPath>(initialPath);
  const [article238Date, setArticle238Date] = useState(
    taxCase.article238ObjectionDate || todayStr,
  );
  const [outcome, setOutcome] = useState<Article238Outcome>(initialOutcome);
  const [boardDate, setBoardDate] = useState(
    taxCase.boardObjectionDate || todayStr,
  );

  // Final document metadata when transferring directly to برگ قطعی
  const [finalDocNumber, setFinalDocNumber] = useState(
    taxCase.documentNumber ? `${taxCase.documentNumber}-قطعی` : '',
  );
  const [finalIssueDate, setFinalIssueDate] = useState(todayStr);
  const [finalNotificationDate, setFinalNotificationDate] = useState(todayStr);
  const [finalDueDate, setFinalDueDate] = useState(defaultDue);

  // New agreed برگ تشخیص metadata & numeric figures (Model 1: توافق با ممیز کل)
  const [newDocNumber, setNewDocNumber] = useState(
    taxCase.documentNumber ? `${taxCase.documentNumber}-توافقی` : '',
  );
  const [newIssueDate, setNewIssueDate] = useState(todayStr);
  const [newNotificationDate, setNewNotificationDate] = useState(todayStr);
  const [newDueDate, setNewDueDate] = useState(defaultDue);
  const [newNotes, setNewNotes] = useState('');

  const handleNewNotificationDateChange = (nextDate: string) => {
    setNewNotificationDate(nextDate);
    const parsed = parseJalaliString(nextDate);
    if (parsed) {
      setNewDueDate(addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, 30));
    }
  };

  const handleFinalNotificationDateChange = (nextDate: string) => {
    setFinalNotificationDate(nextDate);
    const parsed = parseJalaliString(nextDate);
    if (parsed) {
      setFinalDueDate(addDaysToJalali(parsed.jy, parsed.jm, parsed.jd, 30));
    }
  };

  const [taxableIncomeInput, setTaxableIncomeInput] = useState('');
  const [article105IncentiveInput, setArticle105IncentiveInput] = useState('');
  const [assessedTaxInput, setAssessedTaxInput] = useState('');
  const [taxPenaltiesInput, setTaxPenaltiesInput] = useState('');
  const [taxExemptionInput, setTaxExemptionInput] = useState('');
  const [paidTaxInput, setPaidTaxInput] = useState('');
  const [goodComplianceRewardInput, setGoodComplianceRewardInput] = useState('');
  const [taxDebtInput, setTaxDebtInput] = useState('');
  const [taxDebtManualOverride, setTaxDebtManualOverride] = useState(false);

  const [error, setError] = useState('');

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

  const handleCopyPreviousNumbers = () => {
    setTaxableIncomeInput(
      taxCase.taxableIncomeRials !== undefined
        ? String(taxCase.taxableIncomeRials)
        : '',
    );
    setArticle105IncentiveInput(
      taxCase.article105IncentiveRials !== undefined
        ? String(taxCase.article105IncentiveRials)
        : '',
    );
    setAssessedTaxInput(
      taxCase.assessedTaxRials !== undefined
        ? String(taxCase.assessedTaxRials)
        : '',
    );
    setTaxPenaltiesInput(
      taxCase.taxPenaltiesRials !== undefined
        ? String(taxCase.taxPenaltiesRials)
        : '',
    );
    setTaxExemptionInput(
      taxCase.taxExemptionRials !== undefined
        ? String(taxCase.taxExemptionRials)
        : '',
    );
    setPaidTaxInput(
      taxCase.paidTaxRials !== undefined ? String(taxCase.paidTaxRials) : '',
    );
    setGoodComplianceRewardInput(
      taxCase.goodComplianceRewardRials !== undefined
        ? String(taxCase.goodComplianceRewardRials)
        : '',
    );
    setTaxDebtManualOverride(false);
    setTaxDebtInput(
      taxCase.taxDebtRials !== undefined ? String(taxCase.taxDebtRials) : '',
    );
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (path === 'accept_final') {
      if (
        !parseJalaliString(finalIssueDate) ||
        !parseJalaliString(finalNotificationDate) ||
        !parseJalaliString(finalDueDate)
      ) {
        setError('لطفاً تاریخ‌های برگ قطعی را به‌صورت معتبر وارد نمایید.');
        return;
      }
      onSubmit({
        path: 'accept_final',
        finalDocNumber: toEnglishDigits(finalDocNumber).trim(),
        finalIssueDate,
        finalNotificationDate,
        finalDueDate,
      });
      return;
    }

    if (!parseJalaliString(article238Date)) {
      setError('تاریخ اعتراض ماده ۲۳۸ ق.م.م باید به‌صورت معتبر انتخاب شود.');
      return;
    }

    if (outcome === 'agree_new_assessment') {
      if (
        !parseJalaliString(newIssueDate) ||
        !parseJalaliString(newNotificationDate) ||
        !parseJalaliString(newDueDate)
      ) {
        setError(
          'لطفاً تاریخ‌های صدور، ابلاغ و آخرین مهلت برگ تشخیص جدید را به‌صورت معتبر انتخاب کنید.',
        );
        return;
      }

      const parsedIncome = parseGroupedNumber(taxableIncomeInput);
      const parsedIncentive = parseGroupedNumber(article105IncentiveInput);
      const parsedAssessed = parseGroupedNumber(assessedTaxInput);
      const parsedPenalties = parseGroupedNumber(taxPenaltiesInput);
      const parsedExemption = parseGroupedNumber(taxExemptionInput);
      const parsedPaid = parseGroupedNumber(paidTaxInput);
      const parsedReward = parseGroupedNumber(goodComplianceRewardInput);
      const parsedDebt = parseGroupedNumber(taxDebtInput);

      const hasAnyNewFigure =
        parsedIncome !== undefined ||
        parsedIncentive !== undefined ||
        parsedAssessed !== undefined ||
        parsedPenalties !== undefined ||
        parsedExemption !== undefined ||
        parsedPaid !== undefined ||
        parsedReward !== undefined ||
        parsedDebt !== undefined;

      if (!hasAnyNewFigure) {
        setError(
          'لطفاً حداقل یکی از ارقام جدید برگ تشخیص (مانند درآمد مشمول مالیات، مالیات متعلق یا بدهی مالیاتی) را وارد کنید.',
        );
        return;
      }

      onSubmit({
        path: 'article_238',
        article238ObjectionDate: article238Date,
        article238Outcome: 'agree_new_assessment',
        newAssessment: {
          documentNumber: toEnglishDigits(newDocNumber).trim(),
          issueDate: newIssueDate,
          notificationDate: newNotificationDate,
          dueDate: newDueDate,
          amountRials: parsedDebt ?? parsedAssessed ?? 0,
          taxableIncomeRials: parsedIncome,
          article105IncentiveRials: parsedIncentive,
          assessedTaxRials: parsedAssessed,
          taxPenaltiesRials: parsedPenalties,
          taxExemptionRials: parsedExemption,
          paidTaxRials: parsedPaid,
          goodComplianceRewardRials: parsedReward,
          taxDebtRials: parsedDebt,
          notes: newNotes.trim(),
        },
      });
      return;
    }

    if (outcome === 'disagree_final') {
      if (
        !parseJalaliString(finalIssueDate) ||
        !parseJalaliString(finalNotificationDate) ||
        !parseJalaliString(finalDueDate)
      ) {
        setError('لطفاً تاریخ‌های برگ قطعی را به‌صورت معتبر وارد نمایید.');
        return;
      }
    }

    if (outcome === 'disagree_board' && !parseJalaliString(boardDate)) {
      setError('تاریخ ثبت اعتراض به هیأت باید به‌صورت معتبر انتخاب شود.');
      return;
    }

    onSubmit({
      path: 'article_238',
      article238ObjectionDate: article238Date,
      article238Outcome: outcome,
      boardObjectionDate: outcome === 'disagree_board' ? boardDate : undefined,
      finalDocNumber:
        outcome === 'disagree_final'
          ? toEnglishDigits(finalDocNumber).trim()
          : undefined,
      finalIssueDate: outcome === 'disagree_final' ? finalIssueDate : undefined,
      finalNotificationDate:
        outcome === 'disagree_final' ? finalNotificationDate : undefined,
      finalDueDate: outcome === 'disagree_final' ? finalDueDate : undefined,
    });
  };

  const showFinalSheetInputs =
    path === 'accept_final' ||
    (path === 'article_238' && outcome === 'disagree_final');

  const prevDebt = taxCase.taxDebtRials ?? taxCase.amountRials;
  const newDebtNum = parseGroupedNumber(taxDebtInput);
  const debtDelta =
    newDebtNum !== undefined ? newDebtNum - prevDebt : undefined;

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-screen bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="فرم تعیین وضعیت برگ تشخیص"
    >
      {/* Full-Screen Sticky Header */}
      <header className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-5 h-5 text-teal-700 dark:text-teal-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span className="truncate">{businessName}</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-teal-700 dark:text-teal-400">
                سال مالی {toPersianDigits(taxCase.fiscalYear)} · {taxCase.taxType}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
              تعیین وضعیت و پیگیری قانونی برگ تشخیص
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] shrink-0"
          aria-label="بستن فرم تعیین وضعیت"
        >
          <X className="w-4 h-4" />
          <span>بستن</span>
        </button>
      </header>

      {/* Scrollable Full-Screen Workspace */}
      <form
        id="full-screen-workflow-form"
        onSubmit={handleConfirm}
        className="flex-1 overflow-y-auto"
      >
        <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-6">
          {error && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-5 py-3.5 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Baseline Source Assessment Summary Card */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    مشخصات و ارقام فعلی برگ تشخیص مبدا
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num">
                    شماره برگه:{' '}
                    {taxCase.documentNumber
                      ? toPersianDigits(taxCase.documentNumber)
                      : '—'}{' '}
                    · صدور: {toPersianDigits(taxCase.issueDate)} · ابلاغ:{' '}
                    {toPersianDigits(taxCase.notificationDate)} · مهلت اقدام:{' '}
                    {toPersianDigits(taxCase.dueDate)}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                وضعیت فعلی: {taxCase.workflowStatus || 'برگ تشخیص اولیه'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-3.5 border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  درآمد مشمول مالیات
                </p>
                <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                  {taxCase.taxableIncomeRials !== undefined
                    ? formatRials(taxCase.taxableIncomeRials)
                    : '—'}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-3.5 border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  مالیات متعلق
                </p>
                <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                  {taxCase.assessedTaxRials !== undefined
                    ? formatRials(taxCase.assessedTaxRials)
                    : '—'}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 p-3.5 border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  جرائم مالیاتی
                </p>
                <p className="font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                  {taxCase.taxPenaltiesRials !== undefined
                    ? formatRials(taxCase.taxPenaltiesRials)
                    : '—'}
                </p>
              </div>
              <div className="rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 p-3.5 border border-teal-200 dark:border-teal-900">
                <p className="text-[11px] text-teal-800 dark:text-teal-300 font-semibold">
                  بدهی / مبلغ فعلی
                </p>
                <p className="font-extrabold text-teal-900 dark:text-teal-300 tabular-nums mt-1">
                  {formatRials(prevDebt)}
                </p>
              </div>
            </div>
          </section>

          {/* Step 1: Primary Decision */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400">
                  مرحله ۱
                </span>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  انتخاب تصمیم مودی نسبت به برگ تشخیص
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setPath('accept_final')}
                className={`text-right rounded-2xl border p-5 transition-all flex items-start gap-3.5 ${
                  path === 'accept_final'
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/35 ring-2 ring-teal-600/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    path === 'accept_final'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    قبول برگ تشخیص و صدور برگ قطعی
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    مودی اعتراضی ثبت نکرده است؛ تمامی ارقام و اطلاعات عیناً به برگ قطعی منتقل و صادر می‌شوند.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPath('article_238')}
                className={`text-right rounded-2xl border p-5 transition-all flex items-start gap-3.5 ${
                  path === 'article_238'
                    ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/25 ring-2 ring-amber-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    path === 'article_238'
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  <Scale className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    اعتراض به ماده ۲۳۸ ق.م.م
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    ثبت تاریخ اعتراض و تعیین نتیجه جلسه با ممیز کل (توافق و صدور برگ تشخیص جدید، صدور برگ قطعی یا ارجاع به هیأت).
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* Step 2 (Article 238 Details) */}
          {path === 'article_238' && (
            <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    مرحله ۲
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    تاریخ اعتراض و نتیجه رسیدگی ماده ۲۳۸ ق.م.م
                  </h3>
                </div>
                <div className="w-full sm:w-64">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    تاریخ اعتراض به ماده ۲۳۸ ق.م.م *
                  </label>
                  <JalaliDatePicker
                    value={article238Date}
                    onChange={setArticle238Date}
                    ariaLabel="تاریخ اعتراض ماده ۲۳۸"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label
                  className={`cursor-pointer rounded-2xl border p-4 flex items-start gap-3 transition-all ${
                    outcome === 'pending_238'
                      ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/25 ring-2 ring-amber-500/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="article238Outcome"
                    checked={outcome === 'pending_238'}
                    onChange={() => setOutcome('pending_238')}
                    className="mt-1 accent-amber-600"
                  />
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      در انتظار جلسه ماده ۲۳۸
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      اعتراض ماده ۲۳۸ ثبت می‌شود و بعداً می‌توانید نتیجه جلسه را مشخص کنید.
                    </p>
                  </div>
                </label>

                <label
                  className={`cursor-pointer rounded-2xl border p-4 flex items-start gap-3 transition-all ${
                    outcome === 'agree_new_assessment'
                      ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/30 ring-2 ring-teal-600/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="article238Outcome"
                    checked={outcome === 'agree_new_assessment'}
                    onChange={() => setOutcome('agree_new_assessment')}
                    className="mt-1 accent-teal-600"
                  />
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      ۱. توافق با ممیز کل و صدور برگ تشخیص جدید
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ثبت مستقیم ارقام جدید برگ تشخیص در همین صفحه با حفظ کامل سوابق و ارقام قبلی.
                    </p>
                  </div>
                </label>

                <label
                  className={`cursor-pointer rounded-2xl border p-4 flex items-start gap-3 transition-all ${
                    outcome === 'disagree_final'
                      ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/30 ring-2 ring-teal-600/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="article238Outcome"
                    checked={outcome === 'disagree_final'}
                    onChange={() => setOutcome('disagree_final')}
                    className="mt-1 accent-teal-600"
                  />
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      ۲. عدم توافق و عدم ثبت اعتراض (صدور برگ قطعی)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      توافقی حاصل نشده و اعتراضی ثبت نمی‌شود؛ اطلاعات عیناً به برگ قطعی صادر و ارجاع می‌شود.
                    </p>
                  </div>
                </label>

                <label
                  className={`cursor-pointer rounded-2xl border p-4 flex items-start gap-3 transition-all ${
                    outcome === 'disagree_board'
                      ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/25 ring-2 ring-rose-500/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="article238Outcome"
                    checked={outcome === 'disagree_board'}
                    onChange={() => setOutcome('disagree_board')}
                    className="mt-1 accent-rose-600"
                  />
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>۳. عدم توافق و ثبت اعتراض به هیأت</span>
                      <Gavel className="w-3.5 h-3.5 text-rose-500" />
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      عدم توافق و ارجاع پرونده به هیأت حل اختلاف مالیاتی همراه با تاریخ ثبت اعتراض.
                    </p>
                  </div>
                </label>
              </div>

              {/* Model 3: Board Objection Date */}
              {outcome === 'disagree_board' && (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20 p-5">
                  <div className="max-w-xs">
                    <label className="block text-xs font-bold text-rose-800 dark:text-rose-300 mb-2">
                      تاریخ ثبت اعتراض به هیأت حل اختلاف مالیاتی *
                    </label>
                    <JalaliDatePicker
                      value={boardDate}
                      onChange={setBoardDate}
                      ariaLabel="تاریخ ثبت اعتراض به هیأت"
                    />
                  </div>
                </div>
              )}

              {/* Model 1: Full Interactive Form for New Agreed برگ تشخیص Figures (with Preserved Previous Figures) */}
              {outcome === 'agree_new_assessment' && (
                <div className="rounded-2xl border border-teal-200 dark:border-teal-800 bg-slate-50/80 dark:bg-slate-950/60 p-5 sm:p-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          ثبت ارقام و مشخصات برگ تشخیص جدید (توافق ممیز کل)
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          ارقام برگ تشخیص قبلی بدون تغییر در سوابق حفظ می‌شوند و ارقام جدید در این بخش ثبت می‌گردند.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyPreviousNumbers}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-teal-600 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                      <span>کپی ارقام قبلی برای اصلاح سریع</span>
                    </button>
                  </div>

                  {/* New Assessment Document Metadata & Dates */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        شماره برگ تشخیص جدید
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={newDocNumber}
                        onChange={(e) => setNewDocNumber(e.target.value)}
                        placeholder="مثلاً: 1405-98241-2"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[46px]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        تاریخ صدور جدید *
                      </label>
                      <JalaliDatePicker
                        value={newIssueDate}
                        onChange={setNewIssueDate}
                        ariaLabel="تاریخ صدور برگ تشخیص جدید"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        تاریخ ابلاغ جدید *
                      </label>
                      <JalaliDatePicker
                        value={newNotificationDate}
                        onChange={handleNewNotificationDateChange}
                        ariaLabel="تاریخ ابلاغ برگ تشخیص جدید"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        آخرین مهلت اعتراض / اقدام (۳۰ روز) *
                      </label>
                      <JalaliDatePicker
                        value={newDueDate}
                        onChange={setNewDueDate}
                        ariaLabel="آخرین مهلت برگ تشخیص جدید"
                      />
                    </div>
                  </div>

                  {/* All 8 Formatted Numeric Fields with 3-Digit Separators & Previous Value Reference */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          درآمد مشمول مالیات جدید
                        </label>
                        {taxCase.taxableIncomeRials !== undefined && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            قبلی: {formatRials(taxCase.taxableIncomeRials)}
                          </span>
                        )}
                      </div>
                      <FormattedNumberInput
                        value={taxableIncomeInput}
                        onChange={setTaxableIncomeInput}
                        ariaLabel="درآمد مشمول مالیات جدید"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم
                        </label>
                        {taxCase.article105IncentiveRials !== undefined && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            قبلی: {formatRials(taxCase.article105IncentiveRials)}
                          </span>
                        )}
                      </div>
                      <FormattedNumberInput
                        value={article105IncentiveInput}
                        onChange={setArticle105IncentiveInput}
                        ariaLabel="مشوق تبصره ۷ ماده ۱۰۵ جدید"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          مالیات متعلق جدید
                        </label>
                        {taxCase.assessedTaxRials !== undefined && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            قبلی: {formatRials(taxCase.assessedTaxRials)}
                          </span>
                        )}
                      </div>
                      <FormattedNumberInput
                        value={assessedTaxInput}
                        onChange={(val) => updateDebtComponent('assessed', val)}
                        ariaLabel="مالیات متعلق جدید"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          اضافه می‌شود: جرائم مالیاتی تا تاریخ صدور برگه تشخیص
                        </label>
                        {taxCase.taxPenaltiesRials !== undefined && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            قبلی: {formatRials(taxCase.taxPenaltiesRials)}
                          </span>
                        )}
                      </div>
                      <FormattedNumberInput
                        value={taxPenaltiesInput}
                        onChange={(val) => updateDebtComponent('penalties', val)}
                        ariaLabel="جرائم مالیاتی جدید"
                      />
                    </div>
                  </div>

                  {/* Deductions Group */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
                    <span className="block text-xs font-bold text-rose-700 dark:text-rose-400">
                      کسر می‌شود:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            بخشودگی مالیاتی
                          </label>
                          {taxCase.taxExemptionRials !== undefined && (
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              قبلی: {formatGroupedDigits(taxCase.taxExemptionRials)}
                            </span>
                          )}
                        </div>
                        <FormattedNumberInput
                          value={taxExemptionInput}
                          onChange={(val) => updateDebtComponent('exemption', val)}
                          ariaLabel="بخشودگی مالیاتی جدید"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            مالیات پرداختی
                          </label>
                          {taxCase.paidTaxRials !== undefined && (
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              قبلی: {formatGroupedDigits(taxCase.paidTaxRials)}
                            </span>
                          )}
                        </div>
                        <FormattedNumberInput
                          value={paidTaxInput}
                          onChange={(val) => updateDebtComponent('paid', val)}
                          ariaLabel="مالیات پرداختی جدید"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            جوائز خوش حسابی
                          </label>
                          {taxCase.goodComplianceRewardRials !== undefined && (
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              قبلی:{' '}
                              {formatGroupedDigits(
                                taxCase.goodComplianceRewardRials,
                              )}
                            </span>
                          )}
                        </div>
                        <FormattedNumberInput
                          value={goodComplianceRewardInput}
                          onChange={(val) => updateDebtComponent('reward', val)}
                          ariaLabel="جوائز خوش حسابی جدید"
                        />
                      </div>
                    </div>
                  </div>

                  {/* New Final Tax Debt + Delta Comparison */}
                  <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs sm:text-sm font-extrabold text-teal-900 dark:text-teal-300">
                        بدهی مالیاتی جدید
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                          بدهی قبلی: {formatRials(prevDebt)}
                        </span>
                        {calculatedTaxDebtPreview !== '' && (
                          <button
                            type="button"
                            onClick={() => {
                              setTaxDebtManualOverride(false);
                              setTaxDebtInput(calculatedTaxDebtPreview);
                            }}
                            className="text-[11px] font-bold text-teal-700 dark:text-teal-400 hover:underline"
                          >
                            محاسبه خودکار ({formatGroupedDigits(calculatedTaxDebtPreview)} ریال)
                          </button>
                        )}
                      </div>
                    </div>

                    <FormattedNumberInput
                      value={taxDebtInput}
                      onChange={(val) => {
                        setTaxDebtManualOverride(val !== '');
                        setTaxDebtInput(val);
                      }}
                      ariaLabel="بدهی مالیاتی جدید"
                      className="font-bold border-teal-300 dark:border-teal-800"
                    />

                    {debtDelta !== undefined && prevDebt > 0 && (
                      <div className="flex items-center gap-2 text-[11px] font-semibold">
                        <History className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                        {debtDelta < 0 ? (
                          <span className="text-emerald-700 dark:text-emerald-400 tabular-nums">
                            کاهش بدهی به میزان {formatRials(Math.abs(debtDelta))} نسبت به برگ تشخیص قبلی
                          </span>
                        ) : debtDelta > 0 ? (
                          <span className="text-rose-700 dark:text-rose-400 tabular-nums">
                            افزایش بدهی به میزان {formatRials(debtDelta)} نسبت به برگ تشخیص قبلی
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-300">
                            بدون تغییر نسبت به بدهی قبلی
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      شرح توافق / شماره صورتجلسه ممیز کل
                    </label>
                    <textarea
                      rows={2}
                      value={newNotes}
                      onChange={(e) => setNewNotes(e.target.value)}
                      placeholder="توضیحات مربوط به صورتجلسه توافق ماده ۲۳۸..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Direct Final Assessment Transfer Metadata */}
          {showFinalSheetInputs && (
            <section className="rounded-3xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900 p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    مشخصات برگ قطعی صادره (انتقال مستقیم اطلاعات)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    تمامی ارقام مالیاتی برگ تشخیص عیناً و بدون تغییر به برگ قطعی جدید ارجاع داده می‌شوند.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    شماره برگ قطعی
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={finalDocNumber}
                    onChange={(e) => setFinalDocNumber(e.target.value)}
                    placeholder="شماره ابلاغ برگ قطعی"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white font-mono-num text-left min-h-[46px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    تاریخ صدور برگ قطعی *
                  </label>
                  <JalaliDatePicker
                    value={finalIssueDate}
                    onChange={setFinalIssueDate}
                    ariaLabel="تاریخ صدور برگ قطعی"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    تاریخ ابلاغ برگ قطعی *
                  </label>
                  <JalaliDatePicker
                    value={finalNotificationDate}
                    onChange={handleFinalNotificationDateChange}
                    ariaLabel="تاریخ ابلاغ برگ قطعی"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    آخرین مهلت اقدام / پرداخت (۳۰ روز) *
                  </label>
                  <JalaliDatePicker
                    value={finalDueDate}
                    onChange={setFinalDueDate}
                    ariaLabel="آخرین مهلت برگ قطعی"
                  />
                </div>
              </div>
            </section>
          )}
        </div>
      </form>

      {/* Sticky Full-Screen Bottom Action Footer */}
      <footer className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-10 py-4">
        <div className="w-full max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {showFinalSheetInputs
              ? 'با تایید، وضعیت برگ تشخیص ثبت و برگ قطعی به‌صورت مستقیم صادر می‌شود.'
              : path === 'article_238' && outcome === 'agree_new_assessment'
                ? 'با تایید، برگ تشخیص جدید با ارقام واردشده ثبت و ارقام قبلی در سوابق حفظ می‌شوند.'
                : path === 'article_238' && outcome === 'disagree_board'
                  ? 'با تایید، وضعیت پرونده به ارجاع اعتراض به هیأت تغییر می‌یابد.'
                  : 'با تایید، پرونده در وضعیت اعتراض ماده ۲۳۸ ق.م.م ذخیره می‌شود.'}
          </p>

          <div className="flex items-center gap-2.5 mr-auto">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
            >
              انصراف
            </button>

            <button
              type="submit"
              form="full-screen-workflow-form"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white px-6 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] transition-colors"
            >
              <CalendarCheck2 className="w-4 h-4" />
              <span>
                {showFinalSheetInputs
                  ? 'تایید و صدور مستقیم برگ قطعی'
                  : path === 'article_238' && outcome === 'agree_new_assessment'
                    ? 'ثبت توافق و صدور برگ تشخیص جدید'
                    : path === 'article_238' && outcome === 'disagree_board'
                      ? 'ثبت اعتراض به هیأت'
                      : 'ذخیره وضعیت اعتراض ماده ۲۳۸'}
              </span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
