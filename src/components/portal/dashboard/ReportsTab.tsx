import React from 'react';
import {FileSpreadsheet, FileText, Loader2, ShieldCheck} from 'lucide-react';
import {
  Business,
  TAX_DOCUMENT_TYPES,
  TAX_TYPES,
  TaxCase,
  TaxDocumentType,
  TaxType,
} from '../../../types/tax';
import {
  formatDocumentTitle,
  getWorkflowBadgeInfo,
} from '../../../utils/caseChains';
import {
  deriveTaxCaseState,
  resolveCaseEngine,
} from '../../../utils/caseLifecycle';
import {formatRials, toPersianDigits} from '../../../utils/jalali';
import {exportCasesToExcelCsv} from '../../../utils/storage';
import {exportCasesSummaryPdf} from '../../../utils/caseExports';
import {FiscalYearCombobox} from '../FiscalYearCombobox';
import {TaxAnalyticsCharts} from '../TaxAnalyticsCharts';

interface ReportsTabProps {
  filteredCases: TaxCase[];
  business: Business;
  exportingReportPdf: boolean;
  setExportingReportPdf: React.Dispatch<React.SetStateAction<boolean>>;
  filterYear: number | null;
  setFilterYear: React.Dispatch<React.SetStateAction<number | null>>;
  filterTaxType: TaxType | 'all';
  setFilterTaxType: React.Dispatch<React.SetStateAction<TaxType | 'all'>>;
  filterDocType: TaxDocumentType | 'all';
  setFilterDocType: React.Dispatch<React.SetStateAction<TaxDocumentType | 'all'>>;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  filteredCases,
  business,
  exportingReportPdf,
  setExportingReportPdf,
  filterYear,
  setFilterYear,
  filterTaxType,
  setFilterTaxType,
  filterDocType,
  setFilterDocType,
}) => (
  <div className="space-y-6">
    {/* Section Header Strip matching Stitch PortalAnalytics */}
    <section className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[22px] leading-8 font-extrabold text-[var(--p-text)]">
          گزارش‌های تحلیلی و نمودارها
        </h1>
        <p className="text-xs leading-5 text-[var(--p-text-muted)] mt-0.5 tabular-nums">
          تحلیل تعهدات بر اساس ۶ پایه مالیاتی، روند سالانه و تفکیک اوراق بدون شمارش تکراری زنجیره‌ها ({toPersianDigits(filteredCases.length)} رکورد)
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-3.5 py-2 text-xs font-semibold text-[var(--p-text)] whitespace-nowrap min-h-[40px]">
          <ShieldCheck
            className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
            aria-hidden="true"
          />
          <span>همگام با آخرین مرحله هر زنجیره</span>
        </span>
        <button
          type="button"
          disabled={filteredCases.length === 0}
          onClick={() => exportCasesToExcelCsv(business, filteredCases)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] disabled:opacity-50 px-4 py-2 text-xs font-bold transition-colors min-h-[40px]"
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>خروجی اکسل (.xlsx)</span>
        </button>
        <button
          type="button"
          disabled={filteredCases.length === 0 || exportingReportPdf}
          onClick={async () => {
            if (exportingReportPdf) return;
            setExportingReportPdf(true);
            try {
              await exportCasesSummaryPdf({
                business,
                cases: filteredCases,
                entityType: business.entityType,
              });
            } finally {
              setExportingReportPdf(false);
            }
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)] disabled:opacity-50 text-[var(--p-text)] px-4 py-2 text-xs font-semibold transition-colors min-h-[40px]"
        >
          {exportingReportPdf ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>دانلود PDF گزارش</span>
        </button>
      </div>
    </section>

    {/* Filters inside Reports */}
    <div className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div>
        <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
          سال مالی گزارش
        </label>
        <FiscalYearCombobox
          value={filterYear}
          onChange={(yr) => setFilterYear(yr)}
          includeAllOption
          allLabel="همه سال‌های مالی"
          onSelectAll={() => setFilterYear(null)}
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
          نوع مالیات
        </label>
        <select
          value={filterTaxType}
          onChange={(e) =>
            setFilterTaxType(e.target.value as TaxType | 'all')
          }
          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[44px]"
        >
          <option value="all">همه انواع مالیات</option>
          {TAX_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
          نوع اوراق
        </label>
        <select
          value={filterDocType}
          onChange={(e) =>
            setFilterDocType(e.target.value as TaxDocumentType | 'all')
          }
          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[44px]"
        >
          <option value="all">همه اوراق</option>
          {TAX_DOCUMENT_TYPES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
    </div>

    <TaxAnalyticsCharts cases={filteredCases} />

    {/* Printable Summary Table */}
    {filteredCases.length > 0 && (
      <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden print-break-inside-avoid">
        <div className="px-5 py-4 border-b border-[var(--p-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[var(--p-primary-text)]" />
            <h3 className="text-sm font-bold text-[var(--p-text)]">
              جدول تفصیلی گزارش مالیاتی
            </h3>
          </div>
          <span className="text-xs font-bold text-[var(--p-text-muted)] tabular-nums">
            جمع کل:{' '}
            <strong className="text-[var(--p-text)]">
              {formatRials(
                filteredCases.reduce(
                  (acc, cur) =>
                    acc +
                    (resolveCaseEngine(cur) === 'events'
                      ? deriveTaxCaseState(cur).effectiveDebtRials
                      : cur.amountRials || 0),
                  0,
                ),
              )}
            </strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--p-border)] bg-[var(--p-surface-low)] text-[11px] font-semibold text-[var(--p-text-muted)]">
                <th className="py-3 px-4">سال مالی</th>
                <th className="py-3 px-4">نوع مالیات و فصل</th>
                <th className="py-3 px-4">نوع اوراق</th>
                <th className="py-3 px-4">تاریخ صدور</th>
                <th className="py-3 px-4">تاریخ ابلاغ</th>
                <th className="py-3 px-4">آخرین مهلت اعتراض / اقدام</th>
                <th className="py-3 px-4">بدهی مالیاتی</th>
                <th className="py-3 px-4">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--p-border)] text-[var(--p-text)]">
              {filteredCases.map((item) => {
                const isEvents = resolveCaseEngine(item) === 'events';
                const derived = isEvents
                  ? deriveTaxCaseState(item)
                  : null;
                const statusInfo = getWorkflowBadgeInfo(item);
                const primaryDebt = isEvents
                  ? derived!.effectiveDebtRials
                  : (item.taxDebtRials ?? item.amountRials);
                const displayDue = isEvents
                  ? derived!.nextDueDate
                  : item.dueDate;
                const evObj238 = isEvents
                  ? [...derived!.activeEvents]
                      .reverse()
                      .find((e) => e.type === 'objection_238')
                  : undefined;
                const evBoardInvite = isEvents
                  ? [...derived!.activeEvents]
                      .reverse()
                      .find((e) => e.type === 'board_invite')
                  : undefined;
                const evExpert = isEvents
                  ? [...derived!.activeEvents]
                      .reverse()
                      .find(
                        (e) =>
                          e.type === 'board_expert_order' ||
                          e.type === 'art238_expert_order' ||
                          e.type === 'divan_official_expert',
                      )
                  : undefined;
                const evVerdict = isEvents
                  ? [...derived!.activeEvents]
                      .reverse()
                      .find(
                        (e) =>
                          (e.type === 'board_verdict' ||
                            e.type === 'supreme_verdict' ||
                            e.type === 'divan_verdict' ||
                            e.type === 'divan_final_verdict' ||
                            e.type === 'art251_verdict') &&
                          e.documentNumber,
                      )
                  : undefined;
                return (
                  <tr key={item.id} className="hover:bg-[var(--p-surface-low)]/60 transition-colors">
                    <td className="py-3 px-4 font-mono-num font-bold tabular-nums">
                      {toPersianDigits(item.fiscalYear)}
                    </td>
                    <td className="py-3 px-4">
                      {item.taxType}
                      {item.season ? ` (فصل ${item.season})` : ''}
                    </td>
                    <td className="py-3 px-4 font-medium">
                      {formatDocumentTitle(item)}
                    </td>
                    <td className="py-3 px-4 font-mono-num tabular-nums">
                      {toPersianDigits(item.issueDate)}
                    </td>
                    <td className="py-3 px-4 font-mono-num tabular-nums">
                      {toPersianDigits(
                        item.notificationDate || item.issueDate,
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-num tabular-nums">
                      {displayDue
                        ? toPersianDigits(displayDue)
                        : derived?.nextDeadline.label || '—'}
                      {isEvents && derived?.nextDeadline.note && (
                        <p className="text-[10px] text-[var(--p-warning)] font-sans mt-0.5">
                          {derived.nextDeadline.note}
                        </p>
                      )}
                      {isEvents && derived?.nextDeadline.holidayWarning && (
                        <p className="text-[10px] text-[var(--p-warning-text)] font-sans mt-0.5">
                          {derived.nextDeadline.holidayWarning}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-bold tabular-nums">
                      {formatRials(primaryDebt)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[var(--p-text)]">
                        {statusInfo.label}
                      </p>
                      {isEvents ? (
                        <>
                          {evObj238 && (
                            <p className="text-[10px] text-[var(--p-text-muted)] font-mono-num tabular-nums mt-0.5">
                              اعتراض ۲۳۸: {toPersianDigits(evObj238.eventDate)}
                            </p>
                          )}
                          {evBoardInvite?.hearingDate && (
                            <p className="text-[10px] text-[var(--p-warning)] font-mono-num tabular-nums mt-0.5">
                              رسیدگی هیأت: {toPersianDigits(evBoardInvite.hearingDate)}
                              {evBoardInvite.hearingTime
                                ? ` (${toPersianDigits(evBoardInvite.hearingTime)})`
                                : ''}
                            </p>
                          )}
                          {evExpert?.expertName && (
                            <p className="text-[10px] text-[var(--p-warning)] mt-0.5">
                              کارشناس: {evExpert.expertName}
                            </p>
                          )}
                          {evVerdict?.documentNumber && (
                            <p className="text-[10px] text-[var(--p-primary-text)] font-mono-num tabular-nums mt-0.5">
                              رای: {toPersianDigits(evVerdict.documentNumber)}
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          {item.article238ObjectionDate && (
                            <p className="text-[10px] text-[var(--p-text-muted)] font-mono-num tabular-nums mt-0.5">
                              اعتراض ۲۳۸:{' '}
                              {toPersianDigits(item.article238ObjectionDate)}
                            </p>
                          )}
                          {item.boardObjectionDate && (
                            <p className="text-[10px] text-[var(--p-error)] font-mono-num tabular-nums mt-0.5">
                              ثبت هیأت:{' '}
                              {toPersianDigits(item.boardObjectionDate)}
                            </p>
                          )}
                          {item.boardHearingDate && (
                            <p className="text-[10px] text-[var(--p-warning)] font-mono-num tabular-nums mt-0.5">
                              رسیدگی هیأت:{' '}
                              {toPersianDigits(item.boardHearingDate)}
                              {item.boardHearingTime
                                ? ` (${toPersianDigits(item.boardHearingTime)})`
                                : ''}
                            </p>
                          )}
                          {item.expertName && (
                            <p className="text-[10px] text-[var(--p-warning)] mt-0.5">
                              کارشناس: {item.expertName}
                            </p>
                          )}
                          {item.boardVerdictNumber && (
                            <p className="text-[10px] text-[var(--p-primary-text)] font-mono-num tabular-nums mt-0.5">
                              رای هیأت:{' '}
                              {toPersianDigits(item.boardVerdictNumber)}
                            </p>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    )}
  </div>
);
