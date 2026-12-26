import {
  isAssessmentDocument,
  TaxCase,
  TaxSeason,
  TaxType,
  WorkflowStageId,
} from '../types/tax';
import {
  DerivedTaxCaseState,
  deriveTaxCaseState,
  getLegacyStageId,
  getLegacyStatusLabel,
  LEGACY_DISPUTE_STAGES,
  LEGACY_FINALIZED_STAGES,
  LEGACY_FINALIZED_STATUSES,
  resolveCaseEngine,
} from './caseLifecycle';
import {daysUntilJalaliDate, toPersianDigits} from './jalali';

export interface TaxCaseChain {
  id: string;
  rootCase: TaxCase;
  latestCase: TaxCase;
  nodes: TaxCase[];
  isFinalized: boolean;
  isInDispute: boolean;
  isRefund: boolean;
  hasUrgentDeadline: boolean;
  minDaysLeft: number | null;
  currentDebtRials: number;
  derivedState?: DerivedTaxCaseState;
}

// Single source of truth lives in caseLifecycle.ts.
const FINALIZED_STAGES = LEGACY_FINALIZED_STAGES;
const FINALIZED_STATUSES = LEGACY_FINALIZED_STATUSES;
const DISPUTE_STAGES = LEGACY_DISPUTE_STAGES;

export function formatTaxTypeLabel(
  taxType: TaxType,
  season?: TaxSeason,
): string {
  return season ? `${taxType} (فصل ${season})` : taxType;
}

export function formatDocumentTitle(
  item: Pick<TaxCase, 'documentType' | 'isSupplementary'>,
): string {
  return item.isSupplementary ? `${item.documentType} متمم` : item.documentType;
}

export function findMatchingPrimaryCases(
  cases: TaxCase[],
  params: {
    businessId: string;
    fiscalYear: number;
    taxType: TaxType;
    season?: TaxSeason;
    isSeasonal: boolean;
    excludeCaseIds?: (string | undefined)[];
  },
): TaxCase[] {
  const excluded = new Set(
    (params.excludeCaseIds ?? []).filter((id): id is string => Boolean(id)),
  );
  return cases.filter((c) => {
    if (excluded.has(c.id)) return false;
    if (c.businessId !== params.businessId) return false;
    if (c.fiscalYear !== params.fiscalYear) return false;
    if (c.taxType !== params.taxType) return false;
    if (params.isSeasonal && c.season !== params.season) return false;
    if (c.isSupplementary) return false;
    if (c.parentCaseId) return false;
    return true;
  });
}

export function getEffectiveWorkflowStatus(item: TaxCase): string {
  if (resolveCaseEngine(item) === 'events') {
    return deriveTaxCaseState(item).statusLabel;
  }
  return getLegacyStatusLabel(item);
}

export function getEffectiveWorkflowStage(item: TaxCase): WorkflowStageId {
  if (resolveCaseEngine(item) === 'events') {
    return item.workflowStage ?? 'initial_assessment';
  }
  return getLegacyStageId(item);
}

export function canOpenWorkflow(item: TaxCase): boolean {
  return (
    isAssessmentDocument(item.documentType) ||
    item.documentType === 'برگ قطعی' ||
    item.documentType === 'برگ اجرایی'
  );
}

