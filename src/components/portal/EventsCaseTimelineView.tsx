import React, {useMemo, useState} from 'react';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';
import {
  AlertTriangle,
  ArrowLeftRight,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileText,
  History,
  Lock,
  Paperclip,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {BOARD_LEVEL_LABELS} from '../../config/stageFlowConfig';
import {
  AttachmentMeta,
  CaseEventType,
  EntityType,
  TaxCase,
  TaxCaseEvent,
  TaxCaseNumbersSnapshot,
} from '../../types/tax';
import {computeAutoArticle190Penalty} from '../../utils/article190';
import {sumPenaltyBreakdown} from '../../utils/performancePenalties';
import {computeArticle192Penalty} from '../../utils/article192';
import {formatDocumentTitle, getDueBadgeText} from '../../utils/caseChains';
import {
  CaseEventUpdateResult,
  deriveTaxCaseState,
  getCaseEventDisplayTitle,
  inspectEventDeletionImpact,
} from '../../utils/caseLifecycle';
import {
  formatRials,
  getTodayJalaliString,
  toPersianDigits,
} from '../../utils/jalali';
import {getTaxCaseDeletionGuard} from '../../utils/storage';
import {
  DotTone,
  NextPendingDotNode,
  SerpentineDottedTimeline,
  TimelineDotNode,
  TimelineSectionHeader,
} from './SerpentineDottedTimeline';
import {SpecialistReferralButton} from './SpecialistReferralModal';

type TimelineWorkflowOpenTarget =
  | CaseEventType
  | {
      preselectedEventType?: CaseEventType;
      initialStepCursor?: number;
      insertBeforeEventId?: string;
    };

interface EventsCaseTimelineViewProps {
  businessName: string;
  entityType?: EntityType;
  taxCase: TaxCase;
  allCases: TaxCase[];
  leadDays: number;
  onClose: () => void;
  onOpenWorkflow: (taxCase: TaxCase, target?: TimelineWorkflowOpenTarget) => void;
  onEditCase: (taxCase: TaxCase) => void;
  onDeleteCase: (caseId: string) => void;
  onRequestDeleteChain?: () => void;
  onVoidLastEvent?: (taxCaseId: string, reason: string) => void;
  onDeleteCaseEventWithHierarchy?: (
    taxCaseId: string,
    eventId: string,
    reason: string,
    options?: { cascadeDependent?: boolean; hardDelete?: boolean },
  ) => CaseEventUpdateResult;
  onPreviewAttachment: (attachment: AttachmentMeta) => void;
  onOpenSpecialistReferral?: (taxCase: TaxCase) => void;
}

const ROOT_NODE_ID = '__root__';
const NEW_ASSESSMENT_NODE_PREFIX = '__new_assessment__';

function getEventBadgeAndDetails(
  evt: TaxCaseEvent,
  precedingEvents: readonly TaxCaseEvent[],
): {
  subtitle: string;
  tags: string[];
} {
  const tags: string[] = [];
  const subtitle = getCaseEventDisplayTitle(evt, precedingEvents);

  if (evt.boardLevel) {
    tags.push(BOARD_LEVEL_LABELS[evt.boardLevel]);
  }
  if (evt.reinviteReasonKind === 'session_not_held') {
    tags.push('ابلاغ مجدد (عدم برگزاری جلسه قبلی)');
  } else if (evt.reinviteReasonKind === 'taxpayer_request') {
    tags.push(
      evt.taxAdministrationApproved
        ? 'تجدید دعوت به درخواست مودی (با موافقت سازمان امور مالیاتی)'
        : 'تجدید دعوت به درخواست مودی',
    );
  }
  if (evt.art238Outcome) {
    const map = {
      agreement: 'توافق با ارقام جدید',
      agreement_referral: 'تعدیل ارقام و ارجاع به هیأت بدوی',
      compliance: 'تمکین',
      disagreement: 'عدم توافق و ارجاع به هیأت بدوی',
    };
    tags.push(map[evt.art238Outcome]);
  }
  if (
    evt.newAssessmentNumber ||
    evt.newAssessmentIssueDate ||
    evt.newAssessmentNotificationDate
  ) {
    tags.push('برگ تشخیص جدید صادر شد');
  }
  if (evt.verdictOutcome) {
    tags.push(
      evt.verdictOutcome === 'confirm_as_is' ? 'تأیید عین برگ' : 'تعدیل ارقام',
    );
  }
  if (evt.primaryPostVerdictChoice) {
    if (evt.primaryPostVerdictChoice === 'no_objection') {
      tags.push('عدم اعتراض (منتظر برگ قطعی)');
    } else {
      tags.push(
        `اعتراض به تجدیدنظر (${evt.objector ? `معترض: ${evt.objector}` : 'ثبت‌شده'})`,
      );
    }
  }
  if (evt.residency) {
    tags.push(
      evt.residency === 'outside'
        ? 'مقیم خارج کشور (۶ ماه)'
        : 'مقیم داخل کشور (۳ ماه)',
    );
  }
  if (evt.supremeOutcome) {
    tags.push(
      evt.supremeOutcome === 'remand'
        ? 'نقض و ارجاع به هم‌عرض'
        : 'عدم نقض (مختومه)',
    );
  }
  if (evt.divanOutcome) {
    tags.push(
      evt.divanOutcome === 'remand'
        ? 'نقض و ارجاع به هم‌عرض'
        : 'رد شکایت (مختومه)',
    );
  }
  if (evt.directVerdictRequested !== undefined) {
    tags.push(
      evt.directVerdictRequested
        ? 'با درخواست رأی مستقیم'
        : 'بدون درخواست رأی مستقیم',
    );
  }
  if (evt.directVerdictAccepted !== undefined) {
    tags.push(
      evt.directVerdictAccepted ? 'پذیرش رأی مستقیم' : 'رد درخواست رأی مستقیم',
    );
  }
  if (evt.closingReason) {
    tags.push(
      evt.closingReasonNote
        ? `دلیل ختم: ${evt.closingReason} (${evt.closingReasonNote})`
        : `دلیل ختم: ${evt.closingReason}`,
    );
  }

  return {subtitle, tags};
}

function getDotToneForEvent(evt: TaxCaseEvent): DotTone {
  if (evt.voided) return 'voided';
  if (evt.outOfDeadline) return 'red';

  switch (evt.type) {
    // تمامی ثبت اعتراض‌ها و موارد عدم تمکین / مختومه -> قرمز
    case 'objection_238':
    case 'supreme_complaint':
    case 'divan_complaint':
    case 'divan_recomplaint':
    case 'art251_objection':
    case 'deadline_expired_no_action':
    case 'case_closed':
      return 'red';
    case 'board_primary_post_verdict':
      return evt.primaryPostVerdictChoice === 'no_objection' ? 'green' : 'red';
    case 'art238_result':
      return evt.art238Outcome === 'disagreement' ||
        evt.art238Outcome === 'agreement_referral'
        ? 'red'
        : 'green';
    // برگ تشخیص / توافق / برگ قطعی -> سبز
    case 'accept_assessment':
    case 'final_sheet_issued':
      return 'green';
    // ابلاغ دعوت به هیأت‌ها و قرارهای کارشناسی پیش از رأی -> زرد
    case 'board_invite':
    case 'art238_expert_order':
    case 'board_expert_order':
    case 'divan_official_expert':
      return 'yellow';
    // آراء هیأت‌ها و مراجع عالی -> آبی
    case 'board_verdict':
    case 'supreme_verdict':
    case 'divan_verdict':
    case 'divan_direct_decision':
    case 'divan_final_verdict':
    case 'art251_verdict':
      return 'blue';
    default:
      return 'yellow';
  }
}

const FiguresSnapshotGrid: React.FC<{
  figures: TaxCaseNumbersSnapshot;
  compact?: boolean;
}> = ({figures, compact = false}) => {
  const hasBreakdown =
    figures.taxableIncomeRials !== undefined ||
    figures.assessedTaxRials !== undefined ||
    figures.taxPenaltiesRials !== undefined;

  if (!hasBreakdown) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
          مبلغ / بدهی مؤثر:
        </span>
        <span className="font-extrabold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0] tabular-nums">
          {formatRials(figures.taxDebtRials)}
        </span>
      </div>
    );
  }

  const cells = [
    {label: 'درآمد مشمول', val: figures.taxableIncomeRials},
    {label: 'مشوق م ۱۰۵', val: figures.article105IncentiveRials},
    {label: 'مالیات متعلق', val: figures.assessedTaxRials},
    {label: 'جرائم', val: figures.taxPenaltiesRials},
    {label: 'بخشودگی', val: figures.taxExemptionRials},
    {label: 'پرداختی', val: figures.paidTaxRials},
    {label: 'جوائز', val: figures.goodComplianceRewardRials},
  ];

  return (
    <div
      className={`grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs ${compact ? 'mt-2' : ''}`}
    >
      {cells.map((cell) => (
        <div
          key={cell.label}
          className="rounded-xl bg-[#F4EAD5]/75 dark:bg-[#090A10]/70 aizome:bg-[#151E3A] px-2.5 py-2"
        >
          <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
            {cell.label}
          </p>
          <p className="mt-0.5 font-bold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
            {cell.val !== undefined ? formatRials(cell.val) : '—'}
          </p>
        </div>
      ))}
      <div className="rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 aizome:bg-[#273661] border border-[#1E3B2F] dark:border-[#2F6BFF]/60 aizome:border-[#FF5B14]/65 px-2.5 py-2">
        <p className="text-[10px] font-semibold text-[#F4EAD5]/85 dark:text-[#90AEFF] aizome:text-[#FF7A40]">
          بدهی مالیاتی
        </p>
        <p className="mt-0.5 font-extrabold tabular-nums text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0]">
          {formatRials(figures.taxDebtRials)}
        </p>
      </div>
    </div>
  );
};

