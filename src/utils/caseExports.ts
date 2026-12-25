import {EVENT_ACTION_CATALOG} from '../config/stageFlowConfig';
import {Business, EntityType, TaxCase, TaxCaseEvent} from '../types/tax';
import {
  formatDocumentTitle,
  formatTaxTypeLabel,
  getEffectiveWorkflowStatus,
  TaxCaseChain,
} from './caseChains';
import type {DotTone, TimelineDotNode} from '../components/portal/SerpentineDottedTimeline';
import {
  CaseHistoryPdfEntry,
  downloadCaseHistoryPdf,
} from './caseHistoryPdf';
import {downloadSerpentineTimelinePdf} from './serpentineTimelinePdf';
import {deriveTaxCaseState, resolveCaseEngine} from './caseLifecycle';
import {formatRials, getTodayJalaliString, toPersianDigits} from './jalali';

export type CaseHistoryEntry = CaseHistoryPdfEntry;

export function getEventOutcomeLabel(evt: TaxCaseEvent): string | undefined {
  switch (evt.type) {
    case 'art238_result':
      if (evt.art238Outcome === 'agreement') return 'توافق';
      if (evt.art238Outcome === 'agreement_referral')
        return 'توافق و ارجاع به هیأت';
      if (evt.art238Outcome === 'compliance') return 'تمکین';
      if (evt.art238Outcome === 'disagreement') return 'عدم توافق';
      return undefined;
    case 'board_verdict':
    case 'art251_verdict':
      if (evt.verdictOutcome === 'confirm_as_is') return 'تأیید عین';
      if (evt.verdictOutcome === 'adjust') return 'تعدیل مالیات';
      return undefined;
    case 'board_primary_post_verdict':
      if (evt.primaryPostVerdictChoice === 'objection') {
        const party = evt.objector ? ` · ${evt.objector}` : '';
        return `اعتراض (تجدیدنظر)${party}`;
      }
      if (evt.primaryPostVerdictChoice === 'no_objection') return 'عدم اعتراض';
      return undefined;
    case 'board_invite':
      if (evt.reinviteReasonKind === 'session_not_held')
        return 'تجدید دعوت (تشکیل نشدن جلسه)';
      if (evt.reinviteReasonKind === 'taxpayer_request')
        return 'تجدید دعوت (درخواست مودی)';
      return undefined;
    case 'supreme_verdict':
      if (evt.supremeOutcome === 'remand') return 'نقض و ارجاع به هم‌عرض';
      if (evt.supremeOutcome === 'affirm') return 'تأیید / عدم نقض';
      return undefined;
    case 'divan_verdict':
      if (evt.divanOutcome === 'remand') return 'نقض و ارجاع به هم‌عرض';
      if (evt.divanOutcome === 'reject') return 'رد شکایت';
      return undefined;
    case 'divan_direct_decision':
      return evt.directVerdictAccepted
        ? 'پذیرش رأی مستقیم'
        : 'عدم پذیرش / ارجاع به کارشناس';
    case 'divan_final_verdict':
      if (evt.divanOutcome === 'remand') return 'تعدیل / نقض';
      if (evt.divanOutcome === 'reject') return 'رد شکایت';
      return undefined;
    case 'executive_verdict_216':
      if (evt.executiveObjectionOutcome === 'confirm') return 'تأیید';
      if (evt.executiveObjectionOutcome === 'cancel_adjust')
        return 'ابطال / تعدیل';
      return undefined;
    case 'case_closed':
      return evt.closingReason || undefined;
    default:
      return undefined;
  }
}

