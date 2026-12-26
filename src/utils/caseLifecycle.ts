import {
  BOARD_LEVEL_LABELS,
  DEADLINE_CONFIG,
  EVENT_ACTION_CATALOG,
  getAllowedActionsForStage,
  HORIZONTAL_STAGE_STEPS,
  POST_FINAL_SHEET_CONFIG,
  STAGE_DEFINITIONS,
  STAGE_LEGAL_NOTES,
  StageActionConfig,
} from '../config/stageFlowConfig';
import {
  FinancialFieldKey,
  getTaxTypeFormConfig,
} from '../config/taxCaseFormConfig';
import {
  Art251TrackStatus,
  BoardInviteRescheduleKind,
  CaseBoardLevel,
  CaseClosingReason,
  CaseEventType,
  CaseStageStateId,
  DivanResidencyType,
  EntityType,
  isAssessmentDocument,
  NotificationType,
  Article169FinalSheetBreakdown,
  PerformanceFinalSheetBreakdown,
  PerformancePenaltyBreakdown,
  SalaryFinalSheetBreakdown,
  WithholdingFinalSheetBreakdown,
  TaxCase,
  TaxCaseEngine,
  TaxCaseEvent,
  TaxCaseNumbersSnapshot,
  WorkflowStageId,
} from '../types/tax';
import {
  addMonthsToJalaliString,
  calculateDeadlineDate,
  compareJalaliDates,
  getTodayJalaliString,
  parseJalaliString,
  toPersianDigits,
} from './jalali';
import {recomputeOtherPenalties} from './performancePenalties';

export interface DerivedDeadlineInfo {
  date: string | null;
  reminderDate?: string | null;
  kind: 'user_action' | 'informational' | 'none';
  label: string;
  note?: string;
  holidayWarning?: string;
}

export interface DerivedTaxCaseState {
  engine: TaxCaseEngine;
  stageId: CaseStageStateId;
  legacyStageId?: WorkflowStageId;
  statusLabel: string;
  stepIndex: number;
  boardLevel?: CaseBoardLevel;
  isPostExpertHearingPending?: boolean;
  isCurrentBoardSessionHearing?: boolean;
  isPostAmendedAssessment?: boolean;
  pendingPrimaryHearingAfterAmended?: boolean;
  canReappealToDivanAfterParallel: boolean;
  hasOfficialExpertRecorded: boolean;
  hasSupremeCouncilVisited?: boolean;
  hasAppealBoardVisited?: boolean;
  hasSupremeCouncilAffirmed?: boolean;
  hasParallelBoardAfterSupreme?: boolean;
  hasArt251Visited?: boolean;
  art251TrackStatus?: Art251TrackStatus;
  hasActiveDivan?: boolean;
  hasActiveArt251?: boolean;
  hasArt251AdjustedAwaitingFinalSheet?: boolean;
  hasFinalSheetAfterArt251Adjust?: boolean;
  isAwaitingAmendedFinalSheet?: boolean;
  isArt251SuspendedForDivan?: boolean;
  hasDivanVisitedOnCurrentSheet?: boolean;
  hasDivanFinalComplaintVisited?: boolean;
  hasDivanFinalComplaintRejected?: boolean;
  hasDivanRecomplaintVisited?: boolean;
  hasActiveExecutiveOrder?: boolean;
  hasActiveObjection216?: boolean;
  hasInstallmentAgreement?: boolean;
  hasSeizureLifted?: boolean;
  forgivenPenaltyTotalRials?: number;
  executiveOrderNumber?: string;
  executiveOrderDate?: string;
  executiveAmountRials?: number;
  canFileArt251AfterClosed?: boolean;
  lastRemandOrigin?: 'supreme_council' | 'divan';
  closingReason?: CaseClosingReason;
  effectiveFigures: TaxCaseNumbersSnapshot;
  effectivePenaltyBreakdown?: PerformancePenaltyBreakdown;
  effectiveDebtRials: number;
  nextDeadline: DerivedDeadlineInfo;
  informationalDeadline?: DerivedDeadlineInfo;
  nextDueDate: string; // Backward-compatible single date string for calendar/alerts/legacy parity
  hasCustomInitialDueDate?: boolean;
  computedInitialDueDate?: string | null;
  allowedActions: StageActionConfig[];
  activeEvents: TaxCaseEvent[]; // Chronological (oldest -> newest), voided excluded
  allEventsNewestFirst: TaxCaseEvent[]; // All events including voided (newest -> oldest)
  isFinalized: boolean;
  isInDispute: boolean;
  isClosed: boolean;
  isRefund: boolean;
  notes: string[];
  minActionDate: string; // Earliest allowed date for next event
  pendingNoActionProposal: boolean;
}

export function getCaseEventDisplayTitle(
  evt: TaxCaseEvent,
  precedingEvents: readonly TaxCaseEvent[] = [],
): string {
  const lvl: CaseBoardLevel = evt.boardLevel ?? 'primary';

  if (evt.type === 'board_invite') {
    const activePrev = precedingEvents.filter((e) => !e.voided && e.id !== evt.id);
    let hasPrecedingExpertInRound = false;
    for (let i = activePrev.length - 1; i >= 0; i--) {
      const prev = activePrev[i];
      if (
        prev.type === 'art238_result' ||
        prev.type === 'board_primary_post_verdict' ||
        prev.type === 'board_verdict' ||
        prev.type === 'supreme_verdict' ||
        prev.type === 'divan_verdict'
      ) {
        break;
      }
      if (
        prev.type === 'board_expert_order' &&
        (prev.boardLevel ?? lvl) === lvl
      ) {
        hasPrecedingExpertInRound = true;
        break;
      }
    }
    if (evt.reinviteReasonKind === 'session_not_held') {
      return hasPrecedingExpertInRound
        ? `ابلاغ مجدد جلسه استماع ${BOARD_LEVEL_LABELS[lvl]}`
        : `ابلاغ مجدد دعوت به ${BOARD_LEVEL_LABELS[lvl]}`;
    }
    if (evt.reinviteReasonKind === 'taxpayer_request') {
      return hasPrecedingExpertInRound
        ? `تجدید جلسه استماع ${BOARD_LEVEL_LABELS[lvl]} (درخواست مودی)`
        : `تجدید دعوت به ${BOARD_LEVEL_LABELS[lvl]} (درخواست مودی)`;
    }
    return hasPrecedingExpertInRound
      ? `جلسه استماع ${BOARD_LEVEL_LABELS[lvl]}`
      : `ابلاغ دعوت به ${BOARD_LEVEL_LABELS[lvl]}`;
  }

  if (evt.type === 'board_expert_order') {
    return `صدور رأی اجرای قرار کارشناسی ${BOARD_LEVEL_LABELS[lvl]}`;
  }

  if (evt.type === 'board_verdict') {
    return `رأی ${BOARD_LEVEL_LABELS[lvl]}`;
  }

  return EVENT_ACTION_CATALOG[evt.type]?.title ?? evt.type;
}

export const LEGACY_FINALIZED_STAGES = new Set<WorkflowStageId>([
  'finalized',
  'closed_no_remand',
]);

export const LEGACY_FINALIZED_STATUSES = new Set([
  'برگ قطعی صادره',
  'قبول برگ تشخیص و صدور برگ قطعی',
  'عدم توافق - صدور برگ قطعی',
  'رای دیوان عدالت - عدم نقض',
  'رای شورای عالی - عدم نقض',
  'رای مستقیم و نهایی دیوان عدالت اداری',
  'رای نهایی هیات ماده ۲۵۱ مکرر',
]);

export const LEGACY_DISPUTE_STAGES = new Set<WorkflowStageId>([
  'art238_objected',
  'art238_expert_order',
  'board_primary_objected',
  'board_primary_invited',
  'board_primary_expert_order',
  'board_primary_expert_reinvited',
  'board_primary_verdict',
  'board_appeal_objected',
  'board_appeal_invited',
  'board_appeal_expert_order',
  'board_appeal_expert_reinvited',
  'supreme_council_objected',
  'board_parallel_objected',
  'board_parallel_invited',
  'board_parallel_expert_order',
  'board_parallel_expert_reinvited',
  'board_parallel_verdict',
  'divan_objected',
  'divan_direct_requested',
  'divan_direct_expert_order',
  'art251_objected',
]);

export function resolveCaseEngine(taxCase: TaxCase): TaxCaseEngine {
  // پرونده‌های «تشخیص/مطالبه»، «برگ قطعی» مستقیم و «برگ اجرایی» مستقیم وارد موتور events می‌شوند
  // مگر اینکه دارای سوابق/زنجیره قدیمی legacy باشند.
  const isDirectFinalSheet = taxCase.documentType === 'برگ قطعی';
  const isDirectExecutiveOrder = taxCase.documentType === 'برگ اجرایی';
  if (
    !isAssessmentDocument(taxCase.documentType) &&
    !isDirectFinalSheet &&
    !isDirectExecutiveOrder
  ) {
    return 'legacy';
  }
  const hasLegacyWorkflow =
    (taxCase.workflowEvents && taxCase.workflowEvents.length > 0) ||
    Boolean(taxCase.parentCaseId) ||
    Boolean(taxCase.previousAssessment) ||
    Boolean(
      taxCase.article238ObjectionDate ||
        taxCase.boardObjectionDate ||
        taxCase.boardInviteNumber ||
        taxCase.expertOrderNumber ||
        taxCase.boardVerdictNumber,
    ) ||
    Boolean(
      taxCase.workflowStage &&
        taxCase.workflowStage !== 'initial_assessment' &&
        !(isDirectFinalSheet && taxCase.workflowStage === 'finalized') &&
        !(isDirectExecutiveOrder && taxCase.workflowStage === 'finalized'),
    ) ||
    Boolean(
      taxCase.workflowStatus &&
        taxCase.workflowStatus !== 'برگ تشخیص اولیه' &&
        taxCase.workflowStatus !== 'برگ مطالبه اولیه' &&
        !(isDirectFinalSheet && taxCase.workflowStatus === 'برگ قطعی صادره') &&
        !(isDirectExecutiveOrder && taxCase.workflowStatus === 'ثبت‌شده'),
    );
  if (hasLegacyWorkflow) {
    return 'legacy';
  }
  if (taxCase.engine === 'legacy' || taxCase.engine === 'events') {
    return taxCase.engine;
  }
  return 'events';
}

export function getLegacyStatusLabel(item: TaxCase): string {
  if (item.workflowStatus) return item.workflowStatus;
  if (item.documentType === 'برگ مطالبه') return 'برگ مطالبه اولیه';
  if (item.documentType === 'برگ تشخیص') return 'برگ تشخیص اولیه';
  if (item.documentType === 'برگ قطعی') return 'برگ قطعی صادره';
  return 'ثبت‌شده';
}

export function getLegacyStageId(item: TaxCase): WorkflowStageId {
  if (item.workflowStage) return item.workflowStage;

  const st = getLegacyStatusLabel(item);
  switch (st) {
    case 'برگ تشخیص اولیه':
    case 'برگ مطالبه اولیه':
    case 'توافق ممیز کل - صدور برگ تشخیص جدید':
    case 'برگ تشخیص تعدیل‌شده (رای هیات بدوی)':
      return 'initial_assessment';
    case 'اعتراض ماده ۲۳۸ ق.م.م':
      return 'art238_objected';
    case 'قرار کارشناسی مجدد ماده ۲۳۸':
      return 'art238_expert_order';
    case 'عدم توافق - ثبت اعتراض به هیأت':
      return 'board_primary_objected';
    case 'ابلاغ دعوت به هیات بدوی':
      return 'board_primary_invited';
    case 'ابلاغ رای هیات - اجرای قرار کارشناسی':
      return 'board_primary_expert_order';
    case 'ابلاغ دعوت مجدد هیات بدوی (پس از قرار)':
      return 'board_primary_expert_reinvited';
    case 'رای هیات بدوی - تایید عینی برگ تشخیص':
    case 'رای هیات بدوی - تعدیل برگ تشخیص':
      return 'board_primary_verdict';
    case 'اعتراض به هیأت تجدیدنظر':
      return 'board_appeal_objected';
    case 'ابلاغ دعوت به هیات تجدیدنظر':
      return 'board_appeal_invited';
    case 'قرار کارشناسی هیات تجدیدنظر':
      return 'board_appeal_expert_order';
    case 'ابلاغ دعوت مجدد هیات تجدیدنظر (پس از قرار)':
      return 'board_appeal_expert_reinvited';
    case 'اعتراض به شورای عالی مالیاتی':
      return 'supreme_council_objected';
    case 'رای شورای عالی - نقض و ارجاع به همعرض':
    case 'رای دیوان عدالت - نقض و ارجاع به همعرض':
      return 'board_parallel_objected';
    case 'ابلاغ دعوت به هیات همعرض':
      return 'board_parallel_invited';
    case 'قرار کارشناسی هیات همعرض':
      return 'board_parallel_expert_order';
    case 'ابلاغ دعوت مجدد هیات همعرض (پس از قرار)':
      return 'board_parallel_expert_reinvited';
    case 'رای هیات همعرض - تایید عینی':
    case 'رای هیات همعرض - تعدیل ارقام':
      return 'board_parallel_verdict';
    case 'دادخواست به دیوان عدالت اداری':
      return 'divan_objected';
    case 'شکایت مجدد دیوان - درخواست رای مستقیم':
      return 'divan_direct_requested';
    case 'ارجاع به کارشناس رسمی دیوان عدالت':
      return 'divan_direct_expert_order';
    case 'اعتراض ماده ۲۵۱ مکرر ق.م.م':
      return 'art251_objected';
    case 'رای شورای عالی - عدم نقض':
    case 'رای دیوان عدالت - عدم نقض':
      return 'closed_no_remand';
    case 'قبول برگ تشخیص و صدور برگ قطعی':
    case 'عدم توافق - صدور برگ قطعی':
    case 'برگ قطعی صادره':
    case 'رای هیات تجدیدنظر - تایید عینی':
    case 'رای هیات تجدیدنظر - تعدیل ارقام':
    case 'رای مستقیم و نهایی دیوان عدالت اداری':
    case 'رای نهایی هیات ماده ۲۵۱ مکرر':
      return 'finalized';
    default:
      return item.documentType === 'برگ قطعی'
        ? 'finalized'
        : 'initial_assessment';
  }
}

