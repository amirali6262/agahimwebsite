import {
  ActiveSession,
  AlertSettings,
  Business,
  CustomerProfile,
  SmsMessage,
  TaxCase,
} from '../types/tax';
import {formatDocumentTitle} from './caseChains';
import {deriveTaxCaseState, resolveCaseEngine} from './caseLifecycle';
import {getCasePaymentSummary} from './casePayments';
import {toPersianDigits} from './jalali';

const KEYS = {
  customers: 'misaq_tax_customers_v1',
  businesses: 'misaq_tax_businesses_v1',
  taxCases: 'misaq_tax_cases_v1',
  smsMessages: 'misaq_tax_sms_v1',
  alertSettings: 'misaq_tax_alert_settings_v1',
  session: 'misaq_tax_session_v1',
  theme: 'misaq_tax_theme_v1',
} as const;

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Storage write failed:', err);
  }
}

export function loadCustomers(): CustomerProfile[] {
  return safeRead<CustomerProfile[]>(KEYS.customers, []);
}

export function saveCustomers(items: CustomerProfile[]): void {
  safeWrite(KEYS.customers, items);
}

export function loadBusinesses(): Business[] {
  return safeRead<Business[]>(KEYS.businesses, []);
}

export function saveBusinesses(items: Business[]): void {
  safeWrite(KEYS.businesses, items);
}

export function loadTaxCases(): TaxCase[] {
  return safeRead<TaxCase[]>(KEYS.taxCases, []);
}

export function saveTaxCases(items: TaxCase[]): void {
  safeWrite(KEYS.taxCases, items);
}

export function getTaxCaseDeletionGuard(
  target: TaxCase,
  allCases: TaxCase[],
): {allowed: boolean; reason?: string} {
  const hasNextStageChild = allCases.some(
    (c) =>
      c.id !== target.id &&
      (c.parentCaseId === target.id ||
        c.previousAssessment?.sourceCaseId === target.id),
  );
  if (hasNextStageChild) {
    return {
      allowed: false,
      reason:
        'برای حذف این برگه به‌صورت تکی، ابتدا مرحلهٔ بعدی آن را حذف کنید یا کل پرونده را از لیست حذف نمایید.',
    };
  }

  return {allowed: true};
}

export function loadSmsMessages(): SmsMessage[] {
  return safeRead<SmsMessage[]>(KEYS.smsMessages, []);
}

export function saveSmsMessages(items: SmsMessage[]): void {
  safeWrite(KEYS.smsMessages, items);
}

export function loadAlertSettings(): AlertSettings {
  const saved = safeRead<AlertSettings>(KEYS.alertSettings, {
    leadDays: 14,
    autoNotifyOnLogin: true,
  });
  const allowedLeadDays = [14, 7, 3, 0];
  return {
    ...saved,
    leadDays: allowedLeadDays.includes(saved.leadDays) ? saved.leadDays : 14,
  };
}

export function saveAlertSettings(settings: AlertSettings): void {
  safeWrite(KEYS.alertSettings, settings);
}

export function loadSession(): ActiveSession | null {
  return safeRead<ActiveSession | null>(KEYS.session, null);
}

export function saveSession(session: ActiveSession | null): void {
  safeWrite(KEYS.session, session);
}

export type AppTheme = 'light' | 'dark' | 'aizome';

export function loadTheme(): AppTheme {
  const saved = safeRead<string | null>(KEYS.theme, null);
  if (saved === 'light' || saved === 'dark' || saved === 'aizome') {
    return saved;
  }
  return 'light';
}

export function saveTheme(theme: AppTheme): void {
  safeWrite(KEYS.theme, theme);
}

// --- IndexedDB for Tax Document Attachments ---
const DB_NAME = 'misaq_tax_attachments_db';
const DB_VERSION = 1;
const STORE_NAME = 'attachments';

function openAttachmentDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {keyPath: 'id'});
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export interface StoredAttachmentRecord {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  blob: Blob;
}

const BLOCKED_ATTACHMENT_MIME_TYPES = new Set([
  'image/svg+xml',
  'text/html',
  'application/xhtml+xml',
  'application/javascript',
  'text/javascript',
  'application/x-msdownload',
]);
const BLOCKED_ATTACHMENT_EXTENSIONS = /\.(svg|html?|xhtml|js|mjs|exe|bat|cmd|sh)$/i;
const MAX_ATTACHMENT_SIZE_BYTES = 15 * 1024 * 1024;

export function validateAttachmentFile(file: File): string | null {
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return 'حجم فایل پیوست نباید بیشتر از ۱۵ مگابایت باشد.';
  }
  const mime = (file.type || '').toLowerCase().trim();
  if (
    BLOCKED_ATTACHMENT_MIME_TYPES.has(mime) ||
    BLOCKED_ATTACHMENT_EXTENSIONS.test(file.name || '')
  ) {
    return 'فرمت این فایل مجاز نیست. لطفاً تصویر (PNG/JPG/WebP)، PDF یا فایل Word انتخاب کنید.';
  }
  return null;
}

