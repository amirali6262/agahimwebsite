export type EntityType = 'حقیقی' | 'حقوقی';

export const TAX_TYPES = [
  'مالیات بر عملکرد',
  'مالیات بر حقوق',
  'مالیات تکلیفی',
  'مالیات بر ارزش افزوده',
  'ماده ۱۶۹ مکرر',
  'قانون پایانه‌های فروشگاهی',
] as const;

export type TaxType = (typeof TAX_TYPES)[number];

export const SEASONAL_TAX_TYPES: readonly TaxType[] = [
  'مالیات بر ارزش افزوده',
  'قانون پایانه‌های فروشگاهی',
];

export const TAX_SEASONS = ['بهار', 'تابستان', 'پاییز', 'زمستان'] as const;
export type TaxSeason = (typeof TAX_SEASONS)[number];

export const TAX_DOCUMENT_TYPES = [
  'برگ تشخیص',
  'برگ قطعی',
  'برگ استرداد',
  'برگ اجرایی',
  'دعوت‌نامه ارائه مدارک',
] as const;

export type TaxDocumentType = (typeof TAX_DOCUMENT_TYPES)[number];

export const FISCAL_YEARS: number[] = Array.from(
  {length: 1500 - 1380 + 1},
  (_, index) => 1380 + index,
);

export interface CustomerProfile {
  id: string;
  fullName: string;
  phone: string;
  createdAt: string;
}

export interface Business {
  id: string;
  customerId: string;
  entityType: EntityType;
  name: string;
  nationalId: string; // کد ملی برای حقیقی، شناسه ملی برای حقوقی
  economicCode: string;
  taxOfficeCode?: string;
  city: string;
  address: string;
  createdAt: string;
}

export interface AttachmentMeta {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface TaxCase {
  id: string;
  businessId: string;
  fiscalYear: number; // 1380..1500
  taxType: TaxType;
  season?: TaxSeason; // برای مالیات بر ارزش افزوده و قانون پایانه‌های فروشگاهی
  documentType: TaxDocumentType;
  documentNumber: string;
  issueDate: string; // تاریخ صدور (YYYY/MM/DD Jalali)
  notificationDate: string; // تاریخ ابلاغ (YYYY/MM/DD Jalali)
  dueDate: string; // تاریخ سررسید / مهلت قانونی (YYYY/MM/DD Jalali)
  amountRials: number;
  notes: string;
  attachment?: AttachmentMeta;
  createdAt: string;
  updatedAt: string;
}

export interface SmsMessage {
  id: string;
  phone: string;
  kind: 'otp' | 'deadline_alert';
  title: string;
  body: string;
  otpCode?: string;
  businessId?: string;
  taxCaseId?: string;
  createdAt: string;
  read: boolean;
}

export interface AlertSettings {
  leadDays: number;
  autoNotifyOnLogin: boolean;
}

export interface ActiveSession {
  customerId: string;
  activeBusinessId: string | null;
}