export function extractRootFigures(taxCase: TaxCase): TaxCaseNumbersSnapshot {
  const debt = taxCase.taxDebtRials ?? taxCase.amountRials ?? 0;
  return {
    taxableIncomeRials: taxCase.taxableIncomeRials,
    article105IncentiveRials: taxCase.article105IncentiveRials,
    assessedTaxRials: taxCase.assessedTaxRials,
    taxPenaltiesRials: taxCase.taxPenaltiesRials,
    taxExemptionRials: taxCase.taxExemptionRials,
    paidTaxRials: taxCase.paidTaxRials,
    goodComplianceRewardRials: taxCase.goodComplianceRewardRials,
    taxDebtRials: debt,
  };
}

export function calculateFiguresWithFormula(
  taxCase: Pick<TaxCase, 'taxType'>,
  values: Partial<Record<FinancialFieldKey, number>>,
): TaxCaseNumbersSnapshot {
  const cfg = getTaxTypeFormConfig(taxCase.taxType);
  const debtRes = cfg
    ? cfg.calculateDebt(values)
    : {
        finalDebt: Math.max(
          0,
          (values.assessedTaxRials ?? 0) +
            (values.taxPenaltiesRials ?? 0) -
            ((values.article105IncentiveRials ?? 0) +
              (values.taxExemptionRials ?? 0) +
              (values.paidTaxRials ?? 0) +
              (values.goodComplianceRewardRials ?? 0)),
        ),
      };

  return {
    taxableIncomeRials: values.taxableIncomeRials,
    article105IncentiveRials: values.article105IncentiveRials,
    assessedTaxRials: values.assessedTaxRials,
    taxPenaltiesRials: values.taxPenaltiesRials,
    taxExemptionRials: values.taxExemptionRials,
    paidTaxRials: values.paidTaxRials,
    goodComplianceRewardRials: values.goodComplianceRewardRials,
    taxDebtRials: debtRes.finalDebt,
  };
}

export function getActiveCaseEvents(taxCase: TaxCase): TaxCaseEvent[] {
  return (taxCase.events ?? []).filter((e) => !e.voided);
}

function computeDeadlineFromJalaliStr(dateStr: string, days: number) {
  return calculateDeadlineDate(dateStr, days);
}

function deriveLegacyState(taxCase: TaxCase): DerivedTaxCaseState {
  const legacyStageId = getLegacyStageId(taxCase);
  const statusLabel = getLegacyStatusLabel(taxCase);
  const rootFigures = extractRootFigures(taxCase);
  const isRefund = taxCase.documentType === 'برگ استرداد';
  const isInDispute = LEGACY_DISPUTE_STAGES.has(legacyStageId);
  const isFinalized =
    !isInDispute &&
    (LEGACY_FINALIZED_STAGES.has(legacyStageId) ||
      LEGACY_FINALIZED_STATUSES.has(statusLabel));

  let stepIndex: number;
  if (legacyStageId === 'initial_assessment') stepIndex = 0;
  else if (
    legacyStageId === 'art238_objected' ||
    legacyStageId === 'art238_expert_order'
  ) {
    stepIndex = 1;
  } else if (legacyStageId.startsWith('board_primary_')) {
    stepIndex = 2;
  } else if (
    legacyStageId.startsWith('board_appeal_') ||
    legacyStageId.startsWith('board_parallel_')
  ) {
    stepIndex = 3;
  } else {
    stepIndex = 4;
  }

  return {
    engine: 'legacy',
    stageId: 'assessment_notified',
    legacyStageId,
    statusLabel,
    stepIndex,
    canReappealToDivanAfterParallel: false,
    hasOfficialExpertRecorded: false,
    effectiveFigures: rootFigures,
    effectivePenaltyBreakdown: taxCase.penaltyBreakdown,
    effectiveDebtRials: rootFigures.taxDebtRials,
    nextDeadline: {
      date: taxCase.dueDate || null,
      kind: taxCase.dueDate ? 'user_action' : 'none',
      label: 'مهلت اقدام / سررسید',
    },
    nextDueDate: taxCase.dueDate || '',
    allowedActions: [],
    activeEvents: [],
    allEventsNewestFirst: [],
    isFinalized,
    isInDispute,
    isClosed: legacyStageId === 'closed_no_remand',
    isRefund,
    notes: [],
    minActionDate: taxCase.notificationDate || taxCase.issueDate || '',
    pendingNoActionProposal: false,
  };
}

/**
 * تابع مشترک واحد برای استنتاج وضعیت فعلی، ارقام مؤثر، بدهی و مهلت بعدی پرونده.
 * برای پرونده‌های `legacy` تنها مقادیر موجود را می‌خواند تا ۱۰۰٪ با رفتار قبلی منطبق باشد.
 * برای پرونده‌های `events` تمام مقادیر از `events` (غیر-voided) استخراج می‌شوند.
 */