export async function saveAttachmentBlob(
  id: string,
  file: File,
): Promise<void> {
  const db = await openAttachmentDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put({
      id,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      blob: file,
    } satisfies StoredAttachmentRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAttachmentBlob(
  id: string,
): Promise<StoredAttachmentRecord | null> {
  const db = await openAttachmentDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => resolve((req.result as StoredAttachmentRecord) || null);
    req.onerror = () => reject(req.error);
  });
}

export function collectCaseAttachmentIds(taxCase: TaxCase): string[] {
  const ids: string[] = [];
  if (taxCase.attachment?.id) ids.push(taxCase.attachment.id);
  taxCase.stageAttachments?.forEach((att) => ids.push(att.id));
  taxCase.workflowEvents?.forEach((evt) => {
    if (evt.attachment?.id) ids.push(evt.attachment.id);
  });
  taxCase.events?.forEach((evt) => {
    if (evt.attachment?.id) ids.push(evt.attachment.id);
  });
  taxCase.payments?.forEach((pay) => {
    if (pay.attachment?.id) ids.push(pay.attachment.id);
  });
  return ids;
}

export async function deleteAttachmentBlob(id: string): Promise<void> {
  const db = await openAttachmentDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const EXCEL_CSV_HEADERS = [
  'ردیف',
  'نام کسب‌وکار',
  'نوع شخصیت',
  'سال مالی',
  'نوع مالیات',
  'فصل',
  'نوع اوراق مالیاتی',
  'شماره ابلاغ / پرونده',
  'تاریخ صدور',
  'تاریخ ابلاغ',
  'نوع ابلاغ',
  'آخرین مهلت اعتراض / اقدام',
  'مبلغ (ریال)',
  'درآمد مشمول مالیات',
  'مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم',
  'مالیات متعلق',
  'جرائم مالیاتی تا تاریخ صدور برگه تشخیص',
  'بخشودگی مالیاتی',
  'مالیات پرداختی',
  'جوائز خوش حسابی',
  'بدهی مالیاتی',
  'وضعیت',
  'تاریخ اعتراض ماده ۲۳۸',
  'تاریخ ثبت اعتراض به هیأت',
  'شماره دعوت به هیأت بدوی',
  'تاریخ و ساعت رسیدگی هیأت',
  'شماره قرار کارشناسی',
  'نام کارشناس',
  'شماره رای هیأت بدوی',
  'تاریخ رای هیأت بدوی',
  'فایل پیوست',
  'مجموع پرداخت‌های ثبت‌شده',
  'مانده پس از پرداخت',
  'توضیحات',
];

export function buildExcelCsvRows(
  business: Business,
  cases: TaxCase[],
): (string | number)[][] {
  return cases.map((item, idx) => {
    if (resolveCaseEngine(item) === 'events') {
      const derived = deriveTaxCaseState(item);
      const fig = derived.effectiveFigures;
      const active = derived.activeEvents;

      const obj238 = [...active]
        .reverse()
        .find((e) => e.type === 'objection_238');
      const boardObj = [...active]
        .reverse()
        .find(
          (e) =>
            (e.type === 'art238_result' &&
              e.art238Outcome === 'disagreement') ||
            (e.type === 'board_primary_post_verdict' &&
              e.primaryPostVerdictChoice === 'objection'),
        );
      const boardInvite = [...active]
        .reverse()
        .find((e) => e.type === 'board_invite');
      const expertEvt = [...active]
        .reverse()
        .find(
          (e) =>
            e.type === 'board_expert_order' ||
            e.type === 'art238_expert_order' ||
            e.type === 'divan_official_expert',
        );
      const boardVerdict = [...active]
        .reverse()
        .find((e) => e.type === 'board_verdict');

      const dueCell = derived.nextDueDate
        ? toPersianDigits(derived.nextDueDate)
        : derived.nextDeadline.label || '—';

      const eventAttachments = active
        .map((e) => e.attachment?.fileName)
        .filter((name): name is string => Boolean(name));
      const allAttachmentNames = [
        ...(item.attachment?.fileName ? [item.attachment.fileName] : []),
        ...eventAttachments,
      ];
      const attachmentCell =
        allAttachmentNames.length > 0 ? allAttachmentNames.join('، ') : 'ندارد';

      const noteParts = [
        item.notes,
        derived.nextDeadline.note,
        ...active.map((e) => e.description).filter(Boolean),
      ].filter((part): part is string => Boolean(part && part.trim()));

      return [
        toPersianDigits(idx + 1),
        business.name,
        business.entityType,
        toPersianDigits(item.fiscalYear),
        item.taxType,
        item.season || '—',
        formatDocumentTitle(item),
        item.documentNumber || '—',
        toPersianDigits(item.issueDate || '—'),
        toPersianDigits(item.notificationDate || item.issueDate || '—'),
        item.notificationType || '—',
        dueCell,
        derived.effectiveDebtRials,
        fig.taxableIncomeRials ?? '',
        fig.article105IncentiveRials ?? '',
        fig.assessedTaxRials ?? '',
        fig.taxPenaltiesRials ?? '',
        fig.taxExemptionRials ?? '',
        fig.paidTaxRials ?? '',
        fig.goodComplianceRewardRials ?? '',
        fig.taxDebtRials ?? '',
        derived.statusLabel,
        toPersianDigits(obj238?.eventDate || '—'),
        toPersianDigits(boardObj?.eventDate || '—'),
        boardInvite?.documentNumber
          ? toPersianDigits(boardInvite.documentNumber)
          : '—',
        boardInvite?.hearingDate
          ? `${toPersianDigits(boardInvite.hearingDate)}${boardInvite.hearingTime ? ` (${toPersianDigits(boardInvite.hearingTime)})` : ''}`
          : '—',
        expertEvt?.documentNumber
          ? toPersianDigits(expertEvt.documentNumber)
          : '—',
        expertEvt?.expertName || '—',
        boardVerdict?.documentNumber
          ? toPersianDigits(boardVerdict.documentNumber)
          : '—',
        toPersianDigits(
          boardVerdict?.notificationDate || boardVerdict?.eventDate || '—',
        ),
        attachmentCell,
        getCasePaymentSummary(item, derived.effectiveDebtRials).totalPaidRials,
        getCasePaymentSummary(item, derived.effectiveDebtRials)
          .remainingDebtRials,
        noteParts.join(' | '),
      ];
    }

    return [
      toPersianDigits(idx + 1),
      business.name,
      business.entityType,
      toPersianDigits(item.fiscalYear),
      item.taxType,
      item.season || '—',
      formatDocumentTitle(item),
      item.documentNumber || '—',
      toPersianDigits(item.issueDate || '—'),
      toPersianDigits(item.notificationDate || item.issueDate || '—'),
      item.notificationType || '—',
      toPersianDigits(item.dueDate || '—'),
      item.amountRials,
      item.taxableIncomeRials ?? '',
      item.article105IncentiveRials ?? '',
      item.assessedTaxRials ?? '',
      item.taxPenaltiesRials ?? '',
      item.taxExemptionRials ?? '',
      item.paidTaxRials ?? '',
      item.goodComplianceRewardRials ?? '',
      item.taxDebtRials ?? '',
      item.workflowStatus ||
        (item.documentType === 'برگ مطالبه'
          ? 'برگ مطالبه اولیه'
          : item.documentType === 'برگ تشخیص'
            ? 'برگ تشخیص اولیه'
            : item.documentType === 'برگ قطعی'
              ? 'برگ قطعی صادره'
              : 'ثبت‌شده'),
      toPersianDigits(item.article238ObjectionDate || '—'),
      toPersianDigits(item.boardObjectionDate || '—'),
      item.boardInviteNumber ? toPersianDigits(item.boardInviteNumber) : '—',
      item.boardHearingDate
        ? `${toPersianDigits(item.boardHearingDate)}${item.boardHearingTime ? ` (${toPersianDigits(item.boardHearingTime)})` : ''}`
        : '—',
      item.expertOrderNumber ? toPersianDigits(item.expertOrderNumber) : '—',
      item.expertName || '—',
      item.boardVerdictNumber ? toPersianDigits(item.boardVerdictNumber) : '—',
      toPersianDigits(item.boardVerdictDate || '—'),
      item.attachment?.fileName || 'ندارد',
      getCasePaymentSummary(item, item.taxDebtRials ?? item.amountRials)
        .totalPaidRials,
      getCasePaymentSummary(item, item.taxDebtRials ?? item.amountRials)
        .remainingDebtRials,
      item.notes || '',
    ];
  });
}

// --- Excel-compatible UTF-8 BOM CSV export ---
export function exportCasesToExcelCsv(
  business: Business,
  cases: TaxCase[],
): void {
  const escapeCell = (val: string | number) => {
    const raw = String(val ?? '');
    const neutralized =
      typeof val === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    const str = neutralized.replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = buildExcelCsvRows(business, cases);

  const csvContent =
    '\uFEFF' +
    [EXCEL_CSV_HEADERS, ...rows]
      .map((row) => row.map(escapeCell).join(','))
      .join('\r\n');

  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `گزارش-مالیاتی-${business.name.replace(/\s+/g, '-')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
