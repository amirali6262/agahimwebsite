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
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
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
import {
  exportCaseTimelineExcel,
  exportCaseTimelinePdf,
} from '../../utils/caseExports';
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
  if (evt.type === 'executive_order_issued') {
    if (evt.executionOrderNumber) {
      tags.push(`شماره برگ اجرایی: ${toPersianDigits(evt.executionOrderNumber)}`);
    }
    if (evt.executionAmountRials !== undefined) {
      tags.push(`مبلغ مورد اجرا: ${formatRials(evt.executionAmountRials)}`);
    }
  }
  if (evt.type === 'installment_agreement') {
    if (evt.installmentCount) {
      tags.push(`${toPersianDigits(evt.installmentCount)} قسط`);
    }
    if (evt.installmentAmountRials !== undefined) {
      tags.push(`مبلغ قسط: ${formatRials(evt.installmentAmountRials)}`);
    }
  }
  if (evt.type === 'penalty_forgiveness_191' && evt.forgivenPenaltyRials) {
    tags.push(`بخشودگی ۱۹۱: ${formatRials(evt.forgivenPenaltyRials)}`);
  }
  if (evt.type === 'executive_verdict_216' && evt.executiveObjectionOutcome) {
    tags.push(
      evt.executiveObjectionOutcome === 'cancel_adjust'
        ? 'ابطال / تعدیل عملیات اجرایی'
        : 'تأیید عملیات اجرایی',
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
    case 'objection_216_executive':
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
    // برگ تشخیص / توافق / برگ قطعی / تقسیط / رفع توقیف / بخشودگی ۱۹۱ -> سبز
    case 'accept_assessment':
    case 'final_sheet_issued':
    case 'installment_agreement':
    case 'lift_seizure':
    case 'penalty_forgiveness_191':
      return 'green';
    // ابلاغ دعوت به هیأت‌ها و قرارهای کارشناسی / صدور برگ اجرایی -> زرد
    case 'board_invite':
    case 'art238_expert_order':
    case 'board_expert_order':
    case 'divan_official_expert':
    case 'executive_order_issued':
      return 'yellow';
    // آراء هیأت‌ها و مراجع عالی -> آبی
    case 'board_verdict':
    case 'supreme_verdict':
    case 'divan_verdict':
    case 'divan_direct_decision':
    case 'divan_final_verdict':
    case 'art251_verdict':
    case 'executive_verdict_216':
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
        <span className="text-[var(--p-text-muted)]">مبلغ / بدهی مؤثر:</span>
        <span className="font-extrabold text-[var(--p-text)] tabular-nums">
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
          className="rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)]/50 px-2.5 py-2"
        >
          <p className="text-[10px] text-[var(--p-text-muted)]">{cell.label}</p>
          <p className="mt-0.5 font-bold tabular-nums text-[var(--p-text)]">
            {cell.val !== undefined ? formatRials(cell.val) : '—'}
          </p>
        </div>
      ))}
      <div className="rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] border border-[var(--p-primary)] px-2.5 py-2 shadow-xs">
        <p className="text-[10px] font-semibold opacity-90">بدهی مالیاتی</p>
        <p className="mt-0.5 font-extrabold tabular-nums">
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
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportCaseTimelinePdf({taxCase, businessName, entityType});
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    try {
      await exportCaseTimelineExcel({taxCase, businessName, entityType});
    } finally {
      setExportingExcel(false);
    }
  };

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
      className="fixed inset-0 z-50 w-screen h-dvh bg-[var(--p-bg)] text-[var(--p-text)] flex flex-col overflow-hidden focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="خط زمانی و جزئیات پرونده مالیاتی"
    >
      {/* Top Bar */}
      <header className="shrink-0 bg-[var(--p-surface-card)] border-b border-[var(--p-border)] px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] flex items-center justify-center shrink-0">
            <History className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--p-text-muted)] truncate">
              <span className="truncate">{businessName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[var(--p-primary-text)]">
                سال مالی {toPersianDigits(taxCase.fiscalYear)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {taxCase.taxType}
                {taxCase.season ? ` (فصل ${taxCase.season})` : ''}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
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
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            title="دانلود PDF روند پرونده"
            aria-label="دانلود PDF روند پرونده"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-error-bg)] disabled:opacity-60 disabled:cursor-wait text-[var(--p-error-text)] transition-colors"
          >
            {exportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exportingExcel}
            title="دانلود اکسل روند پرونده (.xlsx)"
            aria-label="دانلود اکسل روند پرونده"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-tertiary-bg)] disabled:opacity-60 disabled:cursor-wait text-[var(--p-tertiary-text)] transition-colors"
          >
            {exportingExcel ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-error)]/30 bg-[var(--p-surface-card)] px-3 py-2 text-xs font-semibold text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] transition-colors whitespace-nowrap min-h-[38px]"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap min-h-[38px] shadow-xs"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>ثبت رویداد / اقدام بعدی</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] min-h-[38px] transition-colors"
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
          <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[var(--p-text-muted)]">
                وضعیت:{' '}
                <strong className="text-[var(--p-primary-text)]">
                  {derived.statusLabel}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[var(--p-border)]">
                ·
              </span>
              <span className="text-[var(--p-text-muted)] tabular-nums">
                بدهی مؤثر:{' '}
                <strong className="text-[var(--p-text)]">
                  {formatRials(derived.effectiveDebtRials)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[var(--p-border)]">
                ·
              </span>
              <span className="text-[var(--p-text-muted)] tabular-nums">
                اصل مالیات:{' '}
                <strong className="text-[var(--p-text)]">
                  {formatRials(derived.effectiveFigures.assessedTaxRials ?? 0)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[var(--p-border)]">
                ·
              </span>
              <span className="text-[var(--p-text-muted)] tabular-nums">
                اصل بدهی مالیاتی:{' '}
                <strong className="text-[var(--p-text)]">
                  {formatRials(principalDebtExclPenalties)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[var(--p-border)]">
                ·
              </span>
              <span className="text-[var(--p-text-muted)] tabular-nums">
                جمع کل جرایم:{' '}
                <strong className="text-[var(--p-text)]">
                  {formatRials(totalPenaltiesSum)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[var(--p-border)]">
                ·
              </span>
              <span className="text-[var(--p-text-muted)] tabular-nums">
                جمع کل بدهی اصل و جرایم:{' '}
                <strong className="text-[var(--p-text)]">
                  {formatRials(totalDebtPrincipalAndPenalties)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[var(--p-border)]">
                ·
              </span>
              <span className="text-[var(--p-text-muted)] font-mono-num">
                مهلت:{' '}
                {derived.nextDeadline.date ? (
                  <>
                    <strong className="text-[var(--p-text)]">
                      {toPersianDigits(derived.nextDeadline.date)}
                    </strong>
                    {dueBadge && (
                      <span className={`mr-1 ${dueBadge.className}`}>
                        ({dueBadge.label})
                      </span>
                    )}
                    {derived.nextDeadline.holidayWarning && (
                      <span className="mr-1.5 font-sans text-[10px] text-[var(--p-warning-text)]">
                        ({derived.nextDeadline.holidayWarning})
                      </span>
                    )}
                  </>
                ) : (
                  <strong className="text-[var(--p-text)]">
                    {derived.nextDeadline.label}
                  </strong>
                )}
              </span>
              {autoArticle190?.configured && (
                <>
                  <span aria-hidden="true" className="text-[var(--p-border)]">
                    ·
                  </span>
                  <span className="text-[var(--p-text-muted)] tabular-nums">
                    جریمه دیرکرد پرداخت (ماده ۱۹۰) تا تاریخ{' '}
                    {toPersianDigits(autoArticle190.asOfDate)}:{' '}
                    <strong className="text-[var(--p-error-text)]">
                      {formatRials(autoArticle190.totalPenaltyRials)}
                    </strong>
                    {autoArticle190Today?.configured && (
                      <span className="mr-2 text-[var(--p-text-muted)]">
                        (برآورد تا امروز {toPersianDigits(autoArticle190Today.asOfDate)}:{' '}
                        {formatRials(autoArticle190Today.totalPenaltyRials)})
                      </span>
                    )}
                  </span>
                  <details className="w-full text-xs mt-1">
                    <summary className="cursor-pointer text-[var(--p-primary-text)] font-semibold hover:underline">
                      نمایش جدول ریز محاسبه ماده ۱۹۰
                    </summary>
                    <div className="overflow-x-auto mt-2 rounded-xl border border-[var(--p-border)]">
                      <table className="w-full text-right border-collapse text-[10px]">
                        <thead>
                          <tr className="border-b border-[var(--p-border)] bg-[var(--p-surface-low)] text-[9px] font-semibold text-[var(--p-text-muted)]">
                            <th className="py-1.5 px-2">از تاریخ</th>
                            <th className="py-1.5 px-2">تا تاریخ</th>
                            <th className="py-1.5 px-2">تعداد ماه</th>
                            <th className="py-1.5 px-2">مبنا</th>
                            <th className="py-1.5 px-2">نرخ</th>
                            <th className="py-1.5 px-2">مبلغ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--p-border)]/50 text-[var(--p-text)]">
                          {(autoArticle190?.slices ?? []).map((slice) => (
                            <tr key={slice.id}>
                              <td className="py-1.5 px-2">{toPersianDigits(slice.startDate)}</td>
                              <td className="py-1.5 px-2">{toPersianDigits(slice.endDate)}</td>
                              <td className="py-1.5 px-2">{toPersianDigits(slice.monthsEquivalent)}</td>
                              <td className="py-1.5 px-2">{formatRials(slice.principalRials)}</td>
                              <td className="py-1.5 px-2">۲.۵٪</td>
                              <td className="py-1.5 px-2">{formatRials(slice.penaltyRials)}</td>
                            </tr>
                          ))}
                          {(autoArticle190Today?.slices ?? []).map((slice) => (
                            <tr key={slice.id}>
                              <td className="py-1.5 px-2">{toPersianDigits(slice.startDate)}</td>
                              <td className="py-1.5 px-2">{toPersianDigits(slice.endDate)}</td>
                              <td className="py-1.5 px-2">{toPersianDigits(slice.monthsEquivalent)}</td>
                              <td className="py-1.5 px-2">{formatRials(slice.principalRials)}</td>
                              <td className="py-1.5 px-2">۲.۵٪</td>
                              <td className="py-1.5 px-2">{formatRials(slice.penaltyRials)}</td>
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
                    <span aria-hidden="true" className="text-[var(--p-border)]">
                      ·
                    </span>
                    <span className="text-[var(--p-text-muted)] tabular-nums">
                      ماده ۱۹۲
                      {article192Summary
                        ? ` (${toPersianDigits(article192Summary.penaltyRatePercent)}٪)`
                        : ''}
                      :{' '}
                      <strong className="text-[var(--p-error-text)]">
                        {formatRials(display192)}
                      </strong>
                    </span>
                  </>
                );
              })()}
              {article193SavedTotal > 0 && (
                <>
                  <span aria-hidden="true" className="text-[var(--p-border)]">
                    ·
                  </span>
                  <span className="text-[var(--p-text-muted)] tabular-nums">
                    ماده ۱۹۳:{' '}
                    <strong className="text-[var(--p-primary-text)]">
                      {formatRials(article193SavedTotal)}
                    </strong>
                  </span>
                </>
              )}
              {article272SavedTotal > 0 && (
                <>
                  <span aria-hidden="true" className="text-[var(--p-border)]">
                    ·
                  </span>
                  <span className="text-[var(--p-text-muted)] tabular-nums">
                    ماده ۲۷۲:{' '}
                    <strong className="text-[var(--p-primary-text)]">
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
                  className="rounded-xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--p-warning-text)] hover:opacity-90 transition-opacity"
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
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1 text-[11px] font-bold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>برگشت آخرین اقدام</span>
                </button>
              )}
            </div>
          </section>

          {/* Soft-Void Rollback Drawer */}
          {voidPanelOpen && lastActiveEvent && (
            <section className="rounded-2xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] p-4 space-y-3">
              <div className="flex items-start gap-2 text-xs text-[var(--p-warning-text)]">
                <RotateCcw className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    برگشت آخرین اقدام:{' '}
                    {getCaseEventDisplayTitle(
                      lastActiveEvent,
                      derived.activeEvents.slice(0, -1),
                    )}{' '}
                    ({toPersianDigits(lastActiveEvent.eventDate)})
                  </p>
                  <p className="text-[11px] opacity-90 mt-0.5">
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
                  className="flex-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleConfirmVoid}
                    className="rounded-xl bg-[var(--p-warning)] hover:opacity-90 text-white px-3.5 py-2 text-xs font-bold"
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
                    className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-2 text-xs font-semibold text-[var(--p-text)]"
                  >
                    انصراف
                  </button>
                </div>
              </div>
              {voidError && (
                <p className="text-xs font-bold text-[var(--p-error-text)]">
                  {voidError}
                </p>
              )}
            </section>
          )}

          {/* System Proposal Banner for expired initial assessment */}
          {derived.pendingNoActionProposal && (
            <section className="rounded-2xl border border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2 text-xs text-[var(--p-warning-text)]">
                <BellRing className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">
                    مهلت قانونی اعتراض به برگ ({toPersianDigits(derived.nextDueDate)}) سپری شده است.
                  </p>
                  <p className="text-[11px] opacity-90 mt-0.5">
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
                className="rounded-xl bg-[var(--p-warning)] hover:opacity-90 text-white px-3 py-1.5 text-xs font-bold shrink-0"
              >
                ثبت «پایان مهلت بدون اقدام»
              </button>
            </section>
          )}

          {/* Interactive Serpentine Dotted Timeline */}
          <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 space-y-4 shadow-xs">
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
              className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-primary)] p-5 space-y-4 shadow-sm"
            >
              {/* Detail Header + Step Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--p-border)]/70">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums shrink-0">
                    مرحله {toPersianDigits(selectedNodeIndex + 1)} از{' '}
                    {toPersianDigits(dotNodes.length)}:
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--p-text)] truncate">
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
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1 text-[11px] font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] disabled:opacity-40"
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
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1 text-[11px] font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] disabled:opacity-40"
                  >
                    <span>بعدی</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    aria-label="بستن جزئیات این مرحله"
                    className="p-1.5 rounded-lg text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-low)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Root Node Full Content */}
              {isRootSelected && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--p-text-muted)] font-mono-num">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 py-1.5 text-xs font-bold text-[var(--p-primary-text)] hover:opacity-90"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>پیوست برگ اولیه</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditCase(taxCase)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>مشاهده / ویرایش برگ</span>
                      </button>
                      {guard.allowed ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoot((prev) => !prev)}
                          className="p-1.5 rounded-lg text-[var(--p-text-muted)] hover:text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
                          aria-label="حذف پرونده"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span
                          title={guard.reason}
                          className="p-1.5 rounded-lg text-[var(--p-text-muted)]/60 cursor-not-allowed inline-flex items-center"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>

                  {confirmDeleteRoot && (
                    <div className="rounded-xl border border-[var(--p-error)]/30 bg-[var(--p-error-bg)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-start gap-2 text-[var(--p-error-text)]">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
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
                          className="rounded-lg bg-[var(--p-error)] hover:opacity-90 text-white px-3 py-1.5 text-xs font-semibold"
                        >
                          بله، حذف شود
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoot(false)}
                          className="rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)]"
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
                    <div className="pt-2.5 border-t border-[var(--p-border)]/60 space-y-2 text-xs text-[var(--p-text-muted)]">
                      {taxCase.notes && (
                        <div className="flex items-start gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-70" />
                          <span className="leading-relaxed">
                            {taxCase.notes}
                          </span>
                        </div>
                      )}
                      {rootAttachments.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-[var(--p-text-muted)] inline-flex items-center gap-1">
                            <Paperclip className="w-3 h-3" />
                            <span>اسناد برگ اولیه:</span>
                          </span>
                          {rootAttachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => onPreviewAttachment(att)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:border-[var(--p-primary)] px-2.5 py-1 text-[11px] text-[var(--p-text)] transition-colors"
                            >
                              <Eye className="w-3 h-3 text-[var(--p-primary-text)] shrink-0" />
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
                      <p className="text-xs font-semibold text-[var(--p-primary-text)]">
                        برگ تشخیص جدید صادرشده در نتیجه تعدیل ارقام (جزئی از مراحل اعتراض همین پرونده)
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--p-text-muted)] font-mono-num">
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
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)]"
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
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--p-text-muted)]">
                            {isVoided && (
                              <span className="font-bold text-[var(--p-warning-text)]">
                                برگشت‌خورده
                              </span>
                            )}
                            {evt.outOfDeadline && (
                              <span className="font-bold text-[var(--p-error-text)]">
                                خارج از مهلت قانونی
                              </span>
                            )}
                            {tags.map((tag, tagIdx) => (
                              <React.Fragment key={tag}>
                                {(isVoided || evt.outOfDeadline || tagIdx > 0) && (
                                  <span aria-hidden="true" className="text-[var(--p-border)]">
                                    ·
                                  </span>
                                )}
                                <span className="font-semibold text-[var(--p-primary-text)]">
                                  {tag}
                                </span>
                              </React.Fragment>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--p-text-muted)] font-mono-num">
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
                              <span className="text-[var(--p-warning-text)] font-semibold">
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
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 py-1.5 text-xs font-bold text-[var(--p-primary-text)] hover:opacity-90"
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
                                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-tertiary)]/35 bg-[var(--p-tertiary-bg)] px-2.5 py-1.5 text-xs font-bold text-[var(--p-tertiary-text)] hover:opacity-90 transition-opacity"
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
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-container)] transition-colors"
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
                                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-error)]/30 bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] transition-colors"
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
                              ? 'border-[var(--p-warning)]/40 bg-[var(--p-warning-bg)]'
                              : 'border-[var(--p-error)]/30 bg-[var(--p-error-bg)]'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <AlertTriangle
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                deleteImpact.dependentEventsCount > 0
                                  ? 'text-[var(--p-warning)]'
                                  : 'text-[var(--p-error)]'
                              }`}
                            />
                            <div className="space-y-1">
                              {deleteImpact.dependentEventsCount > 0 ? (
                                <>
                                  <p className="font-extrabold text-[var(--p-warning-text)]">
                                    هشدار سلسله‌مراتب: حذف این ردیف،{' '}
                                    {toPersianDigits(
                                      deleteImpact.dependentEventsCount,
                                    )}{' '}
                                    مرحلهٔ بعدی را بی‌اعتبار می‌کند
                                  </p>
                                  <p className="text-[11px] text-[var(--p-warning-text)]/90 leading-relaxed">
                                    مراحل وابستهٔ بعدی:{' '}
                                    {deleteImpact.dependentEventTitles.join(
                                      ' ← ',
                                    )}
                                    . می‌توانید این ردیف را همراه با مراحل وابستهٔ بعدی برگشت بزنید.
                                  </p>
                                </>
                              ) : (
                                <>
                                  <p className="font-extrabold text-[var(--p-error-text)]">
                                    {deleteImpact.isLastActive
                                      ? 'حذف آخرین مرحلهٔ ثبت‌شده'
                                      : 'حذف مرحلهٔ میانی مستقل'}
                                  </p>
                                  <p className="text-[11px] text-[var(--p-error-text)]/90">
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
                              className="flex-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs text-[var(--p-text)]"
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
                                    ? 'bg-[var(--p-warning)] hover:opacity-90'
                                    : 'bg-[var(--p-error)] hover:opacity-90'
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
                                className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--p-text)]"
                              >
                                انصراف
                              </button>
                            </div>
                          </div>

                          {rowDeleteError && (
                            <p className="text-[11px] font-bold text-[var(--p-error-text)]">
                              {rowDeleteError}
                            </p>
                          )}
                        </div>
                      )}

                      {evt.expertResult && (
                        <p className="text-xs text-[var(--p-text)]">
                          <span className="font-bold">نتیجه قرار:</span>{' '}
                          {evt.expertResult}
                        </p>
                      )}

                      {evt.outOfDeadlineNote && (
                        <p className="text-[11px] text-[var(--p-error-text)]">
                          <span className="font-bold">توضیح تأخیر:</span>{' '}
                          {evt.outOfDeadlineNote}
                        </p>
                      )}

                      {evt.description && (
                        <p className="text-xs text-[var(--p-text-muted)] leading-relaxed">
                          {evt.description}
                        </p>
                      )}

                      {isVoided && (
                        <p className="text-[11px] text-[var(--p-warning-text)]">
                          <span className="font-bold">علت برگشت:</span>{' '}
                          {evt.voidReason || '—'}
                        </p>
                      )}

                      {(evt.newAssessmentNumber ||
                        evt.newAssessmentIssueDate ||
                        evt.newAssessmentNotificationDate) && (
                        <div className="rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-3 py-2.5 space-y-1 text-xs">
                          <p className="font-extrabold text-[var(--p-primary-text)]">
                            برگ تشخیص جدید صادرشده (جزئی از مراحل اعتراض همین
                            پرونده)
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--p-text-muted)] font-mono-num">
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
                        <div className="pt-2 border-t border-[var(--p-border)]/60">
                          <p className="text-[10px] font-bold text-[var(--p-text-muted)]">
                            نسخهٔ ارقام ثبت‌شده در این رویداد:
                          </p>
                          <FiguresSnapshotGrid figures={evt.figures} compact />
                        </div>
                      )}

                      {!evt.figures && evt.finalAmountRials !== undefined && (
                        <div className="pt-2 border-t border-[var(--p-border)]/60 text-xs">
                          <span className="text-[var(--p-text-muted)]">
                            مبلغ قطعی ثبت‌شده:{' '}
                          </span>
                          <span className="font-extrabold tabular-nums text-[var(--p-text)]">
                            {formatRials(evt.finalAmountRials)}
                          </span>
                        </div>
                      )}

                      {evt.finalSheetPenaltiesRials !== undefined && (
                        <div className="pt-2 border-t border-[var(--p-border)]/60 text-xs space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[var(--p-text-muted)]">
                              جرایم مندرج در برگ قطعی:{' '}
                            </span>
                            <span className="font-extrabold tabular-nums text-[var(--p-text)]">
                              {formatRials(evt.finalSheetPenaltiesRials)}
                            </span>
                          </div>
                          {evt.finalSheetPenaltyBreakdown && (
                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--p-text-muted)]">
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
                              <span className="text-[var(--p-text-muted)]">
                                اختلاف با محاسبات:{' '}
                              </span>
                              <span className="font-extrabold tabular-nums text-[var(--p-error-text)]">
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
