import {JALALI_YEAR_MAX, JALALI_YEAR_MIN} from '../utils/jalali';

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
  'برگ مطالبه',
  'برگ قطعی',
  'برگ استرداد',
  'برگ اجرایی',
  'دعوت‌نامه ارائه مدارک',
] as const;

export type TaxDocumentType = (typeof TAX_DOCUMENT_TYPES)[number];

export const REGISTRATION_DOCUMENT_TYPES = [
  'برگ تشخیص',
  'برگ مطالبه',
] as const satisfies readonly TaxDocumentType[];

export const NOTIFICATION_TYPES = ['واقعی', 'قانونی'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export function isAssessmentDocument(docType: TaxDocumentType): boolean {
  return docType === 'برگ تشخیص' || docType === 'برگ مطالبه';
}

export const FISCAL_YEARS: number[] = Array.from(
  {length: JALALI_YEAR_MAX - JALALI_YEAR_MIN + 1},
  (_, index) => JALALI_YEAR_MIN + index,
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
  | 'برگ مطالبه اولیه'
  | 'قبول برگ تشخیص و صدور برگ قطعی'
  | 'اعتراض ماده ۲۳۸ ق.م.م'
  | 'قرار کارشناسی مجدد ماده ۲۳۸'
  | 'توافق ممیز کل - صدور برگ تشخیص جدید'
  | 'عدم توافق - صدور برگ قطعی'
  | 'عدم توافق - ثبت اعتراض به هیأت'
  | 'ابلاغ دعوت به هیات بدوی'
  | 'ابلاغ رای هیات - اجرای قرار کارشناسی'
  | 'ابلاغ دعوت مجدد هیات بدوی (پس از قرار)'
  | 'رای هیات بدوی - تایید عینی برگ تشخیص'
  | 'رای هیات بدوی - تعدیل برگ تشخیص'
  | 'برگ تشخیص تعدیل‌شده (رای هیات بدوی)'
  | 'اعتراض به هیأت تجدیدنظر'
  | 'ابلاغ دعوت به هیات تجدیدنظر'
  | 'قرار کارشناسی هیات تجدیدنظر'
  | 'ابلاغ دعوت مجدد هیات تجدیدنظر (پس از قرار)'
  | 'رای هیات تجدیدنظر - تایید عینی'
  | 'رای هیات تجدیدنظر - تعدیل ارقام'
  | 'برگ قطعی صادره'
  | 'اعتراض به شورای عالی مالیاتی'
  | 'رای شورای عالی - عدم نقض'
  | 'رای شورای عالی - نقض و ارجاع به همعرض'
  | 'ابلاغ دعوت به هیات همعرض'
  | 'قرار کارشناسی هیات همعرض'
  | 'ابلاغ دعوت مجدد هیات همعرض (پس از قرار)'
  | 'رای هیات همعرض - تایید عینی'
  | 'رای هیات همعرض - تعدیل ارقام'
  | 'دادخواست به دیوان عدالت اداری'
  | 'رای دیوان عدالت - عدم نقض'
  | 'رای دیوان عدالت - نقض و ارجاع به همعرض'
  | 'شکایت مجدد دیوان - درخواست رای مستقیم'
  | 'ارجاع به کارشناس رسمی دیوان عدالت'
  | 'رای مستقیم و نهایی دیوان عدالت اداری'
  | 'اعتراض ماده ۲۵۱ مکرر ق.م.م'
  | 'رای نهایی هیات ماده ۲۵۱ مکرر'
  | 'ثبت‌شده';

export type WorkflowStageId =
  | 'initial_assessment'
  | 'art238_objected'
  | 'art238_expert_order'
  | 'board_primary_objected'
  | 'board_primary_invited'
  | 'board_primary_expert_order'
  | 'board_primary_expert_reinvited'
  | 'board_primary_verdict'
  | 'board_appeal_objected'
  | 'board_appeal_invited'
  | 'board_appeal_expert_order'
  | 'board_appeal_expert_reinvited'
  | 'supreme_council_objected'
  | 'board_parallel_objected'
  | 'board_parallel_invited'
  | 'board_parallel_expert_order'
  | 'board_parallel_expert_reinvited'
  | 'board_parallel_verdict'
  | 'divan_objected'
  | 'divan_direct_requested'
  | 'divan_direct_expert_order'
  | 'art251_objected'
  | 'finalized'
  | 'closed_no_remand';

export interface WorkflowEventSnapshot {
  workflowStatus?: TaxCaseWorkflowStatus;
  workflowStage?: WorkflowStageId;
  dueDate?: string;
  amountRials?: number;
  taxableIncomeRials?: number;
  article105IncentiveRials?: number;
  assessedTaxRials?: number;
  taxPenaltiesRials?: number;
  taxExemptionRials?: number;
  paidTaxRials?: number;
  goodComplianceRewardRials?: number;
  taxDebtRials?: number;
  previousAssessment?: TaxAssessmentSnapshot;
  article238ObjectionDate?: string;
  boardObjectionDate?: string;
  boardInviteNumber?: string;
  boardInviteNotificationDate?: string;
  boardHearingDate?: string;
  boardHearingTime?: string;
  boardHearingLocation?: string;
  expertOrderNumber?: string;
  expertOrderDate?: string;
  expertName?: string;
  boardVerdictNumber?: string;
  boardVerdictDate?: string;
  parallelOrigin?: 'supreme_council' | 'divan';
}

export interface WorkflowEvent {
  id: string;
  stageId: WorkflowStageId;
  title: string;
  authorityLabel: string;
  date?: string;
  referenceNumber?: string;
  hearingDate?: string;
  hearingTime?: string;
  hearingLocation?: string;
  expertName?: string;
  outcomeSummary?: string;
  notes?: string;
  attachment?: AttachmentMeta;
  snapshotBefore?: WorkflowEventSnapshot;
  createdAt: string;
}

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

export type TaxCaseEngine = 'legacy' | 'events';

export type CaseBoardLevel = 'primary' | 'appeal' | 'parallel';

export type CaseBoardSubstate =
  | 'waiting_invite'
  | 'invited'
  | 'verdict_issued';

export type CaseStageStateId =
  | 'assessment_notified'
  | 'art238_pending'
  | 'awaiting_final_sheet'
  | 'awaiting_amended_assessment'
  | 'board_primary_waiting_invite'
  | 'board_primary_invited'
  | 'board_primary_verdict_issued'
  | 'board_appeal_waiting_invite'
  | 'board_appeal_invited'
  | 'board_appeal_verdict_issued'
  | 'board_parallel_waiting_invite'
  | 'board_parallel_invited'
  | 'board_parallel_verdict_issued'
  | 'board_parallel_divan_confirmed'
  | 'final_sheet_issued'
  | 'supreme_council_pending'
  | 'divan_pending'
  | 'divan_recomplaint_pending'
  | 'divan_official_expert_pending'
  | 'art251_pending'
  | 'executive_order_active'
  | 'executive_216_pending'
  | 'closed';

export type Art251TrackStatus =
  | 'not_filed'
  | 'pending'
  | 'suspended_for_divan'
  | 'verdict_confirmed'
  | 'verdict_adjusted';

export type CaseEventType =
  | 'objection_238'
  | 'accept_assessment'
  | 'deadline_expired_no_action'
  | 'art238_expert_order'
  | 'art238_result'
  | 'amended_assessment_issued'
  | 'board_invite'
  | 'board_expert_order'
  | 'board_verdict'
  | 'board_primary_post_verdict'
  | 'final_sheet_issued'
  | 'supreme_complaint'
  | 'supreme_verdict'
  | 'divan_complaint'
  | 'divan_verdict'
  | 'divan_recomplaint'
  | 'divan_direct_decision'
  | 'divan_official_expert'
  | 'divan_final_verdict'
  | 'art251_objection'
  | 'art251_verdict'
  | 'case_closed'
  | 'executive_order_issued'
  | 'installment_agreement'
  | 'lift_seizure'
  | 'penalty_forgiveness_191'
  | 'objection_216_executive'
  | 'executive_verdict_216';

export type CaseClosingReason =
  | 'قطعی شد'
  | 'نقض نشد'
  | 'رد شد'
  | 'رأی نهایی صادر شد'
  | 'سایر';

export type CaseObjectorParty = 'مودی' | 'اداره';

export type DivanResidencyType = 'inside' | 'outside';

export type BoardInviteRescheduleKind = 'session_not_held' | 'taxpayer_request';

export interface TaxCaseNumbersSnapshot {
  taxableIncomeRials?: number;
  article105IncentiveRials?: number;
  assessedTaxRials?: number;
  taxPenaltiesRials?: number;
  taxExemptionRials?: number;
  paidTaxRials?: number;
  goodComplianceRewardRials?: number;
  taxDebtRials: number;
}

export interface TaxCaseEvent {
  id: string;
  type: CaseEventType;
  eventDate: string; // YYYY/MM/DD Jalali
  notificationDate?: string; // YYYY/MM/DD Jalali
  description?: string;
  objectionText?: string;
  attachment?: AttachmentMeta;
  attachments?: AttachmentMeta[];
  figures?: TaxCaseNumbersSnapshot;
  // Type-specific fields
  expertName?: string;
  expertOrderDate?: string;
  expertExecutionDate?: string;
  expertResult?: string;
  art238Outcome?:
    | 'agreement'
    | 'agreement_referral'
    | 'compliance'
    | 'disagreement';
  boardLevel?: CaseBoardLevel;
  reinviteReasonKind?: BoardInviteRescheduleKind;
  taxAdministrationApproved?: boolean;
  hearingDate?: string;
  hearingTime?: string;
  hearingLocation?: string;
  verdictOutcome?: 'confirm_as_is' | 'adjust';
  primaryPostVerdictChoice?: 'no_objection' | 'objection';
  objector?: CaseObjectorParty;
  documentNumber?: string;
  issueDate?: string;
  // برگ تشخیص جدید صادرشده پس از تعدیل ارقام (جزئی از مراحل اعتراض همین پرونده)
  newAssessmentNumber?: string;
  newAssessmentIssueDate?: string;
  newAssessmentNotificationDate?: string;
  newAssessmentDueDate?: string;
  finalAmountRials?: number;
  finalSheetPenaltiesRials?: number;
  finalSheetPenaltyWaiverRials?: number;
  finalSheetPenaltyBreakdown?: PerformancePenaltyBreakdown;
  finalSheetWithholdingBreakdown?: WithholdingFinalSheetBreakdown;
  finalSheetSalaryBreakdown?: SalaryFinalSheetBreakdown;
  finalSheetArticle169Breakdown?: Article169FinalSheetBreakdown;
  finalSheetPerformanceBreakdown?: PerformanceFinalSheetBreakdown;
  residency?: DivanResidencyType;
  supremeOutcome?: 'remand' | 'affirm';
  divanOutcome?: 'remand' | 'reject';
  directVerdictRequested?: boolean;
  directVerdictAccepted?: boolean;
  closingReason?: CaseClosingReason;
  closingReasonNote?: string;
  // پس از صدور برگ قطعی: عملیات اجرایی و تقسیط (مواد ۲۱۰ و ۱۶۷)
  executionOrderNumber?: string;
  executionOrderDate?: string;
  executionAmountRials?: number;
  installmentAmountRials?: number;
  installmentCount?: number;
  installmentStartDate?: string;
  // بخشودگی جرائم پس از قطعیت (ماده ۱۹۱)
  forgivenPenaltyRials?: number;
  // اعتراض به عملیات اجرایی (ماده ۲۱۶)
  executiveObjectionOutcome?: 'confirm' | 'cancel_adjust';
  // Soft-void metadata (برگشت آخرین اقدام بدون حذف فیزیکی)
  outOfDeadline?: boolean;
  outOfDeadlineNote?: string;
  voided?: boolean;
  voidedAt?: string;
  voidReason?: string;
  createdAt: string;
}

export type PaymentMethod =
  | 'نقدی / فیش بانکی'
  | 'چک'
  | 'قسط'
  | 'تهاتر / سایر';

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'نقدی / فیش بانکی',
  'چک',
  'قسط',
  'تهاتر / سایر',
] as const;

export type PaymentStatus = 'paid' | 'pending';

export type PaymentPurpose =
  | 'principal'
  | 'penalty_delay'
  | 'penalty_fixed'
  | 'penalty_general'
  | 'combined'
  | 'third_party_taxpayer';

export const PAYMENT_PURPOSE_OPTIONS: readonly {
  value: PaymentPurpose;
  label: string;
}[] = [
  {value: 'combined', label: 'ترکیبی / کل بدهی'},
  {value: 'principal', label: 'اصل مالیات'},
  {value: 'penalty_delay', label: 'جریمه دیرکرد ماهانه'},
  {value: 'penalty_fixed', label: 'جریمه ثابت / تخلف'},
  {value: 'penalty_general', label: 'جرایم (کلی)'},
  {
    value: 'third_party_taxpayer',
    label: 'پرداخت توسط مؤدی اصلی (ماده ۱۹۹)',
  },
] as const;

export type PaymentPayerParty = 'withholder' | 'main_taxpayer';

export type Article199ViolationKind = 'non_deduction' | 'non_remittance';

export interface CasePaymentRecord {
  id: string;
  amountRials: number;
  paymentDate: string; // YYYY/MM/DD Jalali (تاریخ پرداخت یا سررسید قسط)
  status: PaymentStatus; // paid = تسویه‌شده، pending = قسط/چک در انتظار پرداخت
  method: PaymentMethod;
  purpose?: PaymentPurpose; // بابت پرداخت (تفکیک اصل، جریمه و مؤدی اصلی)
  payerParty?: PaymentPayerParty; // پرداخت‌کننده (مؤدی/کسرکننده یا مؤدی اصلی)
  receiptNumber?: string;
  installmentIndex?: number;
  installmentTotal?: number;
  notes?: string;
  attachment?: AttachmentMeta;
  createdAt: string;
}

export type SpecialistReferralType =
  | 'لایحه نویسی'
  | 'حضور در هیات'
  | 'واگذاری کل پرونده';

export const SPECIALIST_REFERRAL_TYPES: readonly SpecialistReferralType[] = [
  'لایحه نویسی',
  'حضور در هیات',
  'واگذاری کل پرونده',
] as const;

export type SpecialistReferralDeleteReason =
  | 'فعلا منصرف شدم'
  | 'عجله داشتم متخصص ارتباط برقرار ننمود'
  | 'خودم پرونده رو حلش کردم';

export const SPECIALIST_REFERRAL_DELETE_REASONS: readonly SpecialistReferralDeleteReason[] = [
  'فعلا منصرف شدم',
  'عجله داشتم متخصص ارتباط برقرار ننمود',
  'خودم پرونده رو حلش کردم',
] as const;

export interface SpecialistReferralDeletionRecord {
  referralId: string;
  requestType: SpecialistReferralType;
  reason: SpecialistReferralDeleteReason;
  deletedAt: string;
}

export interface SpecialistReferralRecord {
  id: string;
  requestType: SpecialistReferralType;
  stageLabel: string;
  contactName: string;
  contactPhone: string;
  notes?: string;
  createdAt: string;
}

export type DeclarationFilingStatus = 'timely' | 'late' | 'not_filed';

export const DECLARATION_FILING_STATUS_OPTIONS: readonly {
  value: DeclarationFilingStatus;
  label: string;
  shortLabel: string;
  hint: string;
}[] = [
  {
    value: 'timely',
    label: 'اظهارنامه به‌موقع تسلیم شده',
    shortLabel: 'به‌موقع',
    hint: 'جریمه مابه‌التفاوت برگ تشخیص از تاریخ ابلاغ برگ تشخیص و جریمه مالیات ابرازی پرداخت‌نشده از تاریخ انقضای مهلت تسلیم اظهارنامه محاسبه می‌شود.',
  },
  {
    value: 'late',
    label: 'اظهارنامه خارج از موعد تسلیم شده',
    shortLabel: 'خارج از موعد',
    hint: 'مبدأ محاسبه جریمه ۲.۵٪ ماهانه، تاریخ انقضای مهلت تسلیم اظهارنامه همان سال است (نه تاریخ ابلاغ برگ تشخیص).',
  },
  {
    value: 'not_filed',
    label: 'اظهارنامه تسلیم نشده است',
    shortLabel: 'عدم تسلیم',
    hint: 'مبدأ محاسبه جریمه ۲.۵٪ ماهانه، تاریخ انقضای مهلت تسلیم اظهارنامه همان سال است (نه تاریخ ابلاغ برگ تشخیص).',
  },
] as const;

export type Article190CalculationMode =
  | 'exact_days'
  | 'full_months'
  | 'ceil_months';

export type Article192TaxpayerGroup = 'corporate_business' | 'other';
export type Article192BaseMode = 'income' | 'tax';

export type Article193BooksPenaltyKind =
  | 'none'
  | 'not_provided_20'
  | 'rejected_10';

export interface WithholdingFinalSheetBreakdown {
  paymentsRials?: number; // پرداختی مشمول مالیات تکلیفی
  taxRials?: number; // مالیات تکلیفی
  article104PenaltyRials?: number; // جمع جرایم موضوع ماده ۱۰۴
  article53PenaltyRials?: number; // جمع جرایم موضوع ماده ۵۳
  article107PenaltyRials?: number; // جمع جرایم موضوع ماده ۱۰۷
  otherPenaltiesRials?: number; // جمع جرایم سایر مواد قانونی و احکام بودجه
  article199PenaltyRials?: number; // جریمه موضوع ماده ۱۹۹ - تأخیر در پرداخت
  courtCostRials?: number; // هزینه دادرسی
  penaltyWaiverRials?: number; // کسر می‌شود بخشودگی جرایم
  paidPrincipalRials?: number; // پرداختی بابت اصل مالیات
  paidPenaltyRials?: number; // پرداختی بابت جریمه
}

export interface Article169FinalSheetBreakdown {
  noInvoiceIssuedRials?: number; // ردیف ۱: عدم صدور صورتحساب فروش
  noEconomicCodeOnSaleInvoicesRials?: number; // ردیف ۲
  noEconomicCodeOnPurchaseInvoicesRials?: number; // ردیف ۳
  noEconomicCodeOnContractsRials?: number; // ردیف ۴
  usingOthersEconomicCodeRials?: number; // ردیف ۵
  othersUsingOwnEconomicCodeRials?: number; // ردیف ۶
  noTransactionListSubmittedRials?: number; // ردیف ۷
  courtCostRials?: number; // اضافه می‌شود هزینه دادرسی
  discountRials?: number; // کسر می‌شود بخشودگی جرایم
  paidPrincipalRials?: number; // پرداختی بابت اصل مالیات
  paidPenaltyRials?: number; // پرداختی بابت جریمه
}

export interface SalaryFinalSheetBreakdown {
  taxBaseRials?: number; // مأخذ محاسبه مالیات
  assessedTaxRials?: number; // مالیات متعلق
  article197PenaltyRials?: number; // جریمه موضوع ماده ۱۹۷
  article199PenaltyRials?: number; // جریمه موضوع ماده ۱۹۹
  article199DelayPenaltyRials?: number; // جریمه موضوع ماده ۱۹۹ - تأخیر در پرداخت
  courtCostRials?: number; // هزینه دادرسی
  penaltyWaiverRials?: number; // کسر می‌شود بخشودگی جرایم
  paidPrincipalRials?: number; // پرداختی بابت اصل مالیات
  paidPenaltyRials?: number; // پرداختی بابت جریمه
  paidTaxRials?: number; // کسر می‌شود مالیات پرداخت شده
}

export interface PerformanceFinalRewardRow {
  id: string;
  title: string;
  amountRials: number;
}

export interface PerformanceFinalSheetBreakdown {
  // Existing fields (kept for full backwards compatibility)
  regionalTaxRials?: number; // مالیات منطقه
  exemptionsRials?: number; // معافیت و بخشودگی (-)
  regionalRateDiscountRials?: number; // تخفیف در نرخ مالیات منطقه
  returnPaymentsRials?: number; // پرداختی اظهارنامه (-)
  article190PenaltyRials?: number; // جدول جرائم ردیف ۱: ماده ۱۹۰
  concealedIncomePenaltyRials?: number; // جدول جرائم ردیف ۲: درآمدهای کتمان شده
  goodComplianceRewardRials?: number; // مجموع جوایز خوش‌حسابی

  // جدول ۱: محاسبه مأخذ / درآمد مشمول مالیات
  specialProfitLossRials?: number; // سود (زیان) ویژه
  priorYearsAdjustmentsRials?: number; // تعدیلات سنواتی (±)
  periodProfitAdjustmentRials?: number; // اضافه/کسر سود دوره
  exemptOrFixedIncomeRials?: number; // درآمد معاف/مقطوع (-)
  paidDonationsRials?: number; // کمک‌های پرداختی (-)
  excessPaidDonationsRials?: number; // مازاد کمک‌های پرداختی (+)
  currentYearLossRials?: number; // زیان سال جاری
  article101ExemptionRials?: number; // معافیت ماده ۱۰۱ (-)
  priorLossAmortizationRials?: number; // استهلاک زیان قبل (-)
  article165LossRials?: number; // خسارت ماده ۱۶۵ (-)
  chamberOfCommerceShareRials?: number; // سهم اتاق/اصناف م۱۸۶ (-)

  // جدول ۲: محاسبه مالیات متعلقه
  assessedTaxRials?: number; // مالیات متعلقه
  penaltiesUntilIssueRials?: number; // جرایم تا صدور برگ (+)
  penaltyWaiverRials?: number; // بخشودگی جرایم (-)

  // جدول ۳: محاسبه جوایز خوش‌حسابی (ردیف‌های پویا)
  rewardRows?: PerformanceFinalRewardRow[];
}

export interface PerformancePenaltyBreakdown {
  article190Rials?: number; // ماده ۱۹۰: جریمه تأخیر پرداخت (۲.۵٪ ماهانه)
  article192Rials?: number; // ماده ۱۹۲: عدم تسلیم اظهارنامه، کتمان درآمد یا هزینه غیرواقعی (۳۰٪/۱۰٪ غیرقابل بخشودگی)
  article193BalanceSheetRials?: number; // ماده ۱۹۳: عدم تسلیم ترازنامه و سود و زیان (۲۰٪ مقطوع)
  article193BooksKind?: Article193BooksPenaltyKind; // عدم ارائه دفاتر (۲۰٪) یا رد دفاتر (۱۰٪)
  article193BooksRials?: number; // ماده ۱۹۳: جریمه دفاتر قانونی
  article272AuditRials?: number; // ماده ۲۷۲: عدم ارائه گزارش حسابرسی در مهلت مقرر (۲۰٪ مقطوع)
}

export interface WithholdingCategoryAmounts {
  paymentsRials?: number; // پرداخت‌های مشمول
  taxRials?: number; // مالیات تکلیفی
  penaltiesRials?: number; // جمع جرائم متعلقه
}

export interface WithholdingTaxBreakdown {
  article53Note9?: WithholdingCategoryAmounts; // تبصره ۹ ماده ۵۳
  article104?: WithholdingCategoryAmounts; // ماده ۱۰۴
  article107?: WithholdingCategoryAmounts; // ماده ۱۰۷
  other?: WithholdingCategoryAmounts; // سایر مواد قانونی و احکام بودجه
}

export interface Article169ViolationAmounts {
  invoicesCount?: number; // تعداد صورتحساب
  amountRials?: number; // مبلغ مورد معامله / صورتحساب مشمول جریمه
}

export interface Article169Breakdown {
  noInvoiceIssued?: Article169ViolationAmounts; // عدم صدور صورتحساب فروش
  noEconomicCodeOnSaleInvoices?: Article169ViolationAmounts; // عدم درج شماره اقتصادی روی صورتحساب فروش
  noEconomicCodeOnPurchaseInvoices?: Article169ViolationAmounts; // عدم درج شماره اقتصادی روی صورتحساب خرید
  noEconomicCodeOnContracts?: Article169ViolationAmounts; // عدم درج شماره اقتصادی روی قراردادها و اوراق
  usingOthersEconomicCode?: Article169ViolationAmounts; // استفاده از شماره اقتصادی دیگران
  othersUsingOwnEconomicCode?: Article169ViolationAmounts; // استفاده دیگران از شماره اقتصادی مودی
  noTransactionListSubmitted?: Article169ViolationAmounts; // عدم ارائه فهرست معاملات در موعد مقرر
}

export interface VatBreakdown {
  penalty2636Rials?: number; // جریمه موضوع مواد ۲۶ و ۳۶
  penalty37Rials?: number; // جرائم موضوع ماده ۳۷
}

export interface TerminalPenaltyRowAmounts {
  systemBaseRials?: number; // مأخذ مشمول جریمه - سیستمی
  manualBaseRials?: number; // مأخذ مشمول جریمه - دستی
  penaltyRials?: number; // جریمه
  discountRials?: number; // میزان بخشودگی
}

export interface TerminalPenaltyBreakdown {
  a?: TerminalPenaltyRowAmounts; // بند الف ماده ۲۲
  b?: TerminalPenaltyRowAmounts; // بند ب ماده ۲۲
  p?: TerminalPenaltyRowAmounts; // بند پ ماده ۲۲
  t?: TerminalPenaltyRowAmounts; // بند ت ماده ۲۲
  s?: TerminalPenaltyRowAmounts; // بند ث ماده ۲۲
}

export interface TaxCase {
  id: string;
  businessId: string;
  engine?: TaxCaseEngine;
  fiscalYear: number; // 1380..1500
  taxType: TaxType;
  season?: TaxSeason; // برای مالیات بر ارزش افزوده و قانون پایانه‌های فروشگاهی
  documentType: TaxDocumentType;
  isSupplementary?: boolean; // برگ تشخیص یا مطالبه متمم
  supplementaryOfCaseId?: string; // شناسه پرونده اصلی مرتبط با برگ متمم
  documentNumber: string;
  issueDate: string; // تاریخ صدور (YYYY/MM/DD Jalali)
  notificationDate: string; // تاریخ ابلاغ (YYYY/MM/DD Jalali)
  notificationType?: NotificationType; // نوع ابلاغ: واقعی یا قانونی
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
  workflowStage?: WorkflowStageId;
  parallelOrigin?: 'supreme_council' | 'divan';
  article238ObjectionDate?: string; // تاریخ اعتراض به ماده ۲۳۸ ق.م.م
  boardObjectionDate?: string; // تاریخ ثبت اعتراض به هیأت
  boardInviteNumber?: string; // شماره ابلاغ دعوت به هیات
  boardInviteNotificationDate?: string; // تاریخ ابلاغ دعوت‌نامه هیات
  boardHearingDate?: string; // تاریخ رسیدگی هیات
  boardHearingTime?: string; // ساعت رسیدگی هیات
  boardHearingLocation?: string; // مکان رسیدگی هیات
  expertOrderNumber?: string; // شماره ابلاغ قرار کارشناسی
  expertOrderDate?: string; // تاریخ ابلاغ قرار کارشناسی
  expertName?: string; // نام کارشناس
  boardVerdictNumber?: string; // شماره رای هیات
  boardVerdictDate?: string; // تاریخ ابلاغ رای هیات
  parentCaseId?: string;
  previousAssessment?: TaxAssessmentSnapshot;
  notes: string;
  attachment?: AttachmentMeta;
  auditReportAttachments?: AttachmentMeta[]; // پیوست‌های چندتایی گزارش رسیدگی
  auditReportText?: string; // متن گزارش رسیدگی
  stageAttachments?: AttachmentMeta[];
  workflowEvents?: WorkflowEvent[];
  events?: TaxCaseEvent[];
  payments?: CasePaymentRecord[];
  specialistReferrals?: SpecialistReferralRecord[];
  specialistReferralDeletionLog?: SpecialistReferralDeletionRecord[];
  // اطلاعات اظهارنامه عملکرد برای محاسبه جریمه تأخیر ماده ۱۹۰ ق.م.م
  declarationFilingStatus?: DeclarationFilingStatus;
  declarationDeadlineDate?: string; // تاریخ انقضای مهلت تسلیم اظهارنامه (YYYY/MM/DD Jalali)
  declaredTaxRials?: number; // مبلغ مالیات ابرازی (برای حالت تسلیم به‌موقع)
  // اطلاعات جریمه کتمان درآمد و هزینه‌های غیرواقعی (ماده ۱۹۲ ق.م.م)
  article192HasConcealment?: boolean;
  article192TaxpayerGroup?: Article192TaxpayerGroup;
  article192BaseMode?: Article192BaseMode;
  article192ConcealedIncomeRials?: number;
  article192TaxRatePercent?: number;
  article192DirectTaxRials?: number;
  // تفکیک جرائم مالیات بر عملکرد در برگ تشخیص (مواد ۱۹۰، ۱۹۲، ۱۹۳، ۲۷۲)
  penaltyBreakdown?: PerformancePenaltyBreakdown;
  finalSheetPerformanceBreakdown?: PerformanceFinalSheetBreakdown;
  // جرائم مالیات بر حقوق (مواد ۱۹۷ و ۱۹۹ ق.م.م)
  article197PenaltyRials?: number;
  article199PenaltyRials?: number;
  // تفکیک مالیات‌های تکلیفی (تبصره ۹ ماده ۵۳، مواد ۱۰۴، ۱۰۷ و سایر)
  withholdingBreakdown?: WithholdingTaxBreakdown;
  // ریز جرائم ماده ۱۶۹ مکرر ق.م.م
  article169Breakdown?: Article169Breakdown;
  // ریز جرائم ارزش افزوده (مواد ۲۶، ۳۶ و ۳۷)
  vatBreakdown?: VatBreakdown;
  // جدول محاسبه جرائم پایانه فروشگاهی (بندهای ماده ۲۲)
  terminalBreakdown?: TerminalPenaltyBreakdown;
  // فیلدهای اختیاری ویژه ماژول «وضعیت مالی پرونده مالیاتی»
  statutoryDueDate?: string; // سررسید قانونی پرداخت (YYYY/MM/DD Jalali)
  returnDeadlineDate?: string; // انقضای مهلت تسلیم اظهارنامه (ویژه ارزش افزوده م۳۷)
  assessmentObjectionReceiptDate?: string; // تاریخ وصول اعتراض به برگ تشخیص (تبصره ۲ ماده ۱۹۰)
  finalizationDate?: string; // تاریخ قطعیت مالیات (تبصره ۲ ماده ۱۹۰)
  art199ViolationKind?: Article199ViolationKind; // تفکیک عدم کسر در برابر عدم ایصال (ماده ۱۹۹)
  primaryTaxpayerPaidDate?: string; // تاریخ پرداخت توسط مؤدی اصلی (ماده ۱۹۹)
  primaryTaxpayerPaidAmountRials?: number; // مبلغ پرداخت‌شده توسط مؤدی اصلی (ماده ۱۹۹)
  financialStatusNotes?: string; // یادداشت تخصصی محاسبه وضعیت مالی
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
