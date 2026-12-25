import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Calculator,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  Info,
  Layers,
  Loader2,
  ReceiptText,
  Save,
  Scale,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import {
  Article199ViolationKind,
  Business,
  DECLARATION_FILING_STATUS_OPTIONS,
  DeclarationFilingStatus,
  PAYMENT_PURPOSE_OPTIONS,
  PaymentPayerParty,
  PaymentPurpose,
  TAX_SEASONS,
  TAX_TYPES,
  TaxCase,
  TaxSeason,
  TaxType,
} from '../../types/tax';
import {
  ARTICLE_199_VIOLATION_LABELS,
  buildFinancialStatusReport,
  FinancialStatusOverrides,
  isSeasonalFinancialTaxType,
  MONTH_BASIS_OPTIONS,
  MonthBasis,
  PrincipalBasisMode,
} from '../../utils/financialStatusEngine';
import {
  exportFinancialStatusExcel,
  exportFinancialStatusPdf,
} from '../../utils/financialStatusExports';
import {
  formatRials,
  getTodayJalaliString,
  parseGroupedNumber,
  toPersianDigits,
} from '../../utils/jalali';
import {FormattedNumberInput} from '../common/FormattedNumberInput';
import {JalaliDatePicker} from '../common/JalaliDatePicker';
import {FiscalYearCombobox} from './FiscalYearCombobox';

interface FinancialStatusReportPageProps {
  business: Business;
  cases: TaxCase[];
  initialFiscalYear?: number | null;
  initialTaxType?: TaxType | null;
  initialSeason?: TaxSeason | 'all';
  onUpdateCase: (updated: TaxCase) => void;
  onOpenPaymentsModal?: (taxCase: TaxCase) => void;
  onBack?: () => void;
}

export const FinancialStatusReportPage: React.FC<
  FinancialStatusReportPageProps