export function deriveTaxCaseState(
  taxCase: TaxCase,
  todayStr: string = getTodayJalaliString(),
  entityType?: EntityType,
): DerivedTaxCaseState {
  const engine = resolveCaseEngine(taxCase);
  if (engine === 'legacy') {
    return deriveLegacyState(taxCase);
  }

  const allEvents = taxCase.events ?? [];
  const activeEvents = allEvents.filter((e) => !e.voided);
  const allEventsNewestFirst = [...allEvents].reverse();

  const isDirectFinalSheet = taxCase.documentType === 'برگ قطعی';
  const isDirectExecutiveOrder = taxCase.documentType === 'برگ اجرایی';
  let stageId: CaseStageStateId = isDirectExecutiveOrder
    ? 'executive_order_active'
    : isDirectFinalSheet
      ? 'final_sheet_issued'
      : 'assessment_notified';

  let boardLevel: CaseBoardLevel | undefined;
  let isPostExpertHearingPending = false;
  let isCurrentBoardSessionHearing = false;
  let isPostAmendedAssessment = false;
  let pendingPrimaryHearingAfterAmended = false;
  let lastRemandOrigin: 'supreme_council' | 'divan' | undefined;
  let canReappealToDivanAfterParallel = false;
  let hasOfficialExpertRecorded = false;
  let hasSupremeCouncilVisited = false;
  let hasAppealBoardVisited = false;
  let hasSupremeCouncilAffirmed = false;
  let hasParallelBoardAfterSupreme = false;
  let hasArt251Visited = false;
  let art251VerdictOutcome: 'confirm_as_is' | 'adjust' | undefined;
  let hasActiveDivan = false;
  let hasActiveArt251 = false;
  let hasArt251AdjustedAwaitingFinalSheet = false;
  let hasFinalSheetAfterArt251Adjust = false;
  let hasDivanAdjustedAwaitingFinalSheet = false;
  let isAwaitingAmendedFinalSheet = false;
  let isArt251SuspendedForDivan = false;
  let hasDivanVisitedOnCurrentSheet = false;
  let hasDivanFinalComplaintVisited = false;
  let hasDivanFinalComplaintRejected = false;
  let hasDivanRecomplaintVisited = false;
  let hasActiveExecutiveOrder = isDirectExecutiveOrder;
  let hasActiveObjection216 = false;
  let hasInstallmentAgreement = false;
  let hasSeizureLifted = false;
  let forgivenPenaltyTotalRials = 0;
  let executiveOrderNumber: string | undefined = isDirectExecutiveOrder
    ? taxCase.documentNumber || undefined
    : undefined;
  let executiveOrderDate: string | undefined = isDirectExecutiveOrder
    ? taxCase.issueDate || undefined
    : undefined;
  let executiveAmountRials: number | undefined = isDirectExecutiveOrder
    ? taxCase.taxDebtRials ?? taxCase.amountRials
    : undefined;
  let closingReason: CaseClosingReason | undefined;
  let effectiveFigures = extractRootFigures(taxCase);
  let effectivePenaltyBreakdown = taxCase.penaltyBreakdown;
  const notes: string[] = [];

  const rootBaseDate = taxCase.notificationDate || taxCase.issueDate;
  const computedInitialDueResult =
    !isDirectFinalSheet && !isDirectExecutiveOrder && rootBaseDate
      ? computeDeadlineFromJalaliStr(
          rootBaseDate,
          DEADLINE_CONFIG.assessmentObjectionDays,
        )
      : null;
  const computedInitialDueDate = computedInitialDueResult?.date ?? null;
  const storedInitialDue = taxCase.dueDate || null;
  const hasCustomInitialDueDate = Boolean(
    !isDirectFinalSheet &&
      !isDirectExecutiveOrder &&
      storedInitialDue &&
      computedInitialDueDate &&
      storedInitialDue !== computedInitialDueDate,
  );
  const initialDueDate = storedInitialDue ?? computedInitialDueDate ?? null;

  let nextDeadline: DerivedDeadlineInfo;
  let informationalDeadline: DerivedDeadlineInfo | undefined;
  if (isDirectExecutiveOrder) {
    notes.push(STAGE_LEGAL_NOTES.executiveOrderActiveInfo);
    nextDeadline = {
      date: null,
      kind: 'none',
      label: 'عملیات اجرایی فعال (امکان اعتراض ماده ۲۱۶، تقسیط یا رفع توقیف)',
      note: STAGE_LEGAL_NOTES.executiveOrderActiveInfo,
    };
  } else if (isDirectFinalSheet) {
    const displayDeadlineDate = rootBaseDate
      ? addMonthsToJalaliString(
          rootBaseDate,
          DEADLINE_CONFIG.supremeCouncil.deadlineMonths,
        )
      : null;
    const reminderDeadlineDate = rootBaseDate
      ? addMonthsToJalaliString(
          rootBaseDate,
          DEADLINE_CONFIG.supremeCouncil.reminderMonths,
        )
      : null;
    const divanDeadlineDate = rootBaseDate
      ? addMonthsToJalaliString(rootBaseDate, DEADLINE_CONFIG.divanInsideMonths)
      : null;
    notes.push(STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck);
    nextDeadline = {
      date: displayDeadlineDate,
      reminderDate: reminderDeadlineDate,
      kind: displayDeadlineDate ? 'user_action' : 'none',
      label: `مهلت شکایت به شورای عالی (${toPersianDigits(DEADLINE_CONFIG.supremeCouncil.deadlineMonths)} ماه از ابلاغ)`,
      note: STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck,
    };
    informationalDeadline = divanDeadlineDate
      ? {
          date: divanDeadlineDate,
          kind: 'informational',
          label: `مهلت شکایت به دیوان عدالت (${toPersianDigits(DEADLINE_CONFIG.divanInsideMonths)} ماه از ابلاغ)`,
        }
      : undefined;
  } else {
    nextDeadline = {
      date: initialDueDate,
      kind: initialDueDate ? 'user_action' : 'none',
      label: `مهلت اعتراض به برگ (${toPersianDigits(DEADLINE_CONFIG.assessmentObjectionDays)} روز از ابلاغ)`,
      holidayWarning: computedInitialDueResult?.holidayWarning,
    };
  }
  let minActionDate = '';

  for (const evt of activeEvents) {
    // Use the best available chronological date for the event (notificationDate > issueDate > eventDate)
    const evtDate = evt.notificationDate || evt.issueDate || evt.eventDate;
    if (evtDate) {
      if (!minActionDate) {
        minActionDate = evtDate;
      } else {
        const cmp = compareJalaliDates(evtDate, minActionDate);
        if (cmp !== null && cmp > 0) {
          minActionDate = evtDate;
        }
      }
    }

    if (evt.figures) {
      effectiveFigures = evt.figures;
      if (
        taxCase.taxType === 'مالیات بر عملکرد' &&
        evt.figures.assessedTaxRials !== undefined
      ) {
        const recomputedPenalties = recomputeOtherPenalties({
          taxCase,
          assessedTaxRials: evt.figures.assessedTaxRials,
          entityType,
        });
        if (recomputedPenalties) {
          effectivePenaltyBreakdown = recomputedPenalties;
        }
      }
    } else if (
      evt.type === 'final_sheet_issued' &&
      evt.finalAmountRials !== undefined
    ) {
      effectiveFigures = {
        ...effectiveFigures,
        taxDebtRials: evt.finalAmountRials,
      };
    }

    switch (evt.type) {
      case 'objection_238': {
        stageId = 'art238_pending';
        boardLevel = undefined;
        const infoResult = computeDeadlineFromJalaliStr(
          evt.eventDate,
          DEADLINE_CONFIG.art238ReviewInfoDays,
        );
        informationalDeadline = infoResult
          ? {
              date: infoResult.date,
              kind: 'informational',
              label: `حداکثر مهلت رسیدگی اداره در ماده ۲۳۸ (${toPersianDigits(DEADLINE_CONFIG.art238ReviewInfoDays)} روز — اطلاع‌رسانی)`,
              note: STAGE_LEGAL_NOTES.art238ReviewInfo,
              holidayWarning: infoResult.holidayWarning,
            }
          : undefined;
        nextDeadline = {
          date: null,
          kind: 'none',
          label: 'در انتظار رسیدگی ماده ۲۳۸',
        };
        break;
      }

      case 'accept_assessment': {
        stageId = 'awaiting_final_sheet';
        boardLevel = undefined;
        isAwaitingAmendedFinalSheet = false;
        informationalDeadline = undefined;
        nextDeadline = {
          date: null,
          kind: 'none',
          label: 'منتظر صدور برگ قطعی',
        };
        break;
      }

      case 'deadline_expired_no_action': {
        informationalDeadline = undefined;
        const notifType: NotificationType = taxCase.notificationType ?? 'واقعی';
        if (notifType === 'قانونی') {
          stageId = 'board_primary_waiting_invite';
          boardLevel = 'primary';
          notes.push(STAGE_LEGAL_NOTES.art239LegalNotification);
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'در انتظار ابلاغ دعوت هیأت بدوی',
            note: STAGE_LEGAL_NOTES.art239LegalNotification,
          };
        } else {
          stageId = 'awaiting_final_sheet';
          boardLevel = undefined;
          isAwaitingAmendedFinalSheet = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'منتظر صدور برگ قطعی',
          };
        }
        break;
      }

      case 'art238_expert_order': {
        // Repeatable inside art238_pending
        stageId = 'art238_pending';
        break;
      }

      case 'art238_result': {
        informationalDeadline = undefined;
        pendingPrimaryHearingAfterAmended = false;
        if (evt.art238Outcome === 'agreement') {
          stageId = 'awaiting_amended_assessment';
          boardLevel = undefined;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'در انتظار صدور برگ تشخیص یا مطالبه اصلاحی',
          };
        } else if (evt.art238Outcome === 'agreement_referral') {
          stageId = 'awaiting_amended_assessment';
          boardLevel = 'primary';
          pendingPrimaryHearingAfterAmended = true;
          isPostExpertHearingPending = false;
          isCurrentBoardSessionHearing = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'در انتظار صدور برگ تشخیص یا مطالبه اصلاحی (و سپس ارجاع به هیأت بدوی)',
          };
        } else if (evt.art238Outcome === 'compliance') {
          stageId = 'awaiting_final_sheet';
          boardLevel = undefined;
          isAwaitingAmendedFinalSheet = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'منتظر صدور برگ قطعی',
          };
        } else {
          stageId = 'board_primary_waiting_invite';
          boardLevel = 'primary';
          isPostExpertHearingPending = false;
          isCurrentBoardSessionHearing = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: `در انتظار ابلاغ دعوت ${BOARD_LEVEL_LABELS.primary}`,
          };
        }
        break;
      }

      case 'board_invite': {
        const lvl = evt.boardLevel ?? boardLevel ?? 'primary';
        boardLevel = lvl;
        const isHearingAfterExpert: boolean =
          isPostExpertHearingPending || isCurrentBoardSessionHearing;
        isCurrentBoardSessionHearing = isHearingAfterExpert;
        isPostExpertHearingPending = false;
        stageId =
          lvl === 'appeal'
            ? 'board_appeal_invited'
            : lvl === 'parallel'
              ? 'board_parallel_invited'
              : 'board_primary_invited';
        const inviteNotif = evt.notificationDate || evt.eventDate;
        if (inviteNotif && evt.hearingDate) {
          const gap = compareJalaliDates(evt.hearingDate, inviteNotif);
          if (
            gap !== null &&
            gap >= 0 &&
            gap < DEADLINE_CONFIG.boardInviteMinGapDays
          ) {
            notes.push(STAGE_LEGAL_NOTES.boardInviteMinGapWarning);
          }
        }
        nextDeadline = {
          date: evt.hearingDate || null,
          kind: evt.hearingDate ? 'user_action' : 'none',
          label: isHearingAfterExpert
            ? `جلسه استماع ${BOARD_LEVEL_LABELS[lvl]}`
            : `جلسه رسیدگی ${BOARD_LEVEL_LABELS[lvl]}`,
        };
        break;
      }

      case 'board_expert_order': {
        const lvl = evt.boardLevel ?? boardLevel ?? 'primary';
        boardLevel = lvl;
        isPostExpertHearingPending = true;
        isCurrentBoardSessionHearing = false;
        stageId =
          lvl === 'appeal'
            ? 'board_appeal_waiting_invite'
            : lvl === 'parallel'
              ? 'board_parallel_waiting_invite'
              : 'board_primary_waiting_invite';
        nextDeadline = {
          date: null,
          kind: 'none',
          label: `منتظر ابلاغ جلسه استماع ${BOARD_LEVEL_LABELS[lvl]} (پس از قرار کارشناسی)`,
        };
        break;
      }

      case 'board_verdict': {
        const lvl = evt.boardLevel ?? boardLevel ?? 'primary';
        boardLevel = lvl;
        isPostExpertHearingPending = false;
        isCurrentBoardSessionHearing = false;
        pendingPrimaryHearingAfterAmended = false;
        informationalDeadline = undefined;
        if (lvl === 'primary') {
          if (evt.verdictOutcome === 'adjust') {
            // هیئت بدوی: تعدیل → برگ تشخیص اصلاحی (و سپس بررسی پذیرش/اعتراض رأی بدوی)
            stageId = 'awaiting_amended_assessment';
            nextDeadline = {
              date: null,
              kind: 'none',
              label: 'در انتظار صدور برگ تشخیص یا مطالبه اصلاحی',
            };
          } else {
            stageId = 'board_primary_verdict_issued';
            const verdictNotif = evt.notificationDate || evt.eventDate;
            const verdictDeadlineResult = computeDeadlineFromJalaliStr(
              verdictNotif,
              DEADLINE_CONFIG.boardPrimaryVerdictObjectionDays,
            );
            nextDeadline = {
              date: verdictDeadlineResult?.date ?? null,
              kind: 'user_action',
              label: `مهلت اعتراض به رأی بدوی (${toPersianDigits(DEADLINE_CONFIG.boardPrimaryVerdictObjectionDays)} روز از ابلاغ رأی)`,
              holidayWarning: verdictDeadlineResult?.holidayWarning,
            };
          }
        } else {
          if (lvl === 'appeal') {
            hasAppealBoardVisited = true;
          }
          if (lvl === 'parallel' && lastRemandOrigin === 'divan') {
            canReappealToDivanAfterParallel = true;
          }
          if (
            lvl === 'parallel' &&
            (lastRemandOrigin === 'supreme_council' || hasSupremeCouncilVisited)
          ) {
            hasParallelBoardAfterSupreme = true;
          }

          if (evt.verdictOutcome === 'adjust') {
            // رأی تعدیل تجدیدنظر یا همعرض → منتظر صدور برگ قطعی اصلاحی
            stageId = 'awaiting_final_sheet';
            isAwaitingAmendedFinalSheet = true;
            nextDeadline = {
              date: null,
              kind: 'none',
              label: 'منتظر صدور برگ قطعی اصلاحی',
            };
          } else {
            // رأی تأیید عین برگ در تجدیدنظر یا همعرض → بدون نیاز به صدور برگ قطعی مجدد/اصلاحی
            boardLevel = undefined;
            isAwaitingAmendedFinalSheet = false;
            hasActiveDivan = false;
            hasDivanVisitedOnCurrentSheet = false;
            informationalDeadline = undefined;
            const verdictNotif = evt.notificationDate || evt.eventDate;
            if (lvl === 'parallel') {
              if (canReappealToDivanAfterParallel) {
                stageId = 'board_parallel_divan_confirmed';
                const divanDeadlineDate = addMonthsToJalaliString(
                  verdictNotif,
                  DEADLINE_CONFIG.divanInsideMonths,
                );
                nextDeadline = {
                  date: divanDeadlineDate,
                  kind: divanDeadlineDate ? 'user_action' : 'none',
                  label: `مهلت اعتراض هم‌عرض / رأی مستقیم م ۶۳ (${toPersianDigits(DEADLINE_CONFIG.divanInsideMonths)} ماه از ابلاغ رأی هم‌عرض)`,
                };
              } else {
                stageId = 'final_sheet_issued';
                nextDeadline = {
                  date: null,
                  kind: 'none',
                  label: hasActiveArt251
                    ? 'تأیید عین برگ در هیأت هم‌عرض (امکان شکایت دیوان یا ثبت رأی ۲۵۱ مکرر)'
                    : 'تأیید عین برگ در هیأت هم‌عرض (قابل شکایت به دیوان عدالت یا ماده ۲۵۱ مکرر)',
                };
              }
            } else {
              stageId = 'final_sheet_issued';
              const supremeDeadlineDate = addMonthsToJalaliString(
                verdictNotif,
                DEADLINE_CONFIG.supremeCouncil.deadlineMonths,
              );
              const reminderDeadlineDate = addMonthsToJalaliString(
                verdictNotif,
                DEADLINE_CONFIG.supremeCouncil.reminderMonths,
              );
              const divanDeadlineDate = addMonthsToJalaliString(
                verdictNotif,
                DEADLINE_CONFIG.divanInsideMonths,
              );
              notes.push(STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck);
              nextDeadline = {
                date: supremeDeadlineDate,
                reminderDate: reminderDeadlineDate,
                kind: supremeDeadlineDate ? 'user_action' : 'none',
                label: `مهلت شکایت به شورای عالی (${toPersianDigits(DEADLINE_CONFIG.supremeCouncil.deadlineMonths)} ماه از ابلاغ رأی تجدیدنظر)`,
                note: STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck,
              };
              informationalDeadline = divanDeadlineDate
                ? {
                    date: divanDeadlineDate,
                    kind: 'informational',
                    label: `مهلت شکایت به دیوان عدالت (${toPersianDigits(DEADLINE_CONFIG.divanInsideMonths)} ماه از ابلاغ رأی تجدیدنظر)`,
                  }
                : undefined;
            }
          }
        }
        break;
      }

      case 'board_primary_post_verdict': {
        isPostExpertHearingPending = false;
        isCurrentBoardSessionHearing = false;
        pendingPrimaryHearingAfterAmended = false;
        if (evt.primaryPostVerdictChoice === 'objection') {
          stageId = 'board_appeal_waiting_invite';
          boardLevel = 'appeal';
          nextDeadline = {
            date: null,
            kind: 'none',
            label: `در انتظار ابلاغ دعوت ${BOARD_LEVEL_LABELS.appeal}`,
          };
        } else {
          stageId = 'awaiting_final_sheet';
          boardLevel = undefined;
          isAwaitingAmendedFinalSheet = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'منتظر صدور برگ قطعی',
          };
        }
        break;
      }

      case 'amended_assessment_issued': {
        // ثبت برگ تشخیص جدید (اصلاحی)
        if (boardLevel === 'primary' && pendingPrimaryHearingAfterAmended) {
          // تعدیل بدون توافق در ماده ۲۳۸: پس از برگ تشخیص اصلاحی → ارجاع به هیأت بدوی (انتظار دعوت‌نامه)
          stageId = 'board_primary_waiting_invite';
          isPostExpertHearingPending = false;
          isCurrentBoardSessionHearing = false;
          isPostAmendedAssessment = false;
          pendingPrimaryHearingAfterAmended = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: `در انتظار ابلاغ دعوت ${BOARD_LEVEL_LABELS.primary}`,
          };
        } else if (boardLevel === 'primary') {
          // پس از رأی تعدیل هیأت بدوی: برگ تشخیص اصلاحی → پذیرش/اعتراض به رأی بدوی (مهلت ۲۰ روز)
          stageId = 'board_primary_verdict_issued';
          isPostExpertHearingPending = false;
          isCurrentBoardSessionHearing = false;
          isPostAmendedAssessment = true;
          const amendedNotif = evt.notificationDate || evt.issueDate || evt.eventDate;
          const amendedDeadlineResult = computeDeadlineFromJalaliStr(
            amendedNotif,
            DEADLINE_CONFIG.boardPrimaryVerdictObjectionDays,
          );
          nextDeadline = {
            date: amendedDeadlineResult?.date ?? null,
            kind: 'user_action',
            label: `مهلت اعتراض به رأی بدوی (${toPersianDigits(DEADLINE_CONFIG.boardPrimaryVerdictObjectionDays)} روز از ابلاغ رأی)`,
            holidayWarning: amendedDeadlineResult?.holidayWarning,
          };
        } else {
          stageId = 'awaiting_final_sheet';
          isAwaitingAmendedFinalSheet = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'منتظر صدور برگ قطعی',
          };
        }
        informationalDeadline = undefined;
        break;
      }

      case 'final_sheet_issued': {
        stageId = 'final_sheet_issued';
        boardLevel = undefined;
        isAwaitingAmendedFinalSheet = false;
        informationalDeadline = undefined;
        hasActiveDivan = false;
        hasDivanVisitedOnCurrentSheet = false;
        if (hasActiveArt251) {
          isArt251SuspendedForDivan = false;
          notes.push(
            'اعتراض ماده ۲۵۱ مکرر قبلاً ثبت شده و فعال است؛ در صورت عدم شکایت مجدد به دیوان عدالت اداری می‌توانید رأی نهایی هیأت ۲۵۱ مکرر را ثبت کنید.',
          );
        }
        if (hasDivanAdjustedAwaitingFinalSheet) {
          hasDivanAdjustedAwaitingFinalSheet = false;
          hasDivanVisitedOnCurrentSheet = true;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: hasActiveArt251
              ? 'برگ قطعی اصلاحی دیوان صادر شد (امکان ثبت رأی ۲۵۱ مکرر یا مختومه‌سازی)'
              : 'برگ قطعی اصلاحی دیوان صادر شد (قابل مختومه‌سازی یا اعتراض ماده ۲۵۱ مکرر)',
          };
        } else if (hasArt251AdjustedAwaitingFinalSheet) {
          hasArt251AdjustedAwaitingFinalSheet = false;
          hasFinalSheetAfterArt251Adjust = true;
          const notifDate = evt.notificationDate || evt.eventDate;
          const divanDeadlineDate = addMonthsToJalaliString(
            notifDate,
            DEADLINE_CONFIG.divanInsideMonths,
          );
          nextDeadline = {
            date: divanDeadlineDate,
            kind: divanDeadlineDate ? 'user_action' : 'none',
            label: `مهلت شکایت به دیوان عدالت (${toPersianDigits(DEADLINE_CONFIG.divanInsideMonths)} ماه از ابلاغ برگ قطعی اصلاحی)`,
          };
        } else if (
          hasSupremeCouncilVisited ||
          hasParallelBoardAfterSupreme ||
          canReappealToDivanAfterParallel
        ) {
          // مهلت اعتراض هم‌عرض / رأی مستقیم م ۶۳ پس از رأی هم‌عرض دیوان: ۳ ماه (مقیم داخل) / ۶ ماه (مقیم خارج)
          if (canReappealToDivanAfterParallel) {
            const parallelNotifDate =
              [...activeEvents]
                .reverse()
                .find((e) => e.type === 'board_verdict' && e.boardLevel === 'parallel')
                ?.notificationDate ||
              [...activeEvents]
                .reverse()
                .find((e) => e.type === 'board_verdict' && e.boardLevel === 'parallel')
                ?.eventDate ||
              evt.notificationDate ||
              evt.eventDate;
            const divanDeadlineDate = addMonthsToJalaliString(
              parallelNotifDate,
              DEADLINE_CONFIG.divanInsideMonths,
            );
            nextDeadline = {
              date: divanDeadlineDate,
              kind: 'user_action',
              label: `مهلت اعتراض هم‌عرض / رأی مستقیم م ۶۳ (${toPersianDigits(DEADLINE_CONFIG.divanInsideMonths)} ماه از ابلاغ رأی هم‌عرض)`,
            };
          } else {
            nextDeadline = {
              date: null,
              kind: 'none',
              label: hasActiveArt251
                ? 'برگ قطعی صادره (امکان شکایت مجدد دیوان یا ثبت رأی ۲۵۱ مکرر)'
                : 'برگ قطعی صادره (قابل شکایت به دیوان عدالت یا ماده ۲۵۱ مکرر)',
            };
          }
        } else {
          const notifDate = evt.notificationDate || evt.eventDate;
          const displayDeadlineDate = addMonthsToJalaliString(
            notifDate,
            DEADLINE_CONFIG.supremeCouncil.deadlineMonths,
          );
          const reminderDeadlineDate = addMonthsToJalaliString(
            notifDate,
            DEADLINE_CONFIG.supremeCouncil.reminderMonths,
          );
          // مهلت شکایت به دیوان عدالت: ۳ ماه (مقیم داخل) / ۶ ماه (مقیم خارج)
          const divanDeadlineDate = addMonthsToJalaliString(
            notifDate,
            DEADLINE_CONFIG.divanInsideMonths,
          );
          notes.push(STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck);
          nextDeadline = {
            date: displayDeadlineDate,
            reminderDate: reminderDeadlineDate,
            kind: 'user_action',
            label: `مهلت شکایت به شورای عالی (${toPersianDigits(DEADLINE_CONFIG.supremeCouncil.deadlineMonths)} ماه از ابلاغ)`,
            note: STAGE_LEGAL_NOTES.supremeDeadlineAccountantCheck,
          };
          informationalDeadline = {
            date: divanDeadlineDate,
            kind: 'informational',
            label: `مهلت شکایت به دیوان عدالت (${toPersianDigits(DEADLINE_CONFIG.divanInsideMonths)} ماه از ابلاغ)`,
          };
        }
        break;
      }

      case 'supreme_complaint': {
        stageId = 'supreme_council_pending';
        hasSupremeCouncilVisited = true;
        nextDeadline = {
          date: null,
          kind: 'none',
          label: 'در انتظار رأی شورای عالی مالیاتی',
        };
        break;
      }

      case 'supreme_verdict': {
        hasSupremeCouncilVisited = true;
        if (evt.supremeOutcome === 'remand') {
          stageId = 'board_parallel_waiting_invite';
          boardLevel = 'parallel';
          isPostExpertHearingPending = false;
          isCurrentBoardSessionHearing = false;
          lastRemandOrigin = 'supreme_council';
          hasParallelBoardAfterSupreme = false;
          hasSupremeCouncilAffirmed = false;
          canReappealToDivanAfterParallel = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: `در انتظار ابلاغ دعوت ${BOARD_LEVEL_LABELS.parallel}`,
          };
        } else {
          hasSupremeCouncilAffirmed = true;
          stageId = 'final_sheet_issued';
          boardLevel = undefined;
          isAwaitingAmendedFinalSheet = false;
          hasActiveDivan = false;
          hasDivanVisitedOnCurrentSheet = false;
          informationalDeadline = undefined;
          const verdictNotif = evt.notificationDate || evt.eventDate;
          const divanDeadlineDate = addMonthsToJalaliString(
            verdictNotif,
            DEADLINE_CONFIG.divanInsideMonths,
          );
          nextDeadline = {
            date: divanDeadlineDate,
            kind: divanDeadlineDate ? 'user_action' : 'none',
            label: `عدم نقض در شورای عالی · مهلت شکایت به دیوان عدالت (${toPersianDigits(DEADLINE_CONFIG.divanInsideMonths)} ماه از ابلاغ رأی شورا)`,
          };
        }
        break;
      }

      case 'divan_complaint': {
        stageId = 'divan_pending';
        hasDivanVisitedOnCurrentSheet = true;
        hasDivanFinalComplaintVisited = true;
        hasActiveDivan = true;
        if (hasActiveArt251) {
          isArt251SuspendedForDivan = true;
          notes.push(STAGE_LEGAL_NOTES.art251SuspendedForDivanInfo);
        }
        nextDeadline = {
          date: null,
          kind: 'none',
          label: 'در انتظار رأی دیوان عدالت اداری',
        };
        break;
      }

      case 'divan_verdict': {
        hasActiveDivan = false;
        if (evt.divanOutcome === 'remand') {
          stageId = 'board_parallel_waiting_invite';
          boardLevel = 'parallel';
          isPostExpertHearingPending = false;
          isCurrentBoardSessionHearing = false;
          lastRemandOrigin = 'divan';
          canReappealToDivanAfterParallel = false;
          if (hasActiveArt251) {
            isArt251SuspendedForDivan = true;
            notes.push(STAGE_LEGAL_NOTES.art251SuspendedForDivanInfo);
          }
          const remandInfoDate = addMonthsToJalaliString(
            evt.notificationDate || evt.eventDate,
            DEADLINE_CONFIG.boardRemandInfoMonths,
          );
          informationalDeadline = remandInfoDate
            ? {
                date: remandInfoDate,
                kind: 'informational',
                label: `مهلت رسیدگی مجدد ${BOARD_LEVEL_LABELS.parallel} (${toPersianDigits(DEADLINE_CONFIG.boardRemandInfoMonths)} ماه — اطلاع‌رسانی)`,
                note: STAGE_LEGAL_NOTES.divanRemandReviewInfo,
              }
            : undefined;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: `در انتظار ابلاغ دعوت ${BOARD_LEVEL_LABELS.parallel}`,
          };
        } else if (hasActiveArt251) {
          hasDivanFinalComplaintRejected = true;
          stageId = 'art251_pending';
          isArt251SuspendedForDivan = false;
          closingReason = undefined;
          nextDeadline = {
            date: null,
            kind: 'none',
            label:
              'در انتظار رأی نهایی هیأت ماده ۲۵۱ مکرر (رفع توقف پس از رد شکایت دیوان — امکان اعتراض م ۶۳ محفوظ است)',
          };
        } else {
          hasDivanFinalComplaintRejected = true;
          stageId = 'closed';
          closingReason = 'رد شد';
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'پرونده مختومه شده است',
          };
        }
        break;
      }

      case 'divan_recomplaint': {
        hasDivanVisitedOnCurrentSheet = true;
        hasDivanRecomplaintVisited = true;
        hasActiveDivan = true;
        closingReason = undefined;
        if (hasActiveArt251) {
          isArt251SuspendedForDivan = true;
          notes.push(STAGE_LEGAL_NOTES.art251SuspendedForDivanInfo);
        }
        if (evt.directVerdictRequested !== false) {
          stageId = 'divan_recomplaint_pending';
          hasOfficialExpertRecorded = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'در انتظار رأی مستقیم یا رد شکایت دیوان عدالت (ماده ۶۳)',
          };
        } else {
          stageId = 'divan_pending';
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'در انتظار رأی دیوان عدالت اداری',
          };
        }
        break;
      }

      case 'divan_direct_decision': {
        if (evt.directVerdictAccepted) {
          stageId = 'divan_official_expert_pending';
          hasActiveDivan = true;
          hasOfficialExpertRecorded = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'در انتظار ثبت ارجاع به کارشناس رسمی دیوان',
          };
        } else {
          hasActiveDivan = false;
          if (hasActiveArt251) {
            stageId = 'art251_pending';
            isArt251SuspendedForDivan = false;
            closingReason = undefined;
            nextDeadline = {
              date: null,
              kind: 'none',
              label:
                'در انتظار رأی نهایی هیأت ماده ۲۵۱ مکرر (رفع توقف پس از رأی دیوان)',
            };
          } else {
            stageId = 'closed';
            closingReason = 'رد شد';
            nextDeadline = {
              date: null,
              kind: 'none',
              label: 'پرونده مختومه شده است',
            };
          }
        }
        break;
      }

      case 'divan_official_expert': {
        stageId = 'divan_official_expert_pending';
        hasActiveDivan = true;
        hasOfficialExpertRecorded = true;
        nextDeadline = {
          date: null,
          kind: 'none',
          label: 'در انتظار ثبت رأی نهایی دیوان عدالت اداری',
        };
        break;
      }

      case 'divan_final_verdict': {
        hasActiveDivan = false;
        if (evt.verdictOutcome === 'adjust') {
          // رأی نهایی تعدیل دیوان عدالت → انتظار صدور برگ قطعی اصلاحی
          stageId = 'awaiting_final_sheet';
          boardLevel = undefined;
          hasDivanAdjustedAwaitingFinalSheet = true;
          isAwaitingAmendedFinalSheet = true;
          if (hasActiveArt251) {
            isArt251SuspendedForDivan = false;
          }
          closingReason = undefined;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'منتظر صدور برگ قطعی اصلاحی',
          };
        } else if (hasActiveArt251) {
          stageId = 'art251_pending';
          isArt251SuspendedForDivan = false;
          closingReason = undefined;
          nextDeadline = {
            date: null,
            kind: 'none',
            label:
              'در انتظار رأی نهایی هیأت ماده ۲۵۱ مکرر (رفع توقف پس از رأی دیوان)',
          };
        } else {
          stageId = 'closed';
          closingReason = 'رأی نهایی صادر شد';
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'پرونده مختومه شده است',
          };
        }
        break;
      }

      case 'art251_objection': {
        hasArt251Visited = true;
        hasActiveArt251 = true;
        art251VerdictOutcome = undefined;
        const isPostFinalMainTrackStage =
          stageId === 'final_sheet_issued' ||
          stageId === 'board_parallel_divan_confirmed' ||
          stageId === 'supreme_council_pending' ||
          stageId === 'board_parallel_waiting_invite' ||
          stageId === 'board_parallel_invited' ||
          stageId === 'divan_pending' ||
          stageId === 'divan_recomplaint_pending' ||
          stageId === 'divan_official_expert_pending';
        if (hasActiveDivan) {
          // طبق رویه اجرایی ماده ۲۵۱ مکرر، رسیدگی تا تعیین تکلیف دیوان متوقف می‌ماند
          isArt251SuspendedForDivan = true;
          notes.push(STAGE_LEGAL_NOTES.art251SuspendedForDivanInfo);
        } else if (isPostFinalMainTrackStage) {
          // مدل دو مسیره: مسیر اصلی (برگ قطعی/شورا/دیوان) و مهلت آن حفظ می‌شود
          isArt251SuspendedForDivan = false;
          notes.push(
            'اعتراض ماده ۲۵۱ مکرر به‌صورت مستقل در کنار مسیر اصلی ثبت شد؛ مهلت‌ها و مراحل مسیر اصلی همچنان فعال است.',
          );
        } else {
          stageId = 'art251_pending';
          isArt251SuspendedForDivan = false;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'در انتظار رأی نهایی هیأت ماده ۲۵۱ مکرر',
          };
        }
        break;
      }

      case 'art251_verdict': {
        hasArt251Visited = true;
        hasActiveArt251 = false;
        isArt251SuspendedForDivan = false;
        if (evt.verdictOutcome === 'adjust') {
          art251VerdictOutcome = 'adjust';
          informationalDeadline = undefined;
          // رأی تعدیل ماده ۲۵۱ مکرر: انتظار صدور برگ قطعی اصلاحی (بدون مهلت یا یادآور)
          stageId = 'awaiting_final_sheet';
          boardLevel = undefined;
          hasArt251AdjustedAwaitingFinalSheet = true;
          isAwaitingAmendedFinalSheet = true;
          closingReason = undefined;
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'منتظر صدور برگ قطعی اصلاحی',
          };
        } else {
          art251VerdictOutcome = 'confirm_as_is';
          hasArt251AdjustedAwaitingFinalSheet = false;
          isAwaitingAmendedFinalSheet = false;
          if (stageId !== 'art251_pending' && stageId !== 'closed') {
            // مدل دو مسیره: تأیید عین در ۲۵۱ مکرر فقط مسیر ۲۵۱ مکرر را می‌بندد
            notes.push(
              'رأی تأیید عین هیأت ماده ۲۵۱ مکرر ثبت شد و مسیر ۲۵۱ مکرر بسته شد؛ مسیر اصلی پرونده همچنان فعال است.',
            );
          } else {
            // اگر مسیر اصلی دیگری باز نباشد، پرونده مختومه می‌شود
            informationalDeadline = undefined;
            stageId = 'closed';
            closingReason = 'رأی نهایی صادر شد';
            nextDeadline = {
              date: null,
              kind: 'none',
              label: 'پرونده مختومه شده است',
            };
          }
        }
        break;
      }

      case 'executive_order_issued': {
        stageId = 'executive_order_active';
        hasActiveExecutiveOrder = true;
        hasActiveObjection216 = false;
        executiveOrderNumber =
          evt.executionOrderNumber || evt.documentNumber || executiveOrderNumber;
        executiveOrderDate =
          evt.executionOrderDate || evt.issueDate || evt.eventDate;
        if (evt.executionAmountRials !== undefined) {
          executiveAmountRials = evt.executionAmountRials;
        }
        informationalDeadline = undefined;
        notes.push(STAGE_LEGAL_NOTES.executiveOrderActiveInfo);
        nextDeadline = {
          date: null,
          kind: 'none',
          label: 'عملیات اجرایی فعال (امکان اعتراض ماده ۲۱۶، تقسیط یا رفع توقیف)',
          note: STAGE_LEGAL_NOTES.executiveOrderActiveInfo,
        };
        break;
      }

      case 'installment_agreement': {
        hasInstallmentAgreement = true;
        notes.push(
          `قرارداد تقسیط رسمی (ماده ۱۶۷) ثبت شد${evt.installmentCount ? ` (${toPersianDigits(evt.installmentCount)} قسط)` : ''}.`,
        );
        break;
      }

      case 'lift_seizure': {
        hasSeizureLifted = true;
        notes.push('رفع اثر / رفع توقیف اجرایی در سوابق ثبت شد.');
        break;
      }

      case 'penalty_forgiveness_191': {
        const forgiven = Math.max(0, evt.forgivenPenaltyRials ?? 0);
        if (forgiven > 0) {
          forgivenPenaltyTotalRials += forgiven;
          const prevPenalty = effectiveFigures.taxPenaltiesRials;
          effectiveFigures = {
            ...effectiveFigures,
            taxPenaltiesRials:
              prevPenalty !== undefined
                ? Math.max(0, prevPenalty - forgiven)
                : undefined,
            taxDebtRials: Math.max(0, effectiveFigures.taxDebtRials - forgiven),
          };
          notes.push(
            `بخشودگی جرائم (ماده ۱۹۱) به مبلغ ${toPersianDigits(forgiven.toLocaleString('en-US'))} ریال از بدهی کسر شد.`,
          );
        }
        break;
      }

      case 'objection_216_executive': {
        stageId = 'executive_216_pending';
        hasActiveObjection216 = true;
        informationalDeadline = undefined;
        notes.push(STAGE_LEGAL_NOTES.objection216PendingInfo);
        nextDeadline = {
          date: null,
          kind: 'none',
          label: 'در انتظار رأی هیأت حل اختلاف مالیاتی (ماده ۲۱۶)',
          note: STAGE_LEGAL_NOTES.objection216PendingInfo,
        };
        break;
      }

      case 'executive_verdict_216': {
        hasActiveObjection216 = false;
        informationalDeadline = undefined;
        if (evt.executiveObjectionOutcome === 'cancel_adjust') {
          hasActiveExecutiveOrder = false;
          stageId = 'final_sheet_issued';
          if (evt.finalAmountRials !== undefined) {
            effectiveFigures = {
              ...effectiveFigures,
              taxDebtRials: evt.finalAmountRials,
            };
          }
          notes.push(
            'رأی هیأت ماده ۲۱۶ بر ابطال یا تعدیل عملیات اجرایی صادر شد.',
          );
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'ابطال/تعدیل عملیات اجرایی (امکان رفع توقیف، صدور مجدد یا مختومه‌سازی)',
          };
        } else {
          stageId = 'executive_order_active';
          hasActiveExecutiveOrder = true;
          notes.push(
            'رأی هیأت ماده ۲۱۶ بر تأیید عملیات اجرایی صادر شد.',
          );
          nextDeadline = {
            date: null,
            kind: 'none',
            label: 'عملیات اجرایی تأییدشده (ادامه اجرا، تقسیط یا رفع توقیف)',
          };
        }
        break;
      }

      case 'case_closed': {
        stageId = 'closed';
        hasActiveExecutiveOrder = false;
        hasActiveObjection216 = false;
        closingReason = evt.closingReason ?? 'سایر';
        nextDeadline = {
          date: null,
          kind: 'none',
          label: 'پرونده مختومه شده است',
        };
        break;
      }
    }
  }

  if (!minActionDate && rootBaseDate) {
    minActionDate = rootBaseDate;
  }

  // یادآر پیگیری دوره‌ای برای مراحل انتظار: awaiting_final_sheet و همهٔ *_waiting_invite
  const isWaitingStage =
    stageId === 'awaiting_final_sheet' ||
    stageId.endsWith('_waiting_invite');
  if (
    isWaitingStage &&
    !(stageId === 'awaiting_final_sheet' && hasArt251AdjustedAwaitingFinalSheet) &&
    (nextDeadline.kind === 'none' || !nextDeadline.date)
  ) {
    const baseDate = minActionDate || rootBaseDate;
    const reminderResult = baseDate
      ? computeDeadlineFromJalaliStr(baseDate, DEADLINE_CONFIG.periodicReminderDays)
      : null;
    nextDeadline = {
      date: reminderResult?.date ?? null,
      kind: 'informational',
      label: `یادآر پیگیری دوره‌ای (${toPersianDigits(DEADLINE_CONFIG.periodicReminderDays)} روز از ${toPersianDigits(baseDate)})`,
      note: 'یادآر پیگیری دوره‌ای برای مراحل انتظار',
      holidayWarning: reminderResult?.holidayWarning,
    };
  }

  const canFileArt251AfterClosed = !hasArt251Visited;
  const stageDef = STAGE_DEFINITIONS[stageId];
  const allowedActions = getAllowedActionsForStage(
    stageId,
    {
      canReappealToDivanAfterParallel,
      hasOfficialExpertRecorded,
      hasSupremeCouncilVisited,
      hasAppealBoardVisited,
      hasSupremeCouncilAffirmed,
      hasParallelBoardAfterSupreme,
      hasArt251Visited,
      hasDivanVisitedOnCurrentSheet,
      hasDivanFinalComplaintVisited,
      hasDivanFinalComplaintRejected,
      hasDivanRecomplaintVisited,
      hasActiveDivan,
      hasActiveArt251,
      hasFinalSheetAfterArt251Adjust,
      canFileArt251AfterClosed,
    },
    POST_FINAL_SHEET_CONFIG,
    isPostAmendedAssessment,
  );

  // System proposal when assessment_notified deadline has expired with no action
  let pendingNoActionProposal = false;
  if (stageId === 'assessment_notified' && nextDeadline.date) {
    const cmpToday = compareJalaliDates(todayStr, nextDeadline.date);
    if (cmpToday !== null && cmpToday > 0) {
      pendingNoActionProposal = true;
    }
  }

  const uniqueNotes = Array.from(new Set(notes));

  const baseStatusLabel =
    stageId === 'closed' && closingReason
      ? `مختومه (${closingReason})`
      : boardLevel &&
          isPostExpertHearingPending &&
          (stageId === 'board_primary_waiting_invite' ||
            stageId === 'board_appeal_waiting_invite' ||
            stageId === 'board_parallel_waiting_invite')
        ? `${BOARD_LEVEL_LABELS[boardLevel]} · منتظر ابلاغ جلسه استماع`
        : boardLevel &&
            isCurrentBoardSessionHearing &&
            (stageId === 'board_primary_invited' ||
              stageId === 'board_appeal_invited' ||
              stageId === 'board_parallel_invited')
          ? `${BOARD_LEVEL_LABELS[boardLevel]} · جلسه استماع`
          : stageDef.label;

  const art251TrackStatus: Art251TrackStatus = hasActiveArt251
    ? isArt251SuspendedForDivan
      ? 'suspended_for_divan'
      : 'pending'
    : art251VerdictOutcome === 'adjust'
      ? 'verdict_adjusted'
      : art251VerdictOutcome === 'confirm_as_is'
        ? 'verdict_confirmed'
        : 'not_filed';

  const computedStatusLabel =
    isArt251SuspendedForDivan && stageId !== 'art251_pending' && stageId !== 'closed'
      ? `${baseStatusLabel} · ۲۵۱ مکرر ثبت‌شده (متوقف تا رأی دیوان)`
      : hasActiveArt251 && stageId !== 'art251_pending' && stageId !== 'closed'
        ? `${baseStatusLabel} · ۲۵۱ مکرر فعال`
        : baseStatusLabel;

  return {
    engine: 'events',
    stageId,
    statusLabel: computedStatusLabel,
    stepIndex: stageDef.stepIndex,
    boardLevel,
    isPostExpertHearingPending,
    isCurrentBoardSessionHearing,
    isPostAmendedAssessment,
    pendingPrimaryHearingAfterAmended,
    canReappealToDivanAfterParallel,
    hasOfficialExpertRecorded,
    hasSupremeCouncilVisited,
    hasAppealBoardVisited,
    hasSupremeCouncilAffirmed,
    hasParallelBoardAfterSupreme,
    hasArt251Visited,
    art251TrackStatus,
    hasActiveDivan,
    hasActiveArt251,
    hasArt251AdjustedAwaitingFinalSheet,
    hasFinalSheetAfterArt251Adjust,
    isAwaitingAmendedFinalSheet,
    isArt251SuspendedForDivan,
    hasDivanVisitedOnCurrentSheet,
    hasDivanFinalComplaintVisited,
    hasDivanFinalComplaintRejected,
    hasDivanRecomplaintVisited,
    hasActiveExecutiveOrder,
    hasActiveObjection216,
    hasInstallmentAgreement,
    hasSeizureLifted,
    forgivenPenaltyTotalRials,
    executiveOrderNumber,
    executiveOrderDate,
    executiveAmountRials,
    canFileArt251AfterClosed,
    lastRemandOrigin,
    closingReason,
    effectiveFigures,
    effectivePenaltyBreakdown,
    effectiveDebtRials: effectiveFigures.taxDebtRials,
    nextDeadline,
    informationalDeadline,
    nextDueDate: nextDeadline.date ?? '',
    hasCustomInitialDueDate,
    computedInitialDueDate,
    allowedActions,
    activeEvents,
    allEventsNewestFirst,
    isFinalized: stageDef.isFinalized,
    isInDispute: stageDef.isDispute,
    isClosed: stageDef.isClosed,
    isRefund: taxCase.documentType === 'برگ استرداد',
    notes: uniqueNotes,
    minActionDate,
    pendingNoActionProposal,
  };
}

