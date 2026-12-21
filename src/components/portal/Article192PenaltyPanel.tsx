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
        <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-[var(--p-text)] flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[var(--p-primary-text)]" />
              <span>جریمه کتمان درآمد و هزینه غیرواقعی (ماده ۱۹۲)</span>
            </h3>
            <span className="px-2 py-0.5 rounded-lg bg-[var(--p-error-bg)] border border-[var(--p-error)]/30 text-[10px] font-extrabold text-[var(--p-error-text)] whitespace-nowrap">
              {toPersianDigits(result.penaltyRatePercent)}٪ مقطوع
            </span>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] p-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="mt-0.5 rounded border-[var(--p-border)] accent-[var(--p-primary)]"
            />
            <span className="text-xs font-bold text-[var(--p-text)] leading-relaxed">
              در این پرونده، کتمان درآمد یا هزینه غیرواقعی با مدرک و مستندات قطعی احراز شده است
            </span>
          </label>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[var(--p-text-muted)]">
              گروه مؤدی (برای تشخیص نرخ قانونی سال {toPersianDigits(taxCase.fiscalYear)})
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setTaxpayerGroup('corporate_business')}
                className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold transition-colors ${
                  taxpayerGroup === 'corporate_business'
                    ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                    : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/50'
                }`}
              >
                حقوقی / صاحبان مشاغل ({toPersianDigits(taxCase.fiscalYear <= 1394 ? 40 : 30)}٪)
              </button>
              <button
                type="button"
                onClick={() => setTaxpayerGroup('other')}
                className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold transition-colors ${
                  taxpayerGroup === 'other'
                    ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                    : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text)] hover:border-[var(--p-primary)]/50'
                }`}
              >
                سایر مؤدیان (۱۰٪)
              </button>
            </div>
            <p className="text-[10px] text-[var(--p-text-muted)]">
              {result.legalBasisLabel}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[var(--p-text-muted)]">
              روش محاسبه اصل مالیات متعلق
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setBaseMode('income')}
                className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  baseMode === 'income'
                    ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                    : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
                }`}
              >
                از مبلغ درآمد کتمان‌شده
              </button>
              <button
                type="button"
                onClick={() => setBaseMode('tax')}
                className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  baseMode === 'tax'
                    ? 'border-[var(--p-primary)] bg-[var(--p-surface-container)] text-[var(--p-primary-text)]'
                    : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
                }`}
              >
                ورود مستقیم مالیات متعلق
              </button>
            </div>
          </div>

          {baseMode === 'income' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2 min-w-0">
                <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
                  مبلغ درآمد کتمان‌شده یا هزینه غیرواقعی (ریال)
                </label>
                <FormattedNumberInput
                  value={incomeInput}
                  onChange={setIncomeInput}
                  placeholder="مثلاً ۱,۰۰۰,۰۰۰,۰۰۰"
                  compact
                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-1.5 text-xs font-mono-num text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
                  نرخ مالیات (٪)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(e.target.value)}
                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-mono-num text-center text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
                />
              </div>
            </div>
          ) : (
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
                اصل مالیات متعلق به بخش کتمان‌شده (ریال — مثلاً پلکانی ماده ۱۳۱)
              </label>
              <FormattedNumberInput
                value={directTaxInput}
                onChange={setDirectTaxInput}
                placeholder="مثلاً ۲۵۰,۰۰۰,۰۰۰"
                compact
                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-1.5 text-xs font-mono-num text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
              />
            </div>
          )}

          <button
            type="button"
            disabled={!hasDirtyChanges}
            onClick={handleSave}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] py-2 px-3 text-xs font-bold disabled:opacity-45 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>ذخیره اطلاعات ماده ۱۹۲ در پرونده</span>
          </button>

          {savedNotice && (
            <div className="rounded-xl bg-[var(--p-tertiary-bg)] border border-[var(--p-tertiary)]/35 px-3 py-1.5 text-[11px] font-semibold text-[var(--p-tertiary-text)]">
              {savedNotice}
            </div>
          )}

          <div className="rounded-xl bg-[var(--p-warning-bg)] border border-[var(--p-warning)]/35 px-3 py-2 text-[11px] leading-relaxed text-[var(--p-warning-text)] flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--p-warning-text)]" />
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
          <div className="rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3 py-2">
            <div className="text-[10px] text-[var(--p-text-muted)]">
              اصل مالیات کتمان
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-[var(--p-text)] mt-0.5">
              {formatRials(result.taxOnConcealedRials)}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/35 px-3 py-2">
            <div className="text-[10px] text-[var(--p-error-text)]">
              جریمه ماده ۱۹۲ ({toPersianDigits(result.penaltyRatePercent)}٪)
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-[var(--p-error-text)] mt-0.5">
              {formatRials(result.penaltyRials)}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3 py-2">
            <div className="text-[10px] text-[var(--p-text-muted)]">
              جریمه تأخیر ۱۹۰
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-[var(--p-warning-text)] mt-0.5">
              {formatRials(article190TotalPenaltyRials)}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--p-sidebar-bg)] border border-[var(--p-sidebar-border)] px-3 py-2">
            <div className="text-[10px] text-[var(--p-sidebar-muted)]">
              جمع کل جرایم (۱۹۰+۱۹۲)
            </div>
            <div className="text-xs sm:text-sm font-extrabold font-mono-num text-[var(--p-sidebar-text)] mt-0.5">
              {formatRials(combinedPenaltiesRials)}
            </div>
          </div>
        </div>

        {/* Step-by-Step Breakdown Card */}
        <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--p-border)]">
            <span className="text-xs font-bold text-[var(--p-text)]">
              جدول محاسبه مقطوع (یک‌بار) جریمه ماده ۱۹۲
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!enabled}
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--p-text)] disabled:opacity-45 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[var(--p-tertiary-text)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'کپی شد' : 'کپی خلاصه'}</span>
              </button>
              <button
                type="button"
                disabled={!enabled}
                onClick={handleAppendToNotes}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--p-text)] disabled:opacity-45 transition-colors"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>ثبت در یادداشت</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            {!enabled ? (
              <div className="py-10 px-4 text-center space-y-2 text-xs text-[var(--p-text-muted)]">
                <p className="font-semibold text-[var(--p-text)]">
                  برای این پرونده جریمه کتمان درآمد (ماده ۱۹۲) فعال نشده است.
                </p>
                <p>
                  در صورت احراز کتمان درآمد یا هزینه غیرواقعی با مستندات قطعی، گزینه سمت راست را فعال کنید.
                </p>
              </div>
            ) : (
              <table className="w-full text-right text-xs">
                <thead className="sticky top-0 bg-[var(--p-surface-low)] text-[var(--p-text)] border-b border-[var(--p-border)]">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">شرح مرحله</th>
                    <th className="py-2.5 px-3 font-bold">فرمول و توضیح</th>
                    <th className="py-2.5 px-3 font-bold text-left">مبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--p-border)]">
                  {baseMode === 'income' && (
                    <tr className="text-[var(--p-text)]">
                      <td className="py-2.5 px-3 font-semibold">
                        ۱. درآمد کتمان‌شده / هزینه غیرواقعی
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-[var(--p-text-muted)]">
                        مبلغ کشف‌شده با مستندات قطعی اداره مالیات
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-left whitespace-nowrap">
                        {formatRials(result.concealedIncomeRials)}
                      </td>
                    </tr>
                  )}
                  <tr className="text-[var(--p-text)]">
                    <td className="py-2.5 px-3 font-semibold">
                      {baseMode === 'income' ? '۲.' : '۱.'} اصل مالیات متعلق
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-[var(--p-text-muted)]">
                      {baseMode === 'income'
                        ? `درآمد کتمان‌شده × ${toPersianDigits(result.taxRatePercent)}٪`
                        : 'ورود مستقیم (مطابق نرخ پلکانی ماده ۱۳۱ یا نرخ خاص)'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num font-bold text-left whitespace-nowrap">
                      {formatRials(result.taxOnConcealedRials)}
                    </td>
                  </tr>
                  <tr className="bg-[var(--p-error-bg)] text-[var(--p-error-text)]">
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
                  <tr className="bg-[var(--p-surface-low)] text-[var(--p-text)]">
                    <td className="py-3 px-3 font-extrabold">
                      جمع اصل مالیات و جریمه ماده ۱۹۲
                    </td>
                    <td className="py-3 px-3 text-[11px] text-[var(--p-text-muted)]">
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

          <div className="shrink-0 px-3.5 py-2 border-t border-[var(--p-border)] bg-[var(--p-surface-low)] text-[11px] text-[var(--p-text-muted)] flex items-start gap-2">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--p-primary-text)]" />
            <span>
              جریمه تأخیر پرداخت ۲.۵٪ ماهانه موضوع ماده ۱۹۰ به‌صورت جداگانه روی اصل مالیات متعلق محاسبه می‌شود (در بخش «ماده ۱۹۰» همین پنجره قابل مشاهده است).
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