export function getWorkflowBadgeInfo(item: TaxCase): {
  label: string;
  tone: 'rose' | 'amber' | 'teal' | 'neutral';
  badgeClass: string;
} {
  if (resolveCaseEngine(item) === 'events') {
    const derived = deriveTaxCaseState(item);
    const label = derived.statusLabel;
    const st = derived.stageId;

    if (
      st === 'divan_pending' ||
      st === 'divan_recomplaint_pending' ||
      st === 'supreme_council_pending' ||
      st === 'art251_pending' ||
      st === 'executive_216_pending' ||
      st === 'board_primary_verdict_issued' ||
      st === 'board_parallel_divan_confirmed'
    ) {
      return {
        label,
        tone: 'rose',
        badgeClass:
          'bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/45 text-rose-700 dark:text-rose-300 aizome:text-rose-200 border-rose-200 dark:border-rose-900 aizome:border-rose-700/60',
      };
    }

    if (
      st === 'art238_pending' ||
      st === 'awaiting_amended_assessment' ||
      st.endsWith('_waiting_invite') ||
      st.endsWith('_invited') ||
      st === 'divan_official_expert_pending' ||
      st === 'executive_order_active'
    ) {
      return {
        label,
        tone: 'amber',
        badgeClass:
          'bg-[#EDE0C6] dark:bg-[#2F6BFF]/20 aizome:bg-[#273661] text-[#57350B] dark:text-[#90AEFF] aizome:text-[#FF7A40] border-[#B89B64] dark:border-[#2F6BFF]/50 aizome:border-[#FF5B14]/45',
      };
    }

    if (
      st === 'awaiting_final_sheet' ||
      st === 'final_sheet_issued' ||
      st === 'closed'
    ) {
      return {
        label,
        tone: 'teal',
        badgeClass:
          'bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0] text-[#F4EAD5] dark:text-white aizome:text-[#1C2747] border-[#1E3B2F] dark:border-[#2F6BFF] aizome:border-[#DCDFE0]',
      };
    }

    return {
      label,
      tone: 'neutral',
      badgeClass:
        'bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#16203B] text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] border-[#D7C7A8] dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25',
    };
  }

  const status = getEffectiveWorkflowStatus(item);

  if (
    status === 'عدم توافق - ثبت اعتراض به هیأت' ||
    status === 'رای هیات بدوی - تایید عینی برگ تشخیص' ||
    status === 'اعتراض به هیأت تجدیدنظر' ||
    status === 'اعتراض به شورای عالی مالیاتی' ||
    status === 'دادخواست به دیوان عدالت اداری' ||
    status === 'شکایت مجدد دیوان - درخواست رای مستقیم' ||
    status === 'اعتراض ماده ۲۵۱ مکرر ق.م.م'
  ) {
    return {
      label: status,
      tone: 'rose',
      badgeClass:
        'bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/45 text-rose-700 dark:text-rose-300 aizome:text-rose-200 border-rose-200 dark:border-rose-900 aizome:border-rose-700/60',
    };
  }
  if (
    status.includes('ابلاغ دعوت') ||
    status.includes('قرار کارشناسی') ||
    status.includes('کارشناس رسمی') ||
    status.includes('نقض و ارجاع') ||
    status === 'اعتراض ماده ۲۳۸ ق.م.م'
  ) {
    return {
      label: status,
      tone: 'amber',
      badgeClass:
        'bg-[#EDE0C6] dark:bg-[#2F6BFF]/20 aizome:bg-[#273661] text-[#57350B] dark:text-[#90AEFF] aizome:text-[#FF7A40] border-[#B89B64] dark:border-[#2F6BFF]/50 aizome:border-[#FF5B14]/45',
    };
  }
  if (
    status.includes('برگ قطعی') ||
    status.includes('توافق') ||
    status.includes('تعدیل') ||
    status.includes('رای') ||
    status.includes('عدم نقض')
  ) {
    return {
      label: status,
      tone: 'teal',
      badgeClass:
        'bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0] text-[#F4EAD5] dark:text-white aizome:text-[#1C2747] border-[#1E3B2F] dark:border-[#2F6BFF] aizome:border-[#DCDFE0]',
    };
  }
  return {
    label: status,
    tone: 'neutral',
    badgeClass:
      'bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#16203B] text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] border-[#D7C7A8] dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25',
  };
}

export interface CaseAlertEvaluation {
  dueDate: string;
  daysLeft: number | null;
  reminderDate: string | null;
  reminderDaysLeft: number | null;
  isUrgent: boolean;
  reminderActive: boolean;
  deadlineNote?: string;
  debtRials: number;
  statusLabel: string;
  derivedState?: DerivedTaxCaseState;
}