export const EventsCaseTimelineView: React.FC<EventsCaseTimelineViewProps> = ({
  businessName,
  entityType,
  taxCase,
  allCases,
  leadDays,
  onClose,
  onOpenWorkflow,
  onEditCase,
  onDeleteCase,
  onRequestDeleteChain,
  onVoidLastEvent,
  onDeleteCaseEventWithHierarchy,
  onPreviewAttachment,
  onOpenSpecialistReferral,
}) => {
  const dialogRef = useModalAccessibility<HTMLDivElement>(true, onClose);
  const todayStr = getTodayJalaliString();
  const derived = useMemo(
    () => deriveTaxCaseState(taxCase, todayStr, entityType),
    [taxCase, todayStr, entityType],
  );
  const otherPaidPayments = useMemo(
    () =>
      (taxCase.payments ?? [])
        .filter((p) => p.status === 'paid')
        .reduce((s, p) => s + (p.amountRials ?? 0), 0),
    [taxCase.payments],
  );
  const principalDebtExclPenalties = useMemo(
    () =>
      Math.max(
        0,
        (derived.effectiveFigures.assessedTaxRials ?? 0) -
          (derived.effectiveFigures.article105IncentiveRials ?? 0) -
          (derived.effectiveFigures.paidTaxRials ?? 0) -
          otherPaidPayments,
      ),
    [derived.effectiveFigures, otherPaidPayments],
  );
  const totalPenaltiesSum = useMemo(
    () => sumPenaltyBreakdown(derived.effectivePenaltyBreakdown),
    [derived.effectivePenaltyBreakdown],
  );
  const totalDebtPrincipalAndPenalties = useMemo(
    () => principalDebtExclPenalties + totalPenaltiesSum,
    [principalDebtExclPenalties, totalPenaltiesSum],
  );
  const hasArt238Objection = useMemo(
    () => derived.activeEvents.some((e) => e.type === 'objection_238'),
    [derived.activeEvents],
  );
  // برای پرونده‌های سنوات گذشته، جریمه تا تاریخ آخرین اقدام ثبت‌شده محاسبه می‌شود.
  const lastRecordedDate = useMemo(() => {
    const events = derived.activeEvents;
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i].eventDate) return events[i].eventDate;
    }
    return todayStr;
  }, [derived.activeEvents, todayStr]);
  const autoArticle190 = useMemo(
    () =>
      taxCase.taxType === 'مالیات بر عملکرد' && hasArt238Objection
        ? computeAutoArticle190Penalty({
            taxCase,
            figures: derived.effectiveFigures,
            entityType,
            asOfDate: lastRecordedDate,
          })
        : null,
    [
      taxCase,
      hasArt238Objection,
      derived.effectiveFigures,
      entityType,
      lastRecordedDate,
    ],
  );
  const autoArticle190Today = useMemo(
    () =>
      taxCase.taxType === 'مالیات بر عملکرد' &&
      hasArt238Objection &&
      lastRecordedDate !== todayStr
        ? computeAutoArticle190Penalty({
            taxCase,
            figures: derived.effectiveFigures,
            entityType,
            asOfDate: todayStr,
          })
        : null,
    [
      taxCase,
      hasArt238Objection,
      lastRecordedDate,
      derived.effectiveFigures,
      entityType,
      todayStr,
    ],
  );
  const article192Summary = useMemo(
    () =>
      taxCase.taxType === 'مالیات بر عملکرد' && taxCase.article192HasConcealment
        ? computeArticle192Penalty({
            taxCase,
            entityType,
          })
        : null,
    [taxCase, entityType],
  );
  const effectivePenaltyBreakdown =
    derived.effectivePenaltyBreakdown ?? taxCase.penaltyBreakdown;
  const article193SavedTotal = useMemo(() => {
    const bd = effectivePenaltyBreakdown;
    if (!bd) return 0;
    return (
      Math.max(0, bd.article193BalanceSheetRials ?? 0) +
      Math.max(0, bd.article193BooksRials ?? 0)
    );
  }, [effectivePenaltyBreakdown]);
  const article272SavedTotal = useMemo(
    () => Math.max(0, effectivePenaltyBreakdown?.article272AuditRials ?? 0),
    [effectivePenaltyBreakdown],
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showVoided, setShowVoided] = useState(false);
  const [confirmDeleteRoot, setConfirmDeleteRoot] = useState(false);
  const [voidPanelOpen, setVoidPanelOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);
  const [rowDeleteReason, setRowDeleteReason] = useState('');
  const [rowDeleteError, setRowDeleteError] = useState('');

  const activeIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    derived.activeEvents.forEach((evt, index) => {
      map.set(evt.id, index);
    });
    return map;
  }, [derived.activeEvents]);

  const rowCapabilities = useMemo(() => {
    const capMap = new Map<
      string,
      { canInsertBefore: boolean; insertLabel: string; canDelete: boolean }
    >();
    derived.activeEvents.forEach((evt, activeIdx) => {
      const prefixCase: TaxCase = {
        ...taxCase,
        events: derived.activeEvents.slice(0, activeIdx),
      };
      const stateBefore = deriveTaxCaseState(prefixCase, todayStr);
      const isExpertBefore =
        evt.type === 'board_verdict' || evt.type === 'art238_result';
      const canInsertBefore =
        isExpertBefore || stateBefore.allowedActions.length > 1;
      const insertLabel = isExpertBefore
        ? 'درج قرار کارشناسی قبل'
        : 'درج مرحلهٔ قبل';
      capMap.set(evt.id, {
        canInsertBefore,
        insertLabel,
        canDelete: Boolean(onDeleteCaseEventWithHierarchy),
      });
    });
    return capMap;
  }, [
    derived.activeEvents,
    taxCase,
    todayStr,
    onDeleteCaseEventWithHierarchy,
  ]);

  const dueBadge = useMemo(
    () =>
      derived.nextDeadline.date
        ? getDueBadgeText(derived.nextDeadline.date, leadDays)
        : null,
    [derived.nextDeadline.date, leadDays],
  );

  const guard = getTaxCaseDeletionGuard(taxCase, allCases);
  const rootAttachments: AttachmentMeta[] = [
    ...(taxCase.attachment ? [taxCase.attachment] : []),
    ...(taxCase.stageAttachments ?? []),
  ];

  const voidedCount =
    derived.allEventsNewestFirst.length - derived.activeEvents.length;
  const lastActiveEvent =
    derived.activeEvents.length > 0
      ? derived.activeEvents[derived.activeEvents.length - 1]
      : null;

  // Build chronological nodes for the serpentine dotted timeline
  const visibleEventsChronological = useMemo(
    () =>
      (taxCase.events ?? []).filter((evt) => (showVoided ? true : !evt.voided)),
    [taxCase.events, showVoided],
  );

  const dotNodes = useMemo<TimelineDotNode[]>(() => {
    const nodes: TimelineDotNode[] = [
      {
        id: ROOT_NODE_ID,
        stepNumber: 1,
        title: formatDocumentTitle(taxCase),
        shortDate: taxCase.notificationDate || taxCase.issueDate,
        tone: 'green',
        isLatest: visibleEventsChronological.length === 0,
        summaryLines: [
          `شماره برگ: ${taxCase.documentNumber ? toPersianDigits(taxCase.documentNumber) : '—'}`,
          `نوع ابلاغ: ${taxCase.notificationType || 'واقعی'} · مهلت: ${toPersianDigits(taxCase.dueDate)}`,
        ],
        summaryAmount: `بدهی پایه: ${formatRials(taxCase.taxDebtRials ?? taxCase.amountRials ?? 0)} · اصل مالیات: ${formatRials(taxCase.assessedTaxRials ?? 0)}`,
        onOpenForm: () => onEditCase(taxCase),
      },
    ];

    let activeStepCounter = 1;
    visibleEventsChronological.forEach((evt, evtIdx) => {
      const {subtitle, tags} = getEventBadgeAndDetails(
        evt,
        visibleEventsChronological.slice(0, evtIdx),
      );
      if (!evt.voided) {
        activeStepCounter += 1;
      }
      const activeIdx = activeIndexMap.get(evt.id);
      const summaryLines: string[] = [];
      if (tags.length > 0) summaryLines.push(tags.join(' · '));
      if (evt.expertName) summaryLines.push(`کارشناس: ${evt.expertName}`);
      if (evt.hearingDate) {
        summaryLines.push(
          `جلسه: ${toPersianDigits(evt.hearingDate)}${evt.hearingTime ? ` ساعت ${toPersianDigits(evt.hearingTime)}` : ''}`,
        );
      }
      if (evt.documentNumber) {
        summaryLines.push(`شماره: ${toPersianDigits(evt.documentNumber)}`);
      }
      if (
        evt.newAssessmentNumber ||
        evt.newAssessmentIssueDate ||
        evt.newAssessmentNotificationDate
      ) {
        const newSheetParts: string[] = [];
        if (evt.newAssessmentNumber) {
          newSheetParts.push(
            `شماره ${toPersianDigits(evt.newAssessmentNumber)}`,
          );
        }
        if (evt.newAssessmentIssueDate) {
          newSheetParts.push(
            `صدور ${toPersianDigits(evt.newAssessmentIssueDate)}`,
          );
        }
        if (evt.newAssessmentNotificationDate) {
          newSheetParts.push(
            `ابلاغ ${toPersianDigits(evt.newAssessmentNotificationDate)}`,
          );
        }
        summaryLines.push(`برگ تشخیص جدید: ${newSheetParts.join(' · ')}`);
      }
      if (evt.voided) {
        summaryLines.push(`برگشت‌خورده: ${evt.voidReason || '—'}`);
      }

      const hasNewAssessment =
        !evt.voided &&
        Boolean(
          evt.newAssessmentNumber ||
            evt.newAssessmentIssueDate ||
            evt.newAssessmentNotificationDate,
        );

      nodes.push({
        id: evt.id,
        stepNumber: activeStepCounter,
        title: subtitle,
        shortDate: evt.eventDate,
        tone: getDotToneForEvent(evt),
        isVoided: Boolean(evt.voided),
        isLatest:
          !evt.voided && !hasNewAssessment && lastActiveEvent?.id === evt.id,
        summaryLines:
          summaryLines.length > 0
            ? summaryLines
            : [evt.description || 'رویداد ثبت‌شده در پرونده'],
        summaryAmount: evt.figures
          ? `بدهی ثبت‌شده: ${formatRials(evt.figures.taxDebtRials)} · اصل مالیات: ${formatRials(evt.figures.assessedTaxRials ?? 0)}`
          : evt.finalAmountRials !== undefined
            ? `مبلغ قطعی: ${formatRials(evt.finalAmountRials)}`
            : undefined,
        onOpenForm:
          !evt.voided && activeIdx !== undefined
            ? () => onOpenWorkflow(taxCase, {initialStepCursor: activeIdx})
            : undefined,
      });

      // برگ تشخیص جدید صادرشده پس از تعدیل ارقام — مرحله‌ای داخل همین پرونده
      if (hasNewAssessment) {
        const newSheetId = `${NEW_ASSESSMENT_NODE_PREFIX}${evt.id}`;
        const newSheetSummary: string[] = [];
        if (evt.newAssessmentNumber) {
          newSheetSummary.push(
            `شماره برگ تشخیص جدید: ${toPersianDigits(evt.newAssessmentNumber)}`,
          );
        }
        if (evt.newAssessmentIssueDate) {
          newSheetSummary.push(
            `تاریخ صدور: ${toPersianDigits(evt.newAssessmentIssueDate)}`,
          );
        }
        if (evt.newAssessmentNotificationDate) {
          newSheetSummary.push(
            `تاریخ ابلاغ: ${toPersianDigits(evt.newAssessmentNotificationDate)}`,
          );
        }
        if (evt.newAssessmentDueDate) {
          newSheetSummary.push(
            `مهلت اعتراض: ${toPersianDigits(evt.newAssessmentDueDate)}`,
          );
        }
        nodes.push({
          id: newSheetId,
          stepNumber: activeStepCounter,
          title: 'برگ تشخیص جدید',
          shortDate:
            evt.newAssessmentNotificationDate ||
            evt.newAssessmentIssueDate ||
            evt.eventDate,
          tone: 'green',
          isLatest: lastActiveEvent?.id === evt.id,
          summaryLines:
            newSheetSummary.length > 0
              ? newSheetSummary
              : ['برگ تشخیص جدید صادر شد'],
          summaryAmount: evt.figures
            ? `بدهی برگ تشخیص جدید: ${formatRials(evt.figures.taxDebtRials)} · اصل مالیات: ${formatRials(evt.figures.assessedTaxRials ?? 0)}`
            : undefined,
          onOpenForm: () => setSelectedNodeId(newSheetId),
        });
      }
    });

    return nodes;
  }, [
    taxCase,
    visibleEventsChronological,
    lastActiveEvent,
    activeIndexMap,
    onEditCase,
    onOpenWorkflow,
  ]);

  const nextActionDot: NextPendingDotNode | null = useMemo(() => {
    if (derived.allowedActions.length === 0) return null;
    const actionNames = derived.allowedActions.map((a) => a.title).join(' / ');
    return {
      label: 'ثبت اقدام بعدی',
      summary: `اقدامات مجاز: ${actionNames}`,
      onClick: () => {
        onClose();
        onOpenWorkflow(taxCase);
      },
    };
  }, [derived.allowedActions, onClose, onOpenWorkflow, taxCase]);

  const selectedNodeIndex = useMemo(
    () => dotNodes.findIndex((n) => n.id === selectedNodeId),
    [dotNodes, selectedNodeId],
  );
  const isNewAssessmentSelected = Boolean(
    selectedNodeId &&
      selectedNodeId.startsWith(NEW_ASSESSMENT_NODE_PREFIX),
  );
  const selectedEvent = useMemo(
    () =>
      selectedNodeId &&
      selectedNodeId !== ROOT_NODE_ID &&
      !selectedNodeId.startsWith(NEW_ASSESSMENT_NODE_PREFIX)
        ? visibleEventsChronological.find((e) => e.id === selectedNodeId) ?? null
        : null,
    [selectedNodeId, visibleEventsChronological],
  );
  const selectedNewAssessmentEvent = useMemo(
    () =>
      isNewAssessmentSelected && selectedNodeId
        ? visibleEventsChronological.find(
            (e) => e.id === selectedNodeId.slice(NEW_ASSESSMENT_NODE_PREFIX.length),
          ) ?? null
        : null,
    [isNewAssessmentSelected, selectedNodeId, visibleEventsChronological],
  );
  const isRootSelected = selectedNodeId === ROOT_NODE_ID;

  const handleConfirmVoid = () => {
    const clean = voidReason.trim();
    if (!clean) {
      setVoidError('لطفاً دلیل برگشت آخرین اقدام را وارد کنید.');
      return;
    }
    if (onVoidLastEvent) {
      onVoidLastEvent(taxCase.id, clean);
    }
    setVoidReason('');
    setVoidError('');
    setVoidPanelOpen(false);
  };

  const handleConfirmRowDelete = (
    eventId: string,
    cascadeDependent: boolean,
  ) => {
    if (!onDeleteCaseEventWithHierarchy) return;
    const clean = rowDeleteReason.trim() || 'حذف مرحله از خط زمانی';
    const res = onDeleteCaseEventWithHierarchy(taxCase.id, eventId, clean, {
      cascadeDependent,
      hardDelete: true,
    });
    if (!res.ok) {
      setRowDeleteError(res.error || 'خطا در حذف این مرحله.');
      return;
    }
    setDeletingEventId(null);
    setRowDeleteReason('');
    setRowDeleteError('');
    setSelectedNodeId(null);
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 w-screen h-dvh bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#1C2747] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="خط زمانی و جزئیات پرونده مالیاتی"
    >
      {/* Top Bar */}
      <header className="shrink-0 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border-b border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 aizome:bg-[#16203B] border border-[#1E3B2F] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 flex items-center justify-center shrink-0">
            <History className="w-4 h-4 text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#FF7A40]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 truncate">
              <span className="truncate">{businessName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                سال مالی {toPersianDigits(taxCase.fiscalYear)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {taxCase.taxType}
                {taxCase.season ? ` (فصل ${taxCase.season})` : ''}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
              خط زمانی پرونده: {formatDocumentTitle(taxCase)} شماره{' '}
              <span className="font-mono-num">
                {taxCase.documentNumber
                  ? toPersianDigits(taxCase.documentNumber)
                  : '—'}
              </span>
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          {onOpenSpecialistReferral && (
            <SpecialistReferralButton
              count={taxCase.specialistReferrals?.length ?? 0}
              onClick={() => onOpenSpecialistReferral(taxCase)}
            />
          )}
          {onRequestDeleteChain && (
            <button
              type="button"
              onClick={onRequestDeleteChain}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 aizome:border-rose-700/60 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 aizome:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap min-h-[38px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">حذف پرونده</span>
            </button>
          )}
          {derived.allowedActions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWorkflow(taxCase);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#2F6BFF] dark:hover:bg-[#1F56E0] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap min-h-[38px] shadow-sm"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>ثبت رویداد / اقدام بعدی</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/30 aizome:bg-[#16203B] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] min-h-[38px]"
          >
            <X className="w-4 h-4" />
            <span>بستن</span>
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto [scrollbar-gutter:stable] px-3 sm:px-5 lg:px-6 py-4">
        <div className="w-full space-y-4">
          {/* Compact Single-Row Summary Bar */}
          <section className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                وضعیت:{' '}
                <strong className="text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                  {derived.statusLabel}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                بدهی مؤثر:{' '}
                <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                  {formatRials(derived.effectiveDebtRials)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                اصل مالیات:{' '}
                <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                  {formatRials(derived.effectiveFigures.assessedTaxRials ?? 0)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                اصل بدهی مالیاتی:{' '}
                <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                  {formatRials(principalDebtExclPenalties)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                جمع کل جرایم:{' '}
                <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                  {formatRials(totalPenaltiesSum)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                جمع کل بدهی اصل و جرایم:{' '}
                <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                  {formatRials(totalDebtPrincipalAndPenalties)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
                مهلت:{' '}
                {derived.nextDeadline.date ? (
                  <>
                    <strong className="text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                      {toPersianDigits(derived.nextDeadline.date)}
                    </strong>
                    {dueBadge && (
                      <span className={`mr-1 ${dueBadge.className}`}>
                        ({dueBadge.label})
                      </span>
                    )}
                  </>
                ) : (
                  <strong className="text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]">
                    {derived.nextDeadline.label}
                  </strong>
                )}
              </span>
              {autoArticle190?.configured && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                    ·
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                    جریمه دیرکرد پرداخت (ماده ۱۹۰) تا تاریخ{' '}
                    {toPersianDigits(autoArticle190.asOfDate)}:{' '}
                    <strong className="text-rose-700 dark:text-rose-300 aizome:text-[#FF7A40]">
                      {formatRials(autoArticle190.totalPenaltyRials)}
                    </strong>
                    {autoArticle190Today?.configured && (
                      <span className="mr-2 text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                        (برآورد تا امروز {toPersianDigits(autoArticle190Today.asOfDate)}:{' '}
                        {formatRials(autoArticle190Today.totalPenaltyRials)})
                      </span>
                    )}
                  </span>
                  <details className="w-full text-xs mt-1">
                    <summary className="cursor-pointer text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 hover:underline">
                      نمایش جدول ریز محاسبه ماده ۱۹۰
                    </summary>
                    <div className="overflow-x-auto mt-2">
                      <table className="w-full text-right border-collapse text-[10px]">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 bg-slate-50 dark:bg-slate-950/60 aizome:bg-[#151E3A] text-[9px] font-semibold text-slate-500 aizome:text-[#DCDFE0]/70">
                            <th className="py-1 px-2">از تاریخ</th>
                            <th className="py-1 px-2">تا تاریخ</th>
                            <th className="py-1 px-2">تعداد ماه</th>
                            <th className="py-1 px-2">مبنا</th>
                            <th className="py-1 px-2">نرخ</th>
                            <th className="py-1 px-2">مبلغ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 aizome:divide-[#DCDFE0]/15 aizome:text-[#DCDFE0]">
                          {(autoArticle190?.slices ?? []).map((slice) => (
                            <tr key={slice.id}>
                              <td className="py-1 px-2">{toPersianDigits(slice.startDate)}</td>
                              <td className="py-1 px-2">{toPersianDigits(slice.endDate)}</td>
                              <td className="py-1 px-2">{toPersianDigits(slice.monthsEquivalent)}</td>
                              <td className="py-1 px-2">{formatRials(slice.principalRials)}</td>
                              <td className="py-1 px-2">۲.۵٪</td>
                              <td className="py-1 px-2">{formatRials(slice.penaltyRials)}</td>
                            </tr>
                          ))}
                          {(autoArticle190Today?.slices ?? []).map((slice) => (
                            <tr key={slice.id}>
                              <td className="py-1 px-2">{toPersianDigits(slice.startDate)}</td>
                              <td className="py-1 px-2">{toPersianDigits(slice.endDate)}</td>
                              <td className="py-1 px-2">{toPersianDigits(slice.monthsEquivalent)}</td>
                              <td className="py-1 px-2">{formatRials(slice.principalRials)}</td>
                              <td className="py-1 px-2">۲.۵٪</td>
                              <td className="py-1 px-2">{formatRials(slice.penaltyRials)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </>
              )}
              {(() => {
                const saved192 = Math.max(
                  0,
                  effectivePenaltyBreakdown?.article192Rials ?? 0,
                );
                const display192 =
                  saved192 > 0
                    ? saved192
                    : article192Summary?.enabled
                      ? article192Summary.penaltyRials
                      : 0;
                if (display192 <= 0) return null;
                return (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                      ·
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                      ماده ۱۹۲
                      {article192Summary
                        ? ` (${toPersianDigits(article192Summary.penaltyRatePercent)}٪)`
                        : ''}
                      :{' '}
                      <strong className="text-rose-700 dark:text-rose-300 aizome:text-[#FF7A40]">
                        {formatRials(display192)}
                      </strong>
                    </span>
                  </>
                );
              })()}
              {article193SavedTotal > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                    ·
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                    ماده ۱۹۳:{' '}
                    <strong className="text-indigo-700 dark:text-indigo-300 aizome:text-[#90AEFF]">
                      {formatRials(article193SavedTotal)}
                    </strong>
                  </span>
                </>
              )}
              {article272SavedTotal > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 aizome:text-[#DCDFE0]/30">
                    ·
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                    ماده ۲۷۲:{' '}
                    <strong className="text-violet-700 dark:text-violet-300 aizome:text-[#90AEFF]">
                      {formatRials(article272SavedTotal)}
                    </strong>
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {voidedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowVoided((prev) => !prev)}
                  className="rounded-lg border border-amber-300 dark:border-amber-700/70 aizome:border-amber-500/50 bg-amber-50 dark:bg-amber-950/35 aizome:bg-amber-950/40 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 aizome:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/45 transition-colors"
                >
                  {showVoided
                    ? 'پنهان کردن برگشت‌خورده‌ها'
                    : `نمایش برگشت‌خورده‌ها (${toPersianDigits(voidedCount)})`}
                </button>
              )}
              {lastActiveEvent && onVoidLastEvent && (
                <button
                  type="button"
                  onClick={() => {
                    setVoidError('');
                    setVoidPanelOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white/80 dark:bg-[#090A10] aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>برگشت آخرین اقدام</span>
                </button>
              )}
            </div>
          </section>

          {/* Soft-Void Rollback Drawer */}
          {voidPanelOpen && lastActiveEvent && (
            <section className="rounded-2xl border border-amber-300 dark:border-amber-700/70 aizome:border-amber-500/50 bg-amber-50 dark:bg-amber-950/35 aizome:bg-amber-950/40 p-4 space-y-3">
              <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-100 aizome:text-amber-100">
                <RotateCcw className="w-4 h-4 text-amber-700 dark:text-amber-300 aizome:text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    برگشت آخرین اقدام:{' '}
                    {getCaseEventDisplayTitle(
                      lastActiveEvent,
                      derived.activeEvents.slice(0, -1),
                    )}{' '}
                    ({toPersianDigits(lastActiveEvent.eventDate)})
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 aizome:text-amber-200 mt-0.5">
                    رویداد با برچسب «برگشت‌خورده» در تاریخچه حفظ می‌شود و وضعیت پرونده به مرحلهٔ قبل بازمی‌گردد.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={voidReason}
                  onChange={(e) => {
                    setVoidReason(e.target.value);
                    setVoidError('');
                  }}
                  placeholder="دلیل برگشت آخرین اقدام..."
                  className="flex-1 rounded-xl border border-amber-300 dark:border-amber-700 aizome:border-amber-500/50 bg-white dark:bg-[#090A10] aizome:bg-[#151E3A] px-3 py-2 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleConfirmVoid}
                    className="rounded-xl bg-amber-600 hover:bg-amber-700 aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-white aizome:text-[#12192E] px-3.5 py-2 text-xs font-bold"
                  >
                    تأیید برگشت اقدام
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVoidPanelOpen(false);
                      setVoidReason('');
                      setVoidError('');
                    }}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 bg-white dark:bg-slate-900 aizome:bg-[#16203B] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]"
                  >
                    انصراف
                  </button>
                </div>
              </div>
              {voidError && (
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400 aizome:text-rose-300">
                  {voidError}
                </p>
              )}
            </section>
          )}

          {/* System Proposal Banner for expired initial assessment */}
          {derived.pendingNoActionProposal && (
            <section className="rounded-2xl border border-amber-300 dark:border-amber-700/70 aizome:border-amber-500/50 bg-amber-50 dark:bg-amber-950/35 aizome:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-100 aizome:text-amber-100">
                <BellRing className="w-4 h-4 text-amber-700 dark:text-amber-300 aizome:text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    مهلت قانونی اعتراض به برگ ({toPersianDigits(derived.nextDueDate)}) سپری شده است.
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 aizome:text-amber-200 mt-0.5">
                    در صورت عدم اقدام مودی می‌توانید رویداد «پایان مهلت بدون اقدام» را ثبت کنید.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWorkflow(taxCase, 'deadline_expired_no_action');
                }}
                className="rounded-xl bg-amber-600 hover:bg-amber-700 aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-white aizome:text-[#12192E] px-3 py-1.5 text-xs font-bold shrink-0"
              >
                ثبت «پایان مهلت بدون اقدام»
              </button>
            </section>
          )}

          {/* Interactive Serpentine Dotted Timeline */}
          <section className="rounded-2xl bg-[#FAF4E6]/80 dark:bg-[#0E1630]/80 aizome:bg-[#222F55]/90 border border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 p-4 sm:p-5 space-y-4">
            <TimelineSectionHeader stepCount={dotNodes.length} />

            <SerpentineDottedTimeline
              nodes={dotNodes}
              selectedId={selectedNodeId}
              onSelect={(id) => {
                setSelectedNodeId(id);
                setDeletingEventId(null);
                setConfirmDeleteRoot(false);
                setRowDeleteError('');
                setRowDeleteReason('');
              }}
              nextActionNode={nextActionDot}
            />
          </section>

          {/* Click-to-Open Full Details Panel */}
          {selectedNodeId &&
            (isRootSelected || selectedEvent || selectedNewAssessmentEvent) && (
            <section
              aria-live="polite"
              className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F]/35 dark:border-[#2F6BFF]/55 aizome:border-[#DCDFE0]/30 p-5 space-y-4 shadow-sm"
            >
              {/* Detail Header + Step Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/20">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-extrabold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] tabular-nums shrink-0">
                    مرحله {toPersianDigits(selectedNodeIndex + 1)} از{' '}
                    {toPersianDigits(dotNodes.length)}:
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0] truncate">
                    {isRootSelected
                      ? `ثبت پایه — ${formatDocumentTitle(taxCase)}`
                      : isNewAssessmentSelected
                        ? 'برگ تشخیص جدید صادرشده'
                        : getCaseEventDisplayTitle(
                            selectedEvent!,
                            visibleEventsChronological.slice(
                              0,
                              visibleEventsChronological.findIndex(
                                (e) => e.id === selectedEvent!.id,
                              ),
                            ),
                          )}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={selectedNodeIndex <= 0}
                    onClick={() => {
                      const prev = dotNodes[selectedNodeIndex - 1];
                      if (prev) setSelectedNodeId(prev.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] disabled:opacity-40"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                    <span>قبلی</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      selectedNodeIndex === -1 ||
                      selectedNodeIndex >= dotNodes.length - 1
                    }
                    onClick={() => {
                      const next = dotNodes[selectedNodeIndex + 1];
                      if (next) setSelectedNodeId(next.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] disabled:opacity-40"
                  >
                    <span>بعدی</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    aria-label="بستن جزئیات این مرحله"
                    className="p-1.5 rounded-lg text-slate-500 aizome:text-[#DCDFE0]/70 hover:text-slate-900 dark:hover:text-white aizome:hover:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#273661]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Root Node Full Content */}
              {isRootSelected && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 font-mono-num">
                      <span>
                        شماره:{' '}
                        {taxCase.documentNumber
                          ? toPersianDigits(taxCase.documentNumber)
                          : '—'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>صدور: {toPersianDigits(taxCase.issueDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        ابلاغ:{' '}
                        {toPersianDigits(
                          taxCase.notificationDate || taxCase.issueDate,
                        )}
                        {taxCase.notificationType
                          ? ` (${taxCase.notificationType})`
                          : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        مهلت اولیه: {toPersianDigits(taxCase.dueDate)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {rootAttachments.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewAttachment(
                              rootAttachments[rootAttachments.length - 1],
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#16203B] px-2.5 py-1.5 text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] hover:opacity-90"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>پیوست برگ اولیه</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditCase(taxCase)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white/80 dark:bg-[#090A10] aizome:bg-[#16203B] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>مشاهده / ویرایش برگ</span>
                      </button>
                      {guard.allowed ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoot((prev) => !prev)}
                          className="p-1.5 rounded-lg text-slate-500 aizome:text-[#DCDFE0]/65 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          aria-label="حذف پرونده"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span
                          title={guard.reason}
                          className="p-1.5 rounded-lg text-slate-400 aizome:text-[#DCDFE0]/45 cursor-not-allowed inline-flex items-center"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>

                  {confirmDeleteRoot && (
                    <div className="rounded-xl border border-rose-300 dark:border-rose-800 aizome:border-rose-700/60 bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/45 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-start gap-2 text-rose-900 dark:text-rose-200 aizome:text-rose-200">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>
                          آیا مطمئن هستید که این پرونده و تمام رویدادهای آن حذف
                          شود؟
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCase(taxCase.id);
                            setConfirmDeleteRoot(false);
                            onClose();
                          }}
                          className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-semibold"
                        >
                          بله، حذف شود
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoot(false)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 bg-white dark:bg-slate-900 aizome:bg-[#16203B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]"
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  )}

                  <FiguresSnapshotGrid
                    figures={{
                      taxableIncomeRials: taxCase.taxableIncomeRials,
                      article105IncentiveRials: taxCase.article105IncentiveRials,
                      assessedTaxRials: taxCase.assessedTaxRials,
                      taxPenaltiesRials: taxCase.taxPenaltiesRials,
                      taxExemptionRials: taxCase.taxExemptionRials,
                      paidTaxRials: taxCase.paidTaxRials,
                      goodComplianceRewardRials:
                        taxCase.goodComplianceRewardRials,
                      taxDebtRials:
                        taxCase.taxDebtRials ?? taxCase.amountRials ?? 0,
                    }}
                  />

                  {(taxCase.notes || rootAttachments.length > 0) && (
                    <div className="pt-2.5 border-t border-slate-200/70 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 space-y-2 text-xs text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                      {taxCase.notes && (
                        <div className="flex items-start gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-slate-400 aizome:text-[#DCDFE0]/55 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">
                            {taxCase.notes}
                          </span>
                        </div>
                      )}
                      {rootAttachments.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 inline-flex items-center gap-1">
                            <Paperclip className="w-3 h-3" />
                            <span>اسناد برگ اولیه:</span>
                          </span>
                          {rootAttachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => onPreviewAttachment(att)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950/60 aizome:bg-[#16203B] hover:border-teal-500 aizome:hover:border-[#FF5B14] px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] transition-colors"
                            >
                              <Eye className="w-3 h-3 text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] shrink-0" />
                              <span className="truncate max-w-[180px]">
                                {att.fileName}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* New Assessment Sheet Node Full Content */}
              {selectedNewAssessmentEvent && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                        برگ تشخیص جدید صادرشده در نتیجه تعدیل ارقام (جزئی از مراحل اعتراض همین پرونده)
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 font-mono-num">
                        {selectedNewAssessmentEvent.newAssessmentNumber && (
                          <span>
                            شماره:{' '}
                            {toPersianDigits(
                              selectedNewAssessmentEvent.newAssessmentNumber,
                            )}
                          </span>
                        )}
                        {selectedNewAssessmentEvent.newAssessmentIssueDate && (
                          <span>
                            تاریخ صدور:{' '}
                            {toPersianDigits(
                              selectedNewAssessmentEvent.newAssessmentIssueDate,
                            )}
                          </span>
                        )}
                        {selectedNewAssessmentEvent.newAssessmentNotificationDate && (
                          <span>
                            تاریخ ابلاغ:{' '}
                            {toPersianDigits(
                              selectedNewAssessmentEvent.newAssessmentNotificationDate,
                            )}
                          </span>
                        )}
                        {selectedNewAssessmentEvent.newAssessmentDueDate && (
                          <span>
                            مهلت اعتراض:{' '}
                            {toPersianDigits(
                              selectedNewAssessmentEvent.newAssessmentDueDate,
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedNodeId(selectedNewAssessmentEvent.id)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white/80 dark:bg-[#090A10] aizome:bg-[#16203B] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>مشاهده مرحله تعدیل</span>
                    </button>
                  </div>
                  {selectedNewAssessmentEvent.figures && (
                    <FiguresSnapshotGrid
                      figures={selectedNewAssessmentEvent.figures}
                      compact
                    />
                  )}
                </div>
              )}

              {/* Event Node Full Content */}
              {selectedEvent &&
                (() => {
                  const evt = selectedEvent;
                  const selectedVisibleIdx = visibleEventsChronological.findIndex(
                    (e) => e.id === evt.id,
                  );
                  const {tags} = getEventBadgeAndDetails(
                    evt,
                    selectedVisibleIdx >= 0
                      ? visibleEventsChronological.slice(0, selectedVisibleIdx)
                      : [],
                  );
                  const isVoided = Boolean(evt.voided);
                  const activeIdx = activeIndexMap.get(evt.id);
                  const caps = rowCapabilities.get(evt.id);
                  const isRowDeleteOpen =
                    !isVoided && deletingEventId === evt.id;
                  const deleteImpact = isRowDeleteOpen
                    ? inspectEventDeletionImpact(taxCase, evt.id, todayStr)
                    : null;

                  return (
                    <div className="space-y-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                            {isVoided && (
                              <span className="font-bold text-amber-700 dark:text-amber-300 aizome:text-amber-300">
                                برگشت‌خورده
                              </span>
                            )}
                            {evt.outOfDeadline && (
                              <span className="font-bold text-rose-600 dark:text-rose-400 aizome:text-rose-300">
                                خارج از مهلت قانونی
                              </span>
                            )}
                            {tags.map((tag, tagIdx) => (
                              <React.Fragment key={tag}>
                                {(isVoided || evt.outOfDeadline || tagIdx > 0) && (
                                  <span aria-hidden="true" className="text-slate-400 aizome:text-[#DCDFE0]/40">
                                    ·
                                  </span>
                                )}
                                <span className="font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                                  {tag}
                                </span>
                              </React.Fragment>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 font-mono-num">
                            <span>
                              تاریخ رویداد: {toPersianDigits(evt.eventDate)}
                            </span>
                            {evt.issueDate && (
                              <span>
                                تاریخ صدور: {toPersianDigits(evt.issueDate)}
                              </span>
                            )}
                            {evt.notificationDate && (
                              <span>
                                تاریخ ابلاغ:{' '}
                                {toPersianDigits(evt.notificationDate)}
                              </span>
                            )}
                            {evt.documentNumber && (
                              <span>
                                شماره: {toPersianDigits(evt.documentNumber)}
                              </span>
                            )}
                            {evt.hearingDate && (
                              <span className="text-amber-700 dark:text-amber-300 aizome:text-[#FF7A40]">
                                جلسه: {toPersianDigits(evt.hearingDate)}
                                {evt.hearingTime
                                  ? ` ساعت ${toPersianDigits(evt.hearingTime)}`
                                  : ''}
                                {evt.hearingLocation
                                  ? ` (${evt.hearingLocation})`
                                  : ''}
                              </span>
                            )}
                            {evt.expertName && (
                              <span>
                                کارشناس: {evt.expertName}
                                {evt.expertExecutionDate
                                  ? ` · اجرا ${toPersianDigits(evt.expertExecutionDate)}`
                                  : ''}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {evt.attachment && (
                            <button
                              type="button"
                              onClick={() => onPreviewAttachment(evt.attachment!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#16203B] px-2.5 py-1.5 text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] hover:opacity-90"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>مشاهده پیوست</span>
                            </button>
                          )}
                          {!isVoided && activeIdx !== undefined && (
                            <>
                              {caps?.canInsertBefore && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenWorkflow(taxCase, {
                                      insertBeforeEventId: evt.id,
                                    })
                                  }
                                  title="درج مرحله یا قرار کارشناسی فراموش‌شده پیش از این ردیف"
                                  className="inline-flex items-center gap-1 rounded-lg border border-teal-300 dark:border-teal-700/70 aizome:border-[#FF5B14]/50 bg-teal-50 dark:bg-teal-950/35 aizome:bg-[#273661] px-2.5 py-1.5 text-xs font-bold text-teal-800 dark:text-teal-300 aizome:text-[#FF7A40] hover:bg-teal-100 dark:hover:bg-teal-900/45 aizome:hover:bg-[#2E3F70] transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>{caps.insertLabel}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenWorkflow(taxCase, {
                                    initialStepCursor: activeIdx,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white/80 dark:bg-[#090A10] aizome:bg-[#16203B] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] transition-colors"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>ویرایش</span>
                              </button>
                              {caps?.canDelete && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRowDeleteError('');
                                    setRowDeleteReason('');
                                    setDeletingEventId((prev) =>
                                      prev === evt.id ? null : evt.id,
                                    );
                                  }}
                                  aria-label="حذف یا برگشت این مرحله"
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/70 aizome:border-rose-700/60 bg-white/80 dark:bg-[#090A10] aizome:bg-[#16203B] px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 aizome:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>حذف</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {isRowDeleteOpen && deleteImpact && (
                        <div
                          className={`rounded-xl border p-3 space-y-2.5 text-xs ${
                            deleteImpact.dependentEventsCount > 0
                              ? 'border-amber-300 dark:border-amber-700 aizome:border-amber-500/50 bg-amber-50/90 dark:bg-amber-950/40 aizome:bg-amber-950/45'
                              : 'border-rose-300 dark:border-rose-800 aizome:border-rose-700/60 bg-rose-50/90 dark:bg-rose-950/40 aizome:bg-rose-950/45'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <AlertTriangle
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                deleteImpact.dependentEventsCount > 0
                                  ? 'text-amber-600 dark:text-amber-400 aizome:text-amber-300'
                                  : 'text-rose-600 dark:text-rose-400 aizome:text-rose-300'
                              }`}
                            />
                            <div className="space-y-1">
                              {deleteImpact.dependentEventsCount > 0 ? (
                                <>
                                  <p className="font-extrabold text-amber-950 dark:text-amber-100 aizome:text-amber-100">
                                    هشدار سلسله‌مراتب: حذف این ردیف،{' '}
                                    {toPersianDigits(
                                      deleteImpact.dependentEventsCount,
                                    )}{' '}
                                    مرحلهٔ بعدی را بی‌اعتبار می‌کند
                                  </p>
                                  <p className="text-[11px] text-amber-900 dark:text-amber-200 aizome:text-amber-200 leading-relaxed">
                                    مراحل وابستهٔ بعدی:{' '}
                                    {deleteImpact.dependentEventTitles.join(
                                      ' ← ',
                                    )}
                                    . می‌توانید این ردیف را همراه با مراحل وابستهٔ بعدی برگشت بزنید.
                                  </p>
                                </>
                              ) : (
                                <>
                                  <p className="font-extrabold text-rose-950 dark:text-rose-100 aizome:text-rose-100">
                                    {deleteImpact.isLastActive
                                      ? 'حذف آخرین مرحلهٔ ثبت‌شده'
                                      : 'حذف مرحلهٔ میانی مستقل'}
                                  </p>
                                  <p className="text-[11px] text-rose-800 dark:text-rose-200 aizome:text-rose-200">
                                    {deleteImpact.isLastActive
                                      ? 'با حذف این مرحله، پرونده دقیقاً به مرحلهٔ قبلی خود بازمی‌گردد.'
                                      : 'این ردیف بدون ایجاد اختلال در مراحل دیگر قابل حذف است.'}
                                  </p>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={rowDeleteReason}
                              onChange={(e) => {
                                setRowDeleteReason(e.target.value);
                                setRowDeleteError('');
                              }}
                              placeholder="توضیح / دلیل حذف (اختیاری)..."
                              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-[#090A10] aizome:bg-[#151E3A] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0]"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleConfirmRowDelete(
                                    evt.id,
                                    deleteImpact.dependentEventsCount > 0,
                                  )
                                }
                                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold text-white ${
                                  deleteImpact.dependentEventsCount > 0
                                    ? 'bg-amber-600 hover:bg-amber-700 aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E]'
                                    : 'bg-rose-600 hover:bg-rose-700'
                                }`}
                              >
                                {deleteImpact.dependentEventsCount > 0
                                  ? `حذف با ${toPersianDigits(deleteImpact.dependentEventsCount)} مرحلهٔ وابسته`
                                  : 'تأیید حذف مرحله'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingEventId(null);
                                  setRowDeleteReason('');
                                  setRowDeleteError('');
                                }}
                                className="rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 bg-white dark:bg-slate-900 aizome:bg-[#16203B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0]"
                              >
                                انصراف
                              </button>
                            </div>
                          </div>

                          {rowDeleteError && (
                            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 aizome:text-rose-300">
                              {rowDeleteError}
                            </p>
                          )}
                        </div>
                      )}

                      {evt.expertResult && (
                        <p className="text-xs text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85">
                          <span className="font-bold">نتیجه قرار:</span>{' '}
                          {evt.expertResult}
                        </p>
                      )}

                      {evt.outOfDeadlineNote && (
                        <p className="text-[11px] text-rose-700 dark:text-rose-300 aizome:text-rose-300">
                          <span className="font-bold">توضیح تأخیر:</span>{' '}
                          {evt.outOfDeadlineNote}
                        </p>
                      )}

                      {evt.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 leading-relaxed">
                          {evt.description}
                        </p>
                      )}

                      {isVoided && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 aizome:text-amber-200">
                          <span className="font-bold">علت برگشت:</span>{' '}
                          {evt.voidReason || '—'}
                        </p>
                      )}

                      {(evt.newAssessmentNumber ||
                        evt.newAssessmentIssueDate ||
                        evt.newAssessmentNotificationDate) && (
                        <div className="rounded-xl border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/40 aizome:border-[#FF5B14]/40 bg-[#F4EAD5]/70 dark:bg-[#111B3D]/60 aizome:bg-[#273661] px-3 py-2.5 space-y-1 text-xs">
                          <p className="font-extrabold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]">
                            برگ تشخیص جدید صادرشده (جزئی از مراحل اعتراض همین
                            پرونده)
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 font-mono-num">
                            {evt.newAssessmentNumber && (
                              <span>
                                شماره: {toPersianDigits(evt.newAssessmentNumber)}
                              </span>
                            )}
                            {evt.newAssessmentIssueDate && (
                              <span>
                                صدور: {toPersianDigits(evt.newAssessmentIssueDate)}
                              </span>
                            )}
                            {evt.newAssessmentNotificationDate && (
                              <span>
                                ابلاغ:{' '}
                                {toPersianDigits(
                                  evt.newAssessmentNotificationDate,
                                )}
                              </span>
                            )}
                            {evt.newAssessmentDueDate && (
                              <span>
                                مهلت اعتراض:{' '}
                                {toPersianDigits(evt.newAssessmentDueDate)}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {evt.figures && (
                        <div className="pt-2 border-t border-slate-200/70 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15">
                          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                            نسخهٔ ارقام ثبت‌شده در این رویداد:
                          </p>
                          <FiguresSnapshotGrid figures={evt.figures} compact />
                        </div>
                      )}

                      {!evt.figures && evt.finalAmountRials !== undefined && (
                        <div className="pt-2 border-t border-slate-200/70 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 text-xs">
                          <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                            مبلغ قطعی ثبت‌شده:{' '}
                          </span>
                          <span className="font-extrabold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                            {formatRials(evt.finalAmountRials)}
                          </span>
                        </div>
                      )}

                      {evt.finalSheetPenaltiesRials !== undefined && (
                        <div className="pt-2 border-t border-slate-200/70 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 text-xs space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                              جرایم مندرج در برگ قطعی:{' '}
                            </span>
                            <span className="font-extrabold tabular-nums text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                              {formatRials(evt.finalSheetPenaltiesRials)}
                            </span>
                          </div>
                          {evt.finalSheetPenaltyBreakdown && (
                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                              {evt.finalSheetPenaltyBreakdown.article190Rials ? (
                                <span>م ۱۹۰: {formatRials(evt.finalSheetPenaltyBreakdown.article190Rials)}</span>
                              ) : null}
                              {evt.finalSheetPenaltyBreakdown.article192Rials ? (
                                <span>م ۱۹۲: {formatRials(evt.finalSheetPenaltyBreakdown.article192Rials)}</span>
                              ) : null}
                              {evt.finalSheetPenaltyBreakdown.article193BalanceSheetRials ? (
                                <span>م ۱۹۳ ترازنامه: {formatRials(evt.finalSheetPenaltyBreakdown.article193BalanceSheetRials)}</span>
                              ) : null}
                              {evt.finalSheetPenaltyBreakdown.article193BooksRials ? (
                                <span>م ۱۹۳ دفاتر: {formatRials(evt.finalSheetPenaltyBreakdown.article193BooksRials)}</span>
                              ) : null}
                              {evt.finalSheetPenaltyBreakdown.article272AuditRials ? (
                                <span>م ۲۷۲: {formatRials(evt.finalSheetPenaltyBreakdown.article272AuditRials)}</span>
                              ) : null}
                            </div>
                          )}
                          {evt.figures && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                                اختلاف با محاسبات:{' '}
                              </span>
                              <span className="font-extrabold tabular-nums text-rose-600 dark:text-rose-400 aizome:text-rose-300">
                                {formatRials(
                                  (evt.figures.taxPenaltiesRials ?? 0) -
                                    evt.finalSheetPenaltiesRials,
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