> = ({
  business,
  cases,
  initialFiscalYear,
  initialTaxType,
  initialSeason,
  onUpdateCase,
  onOpenPaymentsModal,
  onBack,
}) => {
  // Build quick-jump combinations of existing (fiscalYear, taxType) in this business
  const availableCombos = useMemo(() => {
    const map = new Map<
      string,
      {fiscalYear: number; taxType: TaxType; count: number}
    >();
    for (const tc of cases) {
      const key = `${tc.fiscalYear}__${tc.taxType}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          fiscalYear: tc.fiscalYear,
          taxType: tc.taxType,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      b.fiscalYear !== a.fiscalYear
        ? b.fiscalYear - a.fiscalYear
        : a.taxType.localeCompare(b.taxType, 'fa'),
    );
  }, [cases]);

  const defaultYear = useMemo(() => {
    if (initialFiscalYear) return initialFiscalYear;
    if (availableCombos.length > 0) return availableCombos[0].fiscalYear;
    return Number(getTodayJalaliString().slice(0, 4)) - 1;
  }, [initialFiscalYear, availableCombos]);

  const defaultTaxType = useMemo<TaxType>(() => {
    if (initialTaxType) return initialTaxType;
    if (availableCombos.length > 0) return availableCombos[0].taxType;
    return 'مالیات بر عملکرد';
  }, [initialTaxType, availableCombos]);

  const [fiscalYear, setFiscalYear] = useState<number>(defaultYear);
  const [taxType, setTaxType] = useState<TaxType>(defaultTaxType);
  const [season, setSeason] = useState<TaxSeason | 'all'>(
    initialSeason ?? 'all',
  );
  const [monthBasis, setMonthBasis] = useState<MonthBasis>('exact_days_30');
  const [principalBasis, setPrincipalBasis] =
    useState<PrincipalBasisMode>('final_effective');
  const [activeTimelineMethod, setActiveTimelineMethod] = useState<
    'last_action' | 'today'
  >('today');
  const [showParametricPanel, setShowParametricPanel] = useState(false);

  // Parametric overrides (keyed per selection so switching year/type starts clean)
  const selectionKey = `${fiscalYear}__${taxType}__${season}`;
  const [overridesByKey, setOverridesByKey] = useState<
    Record<string, FinancialStatusOverrides>
  >({});
  const currentOverrides = useMemo(
    () => overridesByKey[selectionKey] ?? {},
    [overridesByKey, selectionKey],
  );
  const updateOverride = (patch: Partial<FinancialStatusOverrides>) => {
    setOverridesByKey((prev) => ({
      ...prev,
      [selectionKey]: {...(prev[selectionKey] ?? {}), ...patch},
    }));
  };
  const resetOverrides = () => {
    setOverridesByKey((prev) => {
      const next = {...prev};
      delete next[selectionKey];
      return next;
    });
  };

  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const isSeasonal = isSeasonalFinancialTaxType(taxType);

  const report = useMemo(
    () =>
      buildFinancialStatusReport({
        allCases: cases,
        businessId: business.id,
        fiscalYear,
        taxType,
        season: isSeasonal ? season : 'all',
        entityType: business.entityType,
        monthBasis,
        principalBasis,
        overrides: currentOverrides,
      }),
    [
      cases,
      business.id,
      business.entityType,
      fiscalYear,
      taxType,
      isSeasonal,
      season,
      monthBasis,
      principalBasis,
      currentOverrides,
    ],
  );

  const la = report.lastActionReport;
  const td = report.todayReport;
  const activeMethodReport =
    activeTimelineMethod === 'today' ? td : la;

  const isAnySimulationActive = Boolean(
    la.art190ObjectionSummary?.isSimulated ||
      td.art190ObjectionSummary?.isSimulated,
  );

  const handleSaveOverridesToCase = () => {
    if (report.matchedCases.length === 0) return;
    const primary = report.matchedCases[0];
    onUpdateCase({
      ...primary,
      statutoryDueDate:
        currentOverrides.statutoryDueDate || primary.statutoryDueDate,
      returnDeadlineDate:
        currentOverrides.returnDeadlineDate || primary.returnDeadlineDate,
      assessmentObjectionReceiptDate:
        currentOverrides.assessmentObjectionReceiptDate ||
        primary.assessmentObjectionReceiptDate,
      finalizationDate:
        currentOverrides.finalizationDate || primary.finalizationDate,
      declarationFilingStatus:
        currentOverrides.filingStatus ?? primary.declarationFilingStatus,
      declaredTaxRials:
        currentOverrides.declaredTaxRials ?? primary.declaredTaxRials,
      art199ViolationKind:
        currentOverrides.art199ViolationKind ?? primary.art199ViolationKind,
      primaryTaxpayerPaidDate:
        currentOverrides.primaryTaxpayerPaidDate ||
        primary.primaryTaxpayerPaidDate,
      primaryTaxpayerPaidAmountRials:
        currentOverrides.primaryTaxpayerPaidAmountRials ??
        primary.primaryTaxpayerPaidAmountRials,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice('تنظیمات پارامتریک تاریخ‌ها روی پرونده ذخیره شد.');
    window.setTimeout(() => setSavedNotice(null), 4000);
  };

  const handleInlinePaymentUpdate = (
    sourceCaseId: string,
    paymentId: string,
    patch: {purpose?: PaymentPurpose; payerParty?: PaymentPayerParty},
  ) => {
    const targetCase = cases.find((c) => c.id === sourceCaseId);
    if (!targetCase) return;
    const nextPayments = (targetCase.payments ?? []).map((p) =>
      p.id === paymentId
        ? {
            ...p,
            purpose: patch.purpose ?? p.purpose,
            payerParty:
              patch.purpose === 'third_party_taxpayer'
                ? 'main_taxpayer'
                : patch.payerParty ?? p.payerParty,
          }
        : p,
    );
    onUpdateCase({
      ...targetCase,
      payments: nextPayments,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportExcel = async () => {
    if (!report.hasData || exportingExcel) return;
    setExportingExcel(true);
    try {
      await exportFinancialStatusExcel({
        business,
        report,
        activeMethod: activeTimelineMethod,
      });
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    if (!report.hasData || exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportFinancialStatusPdf({business, report});
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--p-primary)]/10 text-[var(--p-primary-text)] flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--p-text)]">
              وضعیت مالی پرونده مالیاتی
            </h2>
            <p className="text-xs text-[var(--p-text-muted)] mt-0.5">
              گزارش جامع برگ‌های تشخیص و قطعی، ریز پرداخت‌ها و محاسبه پلکانی جرایم با مقایسه «تا آخرین اقدام» و «تا تاریخ روز».
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)] text-[var(--p-text)] px-3.5 py-2 text-xs font-bold transition-colors min-h-[40px]"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>بازگشت</span>
            </button>
          )}
          <button
            type="button"
            disabled={!report.hasData || exportingExcel}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] disabled:opacity-50 px-3.5 py-2 text-xs font-bold transition-colors min-h-[40px]"
          >
            {exportingExcel ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            <span>خروجی اکسل</span>
          </button>
          <button
            type="button"
            disabled={!report.hasData || exportingPdf}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)] text-[var(--p-text)] disabled:opacity-50 px-3.5 py-2 text-xs font-semibold transition-colors min-h-[40px]"
          >
            {exportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            <span>دانلود PDF</span>
          </button>
        </div>
      </div>

      {/* Filters & Parametric Basis Controls */}
      <div className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 space-y-3">
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${isSeasonal ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3`}
        >
          <div>
            <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
              سال مالی
            </label>
            <FiscalYearCombobox
              value={fiscalYear}
              onChange={(yr) => {
                if (yr !== null) setFiscalYear(yr);
              }}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
              نوع مالیات
            </label>
            <select
              value={taxType}
              onChange={(e) => {
                const nextType = e.target.value as TaxType;
                setTaxType(nextType);
                setSeason('all');
              }}
              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[44px]"
            >
              {TAX_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {isSeasonal && (
            <div>
              <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
                فصل (دوره مالیاتی)
              </label>
              <select
                value={season}
                onChange={(e) =>
                  setSeason(e.target.value as TaxSeason | 'all')
                }
                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[44px]"
              >
                <option value="all">همه فصول (محاسبه مستقل)</option>
                {TAX_SEASONS.map((s) => (
                  <option key={s} value={s}>
                    فصل {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
              مبنای شمارش ماه
            </label>
            <select
              value={monthBasis}
              onChange={(e) => setMonthBasis(e.target.value as MonthBasis)}
              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[44px]"
            >
              {MONTH_BASIS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
              مبنای اصل بدهی در تایم‌لاین
            </label>
            <select
              value={principalBasis}
              onChange={(e) =>
                setPrincipalBasis(e.target.value as PrincipalBasisMode)
              }
              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[44px]"
            >
              <option value="final_effective">مبنای مؤثر نهایی</option>
              <option value="staged_by_sheet">
                مبنای مرحله‌ای تا تاریخ ابلاغ هر برگ
              </option>
            </select>
          </div>
        </div>

        {/* Quick Chips for Existing Year/Tax Combinations */}
        {availableCombos.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-semibold text-[var(--p-text-muted)] ml-1">
              ترکیبات دارای پرونده:
            </span>
            {availableCombos.slice(0, 8).map((combo) => {
              const isActive =
                combo.fiscalYear === fiscalYear && combo.taxType === taxType;
              return (
                <button
                  key={`${combo.fiscalYear}__${combo.taxType}`}
                  type="button"
                  onClick={() => {
                    setFiscalYear(combo.fiscalYear);
                    setTaxType(combo.taxType);
                    setSeason('all');
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                    isActive
                      ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] border-[var(--p-primary)]'
                      : 'bg-[var(--p-surface-low)] text-[var(--p-text)] border-[var(--p-border)] hover:border-[var(--p-primary)]'
                  }`}
                >
                  {combo.taxType} · {toPersianDigits(combo.fiscalYear)} (
                  {toPersianDigits(combo.count)})
                </button>
              );
            })}
          </div>
        )}

        {/* Collapsible Parametric Dates & Overrides */}
        {report.hasData && report.category !== 'violation_zero_delay' && (
          <div className="border-t border-[var(--p-border)] pt-3">
            <button
              type="button"
              onClick={() => setShowParametricPanel((v) => !v)}
              className="flex items-center justify-between w-full text-right text-xs font-bold text-[var(--p-text)] hover:text-[var(--p-primary-text)] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[var(--p-primary-text)]" />
                تنظیمات پارامتریک تاریخ‌های کلیدی و قواعد قانونی
              </span>
              {showParametricPanel ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showParametricPanel && (
              <div className="mt-3 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                      سررسید قانونی پرداخت ({report.keyDates.statutoryDueDate.sourceLabel})
                    </label>
                    <JalaliDatePicker
                      value={
                        currentOverrides.statutoryDueDate ??
                        report.keyDates.statutoryDueDate.value
                      }
                      onChange={(d) => updateOverride({statutoryDueDate: d})}
                      placeholder="انتخاب تاریخ شمسی"
                    />
                  </div>

                  {(report.category === 'performance_190' ||
                    report.category === 'vat_37') && (
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                        انقضای مهلت اظهارنامه ({report.keyDates.returnDeadlineDate.sourceLabel})
                      </label>
                      <JalaliDatePicker
                        value={
                          currentOverrides.returnDeadlineDate ??
                          report.keyDates.returnDeadlineDate.value
                        }
                        onChange={(d) =>
                          updateOverride({returnDeadlineDate: d})
                        }
                        placeholder="انتخاب تاریخ شمسی"
                      />
                    </div>
                  )}

                  {report.category === 'performance_190' && (
                    <>
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                          تاریخ وصول اعتراض به برگ تشخیص (تبصره ۲)
                        </label>
                        <JalaliDatePicker
                          value={
                            currentOverrides.assessmentObjectionReceiptDate ??
                            report.keyDates.objectionReceiptDate.value
                          }
                          onChange={(d) =>
                            updateOverride({
                              assessmentObjectionReceiptDate: d,
                            })
                          }
                          placeholder="ثبت نشده"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                          تاریخ قطعیت مالیات (تبصره ۲)
                        </label>
                        <JalaliDatePicker
                          value={
                            currentOverrides.finalizationDate ??
                            report.keyDates.finalizationDate.value
                          }
                          onChange={(d) =>
                            updateOverride({finalizationDate: d})
                          }
                          placeholder="هنوز قطعی نشده"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                          وضعیت تسلیم اظهارنامه
                        </label>
                        <select
                          value={
                            currentOverrides.filingStatus ??
                            report.matchedCases[0]?.declarationFilingStatus ??
                            'timely'
                          }
                          onChange={(e) =>
                            updateOverride({
                              filingStatus: e.target
                                .value as DeclarationFilingStatus,
                            })
                          }
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs text-[var(--p-text)] min-h-[40px]"
                        >
                          {DECLARATION_FILING_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                          مالیات ابرازی (ریال) — برای حالت تسلیم به‌موقع
                        </label>
                        <FormattedNumberInput
                          value={
                            currentOverrides.declaredTaxRials !== undefined
                              ? String(currentOverrides.declaredTaxRials)
                              : String(
                                  report.matchedCases[0]?.declaredTaxRials ?? 0,
                                )
                          }
                          onChange={(raw) =>
                            updateOverride({
                              declaredTaxRials: parseGroupedNumber(raw) ?? 0,
                            })
                          }
                          placeholder="۰"
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs text-[var(--p-text)] font-mono-num min-h-[40px]"
                        />
                      </div>
                    </>
                  )}

                  {report.category === 'withholding_199' && (
                    <>
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                          تفکیک تخلف ماده ۱۹۹ (عدم کسر / عدم ایصال)
                        </label>
                        <select
                          value={report.art199ViolationKind}
                          onChange={(e) =>
                            updateOverride({
                              art199ViolationKind: e.target
                                .value as Article199ViolationKind,
                            })
                          }
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] min-h-[40px]"
                        >
                          <option value="non_remittance">
                            عدم ایصال (کسر شده، پرداخت نشده)
                          </option>
                          <option value="non_deduction">
                            عدم کسر (پرداخت مؤدی اصلی مؤثر است)
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                          تاریخ پرداخت توسط مؤدی اصلی (ویژه عدم کسر)
                        </label>
                        <JalaliDatePicker
                          value={
                            currentOverrides.primaryTaxpayerPaidDate ??
                            report.keyDates.primaryTaxpayerPaidDate.value
                          }
                          onChange={(d) =>
                            updateOverride({primaryTaxpayerPaidDate: d})
                          }
                          placeholder="ثبت نشده"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
                          مبلغ پرداخت مؤدی اصلی (ریال، اختیاری)
                        </label>
                        <FormattedNumberInput
                          value={
                            currentOverrides.primaryTaxpayerPaidAmountRials !==
                            undefined
                              ? String(
                                  currentOverrides.primaryTaxpayerPaidAmountRials,
                                )
                              : ''
                          }
                          onChange={(raw) =>
                            updateOverride({
                              primaryTaxpayerPaidAmountRials:
                                parseGroupedNumber(raw),
                            })
                          }
                          placeholder="خالی = کل اصل مالیات"
                          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs text-[var(--p-text)] font-mono-num min-h-[40px]"
                        />
                      </div>
                    </>
                  )}
                </div>

                {report.category === 'performance_190' &&
                  report.keyDates.objectionReceiptDate.value &&
                  !report.keyDates.finalizationDate.value && (
                    <label className="flex items-start gap-2.5 rounded-xl bg-[var(--p-warning-bg)] border border-[var(--p-warning)]/40 p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(
                          currentOverrides.simulatePendingArt190Note2,
                        )}
                        onChange={(e) =>
                          updateOverride({
                            simulatePendingArt190Note2: e.target.checked,
                          })
                        }
                        className="mt-0.5 rounded border-[var(--p-warning)]"
                      />
                      <span className="text-xs text-[var(--p-warning-text)] leading-relaxed">
                        <strong className="font-bold">
                          شبیه‌سازی کسر مازاد ۱ سال تبصره ۲ تا تاریخ محاسبه (غیرقطعی / برآورد داخلی)
                        </strong>
                        <br />
                        چون هنوز تاریخ قطعیت مالیات ثبت نشده، فعال‌سازی این گزینه صرفاً برای برآورد داخلی است و نباید به‌عنوان بدهی قطعی ارائه شود.
                      </span>
                    </label>
                  )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveOverridesToCase}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] px-3 py-2 text-xs font-bold hover:bg-[var(--p-primary-hover)] transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    ذخیره دائمی روی پرونده
                  </button>
                  <button
                    type="button"
                    onClick={resetOverrides}
                    className="text-xs font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-text)]"
                  >
                    بازنشانی مقادیر موقت
                  </button>
                </div>
                {savedNotice && (
                  <p className="text-xs font-semibold text-[var(--p-tertiary-text)]">
                    {savedNotice}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Empty State */}
      {!report.hasData ? (
        <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--p-surface-low)] text-[var(--p-text-muted)] flex items-center justify-center mx-auto">
            <Layers className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[var(--p-text)]">
            پرونده‌ای برای «{taxType}» در سال مالی{' '}
            {toPersianDigits(fiscalYear)} یافت نشد
          </h3>
          <p className="text-xs text-[var(--p-text-muted)]">
            سال مالی یا نوع مالیات دیگری انتخاب کنید، یا یکی از ترکیبات دارای پرونده زیر را باز نمایید.
          </p>
          {availableCombos.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {availableCombos.slice(0, 6).map((c) => (
                <button
                  key={`${c.fiscalYear}__${c.taxType}`}
                  type="button"
                  onClick={() => {
                    setFiscalYear(c.fiscalYear);
                    setTaxType(c.taxType);
                    setSeason('all');
                  }}
                  className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:border-[var(--p-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)]"
                >
                  {c.taxType} · {toPersianDigits(c.fiscalYear)}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Loud Simulation Banner (Amendment #2) */}
          {isAnySimulationActive && (
            <div className="rounded-2xl bg-[var(--p-warning-bg)] border-2 border-[var(--p-warning)] p-4 flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-[var(--p-warning)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--p-warning)] text-white px-2.5 py-0.5 text-[11px] font-extrabold">
                    غیرقطعی / شبیه‌سازی — صرفاً برآورد داخلی
                  </span>
                </div>
                <p className="text-xs font-semibold text-[var(--p-warning-text)] leading-relaxed">
                  در این گزارش به دلیل نبودن تاریخ قطعیت مالیات، بازه مازاد بر یک سال تبصره ۲ ماده ۱۹۰ به‌صورت موقت تا تاریخ محاسبه کسر شده است. این عدد صرفاً برآورد داخلی است و مبنای رسمی بدهی قطعی محسوب نمی‌شود.
                </p>
              </div>
            </div>
          )}

          {/* Warnings & Missing Fields */}
          {(report.warnings.length > 0 || report.missingFields.length > 0) && (
            <div className="rounded-2xl bg-[var(--p-warning-bg)]/70 border border-[var(--p-warning)]/40 p-3.5 space-y-1.5">
              {report.missingFields.length > 0 && (
                <p className="text-xs font-bold text-[var(--p-warning-text)] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  فیلدهای کسری جهت محاسبه دقیق:{' '}
                  {report.missingFields.join('، ')}
                </p>
              )}
              {report.warnings.map((w, i) => (
                <p
                  key={i}
                  className="text-xs text-[var(--p-warning-text)] leading-relaxed"
                >
                  • {w}
                </p>
              ))}
            </div>
          )}

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--p-text-muted)]">
                  {report.category === 'violation_zero_delay'
                    ? 'جریمه مطالبه‌شده / قطعی'
                    : 'اصل مالیات مبنا'}
                </span>
                <ReceiptText className="w-4 h-4 text-[var(--p-primary-text)]" />
              </div>
              <p className="text-lg font-extrabold text-[var(--p-text)] mt-2 tabular-nums">
                {formatRials(
                  report.category === 'violation_zero_delay'
                    ? td.fixedPenaltyRials
                    : td.basePrincipalRials,
                )}
              </p>
              <p className="text-[11px] text-[var(--p-text-muted)] mt-1">
                بر اساس {toPersianDigits(report.sheets.length)} برگ ثبت‌شده
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--p-text-muted)]">
                  جمع پرداخت‌های تسویه‌شده
                </span>
                <Banknote className="w-4 h-4 text-[var(--p-tertiary)]" />
              </div>
              <p className="text-lg font-extrabold text-[var(--p-tertiary)] mt-2 tabular-nums">
                {formatRials(
                  td.paidToPrincipalRials + td.paidToPenaltyRials,
                )}
              </p>
              <p className="text-[11px] text-[var(--p-text-muted)] mt-1 tabular-nums">
                اصل: {formatRials(td.paidToPrincipalRials)} · جریمه:{' '}
                {formatRials(td.paidToPenaltyRials)}
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--p-text-muted)]">
                  مانده اصل بدهی
                </span>
                <Wallet className="w-4 h-4 text-[var(--p-primary-text)]" />
              </div>
              <p className="text-lg font-extrabold text-[var(--p-text)] mt-2 tabular-nums">
                {formatRials(td.remainingPrincipalRials)}
              </p>
              <p className="text-[11px] text-[var(--p-text-muted)] mt-1">
                {td.overpaymentRials > 0
                  ? `مازاد پرداخت: ${formatRials(td.overpaymentRials)}`
                  : `مانده تا آخرین اقدام: ${formatRials(la.remainingPrincipalRials)}`}
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--p-text-muted)]">
                  جمع جرایم (تا تاریخ روز)
                </span>
                <CalendarClock className="w-4 h-4 text-[var(--p-error)]" />
              </div>
              <p className="text-lg font-extrabold text-[var(--p-error-text)] mt-2 tabular-nums">
                {formatRials(td.totalPenaltyRials)}
              </p>
              <p className="text-[11px] text-[var(--p-text-muted)] mt-1 tabular-nums">
                ثابت: {formatRials(td.fixedPenaltyRials)} · ماهانه:{' '}
                {formatRials(td.monthlyDelayPenaltyRials)}
              </p>
            </div>
          </div>

          {/* Legal Rule Banner */}
          <div className="rounded-2xl bg-[var(--p-surface-low)] border border-[var(--p-border)] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
                <span className="text-xs font-extrabold text-[var(--p-text)]">
                  {report.legalBasisTitle}
                </span>
              </div>
              {report.category === 'withholding_199' && (
                <span className="rounded-md bg-[var(--p-primary)]/10 border border-[var(--p-primary)]/30 px-2 py-0.5 text-[11px] font-bold text-[var(--p-primary-text)]">
                  {ARTICLE_199_VIOLATION_LABELS[report.art199ViolationKind].title}
                </span>
              )}
              {td.art190ObjectionSummary && (
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold border ${
                    td.art190ObjectionSummary.isSimulated
                      ? 'bg-[var(--p-warning)] text-white border-[var(--p-warning)]'
                      : td.art190ObjectionSummary.status === 'confirmed_exempt'
                        ? 'bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] border-[var(--p-tertiary)]/30'
                        : 'bg-[var(--p-surface-card)] text-[var(--p-text-muted)] border-[var(--p-border)]'
                  }`}
                >
                  {td.art190ObjectionSummary.badgeLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--p-text-muted)] leading-relaxed">
              {report.legalRuleSummary}
              {report.category === 'withholding_199' && (
                <>
                  {' '}
                  {
                    ARTICLE_199_VIOLATION_LABELS[report.art199ViolationKind]
                      .detail
                  }
                </>
              )}
            </p>
            {td.art190ObjectionSummary && (
              <p className="text-xs text-[var(--p-text)] font-medium leading-relaxed">
                {td.art190ObjectionSummary.explanation}
              </p>
            )}
          </div>

          {/* Section 1: Two-Method Comparison Table */}
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[var(--p-border)] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--p-text)]">
                مقایسه دو روش محاسبه بدهی و جرایم دیرکرد
              </h3>
              <span className="text-[11px] text-[var(--p-text-muted)]">
                مبنای ماه:{' '}
                <strong className="text-[var(--p-text)]">
                  {MONTH_BASIS_OPTIONS.find((o) => o.value === monthBasis)
                    ?.label ?? ''}
                </strong>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-b border-[var(--p-border)]">
                    <th className="px-4 py-3 font-bold">ردیف / شاخص</th>
                    <th className="px-4 py-3 font-bold">
                      روش ۱: تا آخرین اقدام ({toPersianDigits(la.cutoffDate)})
                      <div className="text-[10px] font-normal mt-0.5">
                        {la.cutoffReasonLabel}
                      </div>
                    </th>
                    <th className="px-4 py-3 font-bold">
                      روش ۲: تا تاریخ روز ({toPersianDigits(td.cutoffDate)})
                      <div className="text-[10px] font-normal mt-0.5">
                        تاریخ جاری سیستم
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--p-border)] tabular-nums">
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[var(--p-text)]">
                      اصل بدهی باقی‌مانده
                    </td>
                    <td className="px-4 py-2.5">
                      {formatRials(la.remainingPrincipalRials)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">
                      {formatRials(td.remainingPrincipalRials)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[var(--p-text)]">
                      {td.fixedPenaltyLabel}
                    </td>
                    <td className="px-4 py-2.5">
                      {formatRials(la.fixedPenaltyRials)}
                    </td>
                    <td className="px-4 py-2.5">
                      {formatRials(td.fixedPenaltyRials)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[var(--p-text)]">
                      جریمه دیرکرد ماهانه (
                      {toPersianDigits((td.monthlyRate * 100).toFixed(1))}٪ در
                      ماه)
                    </td>
                    <td className="px-4 py-2.5">
                      {formatRials(la.monthlyDelayPenaltyRials)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[var(--p-error-text)]">
                      {formatRials(td.monthlyDelayPenaltyRials)}
                    </td>
                  </tr>
                  {report.category === 'performance_190' && (
                    <tr className="bg-[var(--p-tertiary-bg)]/35">
                      <td className="px-4 py-2.5 font-semibold text-[var(--p-tertiary-text)]">
                        کسر شده بابت تبصره ۲ ماده ۱۹۰
                        {td.art190ObjectionSummary?.isSimulated && (
                          <span className="mr-2 rounded bg-[var(--p-warning)] text-white px-1.5 py-0.5 text-[10px] font-bold">
                            غیرقطعی / شبیه‌سازی
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--p-tertiary-text)]">
                        {formatRials(la.art190ExemptedPenaltyRials)}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--p-tertiary-text)]">
                        {formatRials(td.art190ExemptedPenaltyRials)}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[var(--p-text)]">
                      جمع کل جرایم (ثابت + ماهانه)
                    </td>
                    <td className="px-4 py-2.5">
                      {formatRials(la.totalPenaltyRials)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">
                      {formatRials(td.totalPenaltyRials)}
                    </td>
                  </tr>
                  {(la.forgivenPenaltyRials > 0 ||
                    td.forgivenPenaltyRials > 0) && (
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-[var(--p-tertiary-text)]">
                        کسر بخشودگی‌های ثبت‌شده (ماده ۱۹۱ و ...)
                      </td>
                      <td className="px-4 py-2.5 text-[var(--p-tertiary-text)]">
                        - {formatRials(la.forgivenPenaltyRials)}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--p-tertiary-text)]">
                        - {formatRials(td.forgivenPenaltyRials)}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[var(--p-text)]">
                      پرداختی بابت جریمه
                    </td>
                    <td className="px-4 py-2.5">
                      - {formatRials(la.paidToPenaltyRials)}
                    </td>
                    <td className="px-4 py-2.5">
                      - {formatRials(td.paidToPenaltyRials)}
                    </td>
                  </tr>
                  <tr className="bg-[var(--p-surface-low)] font-extrabold text-[var(--p-text)]">
                    <td className="px-4 py-3">
                      مانده کل قابل پرداخت (اصل + جریمه)
                    </td>
                    <td className="px-4 py-3 text-[var(--p-primary-text)]">
                      {formatRials(la.totalRemainingPayableRials)}
                    </td>
                    <td className="px-4 py-3 text-[var(--p-error-text)]">
                      {formatRials(td.totalRemainingPayableRials)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Staged vs Final Basis & Sheet Printed Penalty Transparency Bar (Amendment #1) */}
            {(report.category !== 'violation_zero_delay' &&
              (report.sheets.length > 1 ||
                report.sheetPrintedDelayPenaltyRials > 0)) && (
              <div className="px-4 py-3 border-t border-[var(--p-border)] bg-[var(--p-surface-low)]/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--p-text-muted)]">
                {report.sheets.length > 1 && (
                  <span className="tabular-nums">
                    مقایسه با{' '}
                    <strong className="text-[var(--p-text)]">
                      {td.alternatePrincipalBasisLabel}
                    </strong>
                    :{' '}
                    <strong className="text-[var(--p-text)]">
                      {formatRials(td.alternatePrincipalBasisPenaltyRials)}
                    </strong>{' '}
                    (اختلاف:{' '}
                    {formatRials(
                      Math.abs(
                        td.monthlyDelayPenaltyRials -
                          td.alternatePrincipalBasisPenaltyRials,
                      ),
                    )}
                    )
                  </span>
                )}
                {report.sheetPrintedDelayPenaltyRials > 0 && (
                  <span className="tabular-nums">
                    جریمه دیرکرد درج‌شده روی برگ سازمان:{' '}
                    <strong className="text-[var(--p-text)]">
                      {formatRials(report.sheetPrintedDelayPenaltyRials)}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Seasonal Breakdown (when VAT/Terminals = 'all') */}
          {report.isSeasonal &&
            report.selectedSeason === 'all' &&
            report.seasonalBreakdown.length > 0 && (
              <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-[var(--p-border)]">
                  <h3 className="text-sm font-bold text-[var(--p-text)]">
                    خلاصه مستقل فصول سال {toPersianDigits(fiscalYear)}
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-right border-collapse">
                    <thead>
                      <tr className="bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-b border-[var(--p-border)]">
                        <th className="px-4 py-2.5 font-bold">فصل</th>
                        <th className="px-4 py-2.5 font-bold">مبدأ محاسبه</th>
                        <th className="px-4 py-2.5 font-bold">اصل مالیات</th>
                        <th className="px-4 py-2.5 font-bold">مانده اصل</th>
                        <th className="px-4 py-2.5 font-bold">
                          جریمه (تا امروز)
                        </th>
                        <th className="px-4 py-2.5 font-bold">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--p-border)] tabular-nums">
                      {report.seasonalBreakdown.map((sb) => (
                        <tr key={sb.season}>
                          <td className="px-4 py-2.5 font-bold text-[var(--p-text)]">
                            فصل {sb.season}
                          </td>
                          <td className="px-4 py-2.5">
                            {sb.startDate
                              ? toPersianDigits(sb.startDate)
                              : 'نامشخص'}
                          </td>
                          <td className="px-4 py-2.5">
                            {formatRials(sb.basePrincipalRials)}
                          </td>
                          <td className="px-4 py-2.5">
                            {formatRials(sb.remainingPrincipalRials)}
                          </td>
                          <td className="px-4 py-2.5 text-[var(--p-error-text)] font-semibold">
                            {formatRials(sb.todayReport.totalPenaltyRials)}
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => setSeason(sb.season)}
                              className="text-[var(--p-primary-text)] font-bold hover:underline"
                            >
                              مشاهده تایم‌لاین فصل
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          {/* Section 2: Sheets History */}
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[var(--p-border)] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--p-text)]">
                تاریخچه اوراق (برگ‌های تشخیص و قطعی اصلی و اصلاحی)
              </h3>
              <span className="text-[11px] font-semibold text-[var(--p-text-muted)] tabular-nums">
                {toPersianDigits(report.sheets.length)} برگ
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-b border-[var(--p-border)]">
                    <th className="px-4 py-2.5 font-bold">ردیف</th>
                    <th className="px-4 py-2.5 font-bold">نوع برگ</th>
                    <th className="px-4 py-2.5 font-bold">شماره برگ</th>
                    <th className="px-4 py-2.5 font-bold">صدور</th>
                    <th className="px-4 py-2.5 font-bold">ابلاغ</th>
                    {report.category !== 'violation_zero_delay' && (
                      <>
                        <th className="px-4 py-2.5 font-bold">مالیات متعلق</th>
                        <th className="px-4 py-2.5 font-bold">
                          کسر پرداختی/ابرازی برگ
                        </th>
                        <th className="px-4 py-2.5 font-bold">
                          اصل بدهی خالص
                        </th>
                      </>
                    )}
                    <th className="px-4 py-2.5 font-bold">جرایم ثابت</th>
                    <th className="px-4 py-2.5 font-bold">جمع بدهی برگ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--p-border)] tabular-nums">
                  {report.sheets.map((s, idx) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 text-[var(--p-text-muted)]">
                        {toPersianDigits(idx + 1)}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[var(--p-text)]">
                        {s.kindLabel}
                        {s.season ? ` (${s.season})` : ''}
                      </td>
                      <td className="px-4 py-2.5 font-mono-num">
                        {toPersianDigits(s.documentNumber)}
                      </td>
                      <td className="px-4 py-2.5">
                        {s.issueDate ? toPersianDigits(s.issueDate) : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        {s.notificationDate
                          ? toPersianDigits(s.notificationDate)
                          : '—'}
                      </td>
                      {report.category !== 'violation_zero_delay' && (
                        <>
                          <td className="px-4 py-2.5">
                            {formatRials(s.grossAssessedTaxRials)}
                          </td>
                          <td className="px-4 py-2.5 text-[var(--p-tertiary-text)] font-semibold">
                            {s.paidTaxOnSheetRials > 0
                              ? `- ${formatRials(s.paidTaxOnSheetRials)}`
                              : formatRials(0)}
                          </td>
                          <td className="px-4 py-2.5 font-semibold">
                            {formatRials(s.principalTaxRials)}
                          </td>
                        </>
                      )}
                      <td className="px-4 py-2.5">
                        {formatRials(s.fixedPenaltiesRials)}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-[var(--p-text)]">
                        {formatRials(s.sheetTotalDebtRials)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Payments Detail with Inline Purpose Edit */}
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[var(--p-border)] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--p-text)]">
                ریز پرداخت‌ها و تخصیص بابت اصل/جریمه
              </h3>
              {onOpenPaymentsModal && report.matchedCases[0] && (
                <button
                  type="button"
                  onClick={() => onOpenPaymentsModal(report.matchedCases[0])}
                  className="no-print text-xs font-bold text-[var(--p-primary-text)] hover:underline"
                >
                  افزودن / مدیریت کامل پرداخت‌ها
                </button>
              )}
            </div>
            {report.payments.length === 0 &&
            report.pendingPayments.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--p-text-muted)]">
                هیچ پرداختی برای این پرونده ثبت نشده است.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right border-collapse">
                  <thead>
                    <tr className="bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-b border-[var(--p-border)]">
                      <th className="px-4 py-2.5 font-bold">تاریخ</th>
                      <th className="px-4 py-2.5 font-bold">مبلغ</th>
                      <th className="px-4 py-2.5 font-bold">روش / فیش</th>
                      <th className="px-4 py-2.5 font-bold">
                        بابت پرداخت (ویرایش سریع)
                      </th>
                      <th className="px-4 py-2.5 font-bold">پرداخت‌کننده</th>
                      <th className="px-4 py-2.5 font-bold">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--p-border)] tabular-nums">
                    {[...report.payments, ...report.pendingPayments].map(
                      (p) => (
                        <tr
                          key={p.id}
                          className={
                            p.status === 'pending' ? 'opacity-65' : undefined
                          }
                        >
                          <td className="px-4 py-2.5">
                            {toPersianDigits(p.paymentDate)}
                          </td>
                          <td className="px-4 py-2.5 font-bold text-[var(--p-text)]">
                            {formatRials(p.amountRials)}
                          </td>
                          <td className="px-4 py-2.5 text-[var(--p-text-muted)]">
                            {p.method}
                            {p.receiptNumber
                              ? ` · ${toPersianDigits(p.receiptNumber)}`
                              : ''}
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              value={p.purpose}
                              onChange={(e) =>
                                handleInlinePaymentUpdate(
                                  p.sourceCaseId,
                                  p.id,
                                  {
                                    purpose: e.target.value as PaymentPurpose,
                                  },
                                )
                              }
                              className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2 py-1 text-[11px] font-semibold text-[var(--p-text)]"
                            >
                              {PAYMENT_PURPOSE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              value={p.payerParty}
                              disabled={p.purpose === 'third_party_taxpayer'}
                              onChange={(e) =>
                                handleInlinePaymentUpdate(
                                  p.sourceCaseId,
                                  p.id,
                                  {
                                    payerParty: e.target
                                      .value as PaymentPayerParty,
                                  },
                                )
                              }
                              className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2 py-1 text-[11px] font-semibold text-[var(--p-text)] disabled:opacity-60"
                            >
                              <option value="withholder">
                                مؤدی / کسرکننده
                              </option>
                              <option value="main_taxpayer">مؤدی اصلی</option>
                            </select>
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                p.status === 'paid'
                                  ? 'bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)]'
                                  : 'bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]'
                              }`}
                            >
                              {p.status === 'paid'
                                ? 'تسویه‌شده'
                                : 'در انتظار (نامؤثر)'}
                            </span>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Section 4: Calculation Timeline Table */}
          <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[var(--p-border)] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--p-text)]">
                تایم‌لاین محاسباتی پلکانی جرایم
              </h3>
              <div className="no-print flex items-center gap-1 p-1 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)]">
                <button
                  type="button"
                  onClick={() => setActiveTimelineMethod('last_action')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    activeTimelineMethod === 'last_action'
                      ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                      : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
                  }`}
                >
                  روش ۱: تا آخرین اقدام
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTimelineMethod('today')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    activeTimelineMethod === 'today'
                      ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                      : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
                  }`}
                >
                  روش ۲: تا تاریخ روز
                </button>
              </div>
            </div>

            {report.category === 'violation_zero_delay' ? (
              <div className="p-6 text-center text-xs text-[var(--p-text-muted)]">
                برای جرایم ماده ۱۶۹ و ماده ۲۲ قانون پایانه‌های فروشگاهی، نرخ جریمه دیرکرد پرداخت ماهانه برابر ۰٪ است و تایم‌لاین ماهانه تولید نمی‌شود.
              </div>
            ) : activeMethodReport.timelineSlices.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--p-text-muted)]">
                بازه تأخیری مشمول جریمه تا تاریخ{' '}
                {toPersianDigits(activeMethodReport.cutoffDate)} وجود ندارد.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-right border-collapse">
                  <thead>
                    <tr className="bg-[var(--p-surface-low)] text-[var(--p-text-muted)] border-b border-[var(--p-border)]">
                      <th className="px-3 py-2.5 font-bold">#</th>
                      <th className="px-3 py-2.5 font-bold">بازه (از ← تا)</th>
                      <th className="px-3 py-2.5 font-bold">
                        رویداد پایان بازه
                      </th>
                      <th className="px-3 py-2.5 font-bold">مانده اصل</th>
                      <th className="px-3 py-2.5 font-bold">روز کل</th>
                      <th className="px-3 py-2.5 font-bold">معاف م۱۹۰</th>
                      <th className="px-3 py-2.5 font-bold">روز مشمول</th>
                      <th className="px-3 py-2.5 font-bold">ضریب ماه</th>
                      <th className="px-3 py-2.5 font-bold">نرخ</th>
                      <th className="px-3 py-2.5 font-bold">جریمه بازه</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--p-border)] tabular-nums">
                    {activeMethodReport.timelineSlices.map((sl) => (
                      <tr
                        key={`${sl.bucket}_${sl.season ?? 'all'}_${sl.sliceIndex}`}
                        className={
                          sl.isSimulatedExempt
                            ? 'bg-[var(--p-warning-bg)]/50'
                            : sl.isInArt190ExemptWindow
                              ? 'bg-[var(--p-tertiary-bg)]/40'
                              : sl.eventAtEnd === 'assessment_change'
                                ? 'bg-[var(--p-primary)]/5'
                                : undefined
                        }
                      >
                        <td className="px-3 py-2 text-[var(--p-text-muted)]">
                          {toPersianDigits(sl.sliceIndex)}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap font-medium">
                          {toPersianDigits(sl.startDate)} ←{' '}
                          {toPersianDigits(sl.endDate)}
                          <div className="text-[10px] text-[var(--p-text-muted)]">
                            {sl.bucketLabel}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-semibold text-[var(--p-text)]">
                            {sl.eventLabel}
                          </span>
                          {sl.isSimulatedExempt && (
                            <span className="mr-1.5 inline-block rounded bg-[var(--p-warning)] text-white px-1.5 py-0.5 text-[9px] font-bold">
                              غیرقطعی / شبیه‌سازی
                            </span>
                          )}
                          {sl.isInArt190ExemptWindow &&
                            !sl.isSimulatedExempt && (
                              <span className="mr-1.5 inline-block rounded bg-[var(--p-tertiary)] text-white px-1.5 py-0.5 text-[9px] font-bold">
                                معاف تبصره ۲
                              </span>
                            )}
                        </td>
                        <td className="px-3 py-2">
                          {formatRials(sl.principalBeforeRials)}
                        </td>
                        <td className="px-3 py-2">
                          {toPersianDigits(sl.totalDays)}
                        </td>
                        <td className="px-3 py-2 font-semibold text-[var(--p-tertiary-text)]">
                          {toPersianDigits(sl.exemptedDays)}
                        </td>
                        <td className="px-3 py-2 font-semibold">
                          {toPersianDigits(sl.chargeableDays)}
                        </td>
                        <td className="px-3 py-2">
                          {toPersianDigits(sl.monthFactor.toFixed(2))}
                        </td>
                        <td className="px-3 py-2">
                          {toPersianDigits((sl.monthlyRate * 100).toFixed(1))}٪
                        </td>
                        <td className="px-3 py-2 font-bold text-[var(--p-error-text)]">
                          {formatRials(sl.penaltyAccruedRials)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[var(--p-surface-low)] font-extrabold border-t border-[var(--p-border)] tabular-nums">
                      <td colSpan={9} className="px-3 py-2.5 text-left">
                        جمع جریمه دیرکرد ماهانه در این تایم‌لاین:
                      </td>
                      <td className="px-3 py-2.5 text-[var(--p-error-text)]">
                        {formatRials(
                          activeMethodReport.monthlyDelayPenaltyRials,
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Mandatory Month-Basis Footnote (Amendment #4) */}
          <div className="rounded-2xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-4 py-3 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[var(--p-primary-text)] shrink-0 mt-0.5" />
            <p className="text-[11px] text-[var(--p-text-muted)] leading-relaxed">
              <strong className="text-[var(--p-text)]">
                پاورقی اختلاف مبنای ماه جهت ارائه به ممیز/هیأت:{' '}
              </strong>
              {report.monthBasisFootnote}
            </p>
          </div>
        </>
      )}
    </div>
  );
};