export function getCaseAlertEvaluation(
  item: TaxCase,
  leadDays: number,
): CaseAlertEvaluation {
  if (resolveCaseEngine(item) !== 'events') {
    const legacyStage = getEffectiveWorkflowStage(item);
    const legacyStatus = getEffectiveWorkflowStatus(item);
    const isClosedLegacy = legacyStage === 'closed_no_remand';
    const isFinalizedLegacy =
      FINALIZED_STAGES.has(legacyStage) || FINALIZED_STATUSES.has(legacyStatus);
    const daysLeft = daysUntilJalaliDate(item.dueDate);
    return {
      dueDate: item.dueDate,
      daysLeft,
      reminderDate: null,
      reminderDaysLeft: null,
      isUrgent:
        !isClosedLegacy &&
        !isFinalizedLegacy &&
        daysLeft !== null &&
        daysLeft <= leadDays,
      reminderActive: false,
      debtRials: item.taxDebtRials ?? item.amountRials ?? 0,
      statusLabel: legacyStatus,
    };
  }

  const derived = deriveTaxCaseState(item);
  const dueDate = derived.nextDeadline.date || '';
  const daysLeft = dueDate ? daysUntilJalaliDate(dueDate) : null;
  const reminderDate = derived.nextDeadline.reminderDate || null;
  const reminderDaysLeft = reminderDate
    ? daysUntilJalaliDate(reminderDate)
    : null;

  const isTrackableDeadline =
    derived.nextDeadline.kind === 'user_action' ||
    derived.nextDeadline.kind === 'informational';
  const reminderTriggered =
    isTrackableDeadline &&
    reminderDaysLeft !== null &&
    reminderDaysLeft <= leadDays;
  const deadlineTriggered =
    isTrackableDeadline && daysLeft !== null && daysLeft <= leadDays;

  const isExpiredFinalSheet =
    derived.stageId === 'final_sheet_issued' &&
    daysLeft !== null &&
    daysLeft < 0;

  return {
    dueDate,
    daysLeft,
    reminderDate,
    reminderDaysLeft,
    isUrgent:
      !derived.isClosed &&
      !isExpiredFinalSheet &&
      (deadlineTriggered || reminderTriggered),
    reminderActive:
      !derived.isClosed &&
      reminderDaysLeft !== null &&
      reminderDaysLeft <= 0 &&
      (daysLeft === null || daysLeft > leadDays),
    deadlineNote: derived.nextDeadline.note,
    debtRials: derived.effectiveDebtRials,
    statusLabel: derived.statusLabel,
    derivedState: derived,
  };
}

export function buildDeadlineSmsBody(
  taxCase: TaxCase,
  daysRemaining: number,
  mode: 'manual' | 'auto_login' = 'manual',
): string {
  const isEvents = resolveCaseEngine(taxCase) === 'events';
  const alertEval = isEvents ? getCaseAlertEvaluation(taxCase, 0) : null;
  const targetDue = isEvents
    ? alertEval!.dueDate || taxCase.dueDate
    : taxCase.dueDate;
  const taxPart = `${taxCase.taxType}${taxCase.season ? ` - فصل ${taxCase.season}` : ''}`;

  if (mode === 'auto_login') {
    const base = `${formatDocumentTitle(taxCase)} (${taxPart}) سال مالی ${toPersianDigits(taxCase.fiscalYear)} سررسید ${toPersianDigits(targetDue)} نیازمند پیگیری است.`;
    return isEvents && alertEval?.deadlineNote
      ? `${base} (${alertEval.deadlineNote})`
      : base;
  }

  const timingText =
    daysRemaining < 0
      ? `${toPersianDigits(Math.abs(daysRemaining))} روز از موعد آن گذشته است`
      : daysRemaining === 0
        ? 'امروز آخرین مهلت آن است'
        : `${toPersianDigits(daysRemaining)} روز تا سررسید آن باقی مانده است`;

  const base = `${formatDocumentTitle(taxCase)} (${taxPart}) سال مالی ${toPersianDigits(taxCase.fiscalYear)} با تاریخ سررسید ${toPersianDigits(targetDue)} — ${timingText}.`;
  return isEvents && alertEval?.deadlineNote
    ? `${base} (${alertEval.deadlineNote})`
    : base;
}

export function getDueBadgeText(
  dueDate: string,
  leadDays: number,
): {label: string; className: string; isUrgent: boolean} {
  const days = daysUntilJalaliDate(dueDate);
  if (days === null) {
    return {
      label: '—',
      className: 'text-slate-500 aizome:text-[#DCDFE0]/60',
      isUrgent: false,
    };
  }
  if (days < 0) {
    return {
      label: `${toPersianDigits(Math.abs(days))} روز تاخیر از موعد`,
      className: 'text-rose-600 dark:text-rose-400 aizome:text-rose-300 font-bold',
      isUrgent: true,
    };
  }
  if (days === 0) {
    return {
      label: 'امروز آخرین مهلت است',
      className: 'text-rose-600 dark:text-rose-400 aizome:text-rose-300 font-bold',
      isUrgent: true,
    };
  }
  if (days <= leadDays) {
    return {
      label: `${toPersianDigits(days)} روز تا سررسید`,
      className: 'text-[#6B4210] dark:text-[#FF9240] aizome:text-[#FF7A40] font-bold',
      isUrgent: true,
    };
  }
  return {
    label: `${toPersianDigits(days)} روز باقیمانده`,
    className: 'text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70',
    isUrgent: false,
  };
}

