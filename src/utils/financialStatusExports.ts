import {Business} from '../types/tax';
import {downloadCaseHistoryPdf} from './caseHistoryPdf';
import {
  FinancialStatusReport,
  getMonthBasisLabel,
} from './financialStatusEngine';
import {formatRials, getTodayJalaliString, toPersianDigits} from './jalali';

function sanitizeFileSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/**
 * Exports the Financial Status Report to a multi-sheet Excel (.xlsx) workbook,
 * explicitly embedding the month-basis comparison footnote and any non-final simulation notices.
 */
export async function exportFinancialStatusExcel(params: {
  business: Business;
  report: FinancialStatusReport;
  activeMethod: 'last_action' | 'today';
}): Promise<void> {
  const {business, report, activeMethod} = params;
  const XLSX = await import('xlsx');

  const la = report.lastActionReport;
  const td = report.todayReport;
  const active = activeMethod === 'today' ? td : la;

  const summaryRows: Array<Array<string | number>> = [
    ['گزارش وضعیت مالی پرونده مالیاتی', `${business.name}`],
    ['سال مالی', toPersianDigits(report.fiscalYear)],
    ['نوع مالیات', report.taxType],
    [
      'فصل',
      report.isSeasonal
        ? report.selectedSeason === 'all'
          ? 'همه فصول (محاسبه مستقل)'
          : report.selectedSeason
        : '—',
    ],
    ['مبنای قانونی', report.legalBasisTitle],
    ['مبنای شمارش ماه', getMonthBasisLabel(report.monthBasis)],
    [
      'مبنای اصل بدهی در تایم‌لاین',
      report.principalBasis === 'staged_by_sheet'
        ? 'مبنای مرحله‌ای تا تاریخ ابلاغ هر برگ'
        : 'مبنای مؤثر نهایی',
    ],
    [],
    [
      'شاخص مالی (ریال)',
      `روش ۱: تا آخرین اقدام (${toPersianDigits(la.cutoffDate)})`,
      `روش ۲: تا تاریخ روز (${toPersianDigits(td.cutoffDate)})`,
    ],
    ['اصل مالیات مبنا', la.basePrincipalRials, td.basePrincipalRials],
    ['پرداختی بابت اصل', la.paidToPrincipalRials, td.paidToPrincipalRials],
    ['مانده اصل بدهی', la.remainingPrincipalRials, td.remainingPrincipalRials],
    [la.fixedPenaltyLabel, la.fixedPenaltyRials, td.fixedPenaltyRials],
    [
      'جریمه دیرکرد ماهانه',
      la.monthlyDelayPenaltyRials,
      td.monthlyDelayPenaltyRials,
    ],
    [
      'کسر تبصره ۲ ماده ۱۹۰',
      la.art190ExemptedPenaltyRials,
      td.art190ExemptedPenaltyRials,
    ],
    ['جمع کل جرایم', la.totalPenaltyRials, td.totalPenaltyRials],
    ['بخشودگی ثبت‌شده', la.forgivenPenaltyRials, td.forgivenPenaltyRials],
    ['پرداختی بابت جریمه', la.paidToPenaltyRials, td.paidToPenaltyRials],
    ['مانده جرایم قابل پرداخت', la.remainingPenaltyRials, td.remainingPenaltyRials],
    [
      'مانده کل قابل پرداخت (اصل + جریمه)',
      la.totalRemainingPayableRials,
      td.totalRemainingPayableRials,
    ],
    [],
    ['پاورقی مبنای محاسبه ماه', report.monthBasisFootnote],
  ];

  if (
    la.art190ObjectionSummary?.isSimulated ||
    td.art190ObjectionSummary?.isSimulated
  ) {
    summaryRows.push([
      'هشدار مهم تبصره ۲ ماده ۱۹۰',
      'غیرقطعی / شبیه‌سازی — صرفاً برآورد داخلی (پرونده هنوز تاریخ قطعیت ندارد)',
    ]);
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{wch: 36}, {wch: 34}, {wch: 34}];

  const sheetsAndPaymentsRows: Array<Array<string | number>> = [
    ['--- تاریخچه اوراق (تشخیص / اصلاحی / قطعی / قطعی اصلاحی) ---'],
    [
      'ردیف',
      'نوع برگ',
      'فصل',
      'شماره برگ',
      'تاریخ صدور',
      'تاریخ ابلاغ',
      'مالیات متعلق (ریال)',
      'مالیات پرداختی/ابرازی برگ (ریال)',
      'اصل بدهی خالص (ریال)',
      'جرایم ثابت (ریال)',
      'جریمه دیرکرد درج‌شده (ریال)',
      'جمع بدهی برگ (ریال)',
    ],
    ...report.sheets.map((s, idx) => [
      idx + 1,
      s.kindLabel,
      s.season ?? '—',
      s.documentNumber,
      s.issueDate ? toPersianDigits(s.issueDate) : '—',
      s.notificationDate ? toPersianDigits(s.notificationDate) : '—',
      s.grossAssessedTaxRials,
      s.paidTaxOnSheetRials,
      s.principalTaxRials,
      s.fixedPenaltiesRials,
      s.delayPenaltyOnSheetRials,
      s.sheetTotalDebtRials,
    ]),
    [],
    ['--- ریز پرداخت‌های ثبت‌شده ---'],
    [
      'ردیف',
      'تاریخ پرداخت',
      'مبلغ (ریال)',
      'بابت پرداخت',
      'پرداخت‌کننده',
      'روش پرداخت',
      'شماره فیش',
      'وضعیت',
    ],
    ...[...report.payments, ...report.pendingPayments].map((p, idx) => [
      idx + 1,
      toPersianDigits(p.paymentDate),
      p.amountRials,
      p.purposeLabel,
      p.payerParty === 'main_taxpayer' ? 'مؤدی اصلی' : 'مؤدی / کسرکننده',
      p.method,
      p.receiptNumber || '—',
      p.status === 'paid' ? 'پرداخت‌شده' : 'در انتظار پرداخت',
    ]),
  ];
  const wsDocs = XLSX.utils.aoa_to_sheet(sheetsAndPaymentsRows);
  wsDocs['!cols'] = [
    {wch: 8},
    {wch: 24},
    {wch: 12},
    {wch: 20},
    {wch: 16},
    {wch: 16},
    {wch: 20},
    {wch: 20},
    {wch: 22},
    {wch: 20},
  ];

  const timelineRows: Array<Array<string | number>> = [
    [
      `تایم‌لاین محاسباتی (${activeMethod === 'today' ? 'روش ۲: تا تاریخ روز' : 'روش ۱: تا آخرین اقدام'})`,
    ],
    [
      'ردیف',
      'سبد',
      'فصل',
      'از تاریخ',
      'تا تاریخ',
      'رویداد پایان بازه',
      'مانده اصل قبل (ریال)',
      'روز کل',
      'روز معاف تبصره ۲',
      'روز مشمول',
      'ضریب ماه',
      'نرخ ماهانه',
      'جریمه این بازه (ریال)',
      'وضعیت تبصره ۲',
    ],
    ...active.timelineSlices.map((sl) => [
      sl.sliceIndex,
      sl.bucketLabel,
      sl.season ?? '—',
      toPersianDigits(sl.startDate),
      toPersianDigits(sl.endDate),
      sl.eventLabel,
      sl.principalBeforeRials,
      sl.totalDays,
      sl.exemptedDays,
      sl.chargeableDays,
      Number(sl.monthFactor.toFixed(4)),
      `${(sl.monthlyRate * 100).toFixed(1)}%`,
      sl.penaltyAccruedRials,
      sl.isSimulatedExempt
        ? 'غیرقطعی / شبیه‌سازی — صرفاً برآورد داخلی'
        : sl.isInArt190ExemptWindow
          ? 'معاف تبصره ۲ (قطعی)'
          : 'مشمول',
    ]),
    [],
    ['پاورقی مبنای محاسبه ماه', report.monthBasisFootnote],
  ];
  const wsTimeline = XLSX.utils.aoa_to_sheet(timelineRows);
  wsTimeline['!cols'] = [
    {wch: 8},
    {wch: 28},
    {wch: 12},
    {wch: 14},
    {wch: 14},
    {wch: 38},
    {wch: 20},
    {wch: 10},
    {wch: 16},
    {wch: 12},
    {wch: 12},
    {wch: 12},
    {wch: 20},
    {wch: 32},
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsSummary, 'خلاصه مقایسه');
  XLSX.utils.book_append_sheet(wb, wsDocs, 'اوراق و پرداخت‌ها');
  XLSX.utils.book_append_sheet(wb, wsTimeline, 'تایم‌لاین محاسباتی');

  const safeBiz = sanitizeFileSegment(business.name || 'business');
  const safeTax = sanitizeFileSegment(report.taxType);
  const fileName = `وضعیت-مالی-${safeBiz}-${report.fiscalYear}-${safeTax}.xlsx`;
  const arrayBuffer = XLSX.write(wb, {bookType: 'xlsx', type: 'array'});
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports a clean printable PDF summary of the Financial Status Report
 * including both cutoff methods, timeline highlights, and the month-basis footnote.
 */
export async function exportFinancialStatusPdf(params: {
  business: Business;
  report: FinancialStatusReport;
}): Promise<void> {
  const {business, report} = params;
  const la = report.lastActionReport;
  const td = report.todayReport;

  const entries = [
    {
      id: 'sum_principal',
      index: 1,
      date: td.cutoffDate,
      actionTitle: 'اصل مالیات مبنا و مانده اصل بدهی',
      outcomeLabel: `مانده روش ۱: ${formatRials(la.remainingPrincipalRials)} | روش ۲: ${formatRials(td.remainingPrincipalRials)}`,
      resultingStatus: `پرداختی بابت اصل: ${formatRials(td.paidToPrincipalRials)}`,
    },
    {
      id: 'sum_fixed',
      index: 2,
      date: td.cutoffDate,
      actionTitle: td.fixedPenaltyLabel,
      outcomeLabel: `روش ۱: ${formatRials(la.fixedPenaltyRials)} | روش ۲: ${formatRials(td.fixedPenaltyRials)}`,
      resultingStatus: 'ثابت / مستقل از تأخیر ماهانه',
    },
    {
      id: 'sum_monthly',
      index: 3,
      date: td.cutoffDate,
      actionTitle: `جریمه دیرکرد ماهانه (${toPersianDigits((td.monthlyRate * 100).toFixed(1))}٪)`,
      outcomeLabel: `روش ۱ (${toPersianDigits(la.cutoffDate)}): ${formatRials(la.monthlyDelayPenaltyRials)} | روش ۲ (${toPersianDigits(td.cutoffDate)}): ${formatRials(td.monthlyDelayPenaltyRials)}`,
      resultingStatus: getMonthBasisLabel(report.monthBasis),
    },
    {
      id: 'sum_total',
      index: 4,
      date: td.cutoffDate,
      actionTitle: 'مانده کل قابل پرداخت (اصل + جریمه پس از بخشودگی و پرداخت‌ها)',
      outcomeLabel: `روش ۱: ${formatRials(la.totalRemainingPayableRials)} | روش ۲: ${formatRials(td.totalRemainingPayableRials)}`,
      resultingStatus:
        td.art190ObjectionSummary?.isSimulated
          ? 'غیرقطعی / شبیه‌سازی — صرفاً برآورد داخلی'
          : 'محاسبه‌شده',
    },
    ...report.sheets.map((s, idx) => ({
      id: `doc_${s.id}`,
      index: 5 + idx,
      date: s.notificationDate || s.issueDate || '—',
      actionTitle: `${s.kindLabel}${s.documentNumber !== '—' ? ` (شماره ${toPersianDigits(s.documentNumber)})` : ''}`,
      outcomeLabel: `اصل: ${formatRials(s.principalTaxRials)}`,
      resultingStatus: `بدهی برگ: ${formatRials(s.sheetTotalDebtRials)}`,
    })),
    {
      id: 'footnote_basis',
      index: 5 + report.sheets.length,
      date: getTodayJalaliString(),
      actionTitle: 'پاورقی اختلاف مبنای ماه جهت ارائه به ممیز/هیأت',
      outcomeLabel: report.monthBasisFootnote,
      resultingStatus: 'یادداشت توضیحی',
    },
  ];

  const safeBiz = sanitizeFileSegment(business.name || 'business');
  const safeTax = sanitizeFileSegment(report.taxType);
  await downloadCaseHistoryPdf({
    title: `گزارش وضعیت مالی پرونده — ${report.taxType}`,
    subtitle: `${business.name} · سال مالی ${toPersianDigits(report.fiscalYear)} · ${report.legalBasisTitle}`,
    statusLabel: `مانده تا امروز: ${formatRials(td.totalRemainingPayableRials)}`,
    isClosed: false,
    reportDate: getTodayJalaliString(),
    entries,
    fileName: `وضعیت-مالی-${safeBiz}-${report.fiscalYear}-${safeTax}.pdf`,
  });
}
