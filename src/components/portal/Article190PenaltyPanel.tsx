import React, {useMemo, useState} from 'react';
import {
  Calculator,
  Check,
  Copy,
  FilePlus2,
  Info,
  Save,
} from 'lucide-react';
import {
  Article190CalculationMode,
  DECLARATION_FILING_STATUS_OPTIONS,
  DeclarationFilingStatus,
  EntityType,
  TaxCase,
} from '../../types/tax';
import {
  computeArticle190Penalty,
  formatArticle190SummaryText,
  getDefaultDeclarationDeadline,
} from '../../utils/article190';
import {
  formatRials,
  getTodayJalaliString,
  parseGroupedNumber,
  parseJalaliString,
  toPersianDigits,
} from '../../utils/jalali';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';

interface Article190PenaltyPanelProps {
  taxCase: TaxCase;
  effectiveDebtRials: number;
  entityType?: EntityType;
  onUpdateCase: (updated: TaxCase) => void;
}

export const Article190PenaltyPanel: React.FC<Article190PenaltyPanelProps> = ({
  taxCase,
  effectiveDebtRials,
  entityType,
  onUpdateCase,
}) => {
  const today = useMemo(() => getTodayJalaliString(), []);
  const defaultDeadline = useMemo(
    () => getDefaultDeclarationDeadline(taxCase.fiscalYear, entityType),
    [taxCase.fiscalYear, entityType],
  );

  const [filingStatus, setFilingStatus] = useState<DeclarationFilingStatus | ''>(
    taxCase.declarationFilingStatus ?? '',
  );
  const [deadlineDate, setDeadlineDate] = useState<string>(
    taxCase.declarationDeadlineDate ?? defaultDeadline,
  );
  const [declaredTaxInput, setDeclaredTaxInput] = useState<string>(
    taxCase.declaredTaxRials !== undefined
      ? String(taxCase.declaredTaxRials)
      : '',
  );
  const [asOfDate, setAsOfDate] = useState<string>(today);
  const [mode, setMode] = useState<Article190CalculationMode>('ceil_months');
  const [deductPayments, setDeductPayments] = useState<boolean>(true);
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const declaredTaxRials = parseGroupedNumber(declaredTaxInput);

  const result = useMemo(
    () =>
      computeArticle190Penalty({
        taxCase,
        effectiveDebtRials,
        entityType,
        asOfDate,
        mode,
        deductPayments,
        overrideFilingStatus: filingStatus || undefined,
        overrideDeadlineDate: deadlineDate || undefined,
        overrideDeclaredTaxRials:
          filingStatus === 'timely' ? declaredTaxRials : 0,
      }),
    [
      taxCase,
      effectiveDebtRials,
      entityType,
      asOfDate,
      mode,
      deductPayments,
      filingStatus,
      deadlineDate,
      declaredTaxRials,
    ],
  );

  const hasDirtyDeclaration =
    (filingStatus || undefined) !== taxCase.declarationFilingStatus ||
    (deadlineDate || '') !== (taxCase.declarationDeadlineDate ?? defaultDeadline) ||
    (filingStatus === 'timely' ? declaredTaxRials : 0) !==
      (taxCase.declaredTaxRials ?? 0);

  const handleSaveDeclaration = () => {
    if (!filingStatus) return;
    if (!parseJalaliString(deadlineDate)) return;
    onUpdateCase({
      ...taxCase,
      declarationFilingStatus: filingStatus,
      declarationDeadlineDate: deadlineDate,
      declaredTaxRials: filingStatus === 'timely' ? declaredTaxRials : 0,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice('تنظیمات اظهارنامه روی پرونده ذخیره شد.');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleCopySummary = async () => {
    const text = formatArticle190SummaryText(result, taxCase);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const handleAppendToNotes = () => {
    const summaryLine = `[برآورد ماده ۱۹۰ تا ${toPersianDigits(result.asOfDate)}]: ${formatRials(result.totalPenaltyRials)}`;
    const nextNotes = taxCase.notes?.trim()
      ? `${taxCase.notes.trim()}\n${summaryLine}`
      : summaryLine;
    onUpdateCase({
      ...taxCase,
      notes: nextNotes,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice('خلاصه محاسبه به یادداشت پرونده اضافه شد.');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Right Column: Settings & Declaration Info */}
      <div className="lg:col-span-5 flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto">
        <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14]" />
              <span>تنظیمات مبدأ جریمه ماده ۱۹۰ ق.م.م</span>
            </h3>
            <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75">
              ۲.۵٪ در ماه
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
              وضعیت تسلیم اظهارنامه عملکرد
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {DECLARATION_FILING_STATUS_OPTIONS.map((opt) => {
                const active = filingStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setFilingStatus(opt.value);
                      if (!deadlineDate && defaultDeadline) {
                        setDeadlineDate(defaultDeadline);
                      }
                    }}
                    className={`rounded-xl border px-2 py-2 text-[11px] font-bold transition-colors ${
                      active
                        ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#FF7A1A] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:border-[#FF5B14] aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                        : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1">
                انقضای مهلت اظهارنامه
              </label>
              <JalaliDatePicker
                value={deadlineDate}
                onChange={setDeadlineDate}
                placeholder="انتخاب تاریخ"
                compact
              />
            </div>

            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1">
                محاسبه تأخیر تا تاریخ
              </label>
              <JalaliDatePicker
                value={asOfDate}
                onChange={setAsOfDate}
                placeholder="امروز"
                compact
              />
            </div>
          </div>

          {filingStatus === 'timely' && (
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1">
                مبلغ مالیات ابرازی (ریال)
              </label>
              <FormattedNumberInput
                value={declaredTaxInput}
                onChange={setDeclaredTaxInput}
                placeholder="مثلاً ۵۰,۰۰۰,۰۰۰"
                compact
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs font-mono-num text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
              روش شمارش کسر ماه
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as Article190CalculationMode)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-2 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
            >
              <option value="exact_days">روزشمار دقیق (تعداد روز ÷ ۳۰)</option>
              <option value="full_months">فقط ماه‌های کامل</option>
              <option value="ceil_months">کسر ماه = یک ماه کامل</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={deductPayments}
              onChange={(e) => setDeductPayments(e.target.checked)}
              className="rounded border-slate-300 accent-[#1E3B2F] dark:accent-[#FF7A1A] aizome:accent-[#FF5B14]"
            />
            <span>کسر پله‌ای پرداخت‌های تسویه‌شده در تاریخ واقعی پرداخت</span>
          </label>

          {filingStatus && (
            <button
              type="button"
              disabled={!hasDirtyDeclaration || !parseJalaliString(deadlineDate)}
              onClick={handleSaveDeclaration}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#2F6BFF] dark:hover:bg-[#1F56E0] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] py-2 px-3 text-xs font-bold disabled:opacity-45 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>ذخیره تنظیمات اظهارنامه در پرونده</span>
            </button>
          )}

          {savedNotice && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
              {savedNotice}
            </div>
          )}

          <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/25 aizome:bg-[#151E3A] border border-amber-200/80 dark:border-amber-800/50 aizome:border-[#DCDFE0]/15 px-3 py-2 text-[11px] leading-relaxed text-slate-700 dark:text-amber-100/85 aizome:text-[#DCDFE0]/80 flex items-start gap-2">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400 aizome:text-[#FF7A40]" />
            <span>
              این محاسبه صرفاً برآورد تحلیلی است و مبلغ بدهی ثبت‌شده روی پرونده را به‌صورت خودکار تغییر نمی‌دهد.
            </span>
          </div>
        </div>
      </div>

      {/* Left Column: Summary KPIs & Itemized Table */}
      <div className="lg:col-span-7 flex flex-col gap-3 lg:min-h-0 lg:overflow-hidden">
        {/* Compact Result Strip */}
        <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-3 py-2">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              مالیات مبنا
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] mt-0.5">
              {formatRials(result.effectiveTaxBaseRials)}
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-3 py-2">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              جریمه ابرازی
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-amber-700 dark:text-amber-300 aizome:text-[#FF7A40] mt-0.5">
              {formatRials(result.declaredPenaltyRials)}
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-3 py-2">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              {filingStatus === 'timely' ? 'جریمه مابه‌التفاوت' : 'جریمه کل بدهی'}
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-rose-700 dark:text-rose-300 aizome:text-rose-300 mt-0.5">
              {formatRials(result.differencePenaltyRials)}
            </div>
          </div>

          <div className="rounded-xl bg-[#1E3B2F] dark:bg-[#162247] aizome:bg-[#16203B] border border-[#1E3B2F] dark:border-[#FF7A1A]/60 aizome:border-[#FF5B14]/60 px-3 py-2">
            <div className="text-[10px] text-[#F4EAD5]/80 dark:text-[#FF7A1A] aizome:text-[#FF7A40]">
              جمع برآوردی ماده ۱۹۰
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0] mt-0.5">
              {formatRials(result.totalPenaltyRials)}
            </div>
          </div>
        </div>

        {/* Itemized Calculation Table */}
        <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15">
            <span className="text-xs font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
              ریز محاسبه پله‌ای جریمه تأخیر
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!result.configured}
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] disabled:opacity-45"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'کپی شد' : 'کپی خلاصه'}</span>
              </button>
              <button
                type="button"
                disabled={!result.configured}
                onClick={handleAppendToNotes}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] disabled:opacity-45"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>ثبت در یادداشت</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            {result.missingReason && (
              <div className="m-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200">
                {result.missingReason}
              </div>
            )}

            {result.configured && result.slices.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                بدهی مشمول جریمه تأخیر تا تاریخ انتخاب‌شده وجود ندارد (جریمه برآوردی: ۰ ریال).
              </div>
            ) : result.slices.length > 0 ? (
              <table className="w-full text-right text-[11px]">
                <thead className="sticky top-0 bg-[#EDE0C6] dark:bg-[#162247] aizome:bg-[#16203B] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] border-b border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15">
                  <tr>
                    <th className="py-2 px-3 font-bold">بخش</th>
                    <th className="py-2 px-2 font-bold">اصل مشمول</th>
                    <th className="py-2 px-2 font-bold">مبدأ</th>
                    <th className="py-2 px-2 font-bold">تا تاریخ</th>
                    <th className="py-2 px-2 font-bold">تأخیر</th>
                    <th className="py-2 px-3 font-bold text-left">مبلغ جریمه</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-[#2F6BFF]/20 aizome:divide-[#DCDFE0]/10">
                  {result.slices.map((s) => (
                    <tr
                      key={s.id}
                      className="text-slate-800 dark:text-slate-100 aizome:text-[#DCDFE0]"
                    >
                      <td className="py-2 px-3">
                        <div className="font-semibold">{s.label}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                          {s.endReason === 'payment'
                            ? 'تا زمان پرداخت جزئی'
                            : 'تا تاریخ مبنا'}
                        </div>
                      </td>
                      <td className="py-2 px-2 font-mono-num whitespace-nowrap">
                        {formatRials(s.principalRials)}
                      </td>
                      <td className="py-2 px-2 font-mono-num whitespace-nowrap">
                        {toPersianDigits(s.startDate)}
                      </td>
                      <td className="py-2 px-2 font-mono-num whitespace-nowrap">
                        {toPersianDigits(s.endDate)}
                      </td>
                      <td className="py-2 px-2 font-mono-num whitespace-nowrap">
                        {toPersianDigits(s.daysDelayed)} روز
                        <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60 mr-1">
                          ({toPersianDigits(Number(s.monthsEquivalent.toFixed(2)))} ماه)
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono-num font-bold text-left whitespace-nowrap text-rose-700 dark:text-rose-300 aizome:text-[#FF7A40]">
                        {formatRials(s.penaltyRials)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