export interface CustomInitialDueDateEntry {
  caseId: string;
  documentNumber: string;
  documentType: TaxCase['documentType'];
  notificationDate: string;
  storedDueDate: string;
  computedDueDate: string;
  hasActiveEvents: boolean;
}

export function findCasesWithCustomInitialDueDate(
  cases: TaxCase[],
): CustomInitialDueDateEntry[] {
  const result: CustomInitialDueDateEntry[] = [];
  for (const tc of cases) {
    if (resolveCaseEngine(tc) !== 'events') continue;
    const derived = deriveTaxCaseState(tc);
    if (derived.hasCustomInitialDueDate && derived.computedInitialDueDate) {
      result.push({
        caseId: tc.id,
        documentNumber: tc.documentNumber,
        documentType: tc.documentType,
        notificationDate: tc.notificationDate,
        storedDueDate: tc.dueDate,
        computedDueDate: derived.computedInitialDueDate,
        hasActiveEvents: derived.activeEvents.length > 0,
      });
    }
  }
  return result;
}

export interface CaseEventValidationInput {
  type: CaseEventType;
  eventDate: string;
  notificationDate?: string;
  issueDate?: string;
  hearingDate?: string;
  hearingTime?: string;
  hearingLocation?: string;
  reinviteReasonKind?: BoardInviteRescheduleKind;
  taxAdministrationApproved?: boolean;
  expertName?: string;
  expertExecutionDate?: string;
  expertResult?: string;
  art238Outcome?:
    | 'agreement'
    | 'agreement_referral'
    | 'compliance'
    | 'disagreement';
  verdictOutcome?: 'confirm_as_is' | 'adjust';
  primaryPostVerdictChoice?: 'no_objection' | 'objection';
  objector?: 'مودی' | 'اداره';
  documentNumber?: string;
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
  figures?: TaxCaseNumbersSnapshot;
  residency?: DivanResidencyType;
  supremeOutcome?: 'remand' | 'affirm';
  divanOutcome?: 'remand' | 'reject';
  directVerdictRequested?: boolean;
  directVerdictAccepted?: boolean;
  closingReason?: CaseClosingReason;
  closingReasonNote?: string;
  // اجراییات و اعتراض ماده ۲۱۶
  executionOrderNumber?: string;
  executionOrderDate?: string;
  executionAmountRials?: number;
  installmentAmountRials?: number;
  installmentCount?: number;
  installmentStartDate?: string;
  forgivenPenaltyRials?: number;
  executiveObjectionOutcome?: 'confirm' | 'cancel_adjust';
  outOfDeadlineNote?: string;
  description?: string;
}

