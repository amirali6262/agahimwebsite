import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FilePlus2,
  Info,
  Save,
  Scale,
} from 'lucide-react';
import {
  Article192BaseMode,
  Article192TaxpayerGroup,
  EntityType,
  TaxCase,
} from '../../types/tax';
import {
  computeArticle192Penalty,
  formatArticle192SummaryText,
  getDefaultIncomeTaxRate,
} from '../../utils/article192';
import {
  formatRials,
  parseGroupedNumber,
  toPersianDigits,
} from '../../utils/jalali';
import {FormattedNumberInput} from '../common/FormattedNumberInput';

interface Article192PenaltyPanelProps {
  taxCase: TaxCase;
  entityType?: EntityType;
  article190TotalPenaltyRials?: number;
  onUpdateCase: (updated: TaxCase) => void;
}

export const Article192PenaltyPanel: React.FC<Article192PenaltyPanelProps> = ({
  taxCase,
  entityType,
  article190TotalPenaltyRials = 0,
  onUpdateCase,
}) => {
  const defaultTaxRate = getDefaultIncomeTaxRate(entityType);

  const [enabled, setEnabled] = useState<boolean>(
    Boolean(taxCase.article192HasConcealment),
  );
  const [taxpayerGroup, setTaxpayerGroup] = useState<Article192TaxpayerGroup>(
    taxCase.article192TaxpayerGroup ?? 'corporate_business',
  );
  const [baseMode, setBaseMode] = useState<Article192BaseMode>(
    taxCase.article192BaseMode ?? 'income',
  );
  const [incomeInput, setIncomeInput] = useState<string>(
    taxCase.article192ConcealedIncomeRials !== undefined
      ? String(taxCase.article192ConcealedIncomeRials)
      : '',
  );
  const [taxRateInput, setTaxRateInput] = useState<string>(
    String(taxCase.article192TaxRatePercent ?? defaultTaxRate),
  );
  const [directTaxInput, setDirectTaxInput] = useState<string>(
    taxCase.article192DirectTaxRials !== undefined
      ? String(taxCase.article192DirectTaxRials)
      : '',
  );
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const concealedIncomeRials = parseGroupedNumber(incomeInput);
  const directTaxRials = parseGroupedNumber(directTaxInput);
  const parsedRate = Number(taxRateInput);
  const taxRatePercent = Number.isFinite(parsedRate)
    ? Math.max(0, Math.min(100, parsedRate))
    : defaultTaxRate;

  const result = useMemo(
    () =>
      computeArticle192Penalty({
        taxCase,
        entityType,
        overrideEnabled: enabled,
        overrideTaxpayerGroup: taxpayerGroup,
        overrideBaseMode: baseMode,
        overrideConcealedIncomeRials: concealedIncomeRials,
        overrideTaxRatePercent: taxRatePercent,
        overrideDirectTaxRials: directTaxRials,
      }),
    [
      taxCase,
      entityType,
      enabled,
      taxpayerGroup,
      baseMode,
      concealedIncomeRials,
      taxRatePercent,
      directTaxRials,
    ],
  );

  const hasDirtyChanges =
    enabled !== Boolean(taxCase.article192HasConcealment) ||
    taxpayerGroup !==
      (taxCase.article192TaxpayerGroup ?? 'corporate_business') ||
    baseMode !== (taxCase.article192BaseMode ?? 'income') ||
    concealedIncomeRials !== (taxCase.article192ConcealedIncomeRials ?? 0) ||
    taxRatePercent !== (taxCase.article192TaxRatePercent ?? defaultTaxRate) ||
    directTaxRials !== (taxCase.article192DirectTaxRials ?? 0);

  const handleSave = () => {
    onUpdateCase({
      ...taxCase,
      article192HasConcealment: enabled,
      article192TaxpayerGroup: taxpayerGroup,
      article192BaseMode: baseMode,
      article192ConcealedIncomeRials:
        baseMode === 'income' ? concealedIncomeRials : 0,
      article192TaxRatePercent: taxRatePercent,
      article192DirectTaxRials: baseMode === 'tax' ? directTaxRials : 0,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice('اطلاعات جریمه ماده ۱۹۲ روی پرونده ذخیره شد.');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleCopySummary = async () => {
    const text = formatArticle192SummaryText(result, taxCase);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const handleAppendToNotes = () => {
    const line = `[برآورد ماده ۱۹۲ (${toPersianDigits(result.penaltyRatePercent)}٪ غیرقابل بخشودگی)]: جریمه ${formatRials(result.penaltyRials)} روی اصل مالیات ${formatRials(result.taxOnConcealedRials)}`;
    const nextNotes = taxCase.notes?.trim()
      ? `${taxCase.notes.trim()}\n${line}`
      : line;
    onUpdateCase({
      ...taxCase,
      notes: nextNotes,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice('خلاصه محاسبه ماده ۱۹۲ به یادداشت پرونده اضافه شد.');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const combinedPenaltiesRials =
    result.penaltyRials + Math.max(0, article190TotalPenaltyRials);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Right Column: Settings */}
      <div className="lg:col-span-5 flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto">
        <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14]" />
              <span>جریمه کتمان درآمد و هزینه غیرواقعی (ماده ۱۹۲)</span>
            </h3>
            <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/50 aizome:bg-rose-950/50 text-[10px] font-extrabold text-rose-700 dark:text-rose-300 whitespace-nowrap">
              {toPersianDigits(result.penaltyRatePercent)}٪ مقطوع
            </span>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 bg-white/80 dark:bg-[#090A10]/65 aizome:bg-[#16203B] p-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 accent-[#1E3B2F] dark:accent-[#FF7A1A] aizome:accent-[#FF5B14]"
            />
            <span className="text-xs font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] leading-relaxed">
              در این پرونده، کتمان درآمد یا هزینه غیرواقعی با مدرک و مستندات قطعی احراز شده است
            </span>
          </label>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
              گروه مؤدی (برای تشخیص نرخ قانونی سال {toPersianDigits(taxCase.fiscalYear)})
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setTaxpayerGroup('corporate_business')}
                className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold transition-colors ${
                  taxpayerGroup === 'corporate_business'
                    ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#FF7A1A] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:border-[#FF5B14] aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                    : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]'
                }`}
              >
                حقوقی / صاحبان مشاغل ({toPersianDigits(taxCase.fiscalYear <= 1394 ? 40 : 30)}٪)
              </button>
              <button
                type="button"
                onClick={() => setTaxpayerGroup('other')}
                className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold transition-colors ${
                  taxpayerGroup === 'other'
                    ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#FF7A1A] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:border-[#FF5B14] aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                    : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]'
                }`}
              >
                سایر مؤدیان (۱۰٪)
              </button>
            </div>
            <p className="text-[10px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75">
              {result.legalBasisLabel}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
              روش محاسبه اصل مالیات متعلق
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setBaseMode('income')}
                className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  baseMode === 'income'
                    ? 'border-[#1E3B2F] bg-[#1E3B2F]/10 text-[#1E3B2F] dark:border-[#90AEFF] dark:bg-[#2F6BFF]/20 dark:text-[#90AEFF] aizome:border-[#FF5B14] aizome:bg-[#FF5B14]/20 aizome:text-[#FF7A40]'
                    : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75'
                }`}
              >
                از مبلغ درآمد کتمان‌شده
              </button>
              <button
                type="button"
                onClick={() => setBaseMode('tax')}
                className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  baseMode === 'tax'
                    ? 'border-[#1E3B2F] bg-[#1E3B2F]/10 text-[#1E3B2F] dark:border-[#90AEFF] dark:bg-[#2F6BFF]/20 dark:text-[#90AEFF] aizome:border-[#FF5B14] aizome:bg-[#FF5B14]/20 aizome:text-[#FF7A40]'
                    : 'border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75'
                }`}
              >
                ورود مستقیم مالیات متعلق
              </button>
            </div>
          </div>

          {baseMode === 'income' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2 min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1">
                  مبلغ درآمد کتمان‌شده یا هزینه غیرواقعی (ریال)
                </label>
                <FormattedNumberInput
                  value={incomeInput}
                  onChange={setIncomeInput}
                  placeholder="مثلاً ۱,۰۰۰,۰۰۰,۰۰۰"
                  compact
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs font-mono-num text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1">
                  نرخ مالیات (٪)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-2 text-xs font-mono-num text-center text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                />
              </div>
            </div>
          ) : (
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80 mb-1">
                اصل مالیات متعلق به بخش کتمان‌شده (ریال — مثلاً پلکانی ماده ۱۳۱)
              </label>
              <FormattedNumberInput
                value={directTaxInput}
                onChange={setDirectTaxInput}
                placeholder="مثلاً ۲۵۰,۰۰۰,۰۰۰"
                compact
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-3 py-1.5 text-xs font-mono-num text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
              />
            </div>
          )}

          <button
            type="button"
            disabled={!hasDirtyChanges}
            onClick={handleSave}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#2F6BFF] dark:hover:bg-[#1F56E0] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] py-2 px-3 text-xs font-bold disabled:opacity-45 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>ذخیره اطلاعات ماده ۱۹۲ در پرونده</span>
          </button>

          {savedNotice && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
              {savedNotice}
            </div>
          )}

          <div className="rounded-xl bg-amber-50/75 dark:bg-amber-950/25 aizome:bg-[#151E3A] border border-amber-200/80 dark:border-amber-800/50 aizome:border-[#DCDFE0]/15 px-3 py-2 text-[11px] leading-relaxed text-slate-700 dark:text-amber-100/85 aizome:text-[#DCDFE0]/80 flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400 aizome:text-[#FF7A40]" />
            <span>
              درآمدهای برآوردی و تخمینی ممیز بدون مستندات قطعی کتمان، مشمول جریمه ۳۰ درصدی ماده ۱۹۲ نیستند. همچنین حتی اگر درآمدی در دفاتر ثبت شده ولی در اظهارنامه ابراز نشده باشد، مشمول کتمان است.
            </span>
          </div>
        </div>
      </div>

      {/* Left Column: 3-Step Legal Calculation Table */}
      <div className="lg:col-span-7 flex flex-col gap-3 lg:min-h-0 lg:overflow-hidden">
        {/* Compact Result Strip */}
        <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-3 py-2">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              اصل مالیات کتمان
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] mt-0.5">
              {formatRials(result.taxOnConcealedRials)}
            </div>
          </div>

          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/35 aizome:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 aizome:border-rose-500/40 px-3 py-2">
            <div className="text-[10px] text-rose-700 dark:text-rose-300">
              جریمه ماده ۱۹۲ ({toPersianDigits(result.penaltyRatePercent)}٪)
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-rose-800 dark:text-rose-200 mt-0.5">
              {formatRials(result.penaltyRials)}
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-3 py-2">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              جریمه تأخیر ۱۹۰
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-amber-700 dark:text-amber-300 aizome:text-[#FF7A40] mt-0.5">
              {formatRials(article190TotalPenaltyRials)}
            </div>
          </div>

          <div className="rounded-xl bg-[#1E3B2F] dark:bg-[#162247] aizome:bg-[#16203B] border border-[#1E3B2F] dark:border-[#FF7A1A]/60 aizome:border-[#FF5B14]/60 px-3 py-2">
            <div className="text-[10px] text-[#F4EAD5]/80 dark:text-[#FF7A1A] aizome:text-[#FF7A40]">
              جمع کل جرایم (۱۹۰+۱۹۲)
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0] mt-0.5">
              {formatRials(combinedPenaltiesRials)}
            </div>
          </div>
        </div>

        {/* Step-by-Step Breakdown Card */}
        <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15">
            <span className="text-xs font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
              جدول محاسبه مقطوع (یک‌بار) جریمه ماده ۱۹۲
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!enabled}
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] disabled:opacity-45"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'کپی شد' : 'کپی خلاصه'}</span>
              </button>
              <button
                type="button"
                disabled={!enabled}
                onClick={handleAppendToNotes}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] disabled:opacity-45"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>ثبت در یادداشت</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            {!enabled ? (
              <div className="py-10 px-4 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                <p className="font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]">
                  برای این پرونده جریمه کتمان درآمد (ماده ۱۹۲) فعال نشده است.
                </p>
                <p>
                  در صورت احراز کتمان درآمد یا هزینه غیرواقعی با مستندات قطعی، گزینه سمت راست را فعال کنید.
                </p>
              </div>
            ) : (
              <table className="w-full text-right text-xs">
                <thead className="sticky top-0 bg-[#EDE0C6] dark:bg-[#162247] aizome:bg-[#16203B] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] border-b border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">شرح مرحله</th>
                    <th className="py-2.5 px-3 font-bold">فرمول و توضیح</th>
                    <th className="py-2.5 px-3 font-bold text-left">مبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-[#2F6BFF]/20 aizome:divide-[#DCDFE0]/10">
                  {baseMode === 'income' && (
                    <tr className="text-slate-800 dark:text-slate-100 aizome:text-[#DCDFE0]">
                      <td className="py-2.5 px-3 font-semibold">
                        ۱. درآمد کتمان‌شده / هزینه غیرواقعی
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                        مبلغ کشف‌شده با مستندات قطعی اداره مالیات
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-left whitespace-nowrap">
                        {formatRials(result.concealedIncomeRials)}
                      </td>
                    </tr>
                  )}
                  <tr className="text-slate-800 dark:text-slate-100 aizome:text-[#DCDFE0]">
                    <td className="py-2.5 px-3 font-semibold">
                      {baseMode === 'income' ? '۲.' : '۱.'} اصل مالیات متعلق
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                      {baseMode === 'income'
                        ? `درآمد کتمان‌شده × ${toPersianDigits(result.taxRatePercent)}٪`
                        : 'ورود مستقیم (مطابق نرخ پلکانی ماده ۱۳۱ یا نرخ خاص)'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num font-bold text-left whitespace-nowrap">
                      {formatRials(result.taxOnConcealedRials)}
                    </td>
                  </tr>
                  <tr className="bg-rose-50/70 dark:bg-rose-950/25 aizome:bg-rose-950/25 text-rose-900 dark:text-rose-200">
                    <td className="py-2.5 px-3 font-extrabold">
                      {baseMode === 'income' ? '۳.' : '۲.'} جریمه کتمان ماده ۱۹۲ (غیرقابل بخشودگی)
                    </td>
                    <td className="py-2.5 px-3 text-[11px] opacity-85">
                      اصل مالیات متعلق × {toPersianDigits(result.penaltyRatePercent)}٪ (یک‌بار، غیرماهانه)
                    </td>
                    <td className="py-2.5 px-3 font-mono-num font-extrabold text-left whitespace-nowrap">
                      {formatRials(result.penaltyRials)}
                    </td>
                  </tr>
                  <tr className="bg-[#EDE0C6]/65 dark:bg-[#162247] aizome:bg-[#16203B] text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                    <td className="py-3 px-3 font-extrabold">
                      جمع اصل مالیات و جریمه ماده ۱۹۲
                    </td>
                    <td className="py-3 px-3 text-[11px] opacity-80">
                      بدون احتساب جریمه تأخیر ماهانه ماده ۱۹۰
                    </td>
                    <td className="py-3 px-3 font-mono-num font-extrabold text-left whitespace-nowrap">
                      {formatRials(result.totalTaxAndPenaltyRials)}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          <div className="shrink-0 px-3.5 py-2 border-t border-slate-200/80 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 bg-[#F4EAD5]/50 dark:bg-[#090A10]/40 aizome:bg-[#151E3A]/60 text-[11px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75 flex items-start gap-2">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]" />
            <span>
              جریمه تأخیر پرداخت ۲.۵٪ ماهانه موضوع ماده ۱۹۰ به‌صورت جداگانه روی اصل مالیات متعلق محاسبه می‌شود (در بخش «ماده ۱۹۰» همین پنجره قابل مشاهده است).
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
