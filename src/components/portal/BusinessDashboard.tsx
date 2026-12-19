import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  BellRing,
  Building2,
  CalendarDays,
  Calculator,
  ChevronLeft,
  Edit3,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  FolderPlus,
  History,
  LayoutDashboard,
  List,
  MessageSquare,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  AlertSettings,
  AttachmentMeta,
  Business,
  CaseEventType,
  isAssessmentDocument,
  SpecialistReferralRecord,
  TAX_DOCUMENT_TYPES,
  TAX_TYPES,
  TaxAssessmentSnapshot,
  TaxCase,
  TaxCaseEvent,
  TaxCaseNumbersSnapshot,
  TaxDocumentType,
  TaxType,
  WorkflowEventSnapshot,
} from '../../types/tax';
import {
  buildTaxCaseChains,
  canOpenWorkflow,
  formatDocumentTitle,
  getCaseAlertEvaluation,
  getDueBadgeText,
  getEffectiveWorkflowStage,
  getWorkflowBadgeInfo,
  TaxCaseChain,
} from '../../utils/caseChains';
import {
  appendCaseEvent,
  CaseEventUpdateResult,
  deleteOrVoidCaseEventWithHierarchy,
  DerivedTaxCaseState,
  deriveTaxCaseState,
  insertCaseEventsBefore,
  resolveCaseEngine,
  updateCaseEventInPlace,
  voidLastCaseEvent,
} from '../../utils/caseLifecycle';
import {
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {
  deleteAttachmentBlob,
  exportCasesToExcelCsv,
  getTaxCaseDeletionGuard,
} from '../../utils/storage';
import {createId} from '../../utils/ids';
import {getCasePaymentSummary} from '../../utils/casePayments';
import {AttachmentPreviewModal} from './AttachmentPreviewModal';
import {CasePaymentsModal} from './CasePaymentsModal';
import {
  CaseWorkflowModal,
  WorkflowSubmissionPayload,
} from './CaseWorkflowModal';
import {DeleteCaseConfirmModal} from './DeleteCaseConfirmModal';
import {FiscalYearCombobox} from './FiscalYearCombobox';
import {JalaliDeadlineCalendar} from './JalaliDeadlineCalendar';
import {
  QuickCaseFilterCounts,
  QuickCaseFilterId,
  QuickCaseFilters,
} from './QuickCaseFilters';
import {
  SpecialistReferralButton,
  SpecialistReferralModal,
} from './SpecialistReferralModal';
import {TaxAnalyticsCharts} from './TaxAnalyticsCharts';
import {TaxCaseFormModal} from './TaxCaseFormModal';
import {
  QUICK_ITEMS_OPTION_LABEL,
  TaxCaseQuickItemsModal,
} from './TaxCaseQuickItemsModal';
import {TaxCaseTimelineModal} from './TaxCaseTimelineModal';

type DashboardTab = 'dashboard' | 'cases' | 'calendar' | 'reports';
type CaseBucket = 'active' | 'archived' | 'all';

interface BusinessDashboardProps {
  business: Business;
  allBusinesses: Business[];
  cases: TaxCase[];
  alertSettings: AlertSettings;
  onUpdateAlertSettings: (next: AlertSettings) => void;
  onSwitchBusiness: (businessId: string) => void;
  onOpenBusinessList: () => void;
  onAddCase: (taxCase: TaxCase | TaxCase[]) => void;
  onUpdateCase: (taxCase: TaxCase) => void;
  onDeleteCase: (caseId: string) => void;
  onDeleteCases?: (caseIds: string[]) => void;
  onSendDeadlineSms: (taxCase: TaxCase, daysRemaining: number) => void;
  activeTab: DashboardTab;
  onChangeTab: (tab: DashboardTab) => void;
}

export const BusinessDashboard: React.FC<BusinessDashboardProps> = ({
  business,
  allBusinesses,
  cases,
  alertSettings,
  onUpdateAlertSettings,
  onSwitchBusiness,
  onOpenBusinessList,
  onAddCase,
  onUpdateCase,
  onDeleteCase,
  onDeleteCases,
  onSendDeadlineSms,
  activeTab,
  onChangeTab,
}) => {
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [quickItemsModalOpen, setQuickItemsModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<TaxCase | null>(null);
  const [draftTemplate, setDraftTemplate] = useState<Partial<TaxCase> | null>(
    null,
  );
  const [formInitialEditMode, setFormInitialEditMode] = useState(true);
  const [workflowCaseId, setWorkflowCaseId] = useState<string | null>(null);
  const [preselectedEventType, setPreselectedEventType] = useState<
    CaseEventType | undefined
  >(undefined);
  const [workflowStepCursor, setWorkflowStepCursor] = useState<
    number | undefined
  >(undefined);
  const [workflowInsertBeforeEventId, setWorkflowInsertBeforeEventId] =
    useState<string | undefined>(undefined);
  const [timelineChainId, setTimelineChainId] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] =
    useState<AttachmentMeta | null>(null);
  const [deleteConfirmChain, setDeleteConfirmChain] =
    useState<TaxCaseChain | null>(null);
  const [paymentsCaseId, setPaymentsCaseId] = useState<string | null>(null);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [sidebarSelectActive, setSidebarSelectActive] = useState(false);
  const isSidebarExpanded = sidebarHovered || sidebarSelectActive;

  const workflowCase = useMemo(
    () => cases.find((c) => c.id === workflowCaseId) ?? null,
    [cases, workflowCaseId],
  );
  const paymentsCase = useMemo(
    () => cases.find((c) => c.id === paymentsCaseId) ?? null,
    [cases, paymentsCaseId],
  );
  const [referralCaseId, setReferralCaseId] = useState<string | null>(null);
  const referralCase = useMemo(
    () => cases.find((c) => c.id === referralCaseId) ?? null,
    [cases, referralCaseId],
  );

  // Navigation & Filters
  const [filterYear, setFilterYear] = useState<number | null>(null);
  const [caseBucket, setCaseBucket] = useState<CaseBucket>('active');
  const [quickFilter, setQuickFilter] = useState<QuickCaseFilterId>('all');
  const [filterTaxType, setFilterTaxType] = useState<TaxType | 'all'>('all');
  const [filterDocType, setFilterDocType] = useState<TaxDocumentType | 'all'>(
    'all',
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Build parent -> child chains so multi-stage tax workflows appear as 1 clean case with a timeline
  const chains = useMemo(
    () => buildTaxCaseChains(cases, alertSettings.leadDays),
    [cases, alertSettings.leadDays],
  );

  const activeTimelineChain = useMemo(
    () => chains.find((ch) => ch.id === timelineChainId) ?? null,
    [chains, timelineChainId],
  );

  // Distinct fiscal years populated in this business, descending, plus counts
  const {populatedYears, populatedYearCounts} = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const ch of chains) {
      const y = ch.latestCase.fiscalYear;
      counts[y] = (counts[y] ?? 0) + 1;
    }
    const years = Object.keys(counts)
      .map(Number)
      .sort((a, b) => b - a);
    return {populatedYears: years, populatedYearCounts: counts};
  }, [chains]);

  // Chains scoped by selected fiscal year
  const yearScopedChains = useMemo(() => {
    if (filterYear === null) return chains;
    return chains.filter((ch) => ch.latestCase.fiscalYear === filterYear);
  }, [chains, filterYear]);

  // Bucket counts for the current fiscal year & tax type scope
  const bucketCounts = useMemo(() => {
    const scope =
      filterTaxType !== 'all'
        ? yearScopedChains.filter(
            (ch) => ch.latestCase.taxType === filterTaxType,
          )
        : yearScopedChains;
    const active = scope.filter((ch) => !ch.isFinalized).length;
    const archived = scope.filter((ch) => ch.isFinalized).length;
    return {active, archived, all: scope.length};
  }, [yearScopedChains, filterTaxType]);

  // Helper to evaluate smart quick filter predicates per chain
  const matchesQuickFilter = (
    ch: TaxCaseChain,
    filter: QuickCaseFilterId,
  ): boolean => {
    if (filter === 'all') return true;
    const latest = ch.latestCase;
    const isEvents = resolveCaseEngine(latest) === 'events';
    const derived = isEvents
      ? (ch.derivedState ?? deriveTaxCaseState(latest))
      : null;
    const paySummary = getCasePaymentSummary(latest, ch.currentDebtRials);

    switch (filter) {
      case 'urgent_or_overdue':
        return ch.hasUrgentDeadline || (ch.minDaysLeft !== null && ch.minDaysLeft < 0);
      case 'divan':
        if (isEvents && derived) {
          return (
            Boolean(derived.hasActiveDivan) ||
            derived.stageId === 'divan_pending' ||
            derived.stageId === 'divan_recomplaint_pending' ||
            derived.stageId === 'divan_official_expert_pending'
          );
        }
        return (
          latest.workflowStage === 'divan_objected' ||
          latest.workflowStage === 'divan_direct_requested' ||
          latest.workflowStage === 'divan_direct_expert_order'
        );
      case 'art251':
        if (isEvents && derived) {
          return (
            Boolean(derived.hasActiveArt251) ||
            Boolean(derived.isArt251SuspendedForDivan) ||
            derived.stageId === 'art251_pending'
          );
        }
        return latest.workflowStage === 'art251_objected';
      case 'unpaid_balance':
        return paySummary.remainingDebtRials > 0;
      case 'pending_installments':
        return paySummary.pendingCount > 0;
      case 'settled_or_closed':
        return (
          paySummary.isFullyPaid ||
          Boolean(derived?.isClosed) ||
          latest.workflowStage === 'closed_no_remand'
        );
      default:
        return true;
    }
  };

  // Live smart filter counts scoped by selected fiscal year
  const quickFilterCounts = useMemo<QuickCaseFilterCounts>(() => {
    const scope =
      filterTaxType !== 'all'
        ? yearScopedChains.filter(
            (ch) => ch.latestCase.taxType === filterTaxType,
          )
        : yearScopedChains;
    return {
      all: scope.length,
      urgent_or_overdue: scope.filter((ch) =>
        matchesQuickFilter(ch, 'urgent_or_overdue'),
      ).length,
      divan: scope.filter((ch) => matchesQuickFilter(ch, 'divan')).length,
      art251: scope.filter((ch) => matchesQuickFilter(ch, 'art251')).length,
      unpaid_balance: scope.filter((ch) =>
        matchesQuickFilter(ch, 'unpaid_balance'),
      ).length,
      pending_installments: scope.filter((ch) =>
        matchesQuickFilter(ch, 'pending_installments'),
      ).length,
      settled_or_closed: scope.filter((ch) =>
        matchesQuickFilter(ch, 'settled_or_closed'),
      ).length,
    };
  }, [yearScopedChains, filterTaxType]);

  // Visible chains for Cases Data List
  const visibleChains = useMemo(() => {
    const q = toEnglishDigits(searchQuery).trim().toLowerCase();
    return yearScopedChains.filter((ch) => {
      const latest = ch.latestCase;
      if (filterTaxType !== 'all' && latest.taxType !== filterTaxType) {
        return false;
      }

      if (quickFilter !== 'all') {
        if (!matchesQuickFilter(ch, quickFilter)) return false;
      } else {
        if (caseBucket === 'active' && ch.isFinalized) return false;
        if (caseBucket === 'archived' && !ch.isFinalized) return false;
      }

      if (
        filterDocType !== 'all' &&
        !ch.nodes.some((n) => n.documentType === filterDocType)
      ) {
        return false;
      }

      if (q) {
        const hay = ch.nodes
          .map((n) => {
            const eventText =
              resolveCaseEngine(n) === 'events'
                ? `${deriveTaxCaseState(n).statusLabel} ${(n.events ?? [])
                    .filter((e) => !e.voided)
                    .map(
                      (e) =>
                        `${e.documentNumber || ''} ${e.expertName || ''} ${e.description || ''}`,
                    )
                    .join(' ')}`
                : '';
            return `${toEnglishDigits(n.fiscalYear)} ${n.taxType} ${n.season || ''} ${formatDocumentTitle(n)} ${n.documentNumber} ${n.boardInviteNumber || ''} ${n.expertOrderNumber || ''} ${n.expertName || ''} ${n.boardVerdictNumber || ''} ${n.notes} ${eventText}`;
          })
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    yearScopedChains,
    filterTaxType,
    caseBucket,
    quickFilter,
    filterDocType,
    searchQuery,
  ]);

  // Filtered flat cases for Reports tab & CSV export
  const filteredCases = useMemo(() => {
    const q = toEnglishDigits(searchQuery).trim().toLowerCase();
    return cases.filter((c) => {
      if (filterYear !== null && c.fiscalYear !== filterYear) return false;
      if (filterTaxType !== 'all' && c.taxType !== filterTaxType) return false;
      if (filterDocType !== 'all' && c.documentType !== filterDocType)
        return false;
      if (q) {
        const eventText =
          resolveCaseEngine(c) === 'events'
            ? `${deriveTaxCaseState(c).statusLabel} ${(c.events ?? [])
                .filter((e) => !e.voided)
                .map(
                  (e) =>
                    `${e.documentNumber || ''} ${e.expertName || ''} ${e.description || ''}`,
                )
                .join(' ')}`
            : '';
        const hay = `${toEnglishDigits(c.fiscalYear)} ${c.taxType} ${c.season || ''} ${formatDocumentTitle(c)} ${c.documentNumber} ${c.boardInviteNumber || ''} ${c.expertOrderNumber || ''} ${c.expertName || ''} ${c.boardVerdictNumber || ''} ${c.notes} ${eventText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, filterYear, filterTaxType, filterDocType, searchQuery]);

  // Urgent actionable alerts across latest nodes of chains
  const upcomingAlerts = useMemo(() => {
    return chains
      .filter((ch) => ch.hasUrgentDeadline && ch.minDaysLeft !== null)
      .map((ch) => ({
        chain: ch,
        taxCase: ch.latestCase,
        daysLeft: ch.minDaysLeft!,
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [chains]);

  // Flat upcoming alerts for Calendar sidebar
  const upcomingCalendarAlerts = useMemo(() => {
    return cases
      .map((c) => ({
        taxCase: c,
        evalInfo: getCaseAlertEvaluation(c, alertSettings.leadDays),
      }))
      .filter(
        (
          item,
        ): item is {
          taxCase: TaxCase;
          evalInfo: ReturnType<typeof getCaseAlertEvaluation> & {
            daysLeft: number;
          };
        } => item.evalInfo.isUrgent && item.evalInfo.daysLeft !== null,
      )
      .map((item) => ({
        taxCase: item.taxCase,
        daysLeft: item.evalInfo.daysLeft,
        evalInfo: item.evalInfo,
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [cases, alertSettings.leadDays]);

  // Executive KPIs (computed on deduplicated chains!)
  const kpis = useMemo(() => {
    const activeChains = chains.filter((ch) => !ch.isFinalized);
    const totalLiabilityDebt = chains
      .filter((ch) => !ch.isRefund)
      .reduce((sum, ch) => sum + ch.currentDebtRials, 0);
    const disputeDebt = chains
      .filter((ch) => ch.isInDispute && !ch.isRefund)
      .reduce((sum, ch) => sum + ch.currentDebtRials, 0);
    const disputeCount = chains.filter((ch) => ch.isInDispute).length;
    const nearest = upcomingAlerts[0] ?? null;
    return {
      activeCount: activeChains.length,
      totalChainsCount: chains.length,
      urgentCount: upcomingAlerts.length,
      totalLiabilityDebt,
      disputeDebt,
      disputeCount,
      nearest,
    };
  }, [chains, upcomingAlerts]);

  // Per-TaxType summaries for Level 1 Cards
  const taxTypeSummaries = useMemo(() => {
    return TAX_TYPES.map((type) => {
      const items = yearScopedChains.filter(
        (ch) => ch.latestCase.taxType === type,
      );
      const activeItems = items.filter((ch) => !ch.isFinalized);
      const archivedItems = items.filter((ch) => ch.isFinalized);
      const urgentItems = items.filter((ch) => ch.hasUrgentDeadline);
      const totalDebt = items
        .filter((ch) => !ch.isRefund)
        .reduce((sum, ch) => sum + ch.currentDebtRials, 0);
      const refundTotal = items
        .filter((ch) => ch.isRefund)
        .reduce((sum, ch) => sum + ch.currentDebtRials, 0);

      let nearestDays: number | null = null;
      for (const ch of activeItems) {
        if (
          ch.minDaysLeft !== null &&
          (nearestDays === null || ch.minDaysLeft < nearestDays)
        ) {
          nearestDays = ch.minDaysLeft;
        }
      }

      return {
        taxType: type,
        totalCount: items.length,
        activeCount: activeItems.length,
        archivedCount: archivedItems.length,
        urgentCount: urgentItems.length,
        totalDebt,
        refundTotal,
        nearestDays,
      };
    });
  }, [yearScopedChains]);

  const resetFilters = () => {
    setFilterYear(null);
    setFilterTaxType('all');
    setFilterDocType('all');
    setSearchQuery('');
    setQuickFilter('all');
    setCaseBucket('active');
  };

  const handleQuickItemsCompleteLater = (draft: Partial<TaxCase>) => {
    setEditingCase(null);
    setDraftTemplate(draft);
    setFormInitialEditMode(true);
    setQuickItemsModalOpen(false);
    setFormModalOpen(true);
  };

  const handleOpenNewCase = (presetTaxType?: TaxType) => {
    setEditingCase(null);
    const resolvedTaxType =
      presetTaxType ?? (filterTaxType !== 'all' ? filterTaxType : undefined);
    if (resolvedTaxType || filterYear !== null) {
      setDraftTemplate({
        taxType: resolvedTaxType,
        fiscalYear: filterYear ?? undefined,
      });
    } else {
      setDraftTemplate(null);
    }
    setFormInitialEditMode(true);
    setFormModalOpen(true);
  };

  const handleDrillDownTaxType = (
    taxType: TaxType,
    activeCount: number,
    archivedCount: number,
  ) => {
    setFilterTaxType(taxType);
    setCaseBucket(activeCount === 0 && archivedCount > 0 ? 'archived' : 'active');
    onChangeTab('cases');
  };

    // Edits to financial figures in the general form must not be silently ignored
  // for event-engine cases whose latest figures come from an event snapshot.
  const reconcileEditedFiguresForEventsCase = (
    original: TaxCase,
    saved: TaxCase,
  ): TaxCase => {
    if (resolveCaseEngine(original) !== 'events') return saved;
    const keys = [
      'taxableIncomeRials',
      'article105IncentiveRials',
      'assessedTaxRials',
      'taxPenaltiesRials',
      'taxExemptionRials',
      'paidTaxRials',
      'goodComplianceRewardRials',
      'taxDebtRials',
    ] as const;
    const changed = keys.some(
      (key) => (original[key] ?? undefined) !== (saved[key] ?? undefined),
    );
    if (!changed) return saved;
    const events = [...(saved.events ?? [])];
    let lastFiguresIdx = -1;
    for (let i = events.length - 1; i >= 0; i--) {
      if (!events[i].voided && events[i].figures) {
        lastFiguresIdx = i;
        break;
      }
    }
    // If no event carries figures, the root figures are already the source.
    if (lastFiguresIdx === -1) return saved;
    const snapshot: TaxCaseNumbersSnapshot = {
      taxableIncomeRials: saved.taxableIncomeRials,
      article105IncentiveRials: saved.article105IncentiveRials,
      assessedTaxRials: saved.assessedTaxRials,
      taxPenaltiesRials: saved.taxPenaltiesRials,
      taxExemptionRials: saved.taxExemptionRials,
      paidTaxRials: saved.paidTaxRials,
      goodComplianceRewardRials: saved.goodComplianceRewardRials,
      taxDebtRials: saved.taxDebtRials ?? 0,
    };
    events[lastFiguresIdx] = {...events[lastFiguresIdx], figures: snapshot};
    return {...saved, events};
  };

    const handleOpenEditCase = (item: TaxCase, editImmediately = true) => {
    setDraftTemplate(null);
    setEditingCase(item);
    setFormInitialEditMode(editImmediately);
    setFormModalOpen(true);
  };

  const handleWorkflowSubmit = (payload: WorkflowSubmissionPayload) => {
    if (!workflowCase) return;
    const source = workflowCase;
    const nowIso = new Date().toISOString();

    const appendStageAttachment = (
      existing: AttachmentMeta[] | undefined,
      next?: AttachmentMeta,
    ): AttachmentMeta[] | undefined => {
      if (!next) return existing;
      return [...(existing ?? []), next];
    };

    const seedLegacyEvents = (item: TaxCase): typeof source.workflowEvents => {
      if (item.workflowEvents && item.workflowEvents.length > 0) {
        return item.workflowEvents;
      }
      const seeded: NonNullable<TaxCase['workflowEvents']> = [];
      if (item.article238ObjectionDate) {
        seeded.push({
          id: `legacy_238_${item.id}`,
          stageId: 'art238_objected',
          title: 'ثبت اعتراض ماده ۲۳۸ ق.م.م',
          authorityLabel: 'ممیز کل (ماده ۲۳۸)',
          date: item.article238ObjectionDate,
          createdAt: item.createdAt,
        });
      }
      if (item.boardObjectionDate) {
        seeded.push({
          id: `legacy_board_${item.id}`,
          stageId: 'board_primary_objected',
          title: 'ثبت اعتراض به هیأت حل اختلاف مالیاتی',
          authorityLabel: 'هیأت حل اختلاف مالیاتی',
          date: item.boardObjectionDate,
          createdAt: item.createdAt,
        });
      }
      if (item.boardInviteNumber) {
        seeded.push({
          id: `legacy_invite_${item.id}`,
          stageId: 'board_primary_invited',
          title: 'ابلاغ دعوت به هیأت حل اختلاف',
          authorityLabel: 'هیأت حل اختلاف مالیاتی',
          date: item.boardInviteNotificationDate || item.issueDate,
          referenceNumber: item.boardInviteNumber,
          hearingDate: item.boardHearingDate,
          hearingTime: item.boardHearingTime,
          hearingLocation: item.boardHearingLocation,
          createdAt: item.createdAt,
        });
      }
      if (item.expertOrderNumber) {
        seeded.push({
          id: `legacy_expert_${item.id}`,
          stageId: 'board_primary_expert_order',
          title: 'ابلاغ اجرای قرار کارشناسی',
          authorityLabel: 'هیأت حل اختلاف مالیاتی',
          date: item.expertOrderDate || item.issueDate,
          referenceNumber: item.expertOrderNumber,
          expertName: item.expertName,
          createdAt: item.createdAt,
        });
      }
      if (item.boardVerdictNumber) {
        seeded.push({
          id: `legacy_verdict_${item.id}`,
          stageId: 'board_primary_verdict',
          title: 'ابلاغ رای هیأت حل اختلاف',
          authorityLabel: 'هیأت حل اختلاف مالیاتی',
          date: item.boardVerdictDate || item.issueDate,
          referenceNumber: item.boardVerdictNumber,
          createdAt: item.createdAt,
        });
      }
      return seeded;
    };

    const snapshotBeforeEvent: WorkflowEventSnapshot = {
      workflowStatus: source.workflowStatus,
      workflowStage: source.workflowStage,
      dueDate: source.dueDate,
      amountRials: source.amountRials,
      taxableIncomeRials: source.taxableIncomeRials,
      article105IncentiveRials: source.article105IncentiveRials,
      assessedTaxRials: source.assessedTaxRials,
      taxPenaltiesRials: source.taxPenaltiesRials,
      taxExemptionRials: source.taxExemptionRials,
      paidTaxRials: source.paidTaxRials,
      goodComplianceRewardRials: source.goodComplianceRewardRials,
      taxDebtRials: source.taxDebtRials,
      previousAssessment: source.previousAssessment,
      article238ObjectionDate: source.article238ObjectionDate,
      boardObjectionDate: source.boardObjectionDate,
      boardInviteNumber: source.boardInviteNumber,
      boardInviteNotificationDate: source.boardInviteNotificationDate,
      boardHearingDate: source.boardHearingDate,
      boardHearingTime: source.boardHearingTime,
      boardHearingLocation: source.boardHearingLocation,
      expertOrderNumber: source.expertOrderNumber,
      expertOrderDate: source.expertOrderDate,
      expertName: source.expertName,
      boardVerdictNumber: source.boardVerdictNumber,
      boardVerdictDate: source.boardVerdictDate,
      parallelOrigin: source.parallelOrigin,
    };

    const eventWithSnapshot = {
      ...payload.event,
      snapshotBefore: snapshotBeforeEvent,
    };

    const nextEvents = [...(seedLegacyEvents(source) ?? []), eventWithSnapshot];

    const buildSnapshot = (): TaxAssessmentSnapshot => ({
      sourceCaseId: source.id,
      documentNumber: source.documentNumber,
      issueDate: source.issueDate,
      notificationDate: source.notificationDate,
      dueDate: source.dueDate,
      amountRials: source.amountRials,
      taxableIncomeRials: source.taxableIncomeRials,
      article105IncentiveRials: source.article105IncentiveRials,
      assessedTaxRials: source.assessedTaxRials,
      taxPenaltiesRials: source.taxPenaltiesRials,
      taxExemptionRials: source.taxExemptionRials,
      paidTaxRials: source.paidTaxRials,
      goodComplianceRewardRials: source.goodComplianceRewardRials,
      taxDebtRials: source.taxDebtRials,
      article238ObjectionDate: source.article238ObjectionDate,
      recordedAt: nowIso,
    });

    const syncedMetaFields: Partial<TaxCase> = {
      article238ObjectionDate:
        payload.article238ObjectionDate ?? source.article238ObjectionDate,
      boardObjectionDate:
        payload.boardObjectionDate ?? source.boardObjectionDate,
      boardInviteNumber: payload.boardInviteNumber ?? source.boardInviteNumber,
      boardInviteNotificationDate:
        payload.boardInviteNotificationDate ??
        source.boardInviteNotificationDate,
      boardHearingDate: payload.boardHearingDate ?? source.boardHearingDate,
      boardHearingTime: payload.boardHearingTime ?? source.boardHearingTime,
      boardHearingLocation:
        payload.boardHearingLocation ?? source.boardHearingLocation,
      expertOrderNumber: payload.expertOrderNumber ?? source.expertOrderNumber,
      expertOrderDate: payload.expertOrderDate ?? source.expertOrderDate,
      expertName: payload.expertName ?? source.expertName,
      boardVerdictNumber:
        payload.boardVerdictNumber ?? source.boardVerdictNumber,
      boardVerdictDate: payload.boardVerdictDate ?? source.boardVerdictDate,
      parallelOrigin: payload.parallelOrigin ?? source.parallelOrigin,
    };

    if (payload.issueFinalSheet) {
      const na = payload.newAssessment;
      const snapshot = na ? buildSnapshot() : undefined;

      onUpdateCase({
        ...source,
        ...syncedMetaFields,
        workflowStatus: payload.issueFinalSheet.sourceUpdateStatus,
        workflowStage: 'finalized',
        workflowEvents: nextEvents,
        stageAttachments: appendStageAttachment(
          source.stageAttachments,
          payload.uploadedAttachment,
        ),
        updatedAt: nowIso,
      });

      const finalCase: TaxCase = {
        id: createId('case'),
        businessId: source.businessId,
        fiscalYear: source.fiscalYear,
        taxType: source.taxType,
        season: source.season,
        documentType: 'برگ قطعی',
        isSupplementary: source.isSupplementary,
        supplementaryOfCaseId: source.supplementaryOfCaseId,
        documentNumber:
          payload.issueFinalSheet.documentNumber || source.documentNumber,
        issueDate: payload.issueFinalSheet.issueDate || source.issueDate,
        notificationDate:
          payload.issueFinalSheet.notificationDate || source.notificationDate,
        dueDate: payload.issueFinalSheet.dueDate || source.dueDate,
        amountRials: na ? na.amountRials : source.amountRials,
        taxableIncomeRials: na
          ? na.taxableIncomeRials
          : source.taxableIncomeRials,
        article105IncentiveRials: na
          ? na.article105IncentiveRials
          : source.article105IncentiveRials,
        assessedTaxRials: na ? na.assessedTaxRials : source.assessedTaxRials,
        taxPenaltiesRials: na ? na.taxPenaltiesRials : source.taxPenaltiesRials,
        taxExemptionRials: na ? na.taxExemptionRials : source.taxExemptionRials,
        paidTaxRials: na ? na.paidTaxRials : source.paidTaxRials,
        goodComplianceRewardRials: na
          ? na.goodComplianceRewardRials
          : source.goodComplianceRewardRials,
        taxDebtRials: na ? na.taxDebtRials : source.taxDebtRials,
        workflowStatus: 'برگ قطعی صادره',
        workflowStage: 'finalized',
        ...syncedMetaFields,
        parentCaseId: source.id,
        previousAssessment: snapshot,
        workflowEvents: nextEvents,
        notes: na?.notes
          ? na.notes
          : source.notes
            ? `${source.notes} (صادره پس از طی مراحل قانونی)`
            : 'صادره از پرونده مالیاتی',
        attachment: payload.uploadedAttachment ?? source.attachment,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      onAddCase(finalCase);
      setWorkflowCaseId(null);
      return;
    }

    if (payload.action === 'art238_agree' && payload.newAssessment) {
      const snapshot = buildSnapshot();
      const na = payload.newAssessment;

      onUpdateCase({
        ...source,
        ...syncedMetaFields,
        workflowStatus: 'توافق ممیز کل - صدور برگ تشخیص جدید',
        workflowStage: 'initial_assessment',
        workflowEvents: nextEvents,
        stageAttachments: appendStageAttachment(
          source.stageAttachments,
          payload.uploadedAttachment,
        ),
        updatedAt: nowIso,
      });

      const agreedDocType =
        source.documentType === 'برگ مطالبه' ? 'برگ مطالبه' : 'برگ تشخیص';
      const newAssessmentCase: TaxCase = {
        id: createId('case'),
        businessId: source.businessId,
        fiscalYear: source.fiscalYear,
        taxType: source.taxType,
        season: source.season,
        documentType: agreedDocType,
        isSupplementary: source.isSupplementary,
        supplementaryOfCaseId: source.supplementaryOfCaseId,
        documentNumber: na.documentNumber || source.documentNumber,
        issueDate: na.issueDate || source.issueDate,
        notificationDate: na.notificationDate || source.notificationDate,
        notificationType: source.notificationType,
        dueDate: na.dueDate || source.dueDate,
        amountRials: na.amountRials,
        taxableIncomeRials: na.taxableIncomeRials,
        article105IncentiveRials: na.article105IncentiveRials,
        assessedTaxRials: na.assessedTaxRials,
        taxPenaltiesRials: na.taxPenaltiesRials,
        taxExemptionRials: na.taxExemptionRials,
        paidTaxRials: na.paidTaxRials,
        goodComplianceRewardRials: na.goodComplianceRewardRials,
        taxDebtRials: na.taxDebtRials,
        workflowStatus:
          agreedDocType === 'برگ مطالبه'
            ? 'برگ مطالبه اولیه'
            : 'برگ تشخیص اولیه',
        workflowStage: 'initial_assessment',
        article238ObjectionDate: source.article238ObjectionDate,
        parentCaseId: source.id,
        previousAssessment: snapshot,
        workflowEvents: nextEvents,
        notes: na.notes || `${agreedDocType} جدید صادره پس از توافق ماده ۲۳۸`,
        attachment: payload.uploadedAttachment,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      onAddCase(newAssessmentCase);
      setWorkflowCaseId(null);
      return;
    }

    if (payload.applyAdjustmentInPlace && payload.newAssessment) {
      const snapshot = buildSnapshot();
      const na = payload.newAssessment;
      onUpdateCase({
        ...source,
        ...syncedMetaFields,
        dueDate: payload.dueDateOverride || source.dueDate,
        amountRials: na.amountRials,
        taxableIncomeRials: na.taxableIncomeRials,
        article105IncentiveRials: na.article105IncentiveRials,
        assessedTaxRials: na.assessedTaxRials,
        taxPenaltiesRials: na.taxPenaltiesRials,
        taxExemptionRials: na.taxExemptionRials,
        paidTaxRials: na.paidTaxRials,
        goodComplianceRewardRials: na.goodComplianceRewardRials,
        taxDebtRials: na.taxDebtRials,
        previousAssessment: snapshot,
        workflowStatus: payload.nextStatus,
        workflowStage: payload.nextStage,
        workflowEvents: nextEvents,
        stageAttachments: appendStageAttachment(
          source.stageAttachments,
          payload.uploadedAttachment,
        ),
        updatedAt: nowIso,
      });
      setWorkflowCaseId(null);
      return;
    }

    onUpdateCase({
      ...source,
      ...syncedMetaFields,
      workflowStatus: payload.nextStatus,
      workflowStage: payload.nextStage,
      dueDate: payload.dueDateOverride || source.dueDate,
      workflowEvents: nextEvents,
      stageAttachments: appendStageAttachment(
        source.stageAttachments,
        payload.uploadedAttachment,
      ),
      updatedAt: nowIso,
    });
    setWorkflowCaseId(null);
  };

  const handleDeleteWorkflowEvent = (caseId: string, eventId: string) => {
    const target = cases.find((c) => c.id === caseId);
    if (!target || !target.workflowEvents) return;

    const events = target.workflowEvents;
    const idx = events.findIndex((evt) => evt.id === eventId);
    if (idx === -1) return;

    const removed = events[idx];
    const nextEvents = events.filter((evt) => evt.id !== eventId);

    // Clean up attachment blob if orphaned
    if (removed.attachment?.id) {
      const attId = removed.attachment.id;
      const stillReferenced = cases.some(
        (c) =>
          c.attachment?.id === attId ||
          (c.id !== caseId &&
            (c.stageAttachments?.some((a) => a.id === attId) ||
              c.workflowEvents?.some((e) => e.attachment?.id === attId))) ||
          (c.id === caseId &&
            nextEvents.some((e) => e.attachment?.id === attId)),
      );
      if (!stillReferenced) {
        deleteAttachmentBlob(attId).catch(() => {});
      }
    }

    const filteredStageAtts = removed.attachment?.id
      ? target.stageAttachments?.filter((a) => a.id !== removed.attachment!.id)
      : target.stageAttachments;

    // If deleting the most recent event and snapshotBefore is available, restore exact prior state
    if (idx === events.length - 1 && removed.snapshotBefore) {
      onUpdateCase({
        ...target,
        ...removed.snapshotBefore,
        workflowEvents: nextEvents,
        stageAttachments: filteredStageAtts,
        updatedAt: new Date().toISOString(),
      });
      return;
    }

    // If all events were removed, reset case back to its initial document stage
    if (nextEvents.length === 0) {
      const initialStage = isAssessmentDocument(target.documentType)
        ? 'initial_assessment'
        : 'finalized';
      const initialStatus =
        target.documentType === 'برگ مطالبه'
          ? 'برگ مطالبه اولیه'
          : target.documentType === 'برگ تشخیص'
            ? 'برگ تشخیص اولیه'
            : target.documentType === 'برگ قطعی'
              ? 'برگ قطعی صادره'
              : 'ثبت‌شده';
      onUpdateCase({
        ...target,
        workflowStage: initialStage,
        workflowStatus: initialStatus,
        workflowEvents: [],
        stageAttachments: filteredStageAtts,
        article238ObjectionDate: undefined,
        boardObjectionDate: undefined,
        boardInviteNumber: undefined,
        boardInviteNotificationDate: undefined,
        boardHearingDate: undefined,
        boardHearingTime: undefined,
        boardHearingLocation: undefined,
        expertOrderNumber: undefined,
        expertOrderDate: undefined,
        expertName: undefined,
        boardVerdictNumber: undefined,
        boardVerdictDate: undefined,
        parallelOrigin: undefined,
        updatedAt: new Date().toISOString(),
      });
      return;
    }

    // Deleting an earlier intermediate event: keep current latest stage intact and re-chain snapshotBefore
    if (idx < events.length - 1) {
      const rechainedEvents = nextEvents.map((evt, nextIdx) =>
        nextIdx === idx && removed.snapshotBefore
          ? {...evt, snapshotBefore: removed.snapshotBefore}
          : evt,
      );
      onUpdateCase({
        ...target,
        workflowEvents: rechainedEvents,
        stageAttachments: filteredStageAtts,
        updatedAt: new Date().toISOString(),
      });
      return;
    }

    // Deleting the latest event when no snapshotBefore exists (legacy event): fall back to previous event's stageId
    const prevLast = nextEvents[nextEvents.length - 1];
    onUpdateCase({
      ...target,
      workflowStage: prevLast.stageId,
      workflowEvents: nextEvents,
      stageAttachments: filteredStageAtts,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAppendCaseEvent = (caseId: string, newEvent: TaxCaseEvent) => {
    const target = cases.find((c) => c.id === caseId);
    if (!target || resolveCaseEngine(target) !== 'events') return;
    onUpdateCase(appendCaseEvent(target, newEvent));
    setWorkflowCaseId(null);
    setPreselectedEventType(undefined);
    setWorkflowStepCursor(undefined);
    setWorkflowInsertBeforeEventId(undefined);
  };

  const handleVoidLastCaseEvent = (caseId: string, reason: string) => {
    const target = cases.find((c) => c.id === caseId);
    if (!target || resolveCaseEngine(target) !== 'events') return;
    onUpdateCase(voidLastCaseEvent(target, reason));
  };

  const handleUpdateCaseEvent = (
    caseId: string,
    eventId: string,
    updatedEvent: TaxCaseEvent,
    options?: { allowVoidIncompatibleDownstream?: boolean },
  ): CaseEventUpdateResult => {
    const target = cases.find((c) => c.id === caseId);
    if (!target || resolveCaseEngine(target) !== 'events') {
      return {
        ok: false,
        error: 'پرونده برای ویرایش یافت نشد.',
      };
    }
    const result = updateCaseEventInPlace(target, eventId, updatedEvent, options);
    if (result.ok && result.updatedCase) {
      onUpdateCase(result.updatedCase);
    }
    return result;
  };

  const handleInsertCaseEventsBefore = (
    caseId: string,
    beforeEventId: string,
    newEvents: TaxCaseEvent[],
    options?: { allowVoidIncompatibleDownstream?: boolean },
  ): CaseEventUpdateResult => {
    const target = cases.find((c) => c.id === caseId);
    if (!target || resolveCaseEngine(target) !== 'events') {
      return {
        ok: false,
        error: 'پرونده برای درج مرحله یافت نشد.',
      };
    }
    const result = insertCaseEventsBefore(
      target,
      beforeEventId,
      newEvents,
      options,
    );
    if (result.ok && result.updatedCase) {
      onUpdateCase(result.updatedCase);
    }
    return result;
  };

  const handleDeleteCaseEventWithHierarchy = (
    caseId: string,
    eventId: string,
    reason: string,
    options?: { cascadeDependent?: boolean; hardDelete?: boolean },
  ): CaseEventUpdateResult => {
    const target = cases.find((c) => c.id === caseId);
    if (!target || resolveCaseEngine(target) !== 'events') {
      return {
        ok: false,
        error: 'پرونده برای حذف مرحله یافت نشد.',
      };
    }
    const result = deleteOrVoidCaseEventWithHierarchy(
      target,
      eventId,
      reason,
      {
        cascadeDependent: options?.cascadeDependent,
        hardDelete: options?.hardDelete ?? true,
      },
    );
    if (result.ok && result.updatedCase) {
      onUpdateCase(result.updatedCase);
    }
    return result;
  };

  const getNextCaseActionLabel = (
    tc: TaxCase,
    derivedState: DerivedTaxCaseState | null,
  ): string | null => {
    if (resolveCaseEngine(tc) === 'events' && derivedState) {
      switch (derivedState.stageId) {
        case 'assessment_notified':
          return 'تعیین تکلیف برگ';
        case 'art238_pending':
          return 'ثبت نتیجهٔ ۲۳۸';
        case 'awaiting_final_sheet':
          return 'ثبت برگ قطعی';
        case 'board_primary_waiting_invite':
        case 'board_appeal_waiting_invite':
        case 'board_parallel_waiting_invite':
          return derivedState.isPostExpertHearingPending
            ? 'ثبت جلسه استماع'
            : 'ثبت دعوت‌نامه';
        case 'board_primary_invited':
        case 'board_appeal_invited':
        case 'board_parallel_invited':
          return 'ثبت رأی / قرار';
        case 'board_primary_verdict_issued':
        case 'board_appeal_verdict_issued':
        case 'board_parallel_verdict_issued':
          return 'ثبت اعتراض / پذیرش';
        case 'final_sheet_issued':
          return 'ثبت شکایت / ختم';
        case 'supreme_council_pending':
          return 'ثبت رأی شورا';
        case 'divan_pending':
          return 'ثبت رأی دیوان';
        case 'divan_recomplaint_pending':
          return 'ثبت تصمیم دیوان';
        case 'divan_official_expert_pending':
          return derivedState.hasOfficialExpertRecorded
            ? 'ثبت رأی نهایی دیوان'
            : 'ثبت کارشناس دیوان';
        case 'art251_pending':
          return 'ثبت رأی ۲۵۱ مکرر';
        case 'closed':
          return derivedState.allowedActions.some(
            (a) => a.eventType === 'art251_objection',
          )
            ? 'اعتراض ۲۵۱ مکرر'
            : null;
        default:
          return null;
      }
    }

    switch (getEffectiveWorkflowStage(tc)) {
      case 'initial_assessment':
        return 'تعیین تکلیف برگ';
      case 'art238_objected':
      case 'art238_expert_order':
        return 'ثبت نتیجهٔ ۲۳۸';
      case 'board_primary_objected':
      case 'board_appeal_objected':
      case 'board_parallel_objected':
        return 'ثبت دعوت‌نامه';
      case 'board_primary_expert_order':
      case 'board_appeal_expert_order':
      case 'board_parallel_expert_order':
        return 'ثبت جلسه استماع';
      case 'board_primary_invited':
      case 'board_appeal_invited':
      case 'board_parallel_invited':
      case 'board_primary_expert_reinvited':
      case 'board_appeal_expert_reinvited':
      case 'board_parallel_expert_reinvited':
        return 'ثبت رأی / قرار';
      case 'board_primary_verdict':
      case 'board_parallel_verdict':
        return 'ثبت اعتراض / پذیرش';
      case 'supreme_council_objected':
        return 'ثبت رأی شورا';
      case 'divan_objected':
      case 'divan_direct_requested':
      case 'divan_direct_expert_order':
        return 'ثبت نتیجهٔ دیوان';
      case 'art251_objected':
        return 'ثبت رأی ۲۵۱ مکرر';
      case 'closed_no_remand':
        return tc.workflowEvents?.some((e) => e.stageId === 'art251_objected')
          ? null
          : 'اعتراض ۲۵۱ مکرر';
      case 'finalized':
      default:
        return 'ثبت شکایت / ختم';
    }
  };

  const renderChainsTable = (items: TaxCaseChain[]) => (
    <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 bg-[#EDE0C6]/75 dark:bg-[#090A10]/80 aizome:bg-[#151E3A] text-[11px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              <th className="py-3 px-4">پرونده و آخرین برگه</th>
              <th className="py-3 px-4">بدهی / مبلغ فعلی (ریال)</th>
              <th className="py-3 px-4">وضعیت پرونده</th>
              <th className="py-3 px-4">مهلت قانونی</th>
              <th className="no-print py-3 px-4 text-left">اقدام بعدی و ابزارها</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-[#2F6BFF]/20 aizome:divide-[#DCDFE0]/15 text-xs">
            {items.map((chain) => {
              const latest = chain.latestCase;
              const isEvents = resolveCaseEngine(latest) === 'events';
              const derived = isEvents
                ? (chain.derivedState ?? deriveTaxCaseState(latest))
                : null;
              const effectiveDueDate = isEvents
                ? (derived!.nextDeadline.date ?? '')
                : latest.dueDate;
              const dueInfo = getDueBadgeText(
                effectiveDueDate,
                alertSettings.leadDays,
              );
              const statusInfo = getWorkflowBadgeInfo(latest);
              const nextActionLabel = getNextCaseActionLabel(latest, derived);
              const totalAttachments = chain.nodes.reduce(
                (sum, node) =>
                  sum +
                  (node.attachment ? 1 : 0) +
                  (node.stageAttachments?.length ?? 0) +
                  (node.events?.reduce(
                    (eSum, ev) => eSum + (ev.attachment ? 1 : 0),
                    0,
                  ) ?? 0),
                0,
              );

              return (
                <tr
                  key={chain.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`باز کردن خط زمانی ${formatDocumentTitle(latest)}`}
                  onClick={() => setTimelineChainId(chain.id)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setTimelineChainId(chain.id);
                    }
                  }}
                  className="hover:bg-[#F4EAD5]/70 dark:hover:bg-[#111B3D]/60 aizome:hover:bg-[#273661]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3EA5] dark:focus-visible:ring-[#FF7A1A] transition-colors cursor-pointer"
                >
                  {/* Col 1: Title + clean unboxed metadata */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <p className="font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                        {formatDocumentTitle(latest)}
                      </p>
                      {chain.nodes.length > 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#EDE0C6] dark:bg-[#2F6BFF]/25 aizome:bg-[#DCDFE0]/15 text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#DCDFE0] text-[10px] font-bold">
                          · {toPersianDigits(chain.nodes.length)} مرحله
                        </span>
                      )}
                      {isEvents && derived && derived.activeEvents.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#EDE0C6] dark:bg-[#2F6BFF]/25 aizome:bg-[#DCDFE0]/15 text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#DCDFE0] text-[10px] font-bold">
                          · {toPersianDigits(derived.activeEvents.length)} رویداد
                        </span>
                      )}
                      {totalAttachments > 0 && (
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                          · {toPersianDigits(totalAttachments)} سند
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 mt-0.5">
                      <span>{latest.taxType}</span>
                      {latest.season && (
                        <>
                          {' · '}
                          <span>فصل {latest.season}</span>
                        </>
                      )}
                      {' · '}
                      <span className="font-mono-num">
                        سال {toPersianDigits(latest.fiscalYear)}
                      </span>
                      {latest.documentNumber && (
                        <>
                          {' · '}
                          <span className="font-mono-num">
                            شماره {toPersianDigits(latest.documentNumber)}
                          </span>
                        </>
                      )}
                    </p>
                  </td>

                  {/* Col 2: Current Debt + Compact Payment Summary */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <p className="font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0] tabular-nums">
                      {formatRials(chain.currentDebtRials)}
                    </p>
                    {(() => {
                      const paySum = getCasePaymentSummary(
                        latest,
                        chain.currentDebtRials,
                      );
                      if (paySum.totalCount === 0) return null;
                      if (paySum.isFullyPaid) {
                        return (
                          <p className="mt-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                            تسویه‌شده کامل
                          </p>
                        );
                      }
                      return (
                        <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
                          {paySum.totalPaidRials > 0
                            ? `مانده: ${formatRials(paySum.remainingDebtRials)}`
                            : ''}
                          {paySum.totalPaidRials > 0 && paySum.pendingCount > 0
                            ? ' · '
                            : ''}
                          {paySum.pendingCount > 0
                            ? `${toPersianDigits(paySum.pendingCount)} قسط در انتظار`
                            : ''}
                        </p>
                      );
                    })()}
                  </td>

                  {/* Col 3: Status */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                    >
                      {statusInfo.label}
                    </span>
                    {(() => {
                      if (isEvents && derived) {
                        const lastWithHearing = [...derived.activeEvents]
                          .reverse()
                          .find((e) => e.type === 'board_invite' && e.hearingDate);
                        if (
                          derived.stageId.endsWith('_invited') &&
                          lastWithHearing?.hearingDate
                        ) {
                          return (
                            <p className="text-[10px] text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] font-mono-num mt-1 truncate max-w-[230px]">
                              رسیدگی: {toPersianDigits(lastWithHearing.hearingDate)}
                              {lastWithHearing.hearingTime
                                ? ` · ${toPersianDigits(lastWithHearing.hearingTime)}`
                                : ''}
                              {lastWithHearing.hearingLocation
                                ? ` · ${lastWithHearing.hearingLocation}`
                                : ''}
                            </p>
                          );
                        }
                        const lastExpert = [...derived.activeEvents]
                          .reverse()
                          .find(
                            (e) =>
                              (e.type === 'board_expert_order' ||
                                e.type === 'art238_expert_order' ||
                                e.type === 'divan_official_expert') &&
                              (e.expertName || e.documentNumber),
                          );
                        if (lastExpert) {
                          return (
                            <p className="text-[10px] text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] mt-1 font-mono-num truncate max-w-[230px]">
                              کارشناس:{' '}
                              {lastExpert.expertName ||
                                toPersianDigits(lastExpert.documentNumber || '')}
                            </p>
                          );
                        }
                        const lastVerdict = [...derived.activeEvents]
                          .reverse()
                          .find(
                            (e) =>
                              (e.type === 'board_verdict' ||
                                e.type === 'supreme_verdict' ||
                                e.type === 'divan_verdict' ||
                                e.type === 'divan_final_verdict' ||
                                e.type === 'art251_verdict') &&
                              e.documentNumber,
                          );
                        if (lastVerdict?.documentNumber) {
                          return (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 font-mono-num mt-1">
                              رای: {toPersianDigits(lastVerdict.documentNumber)}
                              {lastVerdict.eventDate
                                ? ` (${toPersianDigits(lastVerdict.eventDate)})`
                                : ''}
                            </p>
                          );
                        }
                        const lastObj = [...derived.activeEvents]
                          .reverse()
                          .find((e) => e.type === 'objection_238');
                        if (lastObj) {
                          return (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 font-mono-num mt-1">
                              اعتراض ۲۳۸: {toPersianDigits(lastObj.eventDate)}
                            </p>
                          );
                        }
                        return null;
                      }

                      const stage = getEffectiveWorkflowStage(latest);
                      if (
                        (stage.endsWith('_invited') ||
                          stage.endsWith('_expert_reinvited')) &&
                        latest.boardHearingDate
                      ) {
                        return (
                          <p className="text-[10px] text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] font-mono-num mt-1 truncate max-w-[230px]">
                            رسیدگی: {toPersianDigits(latest.boardHearingDate)}
                            {latest.boardHearingTime
                              ? ` · ${toPersianDigits(latest.boardHearingTime)}`
                              : ''}
                            {latest.boardHearingLocation
                              ? ` · ${latest.boardHearingLocation}`
                              : ''}
                          </p>
                        );
                      }
                      if (
                        (stage.endsWith('_expert_order') ||
                          stage === 'divan_direct_expert_order') &&
                        latest.expertName
                      ) {
                        return (
                          <p className="text-[10px] text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] mt-1">
                            کارشناس: {latest.expertName}
                          </p>
                        );
                      }
                      if (latest.boardVerdictNumber) {
                        return (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 font-mono-num mt-1">
                            رای: {toPersianDigits(latest.boardVerdictNumber)}
                            {latest.boardVerdictDate
                              ? ` (${toPersianDigits(latest.boardVerdictDate)})`
                              : ''}
                          </p>
                        );
                      }
                      if (
                        latest.article238ObjectionDate ||
                        latest.boardObjectionDate
                      ) {
                        return (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 font-mono-num mt-1">
                            {latest.boardObjectionDate
                              ? `ثبت هیأت: ${toPersianDigits(latest.boardObjectionDate)}`
                              : `اعتراض ۲۳۸: ${toPersianDigits(latest.article238ObjectionDate!)}`}
                          </p>
                        );
                      }
                      return null;
                    })()}
                  </td>

                  {/* Col 4: Clean Legal Deadline */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {effectiveDueDate ? (
                      <>
                        <p className="font-mono-num text-slate-800 dark:text-slate-100 aizome:text-[#DCDFE0] font-bold">
                          {toPersianDigits(effectiveDueDate)}
                        </p>
                        <p className={`text-[11px] font-semibold mt-0.5 ${dueInfo.className}`}>
                          {dueInfo.label}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 font-medium">
                          {derived?.nextDeadline.label || 'بدون مهلت فعال'}
                        </p>
                        {isEvents && derived?.informationalDeadline?.date && (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60 font-mono-num mt-0.5">
                            اطلاع‌رسانی: {toPersianDigits(derived.informationalDeadline.date)}
                          </p>
                        )}
                      </>
                    )}
                  </td>

                  {/* Col 5: Prominent Stage-Specific Next Action + Utility Tools */}
                  <td
                    className="no-print py-3.5 px-4 text-left whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      {nextActionLabel && canOpenWorkflow(latest) && (
                        <button
                          type="button"
                          onClick={() => setWorkflowCaseId(latest.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1E3B2F] hover:bg-[#162C23] dark:bg-[#2F6BFF] dark:hover:bg-[#1F56E0] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] text-[#FAF4E6] dark:text-white aizome:text-[#12192E] px-3 py-1.5 text-[11px] font-bold shadow-sm transition-colors"
                        >
                          <span>{nextActionLabel}</span>
                          <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      )}
                      <SpecialistReferralButton
                        compact
                        count={latest.specialistReferrals?.length ?? 0}
                        onClick={() => setReferralCaseId(latest.id)}
                      />
                      <button
                        type="button"
                        onClick={() => setPaymentsCaseId(latest.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
                        title="مدیریت پرداخت‌های جزئی و اقساط"
                      >
                        <Wallet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 aizome:text-[#FF7A40]" />
                        <span>پرداخت‌ها</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimelineChainId(chain.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
                      >
                        <History className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40]" />
                        <span>خط زمانی</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEditCase(latest, true)}
                        className="p-1.5 rounded-lg text-slate-500 aizome:text-[#DCDFE0]/65 hover:text-slate-900 dark:hover:text-white aizome:hover:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
                        aria-label="ویرایش آخرین برگه"
                        title="ویرایش مشخصات پایه"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmChain(chain)}
                        className="p-1.5 rounded-lg text-slate-500 aizome:text-[#DCDFE0]/65 hover:text-rose-600 dark:hover:text-rose-400 aizome:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 aizome:hover:bg-rose-950/40"
                        aria-label="حذف پرونده"
                        title="حذف کامل پرونده و سوابق"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const sectionHeaderInfo: Record<
    DashboardTab,
    {title: string; subtitle: string}
  > = {
    dashboard: {
      title: 'داشبورد مدیریتی و نمای کلی',
      subtitle:
        'خلاصه وضعیت مالیاتی، مبالغ در حال اعتراض، کارتابل اقدام فوری و نمای تفکیکی انواع مالیات',
    },
    cases: {
      title: 'لیست پرونده‌ها و داده‌های مالیاتی',
      subtitle:
        'جدول کامل اوراق و پرونده‌های ثبت‌شده با فیلتر سال مالی، نوع مالیات، وضعیت و جستجوی سریع',
    },
    calendar: {
      title: 'تقویم سررسید و هشدارهای پیامکی',
      subtitle:
        'پایش مهلت‌های قانونی اعتراض و پرداخت در تقویم جلالی و مدیریت یادآورهای پیامکی',
    },
    reports: {
      title: 'نمودارها و گزارش‌های رسمی',
      subtitle:
        'تحلیل روند مالیاتی، گزارش‌ساز تفصیلی، خروجی اکسل و نسخه چاپی رسمی',
    },
  };

  const sidebarItems: {
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    meta?: string;
    metaUrgent?: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: 'داشبورد',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      meta:
        kpis.urgentCount > 0
          ? `${toPersianDigits(kpis.urgentCount)} فوری`
          : undefined,
      metaUrgent: kpis.urgentCount > 0,
    },
    {
      id: 'cases',
      label: 'لیست پرونده‌ها و داده‌ها',
      icon: <List className="w-4 h-4 shrink-0" />,
      meta: toPersianDigits(chains.length),
    },
    {
      id: 'calendar',
      label: 'تقویم سررسید و هشدارها',
      icon: <CalendarDays className="w-4 h-4 shrink-0" />,
      meta:
        upcomingCalendarAlerts.length > 0
          ? toPersianDigits(upcomingCalendarAlerts.length)
          : undefined,
      metaUrgent: upcomingCalendarAlerts.length > 0,
    },
    {
      id: 'reports',
      label: 'گزارش‌ها و نمودارها',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    },
  ];

  const renderYearFilterControls = () => {
    const recentThreeYears = populatedYears.slice(0, 3);
    const remainingYears = populatedYears.slice(3);
    const comboboxSelectedYear =
      filterYear !== null && remainingYears.includes(filterYear)
        ? filterYear
        : null;

    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 ml-1">
          سال مالی:
        </span>
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#151E3A] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/25">
          <button
            type="button"
            onClick={() => setFilterYear(null)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              filterYear === null
                ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0]'
            }`}
          >
            همه سال‌ها
          </button>
          {recentThreeYears.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setFilterYear(yr)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono-num transition-colors whitespace-nowrap ${
                filterYear === yr
                  ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                  : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0]'
              }`}
            >
              {toPersianDigits(yr)}
            </button>
          ))}
        </div>
        {remainingYears.length > 0 && (
          <div className="w-44">
            <FiscalYearCombobox
              compact
              value={comboboxSelectedYear}
              years={remainingYears}
              yearCounts={populatedYearCounts}
              onChange={(yr) => setFilterYear(yr)}
              includeAllOption
              allLabel={`سایر سال‌ها (${toPersianDigits(remainingYears.length)})`}
              onSelectAll={() => setFilterYear(null)}
              placeholder="سایر سال‌ها..."
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="pb-20 md:pb-8">
      {/* Print-Only Header */}
      <div className="hidden print-only pb-4 mb-4 border-b-2 border-slate-900">
        <h1 className="text-xl font-bold">
          گزارش رسمی تعهدات و اوراق مالیاتی — {business.name}
        </h1>
        <p className="text-xs mt-1">
          نوع شخصیت: {business.entityType} ·{' '}
          {business.entityType === 'حقوقی' ? 'شناسه ملی' : 'کد ملی'}:{' '}
          {toPersianDigits(business.nationalId)}
        </p>
      </div>

      {/* Main RTL Workspace: Right-Aligned Vertical Sidebar + Content Viewport */}
      <div dir="rtl" className="flex flex-col md:flex-row gap-5 lg:gap-6 items-start">
        {/* Right-Aligned Vertical Sidebar (auto-collapses to icons on desktop when mouse leaves) */}
        <aside
          aria-label="منوی عمودی کارپوشه"
          onMouseEnter={() => setSidebarHovered(true)}
          onMouseLeave={() => setSidebarHovered(false)}
          className={`no-print w-full shrink-0 md:sticky md:top-20 rounded-2xl bg-[#1E3B2F] border border-[#2C5242] text-[#F4EAD5] dark:bg-[#0E1630] dark:border-[#2F6BFF]/45 dark:text-[#F6F4EE] aizome:bg-[#16203B] aizome:border-[#DCDFE0]/25 aizome:text-[#DCDFE0] transition-all duration-200 shadow-sm ${
            isSidebarExpanded
              ? 'md:w-[248px] lg:w-[264px] p-4 space-y-4'
              : 'p-4 space-y-4 md:w-[68px] md:p-2.5 md:space-y-3'
          }`}
        >
          {/* Active Business Identity & Quick Switcher */}
          <div className="space-y-3">
            <div
              className={`flex items-start gap-3 min-w-0 ${
                isSidebarExpanded ? '' : 'md:justify-center'
              }`}
              title={business.name}
            >
              <div className="w-10 h-10 rounded-xl bg-[#2C5242] border border-[#F4EAD5]/20 dark:bg-[#2F6BFF]/25 dark:border-[#2F6BFF]/45 aizome:bg-[#222F55] aizome:border-[#DCDFE0]/25 flex items-center justify-center shrink-0">
                {business.entityType === 'حقوقی' ? (
                  <Building2 className="w-5 h-5 text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#DCDFE0]" />
                ) : (
                  <UserCheck className="w-5 h-5 text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#DCDFE0]" />
                )}
              </div>
              <div
                className={`min-w-0 flex-1 ${
                  isSidebarExpanded ? '' : 'md:hidden'
                }`}
              >
                <p className="text-[11px] font-semibold text-[#F4EAD5]/80 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/75">
                  شخص {business.entityType} · {business.city || 'تهران'}
                </p>
                <h2 className="text-sm font-extrabold text-[#FAF4E6] dark:text-white aizome:text-[#DCDFE0] truncate mt-0.5">
                  {business.name}
                </h2>
                <p className="text-[11px] text-[#F4EAD5]/70 dark:text-[#F6F4EE]/70 aizome:text-[#DCDFE0]/65 font-mono-num mt-0.5">
                  {business.entityType === 'حقوقی' ? 'شناسه ملی' : 'کد ملی'}:{' '}
                  {toPersianDigits(business.nationalId)}
                </p>
              </div>
            </div>

            {allBusinesses.length > 1 && (
              <select
                aria-label="تغییر سریع کسب‌وکار"
                value={business.id}
                onFocus={() => setSidebarSelectActive(true)}
                onBlur={() => setSidebarSelectActive(false)}
                onChange={(e) => {
                  setSidebarSelectActive(false);
                  setFilterTaxType('all');
                  setFilterYear(null);
                  onSwitchBusiness(e.target.value);
                }}
                className={`w-full rounded-xl border border-[#355E4C] bg-[#162C23] dark:border-[#2F6BFF]/40 dark:bg-[#111B3D] aizome:border-[#DCDFE0]/25 aizome:bg-[#151E3A] px-3 py-2 text-xs font-semibold text-[#F4EAD5] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-[#F4EAD5]/40 dark:focus:ring-[#2F6BFF] aizome:focus:ring-[#FF5B14] min-h-[38px] ${
                  isSidebarExpanded ? '' : 'md:hidden'
                }`}
              >
                {allBusinesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.entityType})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onOpenBusinessList}
              title="بازگشت به لیست کسب‌وکارها"
              aria-label="بازگشت به لیست کسب‌وکارها"
              className={`w-full rounded-xl border border-[#355E4C] bg-[#162C23]/80 text-xs font-semibold text-[#F4EAD5] hover:bg-[#2C5242] dark:border-[#2F6BFF]/40 dark:bg-[#111B3D] dark:text-[#F6F4EE] dark:hover:bg-[#1A2959] aizome:border-[#DCDFE0]/25 aizome:bg-[#1C2747] aizome:text-[#DCDFE0] aizome:hover:bg-[#273661] transition-colors min-h-[38px] flex items-center justify-center gap-2 whitespace-nowrap ${
                isSidebarExpanded ? 'px-3 py-2' : 'px-3 py-2 md:px-0'
              }`}
            >
              <ArrowRight
                className={`w-4 h-4 shrink-0 ${
                  isSidebarExpanded ? 'md:hidden' : ''
                }`}
              />
              <span className={isSidebarExpanded ? '' : 'md:hidden'}>
                بازگشت به لیست کسب‌وکارها
              </span>
            </button>
          </div>

          <div className="border-t border-[#2C5242] dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15" />

          {/* Vertical Right-Aligned Navigation Items */}
          <nav
            aria-label="منوی عمودی بخش‌های سامانه"
            className="flex flex-col gap-1"
          >
            {sidebarItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`relative w-full flex items-center rounded-xl text-xs transition-colors min-h-[42px] text-right ${
                    isSidebarExpanded
                      ? 'justify-between gap-2 px-3 py-2.5'
                      : 'justify-between gap-2 px-3 py-2.5 md:justify-center md:px-0'
                  } ${
                    isActive
                      ? 'bg-[#FF3EA5] text-[#090A10] border border-[#FF3EA5] dark:bg-[#FF7A1A] dark:text-[#090A10] dark:border-[#FF7A1A] aizome:bg-[#FF5B14] aizome:text-[#12192E] aizome:border-[#FF5B14] font-bold shadow-sm'
                      : 'text-[#F4EAD5]/85 dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/80 border border-transparent hover:bg-white/10 aizome:hover:bg-[#222F55] hover:text-white aizome:hover:text-[#DCDFE0] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={
                        isActive
                          ? 'text-[#090A10] aizome:text-[#12192E]'
                          : 'text-[#F4EAD5]/65 dark:text-[#90AEFF]/80 aizome:text-[#DCDFE0]/70'
                      }
                    >
                      {item.icon}
                    </span>
                    <span
                      className={`truncate whitespace-nowrap ${
                        isSidebarExpanded ? '' : 'md:hidden'
                      }`}
                    >
                      {item.label}
                    </span>
                  </span>
                  {item.meta && (
                    <span
                      className={`text-[11px] tabular-nums shrink-0 ${
                        isSidebarExpanded ? '' : 'md:hidden'
                      } ${
                        isActive
                          ? 'px-1.5 py-0.5 rounded-md bg-[#090A10]/15 aizome:bg-[#12192E]/15 text-[#090A10] aizome:text-[#12192E] font-bold'
                          : item.metaUrgent
                            ? 'px-1.5 py-0.5 rounded-md bg-[#FAF4E6] text-[#1E3B2F] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#DCDFE0] aizome:text-[#1C2747] font-bold'
                            : 'text-[#F4EAD5]/65 dark:text-[#F6F4EE]/65 aizome:text-[#DCDFE0]/65'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                  {!isSidebarExpanded && item.metaUrgent && (
                    <span
                      aria-hidden="true"
                      className="hidden md:block absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FAF4E6] dark:bg-[#2F6BFF] aizome:bg-[#FF5B14]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[#2C5242] dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/15 pt-3">
            <button
              type="button"
              onClick={() => handleOpenNewCase()}
              title="ثبت پرونده مالیاتی جدید"
              aria-label="ثبت پرونده مالیاتی جدید"
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] text-xs font-bold transition-colors min-h-[42px] whitespace-nowrap shadow-sm ${
                isSidebarExpanded ? 'px-4 py-2.5' : 'px-4 py-2.5 md:px-0'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className={isSidebarExpanded ? '' : 'md:hidden'}>
                ثبت پرونده مالیاتی جدید
              </span>
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* Active Section Header Strip */}
          <div className="no-print rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
                {sectionHeaderInfo[activeTab].title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5 truncate">
                {sectionHeaderInfo[activeTab].subtitle}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeTab === 'dashboard' && chains.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeTab('cases')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] transition-colors whitespace-nowrap min-h-[38px]"
                >
                  <List className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40]" />
                  <span>مشاهده لیست کامل داده‌ها</span>
                </button>
              )}
              {activeTab === 'cases' && chains.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportCasesToExcelCsv(business, filteredCases)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] transition-colors whitespace-nowrap min-h-[38px]"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40]" />
                  <span>خروجی اکسل</span>
                </button>
              )}
            </div>
          </div>

          {/* VIEW 1: Executive Dashboard Overview (Separated from Data Table) */}
          {activeTab === 'dashboard' && (
            <div className="space-y-5">
              {/* Quick option: record penalties & other assessment items with live total debt */}
              <button
                type="button"
                onClick={() => setQuickItemsModalOpen(true)}
                aria-label={QUICK_ITEMS_OPTION_LABEL}
                className="w-full text-right rounded-2xl border border-[#1E3B2F]/25 bg-[#EDE0C6] dark:border-[#2F6BFF]/55 dark:bg-[#111B3D] aizome:border-[#DCDFE0]/30 aizome:bg-[#273661] px-4 py-3.5 hover:bg-[#E5D4B4] dark:hover:bg-[#16244F] aizome:hover:bg-[#2C3C69] transition-colors flex items-start gap-3"
              >
                <span className="w-9 h-9 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF]/25 aizome:bg-[#222F55] border border-[#1E3B2F] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 flex items-center justify-center shrink-0">
                  <Calculator className="w-4 h-4 text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#FF7A40]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs sm:text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] leading-6">
                    {QUICK_ITEMS_OPTION_LABEL}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 aizome:text-[#FF7A40]">
                    ثبت جرائم، معافیت‌ها، جوائز و بخشودگی‌ها
                  </span>
                </span>
              </button>

              {/* Executive Summary Strip (4 clean metrics, deduplicated across chains) */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                    پرونده‌های جاری (نیازمند پیگیری)
                  </p>
                  <p className="mt-1.5 text-2xl font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] tabular-nums">
                    {toPersianDigits(kpis.activeCount)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 tabular-nums">
                    از مجموع {toPersianDigits(kpis.totalChainsCount)} پرونده ·{' '}
                    <span
                      className={
                        kpis.urgentCount > 0
                          ? 'inline-block px-1.5 py-0.5 rounded-md bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#DCDFE0] aizome:text-[#1C2747] font-bold'
                          : ''
                      }
                    >
                      {toPersianDigits(kpis.urgentCount)} مورد فوری
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                    کل بدهی مالیاتی جاری و قطعی
                  </p>
                  <p className="mt-1.5 text-base sm:text-lg font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] tabular-nums truncate">
                    {formatRials(kpis.totalLiabilityDebt)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                    بر اساس آخرین مرحله هر پرونده
                  </p>
                </div>

                <div className="rounded-2xl border border-[#1E3B2F]/25 bg-[#EDE0C6] dark:border-[#2F6BFF]/55 dark:bg-[#111B3D] aizome:border-[#DCDFE0]/30 aizome:bg-[#273661] p-4">
                  <p className="text-xs text-[#1E3B2F] dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0]/85 font-medium">
                    مبالغ در حال اعتراض (۲۳۸ / هیأت)
                  </p>
                  <p className="mt-1.5 text-base sm:text-lg font-extrabold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] tabular-nums truncate">
                    {formatRials(kpis.disputeDebt)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#1E3B2F]/75 dark:text-slate-300 aizome:text-[#DCDFE0]/75 tabular-nums">
                    {toPersianDigits(kpis.disputeCount)} پرونده در جریان رسیدگی
                  </p>
                </div>

                <div
                  className={`rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border p-4 ${
                    kpis.nearest
                      ? 'border-[#1E3B2F]/45 dark:border-[#2F6BFF]/70 aizome:border-[#FF5B14]/65'
                      : 'border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20'
                  }`}
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                    نزدیک‌ترین سررسید اقدام
                  </p>
                  {kpis.nearest ? (
                    <>
                      <p className="mt-1.5 text-base sm:text-lg font-extrabold text-rose-700 dark:text-rose-400 aizome:text-rose-300 tabular-nums truncate">
                        {kpis.nearest.daysLeft < 0
                          ? `${toPersianDigits(Math.abs(kpis.nearest.daysLeft))} روز تاخیر`
                          : kpis.nearest.daysLeft === 0
                            ? 'امروز آخرین مهلت'
                            : `${toPersianDigits(kpis.nearest.daysLeft)} روز مانده`}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 truncate">
                        {formatDocumentTitle(kpis.nearest.taxCase)} ·{' '}
                        {kpis.nearest.taxCase.taxType}
                        {kpis.nearest.taxCase.season
                          ? ` (فصل ${kpis.nearest.taxCase.season})`
                          : ''}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-1.5 text-base font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#DCDFE0]">
                        بدون سررسید فوری
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                        همه مهلت‌ها در وضعیت عادی هستند
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Action-First Urgent Queue Strip (نیازمند اقدام فوری) */}
              {upcomingAlerts.length > 0 && (
                <section className="no-print rounded-2xl border border-[#1E3B2F]/25 bg-[#EDE0C6] dark:border-[#2F6BFF]/50 dark:bg-[#111B3D] aizome:border-[#DCDFE0]/25 aizome:bg-[#273661] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] shrink-0" />
                      <h2 className="text-xs sm:text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                        کارتابل اقدام فوری (
                        {toPersianDigits(upcomingAlerts.length)} پرونده)
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => onChangeTab('calendar')}
                      className="text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] hover:underline whitespace-nowrap"
                    >
                      مشاهده تقویم و همه هشدارها ←
                    </button>
                  </div>

                  <div className="divide-y divide-slate-200/80 dark:divide-[#2F6BFF]/25 aizome:divide-[#DCDFE0]/15 rounded-xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-[#1E3B2F]/15 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/20">
                    {upcomingAlerts
                      .slice(0, 4)
                      .map(({chain, taxCase, daysLeft}) => {
                        const isEvents = resolveCaseEngine(taxCase) === 'events';
                        const alertEval = isEvents
                          ? getCaseAlertEvaluation(taxCase, alertSettings.leadDays)
                          : null;
                        const displayDue = isEvents
                          ? (alertEval!.dueDate || taxCase.dueDate)
                          : taxCase.dueDate;
                        const stageLabel =
                          getNextCaseActionLabel(
                            taxCase,
                            chain.derivedState ?? null,
                          ) ?? 'تعیین وضعیت';
                        return (
                          <div
                            key={taxCase.id}
                            className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
                                {formatDocumentTitle(taxCase)} · {taxCase.taxType}
                                {taxCase.season ? ` (${taxCase.season})` : ''} ·
                                سال{' '}
                                <span className="font-mono-num">
                                  {toPersianDigits(taxCase.fiscalYear)}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5 tabular-nums">
                                سررسید: {toPersianDigits(displayDue)} ·{' '}
                                <span
                                  className={
                                    daysLeft <= 0
                                      ? 'text-rose-600 dark:text-rose-400 aizome:text-rose-300 font-bold'
                                      : 'text-[#6B4210] dark:text-[#FF9240] aizome:text-[#FF7A40] font-bold'
                                  }
                                >
                                  {daysLeft < 0
                                    ? `${toPersianDigits(Math.abs(daysLeft))} روز تاخیر`
                                    : daysLeft === 0
                                      ? 'امروز'
                                      : `${toPersianDigits(daysLeft)} روز مانده`}
                                </span>{' '}
                                · بدهی: {formatRials(chain.currentDebtRials)}
                              </p>
                              {isEvents && alertEval?.deadlineNote && (
                                <p className="text-[10px] text-amber-700 dark:text-amber-400 aizome:text-amber-300 mt-0.5">
                                  {alertEval.deadlineNote}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {canOpenWorkflow(taxCase) && (
                                <button
                                  type="button"
                                  onClick={() => setWorkflowCaseId(taxCase.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap"
                                >
                                  <ArrowLeftRight className="w-3 h-3" />
                                  <span>{stageLabel}</span>
                                </button>
                              )}
                            <SpecialistReferralButton
                              compact
                              count={taxCase.specialistReferrals?.length ?? 0}
                              onClick={() => setReferralCaseId(taxCase.id)}
                            />
                            <button
                              type="button"
                              onClick={() => setTimelineChainId(chain.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/25 bg-[#F4EAD5]/70 dark:bg-[#090A10] aizome:bg-[#16203B] px-2.5 py-1.5 text-[11px] font-semibold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] hover:bg-[#EDE0C6] dark:hover:bg-[#111B3D] aizome:hover:bg-[#2C3C69] whitespace-nowrap"
                            >
                              <History className="w-3 h-3" />
                              <span>خط زمانی</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSendDeadlineSms(taxCase, daysLeft)
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#1E3B2F]/30 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0] bg-[#1E3B2F] dark:bg-[#2F6BFF] aizome:bg-[#DCDFE0] text-[#F4EAD5] dark:text-white aizome:text-[#1C2747] px-2.5 py-1.5 text-[11px] font-bold hover:opacity-90 transition-opacity whitespace-nowrap"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>پیامک</span>
                            </button>
                          </div>
                        </div>
                        );
                      })}
                  </div>
                </section>
              )}

              {/* Tax Types Summary Grid OR Empty State */}
              {cases.length === 0 ? (
                <div className="rounded-3xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-dashed border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 py-14 px-6 text-center">
                  <FolderPlus className="w-12 h-12 mx-auto text-[#1E3B2F]/40 dark:text-[#2F6BFF]/60 aizome:text-[#DCDFE0]/50" />
                  <h2 className="mt-4 text-lg font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                    داشبورد مالیاتی این کسب‌وکار خالی است
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 max-w-md mx-auto leading-relaxed">
                    اولین پرونده یا برگ مالیاتی ({business.name}) را ثبت کنید تا
                    وضعیت بدهی، مهلت‌ها و کارپوشه‌های مالیاتی به‌صورت خودکار
                    نمایش داده شوند.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenNewCase()}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-5 py-3 text-sm font-bold min-h-[46px] shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>ثبت اولین پرونده مالیاتی</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="no-print rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                        خلاصه وضعیت به تفکیک نوع مالیات
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5">
                        برای مشاهده لیست ردیف‌های هر بخش، روی کارت مربوطه کلیک کنید
                      </p>
                    </div>
                    {renderYearFilterControls()}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {taxTypeSummaries.map((item) => {
                      const hasItems = item.totalCount > 0;
                      return (
                        <div
                          key={item.taxType}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            handleDrillDownTaxType(
                              item.taxType,
                              item.activeCount,
                              item.archivedCount,
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleDrillDownTaxType(
                                item.taxType,
                                item.activeCount,
                                item.archivedCount,
                              );
                            }
                          }}
                          className={`group rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                            hasItems
                              ? 'border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 hover:border-[#1E3B2F]/60 dark:hover:border-[#2F6BFF] aizome:hover:border-[#FF5B14]/70'
                              : 'border-slate-200/70 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 opacity-85 hover:opacity-100 hover:border-slate-300 dark:hover:border-[#2F6BFF]/50 aizome:hover:border-[#DCDFE0]/35'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                                    hasItems
                                      ? 'bg-[#1E3B2F] dark:bg-[#2F6BFF]/20 aizome:bg-[#16203B] border-[#1E3B2F] dark:border-[#2F6BFF]/50 aizome:border-[#DCDFE0]/25 text-[#F4EAD5] dark:text-[#90AEFF] aizome:text-[#DCDFE0]'
                                      : 'bg-[#EDE0C6]/70 dark:bg-[#090A10] aizome:bg-[#151E3A] border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/15 text-slate-400 aizome:text-[#DCDFE0]/45'
                                  }`}
                                >
                                  <FolderOpen className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <h3 className="text-sm sm:text-base font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
                                    {item.taxType}
                                  </h3>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 mt-0.5 tabular-nums">
                                    {hasItems ? (
                                      <>
                                        <span className="font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/90">
                                          {toPersianDigits(item.activeCount)}{' '}
                                          جاری
                                        </span>
                                        {' · '}
                                        <span>
                                          {toPersianDigits(item.archivedCount)}{' '}
                                          قطعی/بایگانی
                                        </span>
                                        {item.urgentCount > 0 && (
                                          <>
                                            {' · '}
                                            <span className="px-1.5 py-0.5 rounded bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#DCDFE0] aizome:text-[#1C2747] font-bold">
                                              {toPersianDigits(
                                                item.urgentCount,
                                              )}{' '}
                                              فوری
                                            </span>
                                          </>
                                        )}
                                      </>
                                    ) : (
                                      'بدون پرونده ثبت‌شده'
                                    )}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenNewCase(item.taxType);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-2.5 py-1 text-[11px] font-bold transition-colors shrink-0 shadow-sm"
                              >
                                <Plus className="w-3 h-3" />
                                <span>ثبت</span>
                              </button>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
                                {item.taxType === 'مالیات بر ارزش افزوده' &&
                                item.refundTotal > 0 &&
                                item.totalDebt === 0
                                  ? 'جمع مطالبات استرداد'
                                  : 'جمع بدهی فعلی'}
                              </p>
                              <p className="mt-0.5 font-extrabold text-slate-900 dark:text-white aizome:text-[#DCDFE0] tabular-nums truncate">
                                {item.totalDebt > 0
                                  ? formatRials(item.totalDebt)
                                  : item.refundTotal > 0
                                    ? formatRials(item.refundTotal)
                                    : '۰ ریال'}
                              </p>
                            </div>

                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] group-hover:translate-x-[-2px] transition-transform shrink-0">
                              <span>
                                {hasItems ? 'مشاهده داده‌ها' : 'شروع ثبت'}
                              </span>
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW 2: Pure Data List Workspace (Separated from Dashboard Cards) */}
          {activeTab === 'cases' && (
            <div className="space-y-4">
              {cases.length === 0 ? (
                <div className="rounded-3xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-dashed border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 py-16 px-6 text-center">
                  <FolderPlus className="w-12 h-12 mx-auto text-[#1E3B2F]/40 dark:text-[#2F6BFF]/60 aizome:text-[#DCDFE0]/50" />
                  <h2 className="mt-4 text-lg font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                    هنوز پرونده یا برگه مالیاتی ثبت نشده است
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 max-w-md mx-auto leading-relaxed">
                    برای مشاهده فهرست داده‌ها و پیگیری مراحل قانونی، اولین پرونده
                    مالیاتی خود را ثبت کنید.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenNewCase()}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-5 py-3 text-sm font-bold min-h-[46px] shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>ثبت اولین پرونده مالیاتی</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Dedicated Data Filter Toolbar */}
                  <div className="no-print rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {renderYearFilterControls()}

                      {/* Bucket Segmented Control: جاری vs بایگانی vs همه */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#151E3A] border border-slate-200 dark:border-[#2F6BFF]/35 aizome:border-[#DCDFE0]/25">
                          <button
                            type="button"
                            onClick={() => setCaseBucket('active')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                              caseBucket === 'active'
                                ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                                : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0]'
                            }`}
                          >
                            جاری ({toPersianDigits(bucketCounts.active)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setCaseBucket('archived')}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                              caseBucket === 'archived'
                                ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                                : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0]'
                            }`}
                          >
                            <Archive className="w-3 h-3" />
                            <span>
                              قطعی و بایگانی (
                              {toPersianDigits(bucketCounts.archived)})
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setCaseBucket('all')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                              caseBucket === 'all'
                                ? 'bg-[#FF3EA5] text-[#090A10] dark:bg-[#FF7A1A] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:text-[#12192E] shadow-sm'
                                : 'text-[#1E3B2F]/75 dark:text-[#F6F4EE]/75 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0]'
                            }`}
                          >
                            همه ({toPersianDigits(bucketCounts.all)})
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenNewCase()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap min-h-[38px] shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>ثبت جدید</span>
                        </button>
                      </div>
                    </div>

                    {/* Search + TaxType + DocType Filter Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 aizome:text-[#DCDFE0]/55 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="جستجو در شماره برگه، کارشناس یا توضیحات..."
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] pr-9 pl-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] min-h-[38px]"
                        />
                      </div>

                      <select
                        value={filterTaxType}
                        onChange={(e) =>
                          setFilterTaxType(e.target.value as TaxType | 'all')
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none aizome:focus:ring-2 aizome:focus:ring-[#FF5B14] min-h-[38px]"
                      >
                        <option value="all">همه انواع مالیات</option>
                        {TAX_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-2">
                        <select
                          value={filterDocType}
                          onChange={(e) =>
                            setFilterDocType(
                              e.target.value as TaxDocumentType | 'all',
                            )
                          }
                          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 py-1.5 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none aizome:focus:ring-2 aizome:focus:ring-[#FF5B14] min-h-[38px]"
                        >
                          <option value="all">همه انواع اوراق</option>
                          {TAX_DOCUMENT_TYPES.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>

                        {(searchQuery ||
                          filterYear !== null ||
                          filterDocType !== 'all' ||
                          filterTaxType !== 'all' ||
                          quickFilter !== 'all') && (
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 aizome:border-[#DCDFE0]/25 aizome:bg-[#16203B] text-xs text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69] min-h-[38px] whitespace-nowrap"
                          >
                            پاک‌کردن
                          </button>
                        )}
                      </div>
                    </div>

                    <QuickCaseFilters
                      activeFilter={quickFilter}
                      counts={quickFilterCounts}
                      onChange={(next) => {
                        setQuickFilter(next);
                        if (next !== 'all') {
                          setCaseBucket('all');
                        }
                      }}
                    />
                  </div>

                  {/* Chains Table or Empty State */}
                  {visibleChains.length === 0 ? (
                    <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 py-12 px-6 text-center space-y-3">
                      <p className="text-sm font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                        {caseBucket === 'active' && bucketCounts.archived > 0
                          ? 'پرونده جاری در این بخش وجود ندارد؛ موارد قطعی‌شده در بخش «قطعی و بایگانی» قرار دارند.'
                          : 'پرونده‌ای مطابق با این فیلترها یافت نشد.'}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {caseBucket === 'active' &&
                          bucketCounts.archived > 0 && (
                            <button
                              type="button"
                              onClick={() => setCaseBucket('archived')}
                              className="rounded-xl border border-[#1E3B2F]/30 dark:border-[#2F6BFF]/50 aizome:border-[#DCDFE0]/30 bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#273661] px-4 py-2 text-xs font-semibold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]"
                            >
                              مشاهده قطعی و بایگانی (
                              {toPersianDigits(bucketCounts.archived)})
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-xs font-semibold text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/75 hover:underline px-3 py-2"
                        >
                          بازنشانی فیلترها
                        </button>
                      </div>
                    </div>
                  ) : (
                    renderChainsTable(visibleChains)
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 3: Calendar & SMS Alerts */}
          {activeTab === 'calendar' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-7">
                <JalaliDeadlineCalendar
                  cases={cases}
                  leadDays={alertSettings.leadDays}
                  onSelectCase={handleOpenEditCase}
                />
              </div>

              <div className="xl:col-span-5 space-y-5">
            {/* Alert Settings Card */}
            <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                  تنظیمات هشدار پیامکی
                </h3>
                <BellRing className="w-5 h-5 text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  آستانه هشدار پیش از موعد سررسید
                </label>
                <select
                  value={alertSettings.leadDays}
                  onChange={(e) =>
                    onUpdateAlertSettings({
                      ...alertSettings,
                      leadDays: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none aizome:focus:ring-2 aizome:focus:ring-[#FF5B14]"
                >
                  <option value={14}>۱۴ روز قبل از سررسید</option>
                  <option value={7}>۷ روز قبل از سررسید</option>
                  <option value={3}>۳ روز قبل از سررسید</option>
                  <option value={0}>روز آخر (روز سررسید)</option>
                </select>
              </div>
            </div>

            {/* Approaching Deadlines List */}
            <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-5">
              <h3 className="text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                لیست امور نزدیک به موعد مقرر
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5">
                {alertSettings.leadDays === 0
                  ? 'پرونده‌های دارای سررسید امروز (روز آخر) یا معوق'
                  : `پرونده‌های ثبت‌شده در بازه ${toPersianDigits(alertSettings.leadDays)} روز آینده`}
              </p>

              {upcomingCalendarAlerts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                  در حال حاضر پرونده نزدیک به موعد یا معوقی برای این کسب‌وکار ثبت نشده است.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {upcomingCalendarAlerts.map(({taxCase, daysLeft, evalInfo}) => {
                    const isEvents = resolveCaseEngine(taxCase) === 'events';
                    const displayDue = isEvents
                      ? (evalInfo.dueDate || taxCase.dueDate)
                      : taxCase.dueDate;
                    const displayAmount = isEvents
                      ? evalInfo.debtRials
                      : taxCase.amountRials;
                    return (
                      <div
                        key={taxCase.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 aizome:bg-[#16203B] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                              {formatDocumentTitle(taxCase)} · {taxCase.taxType}
                              {taxCase.season ? ` (فصل ${taxCase.season})` : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 font-mono-num mt-0.5">
                              سال {toPersianDigits(taxCase.fiscalYear)} · سررسید{' '}
                              {toPersianDigits(displayDue)}
                            </p>
                            {isEvents && evalInfo.deadlineNote && (
                              <p className="text-[10px] text-amber-700 dark:text-amber-400 aizome:text-amber-300 mt-0.5">
                                {evalInfo.deadlineNote}
                              </p>
                            )}
                          </div>
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              daysLeft <= 0
                                ? 'text-rose-600 dark:text-rose-400 aizome:text-rose-300'
                                : 'text-amber-600 dark:text-amber-400 aizome:text-amber-300'
                            }`}
                          >
                            {daysLeft < 0
                              ? `${toPersianDigits(Math.abs(daysLeft))} روز تاخیر`
                              : daysLeft === 0
                                ? 'امروز'
                                : `${toPersianDigits(daysLeft)} روز مانده`}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15">
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0] tabular-nums">
                            {formatRials(displayAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSendDeadlineSms(taxCase, daysLeft)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-3 py-1.5 text-[11px] font-bold transition-colors shadow-sm"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>ارسال پیامک هشدار</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Analytics & Official Reports */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          {/* Report Toolbar */}
          <div className="no-print rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                گزارش‌ساز و خروجی‌های رسمی
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 mt-0.5">
                فیلترهای زیر روی جدول گزارش، فایل اکسل و نسخه چاپی اعمال می‌شوند ({toPersianDigits(filteredCases.length)} رکورد).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={filteredCases.length === 0}
                onClick={() => exportCasesToExcelCsv(business, filteredCases)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] disabled:opacity-50 px-4 py-2.5 text-xs font-bold transition-colors min-h-[42px] shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>خروجی اکسل (CSV)</span>
              </button>
              <button
                type="button"
                disabled={filteredCases.length === 0}
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25 bg-[#F4EAD5]/80 dark:bg-[#090A10] aizome:bg-[#16203B] hover:bg-[#EDE0C6] dark:hover:bg-[#111B3D] aizome:hover:bg-[#2C3C69] disabled:opacity-50 text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] px-4 py-2.5 text-xs font-semibold transition-colors min-h-[42px]"
              >
                <Printer className="w-4 h-4" />
                <span>چاپ گزارش رسمی</span>
              </button>
            </div>
          </div>

          {/* Filters inside Reports */}
          <div className="no-print rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/75 mb-1">
                سال مالی گزارش
              </label>
              <FiscalYearCombobox
                value={filterYear}
                onChange={(yr) => setFilterYear(yr)}
                includeAllOption
                allLabel="همه سال‌های مالی"
                onSelectAll={() => setFilterYear(null)}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/75 mb-1">
                نوع مالیات
              </label>
              <select
                value={filterTaxType}
                onChange={(e) =>
                  setFilterTaxType(e.target.value as TaxType | 'all')
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 py-2 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none aizome:focus:ring-2 aizome:focus:ring-[#FF5B14] min-h-[44px]"
              >
                <option value="all">همه انواع مالیات</option>
                {TAX_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/75 mb-1">
                نوع اوراق
              </label>
              <select
                value={filterDocType}
                onChange={(e) =>
                  setFilterDocType(e.target.value as TaxDocumentType | 'all')
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3 py-2 text-xs text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none aizome:focus:ring-2 aizome:focus:ring-[#FF5B14] min-h-[44px]"
              >
                <option value="all">همه اوراق</option>
                {TAX_DOCUMENT_TYPES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <TaxAnalyticsCharts cases={filteredCases} />

          {/* Printable Summary Table */}
          {filteredCases.length > 0 && (
            <div className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 overflow-hidden print-break-inside-avoid">
              <div className="px-5 py-4 border-b border-slate-200/80 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#1E3B2F] dark:text-[#2F6BFF] aizome:text-[#FF7A40]" />
                  <h3 className="text-sm font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
                    جدول تفصیلی گزارش مالیاتی
                  </h3>
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/80 tabular-nums">
                  جمع کل:{' '}
                  {formatRials(
                    filteredCases.reduce(
                      (acc, cur) =>
                        acc +
                        (resolveCaseEngine(cur) === 'events'
                          ? deriveTaxCaseState(cur).effectiveDebtRials
                          : cur.amountRials || 0),
                      0,
                    ),
                  )}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 bg-slate-50 dark:bg-slate-950/60 aizome:bg-[#151E3A] text-[11px] font-semibold text-slate-500 aizome:text-[#DCDFE0]/70">
                      <th className="py-3 px-4">سال مالی</th>
                      <th className="py-3 px-4">نوع مالیات و فصل</th>
                      <th className="py-3 px-4">نوع اوراق</th>
                      <th className="py-3 px-4">تاریخ صدور</th>
                      <th className="py-3 px-4">تاریخ ابلاغ</th>
                      <th className="py-3 px-4">آخرین مهلت اعتراض / اقدام</th>
                      <th className="py-3 px-4">بدهی مالیاتی</th>
                      <th className="py-3 px-4">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 aizome:divide-[#DCDFE0]/15 aizome:text-[#DCDFE0]">
                    {filteredCases.map((item) => {
                      const isEvents = resolveCaseEngine(item) === 'events';
                      const derived = isEvents
                        ? deriveTaxCaseState(item)
                        : null;
                      const statusInfo = getWorkflowBadgeInfo(item);
                      const primaryDebt = isEvents
                        ? derived!.effectiveDebtRials
                        : (item.taxDebtRials ?? item.amountRials);
                      const displayDue = isEvents
                        ? derived!.nextDueDate
                        : item.dueDate;
                      const evObj238 = isEvents
                        ? [...derived!.activeEvents]
                            .reverse()
                            .find((e) => e.type === 'objection_238')
                        : undefined;
                      const evBoardInvite = isEvents
                        ? [...derived!.activeEvents]
                            .reverse()
                            .find((e) => e.type === 'board_invite')
                        : undefined;
                      const evExpert = isEvents
                        ? [...derived!.activeEvents]
                            .reverse()
                            .find(
                              (e) =>
                                e.type === 'board_expert_order' ||
                                e.type === 'art238_expert_order' ||
                                e.type === 'divan_official_expert',
                            )
                        : undefined;
                      const evVerdict = isEvents
                        ? [...derived!.activeEvents]
                            .reverse()
                            .find(
                              (e) =>
                                (e.type === 'board_verdict' ||
                                  e.type === 'supreme_verdict' ||
                                  e.type === 'divan_verdict' ||
                                  e.type === 'divan_final_verdict' ||
                                  e.type === 'art251_verdict') &&
                                e.documentNumber,
                            )
                        : undefined;
                      return (
                        <tr key={item.id}>
                          <td className="py-3 px-4 font-mono-num font-bold">
                            {toPersianDigits(item.fiscalYear)}
                          </td>
                          <td className="py-3 px-4">
                            {item.taxType}
                            {item.season ? ` (فصل ${item.season})` : ''}
                          </td>
                          <td className="py-3 px-4 font-medium">
                            {formatDocumentTitle(item)}
                          </td>
                          <td className="py-3 px-4 font-mono-num">
                            {toPersianDigits(item.issueDate)}
                          </td>
                          <td className="py-3 px-4 font-mono-num">
                            {toPersianDigits(
                              item.notificationDate || item.issueDate,
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono-num">
                            {displayDue
                              ? toPersianDigits(displayDue)
                              : derived?.nextDeadline.label || '—'}
                            {isEvents && derived?.nextDeadline.note && (
                              <p className="text-[10px] text-amber-700 dark:text-amber-400 aizome:text-amber-300 font-sans mt-0.5">
                                {derived.nextDeadline.note}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 font-bold tabular-nums">
                            {formatRials(primaryDebt)}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-800 dark:text-slate-200 aizome:text-[#DCDFE0]">
                              {statusInfo.label}
                            </p>
                            {isEvents ? (
                              <>
                                {evObj238 && (
                                  <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65 font-mono-num mt-0.5">
                                    اعتراض ۲۳۸: {toPersianDigits(evObj238.eventDate)}
                                  </p>
                                )}
                                {evBoardInvite?.hearingDate && (
                                  <p className="text-[10px] text-amber-700 dark:text-amber-400 aizome:text-amber-300 font-mono-num mt-0.5">
                                    رسیدگی هیأت: {toPersianDigits(evBoardInvite.hearingDate)}
                                    {evBoardInvite.hearingTime
                                      ? ` (${toPersianDigits(evBoardInvite.hearingTime)})`
                                      : ''}
                                  </p>
                                )}
                                {evExpert?.expertName && (
                                  <p className="text-[10px] text-amber-700 dark:text-amber-400 aizome:text-amber-300 mt-0.5">
                                    کارشناس: {evExpert.expertName}
                                  </p>
                                )}
                                {evVerdict?.documentNumber && (
                                  <p className="text-[10px] text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] font-mono-num mt-0.5">
                                    رای: {toPersianDigits(evVerdict.documentNumber)}
                                  </p>
                                )}
                              </>
                            ) : (
                              <>
                                {item.article238ObjectionDate && (
                                  <p className="text-[10px] text-slate-500 aizome:text-[#DCDFE0]/65 font-mono-num mt-0.5">
                                    اعتراض ۲۳۸:{' '}
                                    {toPersianDigits(item.article238ObjectionDate)}
                                  </p>
                                )}
                                {item.boardObjectionDate && (
                                  <p className="text-[10px] text-rose-600 dark:text-rose-400 aizome:text-rose-300 font-mono-num mt-0.5">
                                    ثبت هیأت:{' '}
                                    {toPersianDigits(item.boardObjectionDate)}
                                  </p>
                                )}
                                {item.boardHearingDate && (
                                  <p className="text-[10px] text-amber-700 dark:text-amber-400 aizome:text-amber-300 font-mono-num mt-0.5">
                                    رسیدگی هیأت:{' '}
                                    {toPersianDigits(item.boardHearingDate)}
                                    {item.boardHearingTime
                                      ? ` (${toPersianDigits(item.boardHearingTime)})`
                                      : ''}
                                  </p>
                                )}
                                {item.expertName && (
                                  <p className="text-[10px] text-amber-700 dark:text-amber-400 aizome:text-amber-300 mt-0.5">
                                    کارشناس: {item.expertName}
                                  </p>
                                )}
                                {item.boardVerdictNumber && (
                                  <p className="text-[10px] text-teal-700 dark:text-teal-400 aizome:text-[#FF7A40] font-mono-num mt-0.5">
                                    رای هیأت:{' '}
                                    {toPersianDigits(item.boardVerdictNumber)}
                                  </p>
                                )}
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Close Two-Column Sidebar + Main Workspace */}
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="ناوبری داشبورد موبایل"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#1E3B2F]/95 dark:bg-[#0E1630]/95 aizome:bg-[#16203B]/95 backdrop-blur-md border-t border-[#2C5242] dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 grid grid-cols-4 h-14"
      >
        <button
          type="button"
          onClick={() => onChangeTab('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'dashboard'
              ? 'text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14] font-bold'
              : 'text-[#F4EAD5]/75 dark:text-[#F6F4EE]/70 aizome:text-[#DCDFE0]/75'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>داشبورد</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('cases')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'cases'
              ? 'text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14] font-bold'
              : 'text-[#F4EAD5]/75 dark:text-[#F6F4EE]/70 aizome:text-[#DCDFE0]/75'
          }`}
        >
          <List className="w-4 h-4" />
          <span>لیست داده‌ها</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('calendar')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'calendar'
              ? 'text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14] font-bold'
              : 'text-[#F4EAD5]/75 dark:text-[#F6F4EE]/70 aizome:text-[#DCDFE0]/75'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>تقویم</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('reports')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'reports'
              ? 'text-[#FF3EA5] dark:text-[#FF7A1A] aizome:text-[#FF5B14] font-bold'
              : 'text-[#F4EAD5]/75 dark:text-[#F6F4EE]/70 aizome:text-[#DCDFE0]/75'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>گزارش‌ها</span>
        </button>
      </nav>

      {/* Modals */}
      {quickItemsModalOpen && (
        <TaxCaseQuickItemsModal
          businessId={business.id}
          businessName={business.name}
          existingCases={cases}
          onClose={() => setQuickItemsModalOpen(false)}
          onSave={(taxCase) => {
            onAddCase(taxCase);
            setQuickItemsModalOpen(false);
          }}
          onCompleteLater={handleQuickItemsCompleteLater}
        />
      )}

      {formModalOpen && (
        <TaxCaseFormModal
          businessId={business.id}
          businessName={business.name}
          businessEntityType={business.entityType}
          existingCases={cases}
          initialCase={editingCase}
          draftTemplate={draftTemplate}
          initialEditMode={formInitialEditMode}
          deleteBlockedReason={
            editingCase
              ? getTaxCaseDeletionGuard(editingCase, cases).reason
              : undefined
          }
          onClose={() => {
            setFormModalOpen(false);
            setEditingCase(null);
            setDraftTemplate(null);
          }}
          onSave={(saved) => {
            if (editingCase) {
              const savedCase = Array.isArray(saved) ? saved[0] : saved;
              onUpdateCase(
                reconcileEditedFiguresForEventsCase(editingCase, savedCase),
              );
            } else {
              onAddCase(saved);
            }
            setFormModalOpen(false);
            setEditingCase(null);
            setDraftTemplate(null);
          }}
          onDelete={(caseId) => {
            onDeleteCase(caseId);
            setFormModalOpen(false);
            setEditingCase(null);
            setDraftTemplate(null);
          }}
          onPreviewAttachment={(att) => setPreviewAttachment(att)}
        />
      )}

      {activeTimelineChain && (
        <TaxCaseTimelineModal
          businessName={business.name}
          entityType={business.entityType}
          chain={activeTimelineChain}
          allCases={cases}
          leadDays={alertSettings.leadDays}
          onClose={() => setTimelineChainId(null)}
          onOpenWorkflow={(tc, target) => {
            if (typeof target === 'string') {
              setPreselectedEventType(target);
              setWorkflowStepCursor(undefined);
              setWorkflowInsertBeforeEventId(undefined);
            } else if (target && typeof target === 'object') {
              setPreselectedEventType(target.preselectedEventType);
              setWorkflowStepCursor(target.initialStepCursor);
              setWorkflowInsertBeforeEventId(target.insertBeforeEventId);
            } else {
              setPreselectedEventType(undefined);
              setWorkflowStepCursor(undefined);
              setWorkflowInsertBeforeEventId(undefined);
            }
            setWorkflowCaseId(tc.id);
          }}
          onEditCase={(tc) => handleOpenEditCase(tc, true)}
          onDeleteCase={onDeleteCase}
          onRequestDeleteChain={(ch) => setDeleteConfirmChain(ch)}
          onDeleteWorkflowEvent={handleDeleteWorkflowEvent}
          onVoidLastEvent={handleVoidLastCaseEvent}
          onDeleteCaseEventWithHierarchy={handleDeleteCaseEventWithHierarchy}
          onPreviewAttachment={(att) => setPreviewAttachment(att)}
          onOpenSpecialistReferral={(tc) => setReferralCaseId(tc.id)}
        />
      )}

      {workflowCase && (
        <CaseWorkflowModal
          businessName={business.name}
          taxCase={workflowCase}
          initialSelectedEventType={preselectedEventType}
          initialStepCursor={workflowStepCursor}
          insertBeforeEventId={workflowInsertBeforeEventId}
          onClose={() => {
            setWorkflowCaseId(null);
            setPreselectedEventType(undefined);
            setWorkflowStepCursor(undefined);
            setWorkflowInsertBeforeEventId(undefined);
          }}
          onSubmit={handleWorkflowSubmit}
          onAppendEvent={handleAppendCaseEvent}
          onInsertEventsBefore={handleInsertCaseEventsBefore}
          onUpdateEvent={handleUpdateCaseEvent}
          onVoidLastEvent={handleVoidLastCaseEvent}
          onDeleteCaseEventWithHierarchy={handleDeleteCaseEventWithHierarchy}
          onDeleteWorkflowEvent={handleDeleteWorkflowEvent}
          onRequestDeleteCase={(tc) => {
            const matchedChain = chains.find((ch) =>
              ch.nodes.some((n) => n.id === tc.id),
            );
            if (matchedChain) {
              setDeleteConfirmChain(matchedChain);
            }
          }}
          onPreviewAttachment={(att) => setPreviewAttachment(att)}
          onOpenSpecialistReferral={(tc) => setReferralCaseId(tc.id)}
        />
      )}

      {/* Partial & Installment Payments Manager */}
      {paymentsCase && (
        <CasePaymentsModal
          taxCase={paymentsCase}
          effectiveDebtRials={
            resolveCaseEngine(paymentsCase) === 'events'
              ? deriveTaxCaseState(paymentsCase).effectiveDebtRials
              : (paymentsCase.taxDebtRials ?? paymentsCase.amountRials)
          }
          entityType={business.entityType}
          onClose={() => setPaymentsCaseId(null)}
          onUpdateCase={(updated) => onUpdateCase(updated)}
          onPreviewAttachment={(att) => setPreviewAttachment(att)}
        />
      )}

      {/* Specialist Referral Request Modal */}
      {referralCase && (
        <SpecialistReferralModal
          taxCase={referralCase}
          stageLabel={
            resolveCaseEngine(referralCase) === 'events'
              ? deriveTaxCaseState(referralCase).statusLabel
              : getWorkflowBadgeInfo(referralCase).label
          }
          onClose={() => setReferralCaseId(null)}
          onSubmitReferral={(taxCaseId: string, referral: SpecialistReferralRecord) => {
            const target = cases.find((c) => c.id === taxCaseId);
            if (!target) return;
            onUpdateCase({
              ...target,
              specialistReferrals: [
                referral,
                ...(target.specialistReferrals ?? []),
              ],
            });
          }}
          onDeleteReferral={(taxCaseId: string, referralId: string) => {
            const target = cases.find((c) => c.id === taxCaseId);
            if (!target) return;
            onUpdateCase({
              ...target,
              specialistReferrals: (target.specialistReferrals ?? []).filter(
                (r) => r.id !== referralId,
              ),
            });
          }}
        />
      )}

      {/* Full Case / Chain Deletion Confirmation Dialog */}
      <DeleteCaseConfirmModal
        chain={deleteConfirmChain}
        allCasesCountForSameYearTaxType={
          deleteConfirmChain
            ? (() => {
                const deleteIdSet = new Set(
                  deleteConfirmChain.nodes.map((n) => n.id),
                );
                return cases.filter(
                  (c) =>
                    !deleteIdSet.has(c.id) &&
                    c.supplementaryOfCaseId &&
                    deleteIdSet.has(c.supplementaryOfCaseId),
                ).length;
              })()
            : 0
        }
        onCancel={() => setDeleteConfirmChain(null)}
        onConfirmDelete={(nodeIds) => {
          if (!deleteConfirmChain) return;
          const deleteIdSet = new Set(nodeIds);
          if (onDeleteCases) {
            onDeleteCases(nodeIds);
          } else {
            [...nodeIds].reverse().forEach((id) => onDeleteCase(id));
          }
          if (timelineChainId === deleteConfirmChain.id) {
            setTimelineChainId(null);
          }
          if (workflowCaseId && deleteIdSet.has(workflowCaseId)) {
            setWorkflowCaseId(null);
          }
          if (paymentsCaseId && deleteIdSet.has(paymentsCaseId)) {
            setPaymentsCaseId(null);
          }
          if (referralCaseId && deleteIdSet.has(referralCaseId)) {
            setReferralCaseId(null);
          }
          setDeleteConfirmChain(null);
        }}
      />

      <AttachmentPreviewModal
        meta={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </div>
  );
};
