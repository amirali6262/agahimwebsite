import {
  CaseBoardLevel,
  CaseBoardSubstate,
  CaseClosingReason,
  CaseEventType,
  CaseStageStateId,
} from '../types/tax';

export interface StageDeadlineConfig {
  assessmentObjectionDays: number;
  art238ReviewInfoDays: number;
  boardPrimaryVerdictObjectionDays: number;
  boardInviteMinGapDays: number;
  periodicReminderDays: number; // یادآر پیگیری دوره‌ای (پیش‌فرض ۳۰ روز)
  supremeCouncil: {
    deadlineMonths: number;
    reminderMonths: number;
  };
  divanInsideMonths: number;
  divanOutsideMonths: number;
  boardRemandInfoMonths: number;
}

export const DEADLINE_CONFIG: StageDeadlineConfig = {
  assessmentObjectionDays: 30, // ۳۰ روز از ابلاغ برگ
  art238ReviewInfoDays: 45, // حداکثر ۴۵ روز از ثبت اعتراض (فقط اطلاع‌رسانی)
  boardPrimaryVerdictObjectionDays: 20, // ۲۰ روز از ابلاغ رأی بدوی
  boardInviteMinGapDays: 10, // دست‌کم ۱۰ روز فاصلهٔ ابلاغ دعوت تا تاریخ جلسه
  periodicReminderDays: 30, // یادآر پیگیری دوره‌ای (پیش‌فرض ۳۰ روز از تاریخ ابلاغ/رویداد)
  supremeCouncil: {
    deadlineMonths: 1, // ۱ ماه شمسی مطابق قانون و نقشه گردش کار
    reminderMonths: 1, // ۱ ماه شمسی برای یادآورها و هشدارها
  },
  divanInsideMonths: 3, // ۳ ماه شمسی برای مقیم داخل کشور
  divanOutsideMonths: 6, // ۶ ماه شمسی برای مقیم خارج از کشور
  boardRemandInfoMonths: 2, // ۲ ماه شمسی رسیدگی مجدد هیأت پس از نقض دیوان (فقط اطلاع‌رسانی)
};

export interface PostFinalSheetFlags {
  allowAllExtraordinaryPathsDirectly: boolean;
  allowSupremeCouncil: boolean;
  allowDivan: boolean;
  allowArt251Bis: boolean;
  allowDirectClosing: boolean;
  requireSupremeBeforeDivan: boolean;
  requireDivanBeforeSupreme: boolean;
}

/**
 * مسیرهای پس از برگ قطعی به‌صورت «مجاز از همین‌جا» و بدون پیش‌شرط اجباری پیکربندی شده‌اند.
 */
export const POST_FINAL_SHEET_CONFIG: PostFinalSheetFlags = {
  allowAllExtraordinaryPathsDirectly: true,
  allowSupremeCouncil: true,
  allowDivan: true,
  allowArt251Bis: true,
  allowDirectClosing: true,
  requireSupremeBeforeDivan: false,
  requireDivanBeforeSupreme: false,
};