export function buildCaseHistoryData(
  taxCase: TaxCase,
  todayStr: string = getTodayJalaliString(),
  entityType?: EntityType,
): {
  entries: CaseHistoryEntry[];
  currentStatus: string;
  isClosed: boolean;
} {
  const isEvents = resolveCaseEngine(taxCase) === 'events';
  const derived = isEvents
    ? deriveTaxCaseState(taxCase, todayStr, entityType)
    : null;

  const currentStatus = isEvents
    ? derived!.statusLabel
    : getEffectiveWorkflowStatus(taxCase);
  const isClosed = isEvents ? derived!.isClosed : false;

  if (isEvents) {
    const activeEvents = (taxCase.events ?? []).filter((e) => !e.voided);
    const entries: CaseHistoryEntry[] = activeEvents.map((evt, idx) => {
      const prefix = activeEvents.slice(0, idx + 1);
      const derivedAfter = deriveTaxCaseState(
        {...taxCase, events: prefix},
        todayStr,
        entityType,
      );
      const date =
        evt.eventDate ||
        evt.notificationDate ||
        evt.issueDate ||
        taxCase.notificationDate ||
        '—';
      return {
        id: evt.id,
        index: idx + 1,
        date,
        actionTitle: EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type,
        outcomeLabel: getEventOutcomeLabel(evt),
        resultingStatus: derivedAfter.statusLabel,
      };
    });
    return {entries, currentStatus, isClosed};
  }

  const legacyEvents = taxCase.workflowEvents ?? [];
  if (legacyEvents.length === 0) {
    return {
      entries: [
        {
          id: 'initial',
          index: 1,
          date: taxCase.notificationDate || taxCase.issueDate || '—',
          actionTitle: `ثبت ${formatDocumentTitle(taxCase)}`,
          resultingStatus: getEffectiveWorkflowStatus(taxCase),
        },
      ],
      currentStatus,
      isClosed,
    };
  }

  return {
    entries: legacyEvents.map((evt, idx) => ({
      id: evt.id,
      index: idx + 1,
      date: evt.date || taxCase.notificationDate || '—',
      actionTitle: evt.title,
      outcomeLabel: evt.outcomeSummary || undefined,
      resultingStatus: evt.authorityLabel || getEffectiveWorkflowStatus(taxCase),
    })),
    currentStatus,
    isClosed,
  };
}

