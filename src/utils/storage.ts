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
import {getCasePayments, getCasePaymentSummary} from './casePayments';
import {toPersianDigits} from './jalali';

export const STORAGE_KEYS = {
  customers: 'agahim_tax_customers_v1',
  businesses: 'agahim_tax_businesses_v1',
  taxCases: 'agahim_tax_cases_v1',
  smsMessages: 'agahim_tax_sms_v1',
  alertSettings: 'agahim_tax_alert_settings_v1',
  session: 'agahim_tax_session_v1',
  theme: 'agahim_tax_theme_v1',
} as const;

const LEGACY_KEY_PREFIX = 'misaq_tax_';

function legacyKeyFor(key: string): string {
  return key.replace(/^agahim_tax_/, LEGACY_KEY_PREFIX);
}

let quotaErrorNotified = false;
const quotaErrorListeners = new Set<() => void>();

export function onStorageWriteError(listener: () => void): () => void {
  quotaErrorListeners.add(listener);
  return () => quotaErrorListeners.delete(listener);
}

function notifyStorageWriteError(err: unknown): void {
  console.error('Storage write failed:', err);
  if (!quotaErrorNotified) {
    quotaErrorNotified = true;
    quotaErrorListeners.forEach((listener) => listener());
  }
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    let raw = localStorage.getItem(key);
    if (raw === null) {
      // One-time migration from the legacy "misaq" key names.
      const legacyRaw = localStorage.getItem(legacyKeyFor(key));
      if (legacyRaw !== null) {
        raw = legacyRaw;
        try {
          localStorage.setItem(key, legacyRaw);
          localStorage.removeItem(legacyKeyFor(key));
        } catch (err) {
          notifyStorageWriteError(err);
        }
      }
    }
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    const serialized = JSON.stringify(value);
    // Skip identical writes so cross-tab synchronization does not bounce back.
    if (localStorage.getItem(key) === serialized) return;
    localStorage.setItem(key, serialized);
  } catch (err) {
    notifyStorageWriteError(err);
  }
}

export type StorageKeyName = keyof typeof STORAGE_KEYS;

/**
 * Subscribes to cross-tab changes of a storage key (other browser tabs).
 * Same-tab updates are already reflected in React state.
 */