export const STAGE_LEGAL_NOTES = {
  art239LegalNotification:
    'مطابق تبصرهٔ ماده ۲۳۹، در ابلاغ قانونی مودی معترض محسوب شده و پرونده به هیأت بدوی ارجاع می‌شود. با کارشناس مالیاتی بررسی کنید.',
  supremeDeadlineAccountantCheck: 'مهلت شورا باید توسط حسابدار تأیید شود',
  art238ReviewInfo:
    'حداکثر مهلت رسیدگی اداره در ماده ۲۳۸، ۴۵ روز از ثبت اعتراض است (اطلاع‌رسانی، مهلت اقدام مودی نیست).',
  divanRemandReviewInfo:
    'مهلت رسیدگی مجدد هیأت هم‌عرض پس از نقض دیوان ۲ ماه است (اطلاع‌رسانی).',
  boardInviteMinGapWarning:
    'فاصلهٔ تاریخ ابلاغ دعوت‌نامه تا تاریخ جلسهٔ هیأت کمتر از ۱۰ روز است (ثبت بلامانع است).',
  outOfDeadlineWarning: 'خارج از مهلت قانونی',
  art251SuspendedForDivanInfo:
    'پرونده هم‌زمان در دیوان عدالت اداری و هیأت ماده ۲۵۱ مکرر ثبت شده است؛ مطابق رویه اجرایی ماده ۲۵۱ مکرر، رسیدگی در هیأت ۲۵۱ مکرر تا تعیین تکلیف نهایی دیوان عدالت متوقف می‌ماند.',
  executiveOrderActiveInfo:
    'پرونده در مرحلهٔ عملیات اجرایی (ماده ۲۱۰ ق.م.م) قرار دارد؛ مطابق ماده ۲۱۶ ق.م.م شکایت از عملیات اجرایی بدون محدودیت مهلت ۳۰ روزه در صلاحیت هیأت حل اختلاف مالیاتی است.',
  objection216PendingInfo:
    'اعتراض به عملیات اجرایی (ماده ۲۱۶ ق.م.م) ثبت شده است و رسیدگی در هیأت حل اختلاف مالیاتی خارج از نوبت انجام می‌شود.',
} as const;

export const BOARD_LEVEL_LABELS: Record<CaseBoardLevel, string> = {
  primary: 'هیأت حل اختلاف مالیاتی بدوی',
  appeal: 'هیأت حل اختلاف مالیاتی تجدیدنظر',
  parallel: 'هیأت همعرض حل اختلاف مالیاتی',
};

export const BOARD_SUBSTATE_LABELS: Record<CaseBoardSubstate, string> = {
  waiting_invite: 'منتظر دعوت',
  invited: 'دعوت‌شده',
  verdict_issued: 'رأی صادر شد',
};

export const CASE_CLOSING_REASONS: readonly CaseClosingReason[] = [
  'قطعی شد',
  'نقض نشد',
  'رد شد',
  'رأی نهایی صادر شد',
  'سایر',
] as const;

export interface StageDefinition {
  id: CaseStageStateId;
  label: string;
  shortLabel: string;
  stepIndex: number; // 0..4 for horizontal stepper
  isDispute: boolean;
  isFinalized: boolean;
  isClosed: boolean;
  boardLevel?: CaseBoardLevel;
  boardSubstate?: CaseBoardSubstate;
}

export const HORIZONTAL_STAGE_STEPS = [
  'برگ ابلاغ‌شده',
  'ماده ۲۳۸',
  'هیأت بدوی',
  'تجدیدنظر / هم‌عرض',
  'قطعی / مراجع عالی / مختومه',
] as const;