export interface CaseEventValidationResult {
  valid: boolean;
  fieldErrors: Record<string, string>;
  warnings: string[];
  outOfDeadline: boolean;
  outOfDeadlineBasisLabel?: string;
}

/**
 * اعتبارسنجی استاندارد رویداد جدید بر اساس قوانین ماشین وضعیت، تاریخ‌ها و اجباری بودن ارقام.
 * ثبت خارج از مهلت مجاز است و صرفاً هشدار «خارج از مهلت» برمی‌گرداند.
 */
export function validateCaseEventInput(
  taxCase: TaxCase,
  input: CaseEventValidationInput,
  todayStr: string = getTodayJalaliString(),
): CaseEventValidationResult {
  const state = deriveTaxCaseState(taxCase, todayStr);
  const fieldErrors: Record<string, string> = {};
  const warnings: string[] = [];

  // Verify action is allowed in current stage (or is an executive row-menu shortcut on final_sheet_issued)
  const isExecutiveShortcut =
    state.stageId === 'final_sheet_issued' &&
    !state.hasFinalSheetAfterArt251Adjust &&
    (input.type === 'executive_order_issued' ||
      input.type === 'installment_agreement' ||
      input.type === 'penalty_forgiveness_191');
  const isAllowed =
    isExecutiveShortcut ||
    state.allowedActions.some((a) => a.eventType === input.type);
  if (!isAllowed) {
    fieldErrors.form = 'این اقدام در وضعیت فعلی پرونده مجاز نیست.';
  }

  // 1. Validate eventDate format, non-future (except board hearingDate), and >= minActionDate
  // برای قرار کارشناسی، تاریخ قرار اختیاری شده است
  const isExpertOrderType =
    input.type === 'art238_expert_order' ||
    input.type === 'board_expert_order' ||
    input.type === 'divan_official_expert';
  if (input.eventDate && !parseJalaliString(input.eventDate)) {
    if (!isExpertOrderType) {
      fieldErrors.eventDate = 'لطفاً تاریخ معتبر شمسی وارد کنید.';
    }
  } else if (input.eventDate) {
    const cmpFuture = compareJalaliDates(input.eventDate, todayStr);
    if (cmpFuture !== null && cmpFuture > 0) {
      fieldErrors.eventDate = 'تاریخ رویداد نمی‌تواند در آینده باشد.';
    }
    if (state.minActionDate) {
      const cmpPrev = compareJalaliDates(input.eventDate, state.minActionDate);
      if (cmpPrev !== null && cmpPrev < 0) {
        fieldErrors.eventDate = `تاریخ رویداد نمی‌تواند پیش از تاریخ مرحلهٔ قبل (${toPersianDigits(state.minActionDate)}) باشد.`;
      }
    }
  }

  // 2. Validate issueDate / notificationDate when present
  if (input.issueDate !== undefined) {
    if (!parseJalaliString(input.issueDate)) {
      fieldErrors.issueDate = 'تاریخ صدور معتبر نیست.';
    } else {
      const cmpFuture = compareJalaliDates(input.issueDate, todayStr);
      if (cmpFuture !== null && cmpFuture > 0) {
        fieldErrors.issueDate = 'تاریخ صدور نمی‌تواند در آینده باشد.';
      }
      if (state.minActionDate) {
        const cmpPrev = compareJalaliDates(
          input.issueDate,
          state.minActionDate,
        );
        if (cmpPrev !== null && cmpPrev < 0) {
          fieldErrors.issueDate = `تاریخ صدور نمی‌تواند قبل از ${toPersianDigits(state.minActionDate)} باشد.`;
        }
      }
    }
  }

  if (input.notificationDate !== undefined && input.notificationDate !== '') {
    if (!parseJalaliString(input.notificationDate)) {
      fieldErrors.notificationDate = 'تاریخ ابلاغ معتبر نیست.';
    } else {
      const cmpFuture = compareJalaliDates(input.notificationDate, todayStr);
      if (cmpFuture !== null && cmpFuture > 0) {
        fieldErrors.notificationDate = 'تاریخ ابلاغ نمی‌تواند در آینده باشد.';
      }
      const refIssue = input.issueDate || input.eventDate;
      if (parseJalaliString(refIssue)) {
        const cmpIssue = compareJalaliDates(input.notificationDate, refIssue);
        if (cmpIssue !== null && cmpIssue < 0) {
          fieldErrors.notificationDate =
            'تاریخ ابلاغ نمی‌تواند قبل از تاریخ صدور / رویداد باشد.';
        }
      }
      if (state.minActionDate) {
        const cmpPrev = compareJalaliDates(
          input.notificationDate,
          state.minActionDate,
        );
        if (cmpPrev !== null && cmpPrev < 0) {
          fieldErrors.notificationDate = `تاریخ ابلاغ نمی‌تواند قبل از ${toPersianDigits(state.minActionDate)} باشد.`;
        }
      }
    }
  }

  // 3. Action-specific required fields & warnings
  if (input.type === 'board_invite') {
    if (!input.notificationDate || !parseJalaliString(input.notificationDate)) {
      fieldErrors.notificationDate = 'تاریخ ابلاغ دعوت‌نامه الزامی است.';
    }
    if (!input.hearingDate || !parseJalaliString(input.hearingDate)) {
      fieldErrors.hearingDate = 'تاریخ جلسهٔ هیأت الزامی است.';
    }
    // Note: hearingDate MAY be in the future (explicit exception in spec!)
    if (
      input.notificationDate &&
      input.hearingDate &&
      parseJalaliString(input.notificationDate) &&
      parseJalaliString(input.hearingDate)
    ) {
      const cmpOrder = compareJalaliDates(
        input.hearingDate,
        input.notificationDate,
      );
      if (cmpOrder !== null && cmpOrder < 0) {
        fieldErrors.hearingDate =
          'تاریخ جلسهٔ هیأت نمی‌تواند قبل از تاریخ ابلاغ دعوت‌نامه باشد.';
      } else if (
        cmpOrder !== null &&
        cmpOrder < DEADLINE_CONFIG.boardInviteMinGapDays
      ) {
        warnings.push(STAGE_LEGAL_NOTES.boardInviteMinGapWarning);
      }
    }
    if (!input.hearingTime?.trim()) {
      fieldErrors.hearingTime = 'ساعت جلسهٔ هیأت را وارد کنید.';
    }
    // مکان جلسهٔ هیأت اختیاری است
    if (
      input.reinviteReasonKind === 'taxpayer_request' &&
      !input.taxAdministrationApproved
    ) {
      fieldErrors.taxAdministrationApproved =
        'برای تجدید دعوت به درخواست مودی، تأیید موافقت سازمان امور مالیاتی الزامی است.';
    }
  }

  if (input.type === 'art238_expert_order') {
    // نام کارشناس / مجری قرار اختیاری شد
    if (input.expertExecutionDate && !parseJalaliString(input.expertExecutionDate)) {
      fieldErrors.expertExecutionDate = 'تاریخ اجرای قرار معتبر نیست.';
    } else if (input.expertExecutionDate) {
      const cmpFuture = compareJalaliDates(input.expertExecutionDate, todayStr);
      if (cmpFuture !== null && cmpFuture > 0) {
        fieldErrors.expertExecutionDate =
          'تاریخ اجرای قرار نمی‌تواند در آینده باشد.';
      }
      if (parseJalaliString(input.eventDate)) {
        const cmpExec = compareJalaliDates(
          input.expertExecutionDate,
          input.eventDate,
        );
        if (cmpExec !== null && cmpExec < 0) {
          fieldErrors.expertExecutionDate =
            'تاریخ اجرا نمی‌تواند قبل از تاریخ قرار باشد.';
        }
      }
    }
  }

  if (input.type === 'board_expert_order' || input.type === 'divan_official_expert') {
    // نام کارشناس / مجری قرار اختیاری شد
  }

  if (input.type === 'art238_result') {
    if (!input.art238Outcome) {
      fieldErrors.art238Outcome = 'انتخاب نتیجهٔ ماده ۲۳۸ الزامی است.';
    }
  }

  if (input.type === 'board_verdict') {
    if (!input.verdictOutcome) {
      fieldErrors.verdictOutcome = 'نوع رأی هیأت را انتخاب کنید.';
    }
    if (!input.notificationDate || !parseJalaliString(input.notificationDate)) {
      fieldErrors.notificationDate = 'تاریخ ابلاغ رأی الزامی است.';
    }
    if (input.verdictOutcome === 'adjust') {
      // رأی بر تعدیل ارقام: فقط شماره رأی، تاریخ صدور، تاریخ ابلاغ و ضمیمه ثبت می‌شود
      if (!input.documentNumber?.trim()) {
        fieldErrors.documentNumber = 'شماره رأی الزامی است.';
      }
    } else if (!input.figures) {
      fieldErrors.figures = 'ثبت ارقام رأی هیأت الزامی است.';
    }
  }

  // برگ تشخیص جدید اکنون به‌صورت رویداد جداگانه ثبت می‌شود

  if (input.type === 'board_primary_post_verdict') {
    if (!input.primaryPostVerdictChoice) {
      fieldErrors.primaryPostVerdictChoice =
        'وضعیت اعتراض یا عدم اعتراض به رأی بدوی را مشخص کنید.';
    } else if (
      input.primaryPostVerdictChoice === 'objection' &&
      !input.objector
    ) {
      fieldErrors.objector = 'مشخص کردن معترض (مودی یا اداره) الزامی است.';
    }
  }

  if (input.type === 'final_sheet_issued') {
    if (!input.documentNumber?.trim()) {
      fieldErrors.documentNumber = 'شمارهٔ برگ قطعی الزامی است.';
    }
    if (!input.issueDate || !parseJalaliString(input.issueDate)) {
      fieldErrors.issueDate = 'تاریخ صدور برگ قطعی الزامی است.';
    }
    if (!input.notificationDate || !parseJalaliString(input.notificationDate)) {
      fieldErrors.notificationDate = 'تاریخ ابلاغ برگ قطعی الزامی است.';
    }
    if (
      input.figures === undefined &&
      (input.finalAmountRials === undefined ||
        Number.isNaN(input.finalAmountRials))
    ) {
      fieldErrors.figures = 'مبلغ / ارقام برگ قطعی الزامی است.';
    }
  }

  if (input.type === 'amended_assessment_issued') {
    if (!input.documentNumber?.trim()) {
      fieldErrors.documentNumber = 'شمارهٔ برگ تشخیص جدید الزامی است.';
    }
    if (!input.issueDate || !parseJalaliString(input.issueDate)) {
      fieldErrors.issueDate = 'تاریخ صدور برگ تشخیص جدید الزامی است.';
    }
    if (!input.notificationDate || !parseJalaliString(input.notificationDate)) {
      fieldErrors.notificationDate = 'تاریخ ابلاغ برگ تشخیص جدید الزامی است.';
    }
    if (!input.figures) {
      fieldErrors.figures = 'ثبت ارقام برگ تشخیص جدید الزامی است.';
    }
  }

  if (input.type === 'supreme_complaint') {
    if (!input.documentNumber?.trim()) {
      fieldErrors.documentNumber = 'شمارهٔ ثبت شکایت شورای عالی الزامی است.';
    }
  }

  if (input.type === 'supreme_verdict' && !input.supremeOutcome) {
    fieldErrors.supremeOutcome = 'نتیجهٔ رأی شورای عالی را انتخاب کنید.';
  }

  if (input.type === 'divan_complaint' && !input.residency) {
    fieldErrors.residency =
      'انتخاب وضعیت اقامت (مقیم داخل یا خارج کشور) الزامی است.';
  }

  if (input.type === 'divan_verdict' && !input.divanOutcome) {
    fieldErrors.divanOutcome = 'نتیجهٔ رأی دیوان را انتخاب کنید.';
  }

  if (
    input.type === 'divan_final_verdict' ||
    input.type === 'art251_verdict'
  ) {
    // ارقام در این مراحل ثبت نمی‌شود؛ برگ قطعی جدید جداگانه ثبت می‌شود
  }

  if (input.type === 'case_closed' && !input.closingReason) {
    fieldErrors.closingReason = 'دلیل مختومه شدن پرونده را انتخاب کنید.';
  }

  if (input.type === 'executive_order_issued') {
    const orderNum = (input.executionOrderNumber || input.documentNumber || '').trim();
    if (!orderNum) {
      fieldErrors.documentNumber = 'شمارهٔ برگ اجرایی الزامی است.';
    }
    const orderDate = input.executionOrderDate || input.issueDate || input.eventDate;
    if (!orderDate || !parseJalaliString(orderDate)) {
      fieldErrors.issueDate = 'تاریخ صدور برگ اجرایی معتبر نیست.';
    }
    if (
      input.executionAmountRials !== undefined &&
      (!Number.isFinite(input.executionAmountRials) || input.executionAmountRials < 0)
    ) {
      fieldErrors.executionAmountRials = 'مبلغ برگ اجرایی نمی‌تواند منفی باشد.';
    }
  }

  if (input.type === 'installment_agreement') {
    if (
      input.installmentAmountRials === undefined ||
      !Number.isFinite(input.installmentAmountRials) ||
      input.installmentAmountRials <= 0
    ) {
      fieldErrors.installmentAmountRials = 'مبلغ قسط / تقسیط باید بیشتر از صفر باشد.';
    }
    if (
      input.installmentCount === undefined ||
      !Number.isInteger(input.installmentCount) ||
      input.installmentCount <= 0
    ) {
      fieldErrors.installmentCount = 'تعداد اقساط باید عدد صحیح بزرگ‌تر از صفر باشد.';
    }
    const startDate = input.installmentStartDate || input.eventDate;
    if (!startDate || !parseJalaliString(startDate)) {
      fieldErrors.installmentStartDate = 'تاریخ شروع تقسیط معتبر نیست.';
    }
  }

  if (input.type === 'penalty_forgiveness_191') {
    if (
      input.forgivenPenaltyRials === undefined ||
      !Number.isFinite(input.forgivenPenaltyRials) ||
      input.forgivenPenaltyRials <= 0
    ) {
      fieldErrors.forgivenPenaltyRials = 'مبلغ جریمه بخشوده‌شده باید بیشتر از صفر باشد.';
    }
  }

  if (input.type === 'objection_216_executive') {
    if (!input.documentNumber?.trim()) {
      fieldErrors.documentNumber = 'شمارهٔ ثبت اعتراض ماده ۲۱۶ الزامی است.';
    }
  }

  if (input.type === 'executive_verdict_216') {
    if (!input.executiveObjectionOutcome) {
      fieldErrors.executiveObjectionOutcome = 'نتیجهٔ رأی هیأت ماده ۲۱۶ را انتخاب کنید.';
    }
    if (!input.documentNumber?.trim()) {
      fieldErrors.documentNumber = 'شمارهٔ رأی هیأت ماده ۲۱۶ الزامی است.';
    }
  }

  // 4. Out-of-deadline detection (never blocks submission!)
  let outOfDeadline = false;
  let outOfDeadlineBasisLabel: string | undefined;

  const actionDateForDeadlineCheck = input.eventDate;
  if (parseJalaliString(actionDateForDeadlineCheck)) {
    if (
      input.type === 'divan_complaint' ||
      input.type === 'divan_recomplaint'
    ) {
      // Divan uses 3 months (inside) or 6 months (outside) from the latest final_sheet_issued notification
      const lastFinalEvt = [...state.activeEvents]
        .reverse()
        .find((e) => e.type === 'final_sheet_issued');
      const baseFinalDate =
        lastFinalEvt?.notificationDate ||
        lastFinalEvt?.eventDate ||
        taxCase.notificationDate ||
        taxCase.issueDate;
      const months =
        input.residency === 'outside'
          ? DEADLINE_CONFIG.divanOutsideMonths
          : DEADLINE_CONFIG.divanInsideMonths;
      const divanDeadline = addMonthsToJalaliString(baseFinalDate, months);
      if (divanDeadline) {
        const cmp = compareJalaliDates(
          actionDateForDeadlineCheck,
          divanDeadline,
        );
        if (cmp !== null && cmp > 0) {
          outOfDeadline = true;
          outOfDeadlineBasisLabel = divanDeadline;
          warnings.push(
            `${STAGE_LEGAL_NOTES.outOfDeadlineWarning} (مهلت قانونی دیوان: ${toPersianDigits(divanDeadline)})`,
          );
        }
      }
    } else if (
      input.type === 'objection_238' &&
      state.nextDeadline.kind === 'user_action' &&
      state.nextDeadline.date
    ) {
      // Art 238: 30 days from assessment notification
      const cmp = compareJalaliDates(
        actionDateForDeadlineCheck,
        state.nextDeadline.date,
      );
      if (cmp !== null && cmp > 0) {
        outOfDeadline = true;
        outOfDeadlineBasisLabel = state.nextDeadline.date;
        warnings.push(
          `${STAGE_LEGAL_NOTES.outOfDeadlineWarning} (مهلت اعتراض ماده ۲۳۸: ${toPersianDigits(DEADLINE_CONFIG.assessmentObjectionDays)} روز از ابلاغ)`,
        );
      }
    } else if (
      input.type !== 'deadline_expired_no_action' &&
      input.type !== 'case_closed' &&
      state.nextDeadline.kind === 'user_action' &&
      state.nextDeadline.date
    ) {
      const cmp = compareJalaliDates(
        actionDateForDeadlineCheck,
        state.nextDeadline.date,
      );
      if (cmp !== null && cmp > 0) {
        outOfDeadline = true;
        outOfDeadlineBasisLabel = state.nextDeadline.date;
        warnings.push(
          `${STAGE_LEGAL_NOTES.outOfDeadlineWarning} (مهلت مقرر: ${toPersianDigits(state.nextDeadline.date)})`,
        );
      }
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    warnings,
    outOfDeadline,
    outOfDeadlineBasisLabel,
  };
}

/**
 * «برگشت آخرین اقدام» برای پرونده‌های engine=events:
 * حذف فیزیکی انجام نمی‌شود؛ آخرین رویدادِ غیر-voided با دلیل و تاریخ voided علامت می‌خورد
 * و تابع مشترک deriveTaxCaseState آن را در محاسبه وضعیت، ارقام و مهلت نادیده می‌گیرد.
 */
export function voidLastCaseEvent(
  taxCase: TaxCase,
  reason: string,
  nowIso: string = new Date().toISOString(),
): TaxCase {
  if (resolveCaseEngine(taxCase) !== 'events') {
    return taxCase;
  }
  const events = taxCase.events ?? [];
  let targetIdx = -1;
  for (let i = events.length - 1; i >= 0; i--) {
    if (!events[i].voided) {
      targetIdx = i;
      break;
    }
  }
  if (targetIdx === -1) {
    return taxCase;
  }
  const updatedEvents = events.map((evt, idx) =>
    idx === targetIdx
      ? {
          ...evt,
          voided: true,
          voidedAt: nowIso,
          voidReason: reason.trim(),
        }
      : evt,
  );
  return {
    ...taxCase,
    events: updatedEvents,
    updatedAt: nowIso,
  };
}

export function appendCaseEvent(
  taxCase: TaxCase,
  newEvent: TaxCaseEvent,
  nowIso: string = new Date().toISOString(),
): TaxCase {
  return {
    ...taxCase,
    engine: 'events',
    events: [...(taxCase.events ?? []), newEvent],
    updatedAt: nowIso,
  };
}

export interface CaseEventUpdateResult {
  ok: boolean;
  updatedCase?: TaxCase;
  error?: string;
  incompatibleDownstreamCount?: number;
  voidedDownstreamCount?: number;
}

function eventToValidationInput(evt: TaxCaseEvent): CaseEventValidationInput {
  return {
    type: evt.type,
    eventDate: evt.eventDate,
    notificationDate: evt.notificationDate,
    issueDate: evt.issueDate,
    description: evt.description,
    figures: evt.figures,
    expertName: evt.expertName,
    expertExecutionDate: evt.expertExecutionDate,
    expertResult: evt.expertResult,
    art238Outcome: evt.art238Outcome,
    hearingDate: evt.hearingDate,
    hearingTime: evt.hearingTime,
    hearingLocation: evt.hearingLocation,
    reinviteReasonKind: evt.reinviteReasonKind,
    taxAdministrationApproved: evt.taxAdministrationApproved,
    verdictOutcome: evt.verdictOutcome,
    primaryPostVerdictChoice: evt.primaryPostVerdictChoice,
    objector: evt.objector,
    documentNumber: evt.documentNumber,
    newAssessmentNumber: evt.newAssessmentNumber,
    newAssessmentIssueDate: evt.newAssessmentIssueDate,
    newAssessmentNotificationDate: evt.newAssessmentNotificationDate,
    newAssessmentDueDate: evt.newAssessmentDueDate,
    finalAmountRials: evt.finalAmountRials,
    residency: evt.residency,
    supremeOutcome: evt.supremeOutcome,
    divanOutcome: evt.divanOutcome,
    directVerdictRequested: evt.directVerdictRequested,
    directVerdictAccepted: evt.directVerdictAccepted,
    closingReason: evt.closingReason,
    closingReasonNote: evt.closingReasonNote,
    executionOrderNumber: evt.executionOrderNumber,
    executionOrderDate: evt.executionOrderDate,
    executionAmountRials: evt.executionAmountRials,
    installmentAmountRials: evt.installmentAmountRials,
    installmentCount: evt.installmentCount,
    installmentStartDate: evt.installmentStartDate,
    forgivenPenaltyRials: evt.forgivenPenaltyRials,
    executiveObjectionOutcome: evt.executiveObjectionOutcome,
    outOfDeadlineNote: evt.outOfDeadlineNote,
  };
}

export function updateCaseEventInPlace(
  taxCase: TaxCase,
  eventId: string,
  updatedEvent: TaxCaseEvent,
  options?: {
    todayStr?: string;
    nowIso?: string;
    allowVoidIncompatibleDownstream?: boolean;
  },
): CaseEventUpdateResult {
  if (resolveCaseEngine(taxCase) !== 'events') {
    return {ok: false, error: 'ویرایش رویداد فقط برای پرونده‌های جدید پشتیبانی می‌شود.'};
  }
  const todayStr = options?.todayStr ?? getTodayJalaliString();
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const allowVoidDownstream = Boolean(options?.allowVoidIncompatibleDownstream);

  const allEvents = taxCase.events ?? [];
  const activeEvents = allEvents.filter((e) => !e.voided);
  const activeIdx = activeEvents.findIndex((e) => e.id === eventId);
  if (activeIdx === -1) {
    return {ok: false, error: 'رویداد مورد نظر برای ویرایش یافت نشد.'};
  }

  const prefixActiveIds = new Set(
    activeEvents.slice(0, activeIdx).map((e) => e.id),
  );
  const contextBefore: TaxCase = {
    ...taxCase,
    events: allEvents.filter((e) => e.voided || prefixActiveIds.has(e.id)),
  };

  const preState = deriveTaxCaseState(contextBefore, todayStr);
  const selfValidation = validateCaseEventInput(
    contextBefore,
    eventToValidationInput(updatedEvent),
    todayStr,
  );
  if (!selfValidation.valid) {
    const firstErr = Object.values(selfValidation.fieldErrors)[0];
    return {
      ok: false,
      error: firstErr || 'لطفاً خطاهای فرم این مرحله را برطرف کنید.',
    };
  }

  const isUpdatedBoardEvent =
    updatedEvent.type === 'board_invite' ||
    updatedEvent.type === 'board_expert_order' ||
    updatedEvent.type === 'board_verdict';

  const normalizedUpdated: TaxCaseEvent = {
    ...updatedEvent,
    id: eventId,
    boardLevel: isUpdatedBoardEvent
      ? preState.boardLevel ?? updatedEvent.boardLevel ?? 'primary'
      : undefined,
    outOfDeadline: selfValidation.outOfDeadline || undefined,
    outOfDeadlineNote: selfValidation.outOfDeadline
      ? updatedEvent.outOfDeadlineNote?.trim() || undefined
      : undefined,
  };

  const simActive: TaxCaseEvent[] = [
    ...activeEvents.slice(0, activeIdx),
    normalizedUpdated,
  ];
  const incompatibleIds = new Set<string>();
  const syncedDownstreamMap = new Map<string, TaxCaseEvent>();

  for (let k = activeIdx + 1; k < activeEvents.length; k++) {
    const nextEvt = activeEvents[k];
    const simCase: TaxCase = {
      ...taxCase,
      events: simActive,
    };
    const simState = deriveTaxCaseState(simCase, todayStr);
    const isNextExecShortcut =
      simState.stageId === 'final_sheet_issued' &&
      !simState.hasFinalSheetAfterArt251Adjust &&
      (nextEvt.type === 'executive_order_issued' ||
        nextEvt.type === 'installment_agreement' ||
        nextEvt.type === 'penalty_forgiveness_191');
    const isNextAllowed =
      isNextExecShortcut ||
      simState.allowedActions.some((a) => a.eventType === nextEvt.type);

    if (!isNextAllowed) {
      const remainingCount = activeEvents.length - k;
      if (!allowVoidDownstream) {
        return {
          ok: false,
          incompatibleDownstreamCount: remainingCount,
          error: `با تغییر این مرحله، ${toPersianDigits(remainingCount)} مرحلهٔ بعدی با مسیر جدید همخوانی ندارد. با تأیید، آن مراحل با وضعیت برگشت‌خورده بایگانی می‌شوند.`,
        };
      }
      for (let m = k; m < activeEvents.length; m++) {
        incompatibleIds.add(activeEvents[m].id);
      }
      break;
    }

    const nextValidation = validateCaseEventInput(
      simCase,
      eventToValidationInput(nextEvt),
      todayStr,
    );
    const dateErr =
      nextValidation.fieldErrors.eventDate ||
      nextValidation.fieldErrors.issueDate ||
      nextValidation.fieldErrors.notificationDate;
    if (dateErr) {
      const nextTitle = EVENT_ACTION_CATALOG[nextEvt.type]?.title ?? nextEvt.type;
      return {
        ok: false,
        error: `تغییر این مرحله با تاریخ مرحلهٔ بعدی («${nextTitle}» در ${toPersianDigits(nextEvt.eventDate)}) تداخل دارد: ${dateErr}`,
      };
    }

    const isNextBoardEvent =
      nextEvt.type === 'board_invite' ||
      nextEvt.type === 'board_expert_order' ||
      nextEvt.type === 'board_verdict';

    const syncedNext: TaxCaseEvent = {
      ...nextEvt,
      boardLevel: isNextBoardEvent
        ? simState.boardLevel ?? nextEvt.boardLevel ?? 'primary'
        : nextEvt.boardLevel,
    };
    syncedDownstreamMap.set(syncedNext.id, syncedNext);
    simActive.push(syncedNext);
  }

  const nextAllEvents = allEvents.map((evt) => {
    if (evt.id === eventId) {
      return normalizedUpdated;
    }
    if (incompatibleIds.has(evt.id)) {
      return {
        ...evt,
        voided: true,
        voidedAt: nowIso,
        voidReason: 'تغییر مسیر در ویرایش مرحلهٔ قبل',
      };
    }
    return syncedDownstreamMap.get(evt.id) ?? evt;
  });

  return {
    ok: true,
    updatedCase: {
      ...taxCase,
      events: nextAllEvents,
      updatedAt: nowIso,
    },
    voidedDownstreamCount: incompatibleIds.size,
  };
}

export interface EventDeletionImpact {
  canAnalyze: boolean;
  found: boolean;
  isLastActive: boolean;
  isStandaloneMiddle: boolean;
  dependentEventsCount: number;
  dependentEventTitles: string[];
  error?: string;
}

/**
 * بررسی تأثیر حذف/برگشت یک رویداد از خط زمانی با رعایت سلسله‌مراتب قانونی و زمانی.
 */
export function inspectEventDeletionImpact(
  taxCase: TaxCase,
  eventId: string,
  todayStr: string = getTodayJalaliString(),
): EventDeletionImpact {
  if (resolveCaseEngine(taxCase) !== 'events') {
    return {
      canAnalyze: false,
      found: false,
      isLastActive: false,
      isStandaloneMiddle: false,
      dependentEventsCount: 0,
      dependentEventTitles: [],
      error: 'تنها برای پرونده‌های مبتنی بر رویداد پشتیبانی می‌شود.',
    };
  }

  const allEvents = taxCase.events ?? [];
  const activeEvents = allEvents.filter((e) => !e.voided);
  const idx = activeEvents.findIndex((e) => e.id === eventId);

  if (idx === -1) {
    return {
      canAnalyze: true,
      found: false,
      isLastActive: false,
      isStandaloneMiddle: false,
      dependentEventsCount: 0,
      dependentEventTitles: [],
      error: 'رویداد مورد نظر یافت نشد یا قبلاً برگشت خورده است.',
    };
  }

  if (idx === activeEvents.length - 1) {
    return {
      canAnalyze: true,
      found: true,
      isLastActive: true,
      isStandaloneMiddle: false,
      dependentEventsCount: 0,
      dependentEventTitles: [],
    };
  }

  // Simulate chain without activeEvents[idx] to see whether subsequent steps stay valid
  const simActive: TaxCaseEvent[] = [...activeEvents.slice(0, idx)];
  for (let k = idx + 1; k < activeEvents.length; k++) {
    const nextEvt = activeEvents[k];
    const simCase: TaxCase = {
      ...taxCase,
      events: simActive,
    };
    const simState = deriveTaxCaseState(simCase, todayStr);
    const isNextExecShortcut =
      simState.stageId === 'final_sheet_issued' &&
      !simState.hasFinalSheetAfterArt251Adjust &&
      (nextEvt.type === 'executive_order_issued' ||
        nextEvt.type === 'installment_agreement' ||
        nextEvt.type === 'penalty_forgiveness_191');
    const isNextAllowed =
      isNextExecShortcut ||
      simState.allowedActions.some((a) => a.eventType === nextEvt.type);
    const nextVal = validateCaseEventInput(
      simCase,
      eventToValidationInput(nextEvt),
      todayStr,
    );
    const dateErr =
      nextVal.fieldErrors.eventDate ||
      nextVal.fieldErrors.issueDate ||
      nextVal.fieldErrors.notificationDate;

    if (!isNextAllowed || dateErr) {
      const dependentList = activeEvents.slice(idx + 1);
      return {
        canAnalyze: true,
        found: true,
        isLastActive: false,
        isStandaloneMiddle: false,
        dependentEventsCount: dependentList.length,
        dependentEventTitles: dependentList.map((d, depOffset) =>
          getCaseEventDisplayTitle(d, activeEvents.slice(0, idx + 1 + depOffset)),
        ),
      };
    }

    const isNextBoardEvent =
      nextEvt.type === 'board_invite' ||
      nextEvt.type === 'board_expert_order' ||
      nextEvt.type === 'board_verdict';
    simActive.push({
      ...nextEvt,
      boardLevel: isNextBoardEvent
        ? simState.boardLevel ?? nextEvt.boardLevel ?? 'primary'
        : nextEvt.boardLevel,
    });
  }

  return {
    canAnalyze: true,
    found: true,
    isLastActive: false,
    isStandaloneMiddle: true,
    dependentEventsCount: 0,
    dependentEventTitles: [],
  };
}

/**
 * حذف منطقی (برگشت / Void) یک رویداد از خط زمانی با کنترل سلسله‌مراتب:
 * - اگر آخرین رویداد یا یک رویداد میانیِ مستقل (مثل قرار کارشناسی ماده ۲۳۸) باشد: فقط همان ردیف برگشت می‌خورد.
 * - اگر ردیف میانیِ دارای مراحل وابستهٔ بعدی باشد: فقط در صورت `cascadeDependent: true` آن ردیف و تمام مراحل وابستهٔ بعدی برگشت می‌خورند.
 */
export function deleteOrVoidCaseEventWithHierarchy(
  taxCase: TaxCase,
  eventId: string,
  reason: string,
  options?: {
    cascadeDependent?: boolean;
    hardDelete?: boolean;
    todayStr?: string;
    nowIso?: string;
  },
): CaseEventUpdateResult {
  const todayStr = options?.todayStr ?? getTodayJalaliString();
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const cascadeDependent = Boolean(options?.cascadeDependent);
  const hardDelete = Boolean(options?.hardDelete);

  const impact = inspectEventDeletionImpact(taxCase, eventId, todayStr);
  if (!impact.found) {
    return {
      ok: false,
      error: impact.error || 'رویداد مورد نظر یافت نشد.',
    };
  }

  if (!impact.isLastActive && !impact.isStandaloneMiddle && !cascadeDependent) {
    return {
      ok: false,
      incompatibleDownstreamCount: impact.dependentEventsCount,
      error: `به دلیل رعایت سلسله‌مراتب مراحل، حذف این ردیف ${toPersianDigits(impact.dependentEventsCount)} مرحلهٔ بعدی را بی‌اعتبار می‌کند. از گزینهٔ «حذف این مرحله و مراحل وابستهٔ بعدی» استفاده کنید.`,
    };
  }

  const allEvents = taxCase.events ?? [];
  const activeEvents = allEvents.filter((e) => !e.voided);
  const activeIdx = activeEvents.findIndex((e) => e.id === eventId);
  const targetVoidIds = new Set<string>();

  if (impact.isLastActive || impact.isStandaloneMiddle) {
    targetVoidIds.add(eventId);
  } else {
    for (let k = activeIdx; k < activeEvents.length; k++) {
      targetVoidIds.add(activeEvents[k].id);
    }
  }

  const cleanReason =
    reason.trim() ||
    (targetVoidIds.size > 1
      ? 'حذف سلسله‌ای از خط زمانی'
      : 'حذف / برگشت از خط زمانی');

  const nextAllEvents = hardDelete
    ? allEvents.filter((evt) => !targetVoidIds.has(evt.id))
    : allEvents.map((evt) =>
        targetVoidIds.has(evt.id)
          ? {
              ...evt,
              voided: true,
              voidedAt: nowIso,
              voidReason: cleanReason,
            }
          : evt,
      );

  return {
    ok: true,
    updatedCase: {
      ...taxCase,
      events: nextAllEvents,
      updatedAt: nowIso,
    },
    voidedDownstreamCount: Math.max(0, targetVoidIds.size - 1),
  };
}

/**
 * درج یک یا چند رویداد جاافتاده پیش از یک رویداد مشخص (مثلاً قرار کارشناسی + دعوت مجدد پیش از رأی هیأت).
 * بازهٔ تاریخ‌ها و همخوانی تمام مراحل بعدی را با رعایت سلسله‌مراتب بازپخش و اعتبارسنجی می‌کند.
 */
export function insertCaseEventsBefore(
  taxCase: TaxCase,
  beforeEventId: string,
  newEvents: TaxCaseEvent[],
  options?: {
    allowVoidIncompatibleDownstream?: boolean;
    todayStr?: string;
    nowIso?: string;
  },
): CaseEventUpdateResult {
  if (resolveCaseEngine(taxCase) !== 'events') {
    return {
      ok: false,
      error: 'درج مرحله فقط برای پرونده‌های مبتنی بر رویداد پشتیبانی می‌شود.',
    };
  }
  if (!newEvents || newEvents.length === 0) {
    return {ok: false, error: 'رویدادی برای درج مشخص نشده است.'};
  }

  const todayStr = options?.todayStr ?? getTodayJalaliString();
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const allowVoidDownstream = Boolean(options?.allowVoidIncompatibleDownstream);

  const allEvents = taxCase.events ?? [];
  const activeEvents = allEvents.filter((e) => !e.voided);
  const beforeActiveIdx = activeEvents.findIndex((e) => e.id === beforeEventId);
  const beforeAllIdx = allEvents.findIndex((e) => e.id === beforeEventId);

  if (beforeActiveIdx === -1 || beforeAllIdx === -1) {
    return {ok: false, error: 'رویداد مرجع برای درج یافت نشد.'};
  }

  const simActive: TaxCaseEvent[] = [...activeEvents.slice(0, beforeActiveIdx)];
  const normalizedInserted: TaxCaseEvent[] = [];

  for (const rawEvt of newEvents) {
    const simCase: TaxCase = {
      ...taxCase,
      events: simActive,
    };
    const simState = deriveTaxCaseState(simCase, todayStr);
    const val = validateCaseEventInput(
      simCase,
      eventToValidationInput(rawEvt),
      todayStr,
    );
    if (!val.valid) {
      const firstErr = Object.values(val.fieldErrors)[0];
      return {
        ok: false,
        error: firstErr || 'اطلاعات مرحلهٔ درج‌شده معتبر نیست.',
      };
    }

    const isBoardEvt =
      rawEvt.type === 'board_invite' ||
      rawEvt.type === 'board_expert_order' ||
      rawEvt.type === 'board_verdict';

    const normEvt: TaxCaseEvent = {
      ...rawEvt,
      boardLevel: isBoardEvt
        ? simState.boardLevel ?? rawEvt.boardLevel ?? 'primary'
        : undefined,
      outOfDeadline: val.outOfDeadline || undefined,
      outOfDeadlineNote: val.outOfDeadline
        ? rawEvt.outOfDeadlineNote?.trim() || undefined
        : undefined,
    };
    normalizedInserted.push(normEvt);
    simActive.push(normEvt);
  }

  const incompatibleIds = new Set<string>();
  const syncedDownstreamMap = new Map<string, TaxCaseEvent>();

  for (let k = beforeActiveIdx; k < activeEvents.length; k++) {
    const nextEvt = activeEvents[k];
    const simCase: TaxCase = {
      ...taxCase,
      events: simActive,
    };
    const simState = deriveTaxCaseState(simCase, todayStr);
    const isNextExecShortcut =
      simState.stageId === 'final_sheet_issued' &&
      !simState.hasFinalSheetAfterArt251Adjust &&
      (nextEvt.type === 'executive_order_issued' ||
        nextEvt.type === 'installment_agreement' ||
        nextEvt.type === 'penalty_forgiveness_191');
    const isNextAllowed =
      isNextExecShortcut ||
      simState.allowedActions.some((a) => a.eventType === nextEvt.type);

    if (!isNextAllowed) {
      const remainingCount = activeEvents.length - k;
      if (!allowVoidDownstream) {
        return {
          ok: false,
          incompatibleDownstreamCount: remainingCount,
          error: `با درج این مرحله، ${toPersianDigits(remainingCount)} مرحلهٔ بعدی با مسیر جدید همخوانی ندارد. در صورت تأیید، آن مراحل با وضعیت برگشت‌خورده بایگانی می‌شوند.`,
        };
      }
      for (let m = k; m < activeEvents.length; m++) {
        incompatibleIds.add(activeEvents[m].id);
      }
      break;
    }

    const nextVal = validateCaseEventInput(
      simCase,
      eventToValidationInput(nextEvt),
      todayStr,
    );
    const dateErr =
      nextVal.fieldErrors.eventDate ||
      nextVal.fieldErrors.issueDate ||
      nextVal.fieldErrors.notificationDate;
    if (dateErr) {
      const nextTitle = EVENT_ACTION_CATALOG[nextEvt.type]?.title ?? nextEvt.type;
      return {
        ok: false,
        error: `تاریخ مرحلهٔ درج‌شده با مرحلهٔ بعدی («${nextTitle}» در تاریخ ${toPersianDigits(nextEvt.eventDate)}) تداخل دارد: ${dateErr}`,
      };
    }

    const isNextBoardEvt =
      nextEvt.type === 'board_invite' ||
      nextEvt.type === 'board_expert_order' ||
      nextEvt.type === 'board_verdict';

    const syncedNext: TaxCaseEvent = {
      ...nextEvt,
      boardLevel: isNextBoardEvt
        ? simState.boardLevel ?? nextEvt.boardLevel ?? 'primary'
        : nextEvt.boardLevel,
    };
    syncedDownstreamMap.set(syncedNext.id, syncedNext);
    simActive.push(syncedNext);
  }

  const nextAllEvents: TaxCaseEvent[] = [];
  allEvents.forEach((evt, idx) => {
    if (idx === beforeAllIdx) {
      nextAllEvents.push(...normalizedInserted);
    }
    if (incompatibleIds.has(evt.id)) {
      nextAllEvents.push({
        ...evt,
        voided: true,
        voidedAt: nowIso,
        voidReason: 'تغییر مسیر بر اثر درج مرحلهٔ میانی',
      });
    } else {
      nextAllEvents.push(syncedDownstreamMap.get(evt.id) ?? evt);
    }
  });

  return {
    ok: true,
    updatedCase: {
      ...taxCase,
      events: nextAllEvents,
      updatedAt: nowIso,
    },
    voidedDownstreamCount: incompatibleIds.size,
  };
}

export function getHorizontalStepsSummary(): readonly string[] {
  return HORIZONTAL_STAGE_STEPS;
}