export function subscribeStorage(
  name: StorageKeyName,
  onChange: () => void,
): () => void {
  const key = STORAGE_KEYS[name];
  const legacyKey = legacyKeyFor(key);
  const handler = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === key ||
      event.key === legacyKey
    ) {
      onChange();
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

export function loadStorageValue<T>(name: StorageKeyName, fallback: T): T {
  return safeRead<T>(STORAGE_KEYS[name], fallback);
}

export function loadCustomers(): CustomerProfile[] {
  return safeRead<CustomerProfile[]>(STORAGE_KEYS.customers, []);
}

export function saveCustomers(items: CustomerProfile[]): void {
  safeWrite(STORAGE_KEYS.customers, items);
}

export function loadBusinesses(): Business[] {
  return safeRead<Business[]>(STORAGE_KEYS.businesses, []);
}

export function saveBusinesses(items: Business[]): void {
  safeWrite(STORAGE_KEYS.businesses, items);
}

export function loadTaxCases(): TaxCase[] {
  return safeRead<TaxCase[]>(STORAGE_KEYS.taxCases, []);
}

export function saveTaxCases(items: TaxCase[]): void {
  safeWrite(STORAGE_KEYS.taxCases, items);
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
  return safeRead<SmsMessage[]>(STORAGE_KEYS.smsMessages, []);
}

export function saveSmsMessages(items: SmsMessage[]): void {
  safeWrite(STORAGE_KEYS.smsMessages, items);
}

export function loadAlertSettings(): AlertSettings {
  const saved = safeRead<AlertSettings>(STORAGE_KEYS.alertSettings, {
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
  safeWrite(STORAGE_KEYS.alertSettings, settings);
}

export function loadSession(): ActiveSession | null {
  return safeRead<ActiveSession | null>(STORAGE_KEYS.session, null);
}

export function saveSession(session: ActiveSession | null): void {
  safeWrite(STORAGE_KEYS.session, session);
}

export type AppTheme = 'fintech' | 'emerald';

export function loadTheme(): AppTheme {
  const saved = safeRead<string | null>(STORAGE_KEYS.theme, null);
  if (saved === 'fintech' || saved === 'emerald') {
    return saved;
  }
  try {
    const legacyPalette = window.localStorage.getItem('agahim_portal_palette');
    if (legacyPalette === 'emerald') {
      return 'emerald';
    }
  } catch {
    // ignore storage read errors
  }
  return 'fintech';
}

export function saveTheme(theme: AppTheme): void {
  safeWrite(STORAGE_KEYS.theme, theme);
  try {
    window.localStorage.setItem('agahim_portal_palette', theme);
  } catch {
    // ignore storage quota errors for UI preference
  }
}

// --- IndexedDB for Tax Document Attachments ---
const DB_NAME = 'agahim_tax_attachments_db';
const LEGACY_DB_NAME = 'misaq_tax_attachments_db';
const DB_VERSION = 1;
const STORE_NAME = 'attachments';

function openNamedDB(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, DB_VERSION);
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

let legacyMigrationPromise: Promise<void> | null = null;

function readAllRecords(db: IDBDatabase): Promise<StoredAttachmentRecord[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as StoredAttachmentRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function writeRecords(db: IDBDatabase, records: StoredAttachmentRecord[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    records.forEach((record) => store.put(record));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Copies attachments saved under the legacy "misaq" database name once. */
function migrateLegacyAttachmentsOnce(): Promise<void> {
  if (legacyMigrationPromise) return legacyMigrationPromise;
  legacyMigrationPromise = (async () => {
    try {
      const legacy = await openNamedDB(LEGACY_DB_NAME);
      const records = await readAllRecords(legacy);
      legacy.close();
      if (records.length === 0) {
        indexedDB.deleteDatabase(LEGACY_DB_NAME);
        return;
      }
      const current = await openNamedDB(DB_NAME);
      const existing = await readAllRecords(current);
      if (existing.length === 0) {
        await writeRecords(current, records);
      }
      current.close();
      indexedDB.deleteDatabase(LEGACY_DB_NAME);
    } catch {
      // Ignore migration errors; new attachments still work with the new DB.
    }
  })();
  return legacyMigrationPromise;
}

async function openAttachmentDB(): Promise<IDBDatabase> {
  await migrateLegacyAttachmentsOnce();
  return openNamedDB(DB_NAME);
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
  taxCase.auditReportAttachments?.forEach((att) => ids.push(att.id));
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
  'جریمه ماده ۱۹۰',
  'جریمه ماده ۱۹۲',
  'جریمه ماده ۱۹۳ (ترازنامه)',
  'جریمه ماده ۱۹۳ (دفاتر)',
  'جریمه ماده ۲۷۲',
  'تعداد پرداخت‌های ثبت‌شده',
  'ریز پرداخت‌ها',
  'توضیحات',
];

function buildPenaltyColumns(
  item: TaxCase,
  breakdown?: TaxCase['penaltyBreakdown'],
): (string | number)[] {
  const bd = breakdown ?? item.penaltyBreakdown;
  const payments = getCasePayments(item);
  const paymentDetail = payments
    .map((p) => {
      const statusLabel = p.status === 'paid' ? 'تسویه‌شده' : 'در انتظار';
      return `${toPersianDigits(p.paymentDate)} | ${p.method} | ${statusLabel} | ${p.amountRials}${p.receiptNumber ? ` | ${p.receiptNumber}` : ''}`;
    })
    .join(' ؛ ');
  return [
    bd?.article190Rials ?? '',
    bd?.article192Rials ?? '',
    bd?.article193BalanceSheetRials ?? '',
    bd?.article193BooksRials ?? '',
    bd?.article272AuditRials ?? '',
    payments.length,
    paymentDetail,
  ];
}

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
              (e.art238Outcome === 'disagreement' ||
                e.art238Outcome === 'agreement_referral')) ||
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
      const derivedPaymentSummary = getCasePaymentSummary(
        item,
        derived.effectiveDebtRials,
      );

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
        derivedPaymentSummary.totalPaidRials,
        derivedPaymentSummary.remainingDebtRials,
        ...buildPenaltyColumns(item, derived.effectivePenaltyBreakdown),
        noteParts.join(' | '),
      ];
    }

    const legacyDebtRials = item.taxDebtRials ?? item.amountRials;
    const legacyPaymentSummary = getCasePaymentSummary(item, legacyDebtRials);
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
      legacyDebtRials,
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
      legacyPaymentSummary.totalPaidRials,
      legacyPaymentSummary.remainingDebtRials,
      ...buildPenaltyColumns(item),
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
  const safeBusinessName = Array.from(business.name)
    .filter((ch) => ch.charCodeAt(0) >= 32)
    .join('')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80);
  link.download = `گزارش-مالیاتی-${safeBusinessName || 'کسب-وکار'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