export const STAGE_DEFINITIONS: Record<CaseStageStateId, StageDefinition> = {
  assessment_notified: {
    id: 'assessment_notified',
    label: 'برگ ابلاغ‌شده',
    shortLabel: 'ابلاغ‌شده',
    stepIndex: 0,
    isDispute: false,
    isFinalized: false,
    isClosed: false,
  },
  art238_pending: {
    id: 'art238_pending',
    label: 'ماده ۲۳۸ (در حال رسیدگی)',
    shortLabel: 'ماده ۲۳۸',
    stepIndex: 1,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
  },
  awaiting_final_sheet: {
    id: 'awaiting_final_sheet',
    label: 'منتظر برگ قطعی',
    shortLabel: 'منتظر قطعی',
    stepIndex: 4,
    isDispute: false,
    isFinalized: false,
    isClosed: false,
  },
  awaiting_amended_assessment: {
    id: 'awaiting_amended_assessment',
    label: 'در انتظار صدور برگ تشخیص یا مطالبه اصلاحی',
    shortLabel: 'در انتظار برگ اصلاحی',
    stepIndex: 3,
    isDispute: false,
    isFinalized: false,
    isClosed: false,
  },
  board_primary_waiting_invite: {
    id: 'board_primary_waiting_invite',
    label: 'هیأت بدوی · منتظر دعوت',
    shortLabel: 'بدوی · منتظر دعوت',
    stepIndex: 2,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'primary',
    boardSubstate: 'waiting_invite',
  },
  board_primary_invited: {
    id: 'board_primary_invited',
    label: 'هیأت بدوی · دعوت‌شده',
    shortLabel: 'بدوی · دعوت‌شده',
    stepIndex: 2,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'primary',
    boardSubstate: 'invited',
  },
  board_primary_verdict_issued: {
    id: 'board_primary_verdict_issued',
    label: 'هیأت بدوی · رأی صادر شد',
    shortLabel: 'بدوی · رأی صادر شد',
    stepIndex: 2,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'primary',
    boardSubstate: 'verdict_issued',
  },
  board_appeal_waiting_invite: {
    id: 'board_appeal_waiting_invite',
    label: 'هیأت تجدیدنظر · منتظر دعوت',
    shortLabel: 'تجدیدنظر · منتظر دعوت',
    stepIndex: 3,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'appeal',
    boardSubstate: 'waiting_invite',
  },
  board_appeal_invited: {
    id: 'board_appeal_invited',
    label: 'هیأت تجدیدنظر · دعوت‌شده',
    shortLabel: 'تجدیدنظر · دعوت‌شده',
    stepIndex: 3,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'appeal',
    boardSubstate: 'invited',
  },
  board_appeal_verdict_issued: {
    id: 'board_appeal_verdict_issued',
    label: 'هیأت تجدیدنظر · رأی صادر شد',
    shortLabel: 'تجدیدنظر · رأی صادر شد',
    stepIndex: 3,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'appeal',
    boardSubstate: 'verdict_issued',
  },
  board_parallel_waiting_invite: {
    id: 'board_parallel_waiting_invite',
    label: 'هیأت همعرض حل اختلاف مالیاتی · منتظر دعوت',
    shortLabel: 'هیأت همعرض · منتظر دعوت',
    stepIndex: 3,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'parallel',
    boardSubstate: 'waiting_invite',
  },
  board_parallel_invited: {
    id: 'board_parallel_invited',
    label: 'هیأت همعرض حل اختلاف مالیاتی · دعوت‌شده',
    shortLabel: 'هیأت همعرض · دعوت‌شده',
    stepIndex: 3,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'parallel',
    boardSubstate: 'invited',
  },
  board_parallel_verdict_issued: {
    id: 'board_parallel_verdict_issued',
    label: 'هیأت همعرض حل اختلاف مالیاتی · رأی صادر شد',
    shortLabel: 'هیأت همعرض · رأی صادر شد',
    stepIndex: 3,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
    boardLevel: 'parallel',
    boardSubstate: 'verdict_issued',
  },
  board_parallel_divan_confirmed: {
    id: 'board_parallel_divan_confirmed',
    label: 'رأی هیأت هم‌عرض دیوان (تأیید عین برگ)',
    shortLabel: 'هم‌عرض دیوان · تأیید عین',
    stepIndex: 4,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
  },
  final_sheet_issued: {
    id: 'final_sheet_issued',
    label: 'برگ قطعی صادرشده',
    shortLabel: 'برگ قطعی',
    stepIndex: 4,
    isDispute: false,
    isFinalized: true,
    isClosed: false,
  },
  supreme_council_pending: {
    id: 'supreme_council_pending',
    label: 'شورای عالی مالیاتی (در حال رسیدگی)',
    shortLabel: 'شورای عالی',
    stepIndex: 4,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
  },
  divan_pending: {
    id: 'divan_pending',
    label: 'دیوان عدالت اداری (در حال رسیدگی)',
    shortLabel: 'دیوان عدالت',
    stepIndex: 4,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
  },
  divan_recomplaint_pending: {
    id: 'divan_recomplaint_pending',
    label: 'دیوان عدالت · اعتراض هم‌عرض / رأی مستقیم (م ۶۳)',
    shortLabel: 'دیوان · م ۶۳',
    stepIndex: 4,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
  },
  divan_official_expert_pending: {
    id: 'divan_official_expert_pending',
    label: 'دیوان عدالت · ارجاع به کارشناس رسمی',
    shortLabel: 'دیوان · کارشناس رسمی',
    stepIndex: 4,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
  },
  art251_pending: {
    id: 'art251_pending',
    label: 'ماده ۲۵۱ مکرر (در حال رسیدگی)',
    shortLabel: 'ماده ۲۵۱ مکرر',
    stepIndex: 4,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
  },
  executive_order_active: {
    id: 'executive_order_active',
    label: 'برگ اجرایی صادره (در حال اجرا)',
    shortLabel: 'برگ اجرایی',
    stepIndex: 4,
    isDispute: false,
    isFinalized: true,
    isClosed: false,
  },
  executive_216_pending: {
    id: 'executive_216_pending',
    label: 'اعتراض ماده ۲۱۶ (در حال رسیدگی)',
    shortLabel: 'ماده ۲۱۶',
    stepIndex: 4,
    isDispute: true,
    isFinalized: false,
    isClosed: false,
  },
  closed: {
    id: 'closed',
    label: 'مختومه',
    shortLabel: 'مختومه',
    stepIndex: 4,
    isDispute: false,
    isFinalized: true,
    isClosed: true,
  },
};

