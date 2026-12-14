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
  stageLabel?: string;
}

export type TaxCaseWorkflowStatus =
  | 'برگ تشخیص اولیه'
  | 'قبول برگ تشخیص و صدور برگ قطعی'
  | 'اعتراض ماده ۲۳۸ ق.م.م'
  | 'توافق ممیز کل - صدور برگ تشخیص جدید'
  | 'عدم توافق - صدور برگ قطعی'
  | 'عدم توافق - ثبت اعتراض به هیأت'
  | 'ابلاغ دعوت به هیات بدوی'
  | 'ابلاغ رای هیات - اجرای قرار کارشناسی'
  | 'رای هیات بدوی - تایید عینی برگ تشخیص'
  | 'رای هیات بدوی - تعدیل برگ تشخیص'
  | 'برگ تشخیص تعدیل‌شده (رای هیات بدوی)'
  | 'برگ قطعی صادره'
  | 'ثبت‌شده';

export interface TaxAssessmentSnapshot {
  sourceCaseId: string;
  documentNumber: string;
  issueDate: string;
  notificationDate: string;
  dueDate: string;
  amountRials: number;
  taxableIncomeRials?: number;
  article105IncentiveRials?: number;
  assessedTaxRials?: number;
  taxPenaltiesRials?: number;
  taxExemptionRials?: number;
  paidTaxRials?: number;
  goodComplianceRewardRials?: number;
  taxDebtRials?: number;
  article238ObjectionDate?: string;
  recordedAt: string;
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
  taxableIncomeRials?: number; // درآمد مشمول مالیات
  article105IncentiveRials?: number; // مشوق تبصره ۷ ماده ۱۰۵ قانون مالیات‌های مستقیم
  assessedTaxRials?: number; // مالیات متعلق
  taxPenaltiesRials?: number; // اضافه می‌شود: جرائم مالیاتی تا تاریخ صدور برگه تشخیص
  taxExemptionRials?: number; // کسر می‌شود: بخشودگی مالیاتی
  paidTaxRials?: number; // کسر می‌شود: مالیات پرداختی
  goodComplianceRewardRials?: number; // کسر می‌شود: جوائز خوش حسابی
  taxDebtRials?: number; // بدهی مالیاتی
  workflowStatus?: TaxCaseWorkflowStatus;
  article238ObjectionDate?: string; // تاریخ اعتراض به ماده ۲۳۸ ق.م.م
  boardObjectionDate?: string; // تاریخ ثبت اعتراض به هیأت
  boardInviteNumber?: string; // شماره ابلاغ دعوت به هیات بدوی
  boardInviteNotificationDate?: string; // تاریخ ابلاغ دعوت‌نامه هیات بدوی
  boardHearingDate?: string; // تاریخ رسیدگی هیات بدوی
  boardHearingTime?: string; // ساعت رسیدگی هیات بدوی
  expertOrderNumber?: string; // شماره ابلاغ قرار کارشناسی
  expertOrderDate?: string; // تاریخ ابلاغ قرار کارشناسی
  expertName?: string; // نام کارشناس
  boardVerdictNumber?: string; // شماره رای هیات بدوی
  boardVerdictDate?: string; // تاریخ ابلاغ رای هیات بدوی
  parentCaseId?: string;
  previousAssessment?: TaxAssessmentSnapshot;
  notes: string;
  attachment?: AttachmentMeta;
  stageAttachments?: AttachmentMeta[];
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
