import {
  ActiveSession,
  AlertSettings,
  Business,
  CustomerProfile,
  SmsMessage,
  TaxCase,
} from '../types/tax';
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

const PROGRESSED_WORKFLOW_STATUSES = new Set([
  'قبول برگ تشخیص و صدور برگ قطعی',
  'اعتراض ماده ۲۳۸ ق.م.م',
  'توافق ممیز کل - صدور برگ تشخیص جدید',
  'عدم توافق - صدور برگ قطعی',
  'عدم توافق - ثبت اعتراض به هیأت',
  'ابلاغ دعوت به هیات بدوی',
  'ابلاغ رای هیات - اجرای قرار کارشناسی',
  'رای هیات بدوی - تایید عینی برگ تشخیص',
  'رای هیات بدوی - تعدیل برگ تشخیص',
]);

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
        'به دلیل ثبت مرحله بعدی در سلسله برگه‌های مالیاتی، امکان حذف این برگه وجود ندارد.',
    };
  }

  if (
    (target.workflowStatus &&
      PROGRESSED_WORKFLOW_STATUSES.has(target.workflowStatus)) ||
    Boolean(target.boardObjectionDate) ||
    Boolean(target.boardInviteNumber) ||
    Boolean(target.expertOrderNumber) ||
    Boolean(target.boardVerdictNumber)
  ) {
    return {
      allowed: false,
      reason:
        'به دلیل ارجاع این برگه به برگ قطعی، اعتراض ماده ۲۳۸ یا هیأت، امکان حذف آن وجود ندارد.',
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

export function loadTheme(): 'light' | 'dark' {
  const saved = safeRead<'light' | 'dark' | null>(KEYS.theme, null);
  if (saved === 'light' || saved === 'dark') return saved;
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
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

// --- Excel-compatible UTF-8 BOM CSV export ---
export function exportCasesToExcelCsv(
  business: Business,
  cases: TaxCase[],
): void {
  const headers = [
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
    'توضیحات',
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = cases.map((item, idx) => [
    toPersianDigits(idx + 1),
    business.name,
    business.entityType,
    toPersianDigits(item.fiscalYear),
    item.taxType,
    item.season || '—',
    item.documentType,
    item.documentNumber || '—',
    toPersianDigits(item.issueDate || '—'),
    toPersianDigits(item.notificationDate || item.issueDate || '—'),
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
      (item.documentType === 'برگ تشخیص'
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
    item.notes || '',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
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