export interface StageActionConfig {
  eventType: CaseEventType;
  title: string;
  subtitle: string;
  badgeText?: string;
}

export const EVENT_ACTION_CATALOG: Record<CaseEventType, StageActionConfig> = {
  objection_238: {
    eventType: 'objection_238',
    title: 'ثبت اعتراض (ماده ۲۳۸)',
    subtitle: 'ورود به فرایند توافق یا قرار کارشناسی نزد ممیز کل',
  },
  accept_assessment: {
    eventType: 'accept_assessment',
    title: 'پذیرش (تمکین)',
    subtitle: 'پذیرش برگ ابلاغ‌شده و انتقال به وضعیت منتظر برگ قطعی',
  },
  deadline_expired_no_action: {
    eventType: 'deadline_expired_no_action',
    title: 'پایان مهلت بدون اقدام',
    subtitle:
      'ثبت پایان مهلت قانونی بر اساس ابلاغ واقعی (قطعی) یا قانونی (هیأت بدوی)',
  },
  art238_expert_order: {
    eventType: 'art238_expert_order',
    title: 'افزودن قرار کارشناسی ماده ۲۳۸',
    subtitle: 'اختیاری و تکرارشونده: تاریخ قرار، کارشناس، تاریخ اجرا و نتیجه',
  },
  art238_result: {
    eventType: 'art238_result',
    title: 'ثبت نتیجه ماده ۲۳۸',
    subtitle: 'توافق (ارقام جدید)، تمکین یا عدم توافق و ارجاع به هیأت بدوی',
  },
  amended_assessment_issued: {
    eventType: 'amended_assessment_issued',
    title: 'ثبت برگ تشخیص جدید (اصلاحی)',
    subtitle: 'شماره، تاریخ صدور، تاریخ ابلاغ و ارقام برگ تشخیص جدید',
  },
  board_invite: {
    eventType: 'board_invite',
    title: 'ثبت دعوت به هیأت',
    subtitle: 'ثبت تاریخ، ساعت، مکان جلسه و تاریخ ابلاغ دعوت‌نامه',
  },
  board_expert_order: {
    eventType: 'board_expert_order',
    title: 'صدور رأی اجرای قرار کارشناسی هیأت',
    subtitle: 'اختیاری؛ پس از اجرا، ابلاغ جلسه استماع هیأت ثبت می‌شود',
  },
  board_verdict: {
    eventType: 'board_verdict',
    title: 'ثبت رأی هیأت',
    subtitle: 'تأیید عین برگ یا تعدیل ارقام با ثبت شماره، تاریخ صدور و ابلاغ رأی',
  },
  board_primary_post_verdict: {
    eventType: 'board_primary_post_verdict',
    title: 'ثبت وضعیت پس از رأی بدوی',
    subtitle: 'بدون اعتراض (منتظر قطعی) یا اعتراض (مودی / اداره) به تجدیدنظر',
  },
  final_sheet_issued: {
    eventType: 'final_sheet_issued',
    title: 'ثبت برگ قطعی',
    subtitle: 'شماره، تاریخ صدور، تاریخ ابلاغ و مبلغ قطعی',
  },
  supreme_complaint: {
    eventType: 'supreme_complaint',
    title: 'شکایت به شورای عالی مالیاتی',
    subtitle: 'مجاز از همین‌جا (تاریخ ثبت شکایت و شماره)',
    badgeText: 'مجاز از همین‌جا',
  },
  supreme_verdict: {
    eventType: 'supreme_verdict',
    title: 'ثبت رأی شورای عالی مالیاتی',
    subtitle: 'نقض و ارجاع به هیأت همعرض حل اختلاف مالیاتی یا عدم نقض و مختومه',
  },
  divan_complaint: {
    eventType: 'divan_complaint',
    title: 'اعتراض به رأی قطعی مالیاتی (دیوان عدالت اداری)',
    subtitle: 'شکایت به دیوان علیه برگ قطعی صادره (مهلت ۳ ماه مقیم داخل / ۶ ماه مقیم خارج)',
    badgeText: 'مجاز از همین‌جا',
  },
  divan_verdict: {
    eventType: 'divan_verdict',
    title: 'ثبت رأی دیوان عدالت اداری',
    subtitle: 'رد شکایت (مختومه) یا نقض و ارجاع به هیأت همعرض حل اختلاف مالیاتی',
  },
  divan_recomplaint: {
    eventType: 'divan_recomplaint',
    title: 'اعتراض هم‌عرض / رأی مستقیم (م ۶۳)',
    subtitle: 'اعتراض به رأی هیأت هم‌عرض با درخواست صدور رأی مستقیم طبق ماده ۶۳ دیوان',
    badgeText: 'ماده ۶۳',
  },
  divan_direct_decision: {
    eventType: 'divan_direct_decision',
    title: 'ثبت تصمیم دیوان درباره درخواست رأی مستقیم (م ۶۳)',
    subtitle: 'رد شکایت (مختومه) یا ارجاع به کارشناس رسمی دیوان',
  },
  divan_official_expert: {
    eventType: 'divan_official_expert',
    title: 'ثبت ارجاع / تمدید کارشناس رسمی دیوان',
    subtitle: 'ثبت تاریخ ارجاع یا تمدید و نام کارشناس رسمی دادگستری',
  },
  divan_final_verdict: {
    eventType: 'divan_final_verdict',
    title: 'ثبت رأی نهایی دیوان عدالت اداری',
    subtitle: 'ثبت ارقام جدید و مختومه کردن پرونده',
  },
  art251_objection: {
    eventType: 'art251_objection',
    title: 'اعتراض ماده ۲۵۱ مکرر',
    subtitle: 'مجاز از همین‌جا (ثبت اعتراض فوق‌العاده)',
    badgeText: 'مجاز از همین‌جا',
  },
  art251_verdict: {
    eventType: 'art251_verdict',
    title: 'ثبت رأی نهایی ماده ۲۵۱ مکرر',
    subtitle: 'تأیید عین (مختومه) یا تعدیل (انتظار صدور برگ قطعی اصلاحی)',
  },
  case_closed: {
    eventType: 'case_closed',
    title: 'مختومه کردن پرونده',
    subtitle: 'بستن نهایی پرونده با انتخاب دلیل ختم',
  },
  executive_order_issued: {
    eventType: 'executive_order_issued',
    title: 'صدور برگ اجرایی (ماده ۲۱۰)',
    subtitle: 'ثبت شماره و تاریخ صدور برگ اجرایی',
  },
  installment_agreement: {
    eventType: 'installment_agreement',
    title: 'تنظیم قرارداد تقسیط رسمی (ماده ۱۶۷)',
    subtitle: 'ثبت مبلغ قسط، تعداد قسط‌ها و تاریخ شروع',
  },
  lift_seizure: {
    eventType: 'lift_seizure',
    title: 'رفع اثر / رفع توقیف اجرایی',
    subtitle: 'ثبت تاریخ و شماره رفع توقیف یا رفع اثر اجرایی',
  },
  penalty_forgiveness_191: {
    eventType: 'penalty_forgiveness_191',
    title: 'بخشودگی جرائم (ماده ۱۹۱)',
    subtitle: 'ثبت مبلغ جریمه بخشوده‌شده پس از قطعیت',
  },
  objection_216_executive: {
    eventType: 'objection_216_executive',
    title: 'اعتراض به عملیات اجرایی (ماده ۲۱۶)',
    subtitle: 'ثبت اعتراض به عملیات اجرایی نزد هیأت حل اختلاف مالیاتی',
  },
  executive_verdict_216: {
    eventType: 'executive_verdict_216',
    title: 'ثبت رأی هیأت در اعتراض به عملیات اجرایی (ماده ۲۱۶)',
    subtitle: 'تأیید عملیات اجرایی یا ابطال/تعدیل اجرائیه',
  },
};