function getParentId(item: TaxCase): string | undefined {
  return item.parentCaseId ?? item.previousAssessment?.sourceCaseId;
}

export function buildTaxCaseChains(
  cases: TaxCase[],
  leadDays: number,
): TaxCaseChain[] {
  if (cases.length === 0) return [];

  const byId = new Map<string, TaxCase>();
  for (const c of cases) {
    byId.set(c.id, c);
  }

  const childrenMap = new Map<string, TaxCase[]>();
  const roots: TaxCase[] = [];

  for (const c of cases) {
    const pid = getParentId(c);
    if (pid && pid !== c.id && byId.has(pid)) {
      const list = childrenMap.get(pid) ?? [];
      list.push(c);
      childrenMap.set(pid, list);
    } else {
      roots.push(c);
    }
  }

  const visited = new Set<string>();
  const chains: TaxCaseChain[] = [];

  const collectChainNodes = (start: TaxCase): TaxCase[] => {
    const nodes: TaxCase[] = [];
    const queue: TaxCase[] = [start];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr.id)) continue;
      visited.add(curr.id);
      nodes.push(curr);

      const children = childrenMap.get(curr.id) ?? [];
      const sortedChildren = [...children].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      );
      for (const ch of sortedChildren) {
        if (!visited.has(ch.id)) {
          queue.push(ch);
        }
      }
    }

    return nodes.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  };

  for (const root of roots) {
    if (visited.has(root.id)) continue;
    const nodes = collectChainNodes(root);
    if (nodes.length === 0) continue;
    chains.push(finalizeChain(nodes, leadDays));
  }

  for (const c of cases) {
    if (!visited.has(c.id)) {
      const nodes = collectChainNodes(c);
      if (nodes.length > 0) {
        chains.push(finalizeChain(nodes, leadDays));
      }
    }
  }

  return chains.sort((a, b) =>
    b.latestCase.updatedAt.localeCompare(a.latestCase.updatedAt),
  );
}

function finalizeChain(nodes: TaxCase[], leadDays: number): TaxCaseChain {
  const rootCase = nodes[0];
  const latestCase = nodes[nodes.length - 1];

  if (resolveCaseEngine(latestCase) === 'events') {
    const derived = deriveTaxCaseState(latestCase);
    const alertEval = getCaseAlertEvaluation(latestCase, leadDays);
    const hasActionableFinalDeadline =
      derived.stageId === 'final_sheet_issued' &&
      alertEval.isUrgent &&
      alertEval.daysLeft !== null &&
      alertEval.daysLeft >= 0;
    const isArchived =
      derived.isClosed || (derived.isFinalized && !hasActionableFinalDeadline);
    const hasUrgentDeadline =
      alertEval.isUrgent && (!isArchived || hasActionableFinalDeadline);

    return {
      id: rootCase.id,
      rootCase,
      latestCase,
      nodes,
      isFinalized: isArchived,
      isInDispute: derived.isInDispute,
      isRefund: derived.isRefund,
      hasUrgentDeadline,
      minDaysLeft: alertEval.daysLeft,
      currentDebtRials: derived.effectiveDebtRials,
      derivedState: derived,
    };
  }

  const latestStatus = getEffectiveWorkflowStatus(latestCase);
  const latestStage = getEffectiveWorkflowStage(latestCase);
  const daysLeft = daysUntilJalaliDate(latestCase.dueDate);

  const isRefund = latestCase.documentType === 'برگ استرداد';
  const isInDispute = DISPUTE_STAGES.has(latestStage);

  const isFinalized =
    !isInDispute &&
    (FINALIZED_STAGES.has(latestStage) || FINALIZED_STATUSES.has(latestStatus));

  const hasActionableFinalDeadline =
    latestStage !== 'closed_no_remand' &&
    latestCase.documentType === 'برگ قطعی' &&
    daysLeft !== null &&
    daysLeft >= 0 &&
    daysLeft <= leadDays;

  const isArchived = isFinalized && !hasActionableFinalDeadline;

  const hasUrgentDeadline =
    daysLeft !== null &&
    daysLeft <= leadDays &&
    (!isArchived || hasActionableFinalDeadline);

  const currentDebtRials =
    latestCase.taxDebtRials ?? latestCase.amountRials ?? 0;

  return {
    id: rootCase.id,
    rootCase,
    latestCase,
    nodes,
    isFinalized: isArchived,
    isInDispute,
    isRefund,
    hasUrgentDeadline,
    minDaysLeft: daysLeft,
    currentDebtRials,
  };
}