function sanitizeFileSegment(value: string): string {
  return Array.from(value || '')
    .filter((ch) => ch.charCodeAt(0) >= 32)
    .join('')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function neutralizeCell(val: string | number): string | number {
  if (typeof val === 'number') return val;
  const raw = String(val ?? '');
  return /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
}

export async function downloadXlsxWorkbook(params: {
  sheetName: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  fileName: string;
  colWidths?: number[];
}): Promise<void> {
  const XLSX = await import('xlsx');
  const safeRows = params.rows.map((row) => row.map(neutralizeCell));
  const data = [params.headers, ...safeRows];
  const ws = XLSX.utils.aoa_to_sheet(data);

  // Set RTL view so Microsoft Excel opens the sheet right-to-left
  ws['!views'] = [{RTL: true}];

  // Compute balanced column widths
  ws['!cols'] = params.headers.map((header, colIdx) => {
    if (params.colWidths?.[colIdx]) {
      return {wch: params.colWidths[colIdx]};
    }
    let maxLen = header.length;
    for (const row of safeRows) {
      const cellStr = String(row[colIdx] ?? '');
      if (cellStr.length > maxLen) maxLen = cellStr.length;
    }
    return {wch: Math.min(65, Math.max(12, maxLen + 4))};
  });

  const wb = XLSX.utils.book_new();
  const safeSheetName =
    params.sheetName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'گزارش';
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);

  const arrayBuffer = XLSX.write(wb, {bookType: 'xlsx', type: 'array'});
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = params.fileName.endsWith('.xlsx')
    ? params.fileName
    : `${params.fileName}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportCaseHistoryExcel(params: {
  taxCase: TaxCase;
  businessName: string;
  entityType?: EntityType;
}): Promise<void> {
  const {taxCase, entityType} = params;
  const {entries} = buildCaseHistoryData(
    taxCase,
    getTodayJalaliString(),
    entityType,
  );
  const headers = [
    'ردیف',
    'تاریخ',
    'عنوان اقدام',
    'نتیجه',
    'وضعیت بعدی',
    'شرح کامل',
  ];
  const rows: Array<Array<string | number>> = entries.map((entry) => {
    const outcomePart = entry.outcomeLabel ? ` ← ${entry.outcomeLabel}` : '';
    const summary = `${toPersianDigits(entry.index)}. ${toPersianDigits(entry.date)} — ${entry.actionTitle}${outcomePart} → ${entry.resultingStatus}`;
    return [
      entry.index,
      toPersianDigits(entry.date),
      entry.actionTitle,
      entry.outcomeLabel ?? '',
      entry.resultingStatus,
      summary,
    ];
  });
  const safeDoc = sanitizeFileSegment(taxCase.documentNumber || '');
  await downloadXlsxWorkbook({
    sheetName: 'تاریخچه پرونده',
    headers,
    rows,
    fileName: `تاریخچه-پرونده-${taxCase.fiscalYear}${safeDoc ? `-${safeDoc}` : ''}.xlsx`,
    colWidths: [8, 14, 30, 26, 28, 60],
  });
}

export async function exportCaseHistoryPdf(params: {
  taxCase: TaxCase;
  businessName: string;
  entityType?: EntityType;
}): Promise<void> {
  const {taxCase, businessName, entityType} = params;
  const todayStr = getTodayJalaliString();
  const {entries, currentStatus, isClosed} = buildCaseHistoryData(
    taxCase,
    todayStr,
    entityType,
  );
  const safeDoc = sanitizeFileSegment(taxCase.documentNumber || '');
  const docLabel = `${formatDocumentTitle(taxCase)}${
    taxCase.documentNumber
      ? ` شماره ${toPersianDigits(taxCase.documentNumber)}`
      : ''
  }`;
  const subtitle = `${businessName} · ${formatTaxTypeLabel(taxCase.taxType, taxCase.season)} · سال مالی ${toPersianDigits(taxCase.fiscalYear)} · ${docLabel}`;
  await downloadCaseHistoryPdf({
    title: 'تاریخچه پرونده',
    subtitle,
    statusLabel: currentStatus,
    isClosed,
    reportDate: todayStr,
    entries,
    fileName: `تاریخچه-پرونده-${taxCase.fiscalYear}${safeDoc ? `-${safeDoc}` : ''}.pdf`,
  });
}

export async function exportCaseTimelineExcel(params: {
  taxCase: TaxCase;
  chain?: TaxCaseChain;
  businessName: string;
  entityType?: EntityType;
}): Promise<void> {
  const {taxCase, chain, entityType} = params;
  const todayStr = getTodayJalaliString();
  const isEvents = resolveCaseEngine(taxCase) === 'events';
  const safeDoc = sanitizeFileSegment(taxCase.documentNumber || '');

  const headers = [
    'ردیف',
    'تاریخ',
    'مرحله / اقدام',
    'نتیجه / جزئیات',
    'وضعیت',
    'بدهی / مبلغ (ریال)',
  ];

  let rows: Array<Array<string | number>>;

  if (isEvents || !chain) {
    const derived = deriveTaxCaseState(taxCase, todayStr, entityType);
    rows = [
      [
        1,
        toPersianDigits(taxCase.notificationDate || taxCase.issueDate || '—'),
        `ثبت ${formatDocumentTitle(taxCase)}`,
        taxCase.documentNumber
          ? `شماره ${toPersianDigits(taxCase.documentNumber)}`
          : '',
        'ثبت اولیه',
        taxCase.taxDebtRials ?? taxCase.amountRials ?? 0,
      ],
      ...derived.activeEvents.map((evt, idx) => {
        const prefix = derived.activeEvents.slice(0, idx + 1);
        const derivedAfter = deriveTaxCaseState(
          {...taxCase, events: prefix},
          todayStr,
          entityType,
        );
        const date =
          evt.eventDate ||
          evt.notificationDate ||
          evt.issueDate ||
          taxCase.notificationDate ||
          '—';
        return [
          idx + 2,
          toPersianDigits(date),
          EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type,
          getEventOutcomeLabel(evt) ?? evt.description ?? '',
          derivedAfter.statusLabel,
          evt.figures?.taxDebtRials ?? derivedAfter.effectiveDebtRials ?? 0,
        ];
      }),
    ];
  } else {
    rows = chain.nodes.map((node, idx) => [
      idx + 1,
      toPersianDigits(node.notificationDate || node.issueDate || '—'),
      formatDocumentTitle(node),
      node.documentNumber
        ? `شماره ${toPersianDigits(node.documentNumber)}`
        : '',
      getEffectiveWorkflowStatus(node),
      node.taxDebtRials ?? node.amountRials ?? 0,
    ]);
  }

  await downloadXlsxWorkbook({
    sheetName: 'روند پرونده',
    headers,
    rows,
    fileName: `روند-پرونده-${taxCase.fiscalYear}${safeDoc ? `-${safeDoc}` : ''}.xlsx`,
    colWidths: [8, 14, 30, 28, 28, 22],
  });
}

export async function exportCaseTimelinePdf(params: {
  taxCase: TaxCase;
  chain?: TaxCaseChain;
  businessName: string;
  entityType?: EntityType;
}): Promise<void> {
  const {taxCase, chain, businessName, entityType} = params;
  const todayStr = getTodayJalaliString();
  const isEvents = resolveCaseEngine(taxCase) === 'events';
  const safeDoc = sanitizeFileSegment(taxCase.documentNumber || '');
  const docLabel = `${formatDocumentTitle(taxCase)}${
    taxCase.documentNumber
      ? ` شماره ${toPersianDigits(taxCase.documentNumber)}`
      : ''
  }`;
  const subtitle = `${businessName} · ${formatTaxTypeLabel(taxCase.taxType, taxCase.season)} · سال مالی ${toPersianDigits(taxCase.fiscalYear)} · ${docLabel}`;

  let entries: CaseHistoryPdfEntry[];
  let statusLabel: string;
  let isClosed = false;

  if (isEvents || !chain) {
    const derived = deriveTaxCaseState(taxCase, todayStr, entityType);
    statusLabel = derived.statusLabel;
    isClosed = derived.isClosed;
    entries = [
      {
        id: 'root',
        index: 1,
        date: taxCase.notificationDate || taxCase.issueDate || '—',
        actionTitle: `ثبت ${formatDocumentTitle(taxCase)}`,
        outcomeLabel: taxCase.documentNumber
          ? `شماره ${toPersianDigits(taxCase.documentNumber)}`
          : undefined,
        resultingStatus: `بدهی اولیه: ${formatRials(taxCase.taxDebtRials ?? taxCase.amountRials ?? 0)}`,
      },
      ...derived.activeEvents.map((evt, idx) => {
        const prefix = derived.activeEvents.slice(0, idx + 1);
        const derivedAfter = deriveTaxCaseState(
          {...taxCase, events: prefix},
          todayStr,
          entityType,
        );
        const date =
          evt.eventDate ||
          evt.notificationDate ||
          evt.issueDate ||
          taxCase.notificationDate ||
          '—';
        return {
          id: evt.id,
          index: idx + 2,
          date,
          actionTitle: EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type,
          outcomeLabel: getEventOutcomeLabel(evt),
          resultingStatus: derivedAfter.statusLabel,
        };
      }),
    ];
  } else {
    statusLabel = getEffectiveWorkflowStatus(chain.latestCase);
    entries = chain.nodes.map((node, idx) => ({
      id: node.id,
      index: idx + 1,
      date: node.notificationDate || node.issueDate || '—',
      actionTitle: formatDocumentTitle(node),
      outcomeLabel: `بدهی: ${formatRials(node.taxDebtRials ?? node.amountRials ?? 0)}`,
      resultingStatus: getEffectiveWorkflowStatus(node),
    }));
  }

  await downloadCaseHistoryPdf({
    title: 'روند پرونده مالیاتی',
    subtitle,
    statusLabel,
    isClosed,
    reportDate: todayStr,
    entries,
    fileName: `روند-پرونده-${taxCase.fiscalYear}${safeDoc ? `-${safeDoc}` : ''}.pdf`,
  });
}

export async function exportCasesSummaryPdf(params: {
  business: Business;
  cases: TaxCase[];
  entityType?: EntityType;
}): Promise<void> {
  const {business, cases, entityType} = params;
  const todayStr = getTodayJalaliString();
  const entries: CaseHistoryPdfEntry[] = cases.map((tc, idx) => {
    const isEvents = resolveCaseEngine(tc) === 'events';
    const derived = isEvents
      ? deriveTaxCaseState(tc, todayStr, entityType)
      : null;
    const status = isEvents
      ? derived!.statusLabel
      : getEffectiveWorkflowStatus(tc);
    const debt = isEvents
      ? derived!.effectiveDebtRials
      : (tc.taxDebtRials ?? tc.amountRials ?? 0);
    return {
      id: tc.id,
      index: idx + 1,
      date: tc.notificationDate || tc.issueDate || tc.dueDate || '—',
      actionTitle: `${formatDocumentTitle(tc)} · ${formatTaxTypeLabel(tc.taxType, tc.season)} (${toPersianDigits(tc.fiscalYear)})`,
      outcomeLabel: `بدهی: ${formatRials(debt)}`,
      resultingStatus: status,
    };
  });
  const safeBiz = sanitizeFileSegment(business.name || 'کسب-وکار');
  await downloadCaseHistoryPdf({
    title: 'گزارش رسمی پرونده‌های مالیاتی',
    subtitle: `${business.name} · مجموع ${toPersianDigits(cases.length)} پرونده`,
    statusLabel: `${toPersianDigits(cases.length)} پرونده`,
    isClosed: false,
    reportDate: todayStr,
    entries,
    fileName: `گزارش-مالیاتی-${safeBiz || 'کسب-وکار'}.pdf`,
  });
}

const DOT_TONE_LABELS: Record<DotTone, string> = {
  green: 'برگ تشخیص / قطعی / توافق',
  red: 'ثبت اعتراض / مختومه',
  yellow: 'ابلاغ دعوت به هیأت / کارشناسی',
  blue: 'آراء هیأت‌ها و مراجع',
  voided: 'برگشت‌خورده',
};

export async function exportInteractiveTimelinePdf(params: {
  taxCase: TaxCase;
  businessName: string;
  nodes: TimelineDotNode[];
}): Promise<void> {
  const {taxCase, businessName, nodes} = params;
  const todayStr = getTodayJalaliString();
  const safeDoc = sanitizeFileSegment(taxCase.documentNumber || '');
  const docLabel = `${formatDocumentTitle(taxCase)}${
    taxCase.documentNumber
      ? ` شماره ${toPersianDigits(taxCase.documentNumber)}`
      : ''
  }`;
  const subtitle = `${businessName} · ${formatTaxTypeLabel(taxCase.taxType, taxCase.season)} · سال مالی ${toPersianDigits(taxCase.fiscalYear)} · ${docLabel}`;
  await downloadSerpentineTimelinePdf({
    title: 'مسیر تعاملی مراحل پرونده',
    subtitle,
    reportDate: todayStr,
    nodes,
    fileName: `مسیر-تعاملی-پرونده-${taxCase.fiscalYear}${safeDoc ? `-${safeDoc}` : ''}.pdf`,
  });
}

export async function exportInteractiveTimelineExcel(params: {
  taxCase: TaxCase;
  businessName: string;
  nodes: TimelineDotNode[];
}): Promise<void> {
  const {taxCase, nodes} = params;
  const safeDoc = sanitizeFileSegment(taxCase.documentNumber || '');
  const headers = [
    'ردیف',
    'عنوان مرحله',
    'تاریخ',
    'دسته‌بندی مرحله',
    'مبلغ / بدهی',
    'جزئیات خلاصه',
  ];
  const rows: Array<Array<string | number>> = nodes.map((node, idx) => [
    idx + 1,
    node.title,
    node.shortDate ? toPersianDigits(node.shortDate) : '—',
    node.isVoided ? 'برگشت‌خورده' : DOT_TONE_LABELS[node.tone],
    node.summaryAmount ?? '',
    node.summaryLines.join(' | '),
  ]);
  await downloadXlsxWorkbook({
    sheetName: 'مسیر تعاملی پرونده',
    headers,
    rows,
    fileName: `مسیر-تعاملی-پرونده-${taxCase.fiscalYear}${safeDoc ? `-${safeDoc}` : ''}.xlsx`,
    colWidths: [8, 32, 14, 28, 28, 56],
  });
}