export interface StageAllowedContext {
  canReappealToDivanAfterParallel: boolean;
  hasOfficialExpertRecorded: boolean;
  hasSupremeCouncilVisited?: boolean;
  hasAppealBoardVisited?: boolean;
  hasSupremeCouncilAffirmed?: boolean;
  hasParallelBoardAfterSupreme?: boolean;
  hasArt251Visited?: boolean;
  hasDivanVisitedOnCurrentSheet?: boolean;
  hasDivanFinalComplaintVisited?: boolean;
  hasDivanFinalComplaintRejected?: boolean;
  hasDivanRecomplaintVisited?: boolean;
  hasActiveDivan?: boolean;
  hasActiveArt251?: boolean;
  hasFinalSheetAfterArt251Adjust?: boolean;
  canFileArt251AfterClosed?: boolean;
}

export function getAllowedActionsForStage(
  stageId: CaseStageStateId,
  ctx: StageAllowedContext,
  flags: PostFinalSheetFlags = POST_FINAL_SHEET_CONFIG,
  isPostAmendedAssessment: boolean = false,
): StageActionConfig[] {
  switch (stageId) {
    case 'assessment_notified':
      return [
        EVENT_ACTION_CATALOG.objection_238,
        EVENT_ACTION_CATALOG.accept_assessment,
        EVENT_ACTION_CATALOG.deadline_expired_no_action,
      ];

    case 'art238_pending':
      return [
        EVENT_ACTION_CATALOG.art238_expert_order,
        EVENT_ACTION_CATALOG.art238_result,
      ];

    case 'awaiting_final_sheet':
      return [EVENT_ACTION_CATALOG.final_sheet_issued];

    case 'awaiting_amended_assessment':
      return [EVENT_ACTION_CATALOG.amended_assessment_issued];

    case 'board_primary_waiting_invite':
    case 'board_appeal_waiting_invite':
    case 'board_parallel_waiting_invite': {
      const actions: StageActionConfig[] = [EVENT_ACTION_CATALOG.board_invite];
      if (flags.allowArt251Bis && !ctx.hasArt251Visited) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      } else if (ctx.hasActiveArt251 && !ctx.hasActiveDivan) {
        actions.push(EVENT_ACTION_CATALOG.art251_verdict);
      }
      return actions;
    }

    case 'board_primary_invited':
    case 'board_appeal_invited':
      return [
        EVENT_ACTION_CATALOG.board_expert_order,
        EVENT_ACTION_CATALOG.board_verdict,
        EVENT_ACTION_CATALOG.board_invite,
      ];

    case 'board_parallel_invited': {
      const actions: StageActionConfig[] = [
        EVENT_ACTION_CATALOG.board_expert_order,
        EVENT_ACTION_CATALOG.board_verdict,
        EVENT_ACTION_CATALOG.board_invite,
      ];
      if (flags.allowArt251Bis && !ctx.hasArt251Visited) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      } else if (ctx.hasActiveArt251 && !ctx.hasActiveDivan) {
        actions.push(EVENT_ACTION_CATALOG.art251_verdict);
      }
      return actions;
    }

    case 'board_primary_verdict_issued':
      if (isPostAmendedAssessment) {
        return [
          EVENT_ACTION_CATALOG.board_primary_post_verdict,
          EVENT_ACTION_CATALOG.case_closed,
        ];
      }
      return [EVENT_ACTION_CATALOG.board_primary_post_verdict];

    case 'board_parallel_divan_confirmed': {
      const actions: StageActionConfig[] = [];
      if (flags.allowDivan && !ctx.hasDivanRecomplaintVisited) {
        actions.push(EVENT_ACTION_CATALOG.divan_recomplaint);
      }
      if (flags.allowArt251Bis && !ctx.hasArt251Visited) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      } else if (ctx.hasActiveArt251) {
        actions.push(EVENT_ACTION_CATALOG.art251_verdict);
      }
      if (flags.allowDirectClosing) {
        actions.push(EVENT_ACTION_CATALOG.case_closed);
      }
      return actions;
    }

    case 'final_sheet_issued': {
      const actions: StageActionConfig[] = [];
      const blockedByPendingSupreme =
        Boolean(ctx.hasAppealBoardVisited) &&
        !ctx.canReappealToDivanAfterParallel &&
        !ctx.hasSupremeCouncilAffirmed &&
        !ctx.hasParallelBoardAfterSupreme &&
        !ctx.hasFinalSheetAfterArt251Adjust;
      const isAfterSupremeResult =
        !ctx.canReappealToDivanAfterParallel &&
        (Boolean(ctx.hasSupremeCouncilAffirmed) ||
          Boolean(ctx.hasParallelBoardAfterSupreme));

      if (
        flags.allowSupremeCouncil &&
        !ctx.hasSupremeCouncilVisited &&
        !ctx.hasFinalSheetAfterArt251Adjust &&
        !ctx.canReappealToDivanAfterParallel
      ) {
        actions.push(EVENT_ACTION_CATALOG.supreme_complaint);
      }
      if (flags.allowDivan && !blockedByPendingSupreme) {
        if (
          !ctx.hasDivanFinalComplaintVisited &&
          !ctx.canReappealToDivanAfterParallel
        ) {
          actions.push(EVENT_ACTION_CATALOG.divan_complaint);
        }
        if (!ctx.hasDivanRecomplaintVisited && !isAfterSupremeResult) {
          actions.push(EVENT_ACTION_CATALOG.divan_recomplaint);
        }
      }
      if (flags.allowArt251Bis && !ctx.hasArt251Visited) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      } else if (ctx.hasActiveArt251) {
        actions.push(EVENT_ACTION_CATALOG.art251_verdict);
      }
      if (flags.allowDirectClosing) {
        actions.push(EVENT_ACTION_CATALOG.case_closed);
      }
      return actions;
    }

    case 'supreme_council_pending': {
      const actions: StageActionConfig[] = [EVENT_ACTION_CATALOG.supreme_verdict];
      if (flags.allowArt251Bis && !ctx.hasArt251Visited) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      } else if (ctx.hasActiveArt251 && !ctx.hasActiveDivan) {
        actions.push(EVENT_ACTION_CATALOG.art251_verdict);
      }
      return actions;
    }

    case 'divan_pending': {
      const actions: StageActionConfig[] = [EVENT_ACTION_CATALOG.divan_verdict];
      if (flags.allowArt251Bis && !ctx.hasArt251Visited) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      }
      return actions;
    }

    case 'divan_recomplaint_pending': {
      const actions: StageActionConfig[] = [
        EVENT_ACTION_CATALOG.divan_direct_decision,
        EVENT_ACTION_CATALOG.divan_final_verdict,
      ];
      if (flags.allowArt251Bis && !ctx.hasArt251Visited) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      }
      return actions;
    }

    case 'divan_official_expert_pending': {
      const actions: StageActionConfig[] = ctx.hasOfficialExpertRecorded
        ? [
            EVENT_ACTION_CATALOG.divan_official_expert,
            EVENT_ACTION_CATALOG.divan_final_verdict,
          ]
        : [EVENT_ACTION_CATALOG.divan_official_expert];
      if (flags.allowArt251Bis && !ctx.hasArt251Visited) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      }
      return actions;
    }

    case 'art251_pending': {
      const actions: StageActionConfig[] = [EVENT_ACTION_CATALOG.art251_verdict];
      if (
        flags.allowSupremeCouncil &&
        !ctx.hasSupremeCouncilVisited &&
        !ctx.hasDivanFinalComplaintRejected &&
        !ctx.hasFinalSheetAfterArt251Adjust &&
        !ctx.canReappealToDivanAfterParallel
      ) {
        actions.push(EVENT_ACTION_CATALOG.supreme_complaint);
      }
      if (flags.allowDivan && !ctx.hasActiveDivan) {
        if (
          !ctx.hasDivanVisitedOnCurrentSheet &&
          !ctx.hasDivanFinalComplaintVisited &&
          !ctx.canReappealToDivanAfterParallel
        ) {
          actions.push(EVENT_ACTION_CATALOG.divan_complaint);
        }
        if (
          (!ctx.hasDivanVisitedOnCurrentSheet ||
            ctx.hasDivanFinalComplaintRejected) &&
          !ctx.hasDivanRecomplaintVisited
        ) {
          actions.push(EVENT_ACTION_CATALOG.divan_recomplaint);
        }
      }
      return actions;
    }

    case 'executive_order_active': {
      const actions: StageActionConfig[] = [
        EVENT_ACTION_CATALOG.objection_216_executive,
        EVENT_ACTION_CATALOG.installment_agreement,
        EVENT_ACTION_CATALOG.lift_seizure,
        EVENT_ACTION_CATALOG.penalty_forgiveness_191,
      ];
      if (flags.allowDirectClosing) {
        actions.push(EVENT_ACTION_CATALOG.case_closed);
      }
      return actions;
    }

    case 'executive_216_pending':
      return [
        EVENT_ACTION_CATALOG.executive_verdict_216,
        EVENT_ACTION_CATALOG.installment_agreement,
        EVENT_ACTION_CATALOG.lift_seizure,
      ];

    case 'closed': {
      const actions: StageActionConfig[] = [];
      if (
        flags.allowDivan &&
        ctx.hasDivanFinalComplaintRejected &&
        !ctx.hasDivanRecomplaintVisited
      ) {
        actions.push(EVENT_ACTION_CATALOG.divan_recomplaint);
      }
      if (
        flags.allowArt251Bis &&
        !ctx.hasArt251Visited &&
        ctx.canFileArt251AfterClosed
      ) {
        actions.push(EVENT_ACTION_CATALOG.art251_objection);
      }
      return actions;
    }

    default:
      return [];
  }
}
