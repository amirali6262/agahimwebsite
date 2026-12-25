import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  Banknote,
  BarChart3,
  BellRing,
  Building2,
  CalendarDays,
  FileText,
  IdCard,
  LayoutDashboard,
  List,
  Plus,
  ReceiptText,
  Scale,
  ShieldCheck,
  Store,
  UserCheck,
} from 'lucide-react';
import {
  AlertSettings,
  AttachmentMeta,
  Business,
  CaseEventType,
  isAssessmentDocument,
  SpecialistReferralRecord,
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
  GlobalStatutoryDeadline,
  UserStatutoryPreference,
} from '../../types/statutory';
import {
  buildTaxCaseChains,
  formatDocumentTitle,
  getCaseAlertEvaluation,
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
import {toEnglishDigits, toPersianDigits} from '../../utils/jalali';
import {
  deleteAttachmentBlob,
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
import {QuickCaseFilterCounts, QuickCaseFilterId} from './QuickCaseFilters';
import {SpecialistReferralModal} from './SpecialistReferralModal';
import {CaseHistoryModal} from './CaseHistoryModal';
import {FinancialStatusReportPage} from './FinancialStatusReportPage';
import {TaxCaseFormModal} from './TaxCaseFormModal';
import {TaxCaseTimelineModal} from './TaxCaseTimelineModal';
import {OverviewTab} from './dashboard/OverviewTab';
import {CasesTab} from './dashboard/CasesTab';
import {CalendarTab} from './dashboard/CalendarTab';
import {ReportsTab} from './dashboard/ReportsTab';
import {ChainsTable} from './dashboard/ChainsTable';
import {CaseBucket, DashboardTab, FinancialSeed} from './dashboard/types';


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
  statutoryDeadlines?: GlobalStatutoryDeadline[];
  statutoryPreference?: UserStatutoryPreference;
  onUpdateStatutoryPreference?: (
    patch: Partial<
      Pick<UserStatutoryPreference, 'allowStatutorySms' | 'allowStatutoryPush'>
    >,
  ) => void;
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
  statutoryDeadlines,
  statutoryPreference,
  onUpdateStatutoryPreference,
}) => {
  const [formModalOpen, setFormModalOpen] = useState(false);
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
  const [financialSeed, setFinancialSeed] = useState<FinancialSeed | null>(null);
  const lastNonFinancialTabRef = useRef<DashboardTab>(
    activeTab === 'financial-status' ? 'dashboard' : activeTab,
  );
  useEffect(() => {
    if (activeTab !== 'financial-status') {
      lastNonFinancialTabRef.current = activeTab;
    }
  }, [activeTab]);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [expandedBreakdowns, setExpandedBreakdowns] = useState<
    Record<string, boolean>
  >({});
  const [exportingListPdf, setExportingListPdf] = useState(false);
  const [exportingListExcel, setExportingListExcel] = useState(false);
  const [exportingReportPdf, setExportingReportPdf] = useState(false);

  useEffect(() => {
    if (!openRowMenuId) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || !target.closest('[data-row-menu-cell]')) {
        setOpenRowMenuId(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenRowMenuId(null);
    };
    document.addEventListener('click', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openRowMenuId]);

  const toggleBreakdown = (caseId: string) => {
    setExpandedBreakdowns((prev) => ({...prev, [caseId]: !prev[caseId]}));
  };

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
  const [historyCaseId, setHistoryCaseId] = useState<string | null>(null);
  const historyCase = useMemo(
    () => cases.find((c) => c.id === historyCaseId) ?? null,
    [cases, historyCaseId],
  );

  // Navigation & Filters
  const [filterYear, setFilterYear] = useState<number | null>(null);
  const [caseBucket, setCaseBucket] = useState<CaseBucket>('all');
  const [quickFilter, setQuickFilter] = useState<QuickCaseFilterId>('all');
  const [filterTaxType, setFilterTaxType] = useState<TaxType | 'all'>('all');
  const [filterDocType, setFilterDocType] = useState<TaxDocumentType | 'all'>(
    'all',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const skipNextCasesResetRef = useRef(false);

  useEffect(() => {
    setFilterYear(null);
    setFilterTaxType('all');
    setFilterDocType('all');
    setCaseBucket('all');
  }, [business.id]);

  useEffect(() => {
    if (activeTab !== 'cases') return;
    if (skipNextCasesResetRef.current) {
      skipNextCasesResetRef.current = false;
      return;
    }
    setFilterYear(null);
    setFilterTaxType('all');
    setFilterDocType('all');
    setCaseBucket('all');
  }, [activeTab]);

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
    setCaseBucket('all');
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
    skipNextCasesResetRef.current = true;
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
    // For event-engine cases the effective figures live in the last event snapshot,
    // not the stale root fields. Seed the form from the effective figures so edits
    // are visible and actually persist instead of being silently dropped.
    let seed = item;
    if (resolveCaseEngine(item) === 'events') {
      const derived = deriveTaxCaseState(item);
      const eff = derived.effectiveFigures;
      seed = {
        ...item,
        taxableIncomeRials: eff.taxableIncomeRials ?? item.taxableIncomeRials,
        article105IncentiveRials: eff.article105IncentiveRials ?? item.article105IncentiveRials,
        assessedTaxRials: eff.assessedTaxRials ?? item.assessedTaxRials,
        taxPenaltiesRials: eff.taxPenaltiesRials ?? item.taxPenaltiesRials,
        taxExemptionRials: eff.taxExemptionRials ?? item.taxExemptionRials,
        paidTaxRials: eff.paidTaxRials ?? item.paidTaxRials,
        goodComplianceRewardRials: eff.goodComplianceRewardRials ?? item.goodComplianceRewardRials,
        taxDebtRials: eff.taxDebtRials ?? item.taxDebtRials,
        amountRials: eff.taxDebtRials ?? item.amountRials,
      };
    }
    setEditingCase(seed);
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
        case 'awaiting_amended_assessment':
          return 'ثبت برگ تشخیص اصلاحی';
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
        case 'board_parallel_divan_confirmed':
          return 'اعتراض م ۶۳ / ختم';
        case 'final_sheet_issued':
          if (derivedState.art251TrackStatus === 'pending') {
            return 'ثبت رأی ۲۵۱ مکرر';
          }
          if (
            derivedState.art251TrackStatus === 'verdict_confirmed' &&
            derivedState.allowedActions.some(
              (a) => a.eventType === 'supreme_complaint',
            )
          ) {
            return 'اعتراض شورای عالی';
          }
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

  const getTaxTypeIcon = (type: TaxType) => {
    switch (type) {
      case 'مالیات بر عملکرد':
        return <Building2 className="w-5 h-5" aria-hidden="true" />;
      case 'مالیات بر ارزش افزوده':
        return <ReceiptText className="w-5 h-5" aria-hidden="true" />;
      case 'مالیات بر حقوق':
        return <IdCard className="w-5 h-5" aria-hidden="true" />;
      case 'مالیات تکلیفی':
        return <Banknote className="w-5 h-5" aria-hidden="true" />;
      case 'قانون پایانه‌های فروشگاهی':
        return <Store className="w-5 h-5" aria-hidden="true" />;
      case 'ماده ۱۶۹ مکرر':
      default:
        return <FileText className="w-5 h-5" aria-hidden="true" />;
    }
  };

  const renderChainsTable = (items: TaxCaseChain[]) => (
    <ChainsTable
      items={items}
      exportingListPdf={exportingListPdf}
      setExportingListPdf={setExportingListPdf}
      business={business}
      exportingListExcel={exportingListExcel}
      setExportingListExcel={setExportingListExcel}
      getNextCaseActionLabel={getNextCaseActionLabel}
      openRowMenuId={openRowMenuId}
      setOpenRowMenuId={setOpenRowMenuId}
      setPreselectedEventType={setPreselectedEventType}
      setWorkflowStepCursor={setWorkflowStepCursor}
      setWorkflowInsertBeforeEventId={setWorkflowInsertBeforeEventId}
      setWorkflowCaseId={setWorkflowCaseId}
      setTimelineChainId={setTimelineChainId}
      alertSettings={alertSettings}
      setReferralCaseId={setReferralCaseId}
      setPaymentsCaseId={setPaymentsCaseId}
      setFinancialSeed={setFinancialSeed}
      onChangeTab={onChangeTab}
      setHistoryCaseId={setHistoryCaseId}
      handleOpenEditCase={handleOpenEditCase}
      setDeleteConfirmChain={setDeleteConfirmChain}
    />
  );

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
      label: 'لیست پرونده ها',
      icon: <List className="w-4 h-4 shrink-0" />,
      meta: toPersianDigits(chains.length),
    },
    {
      id: 'financial-status',
      label: 'وضعیت مالی پرونده',
      icon: <Scale className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'calendar',
      label: 'تقویم مالیاتی',
      icon: <CalendarDays className="w-4 h-4 shrink-0" />,
      meta:
        upcomingCalendarAlerts.length > 0
          ? toPersianDigits(upcomingCalendarAlerts.length)
          : undefined,
      metaUrgent: upcomingCalendarAlerts.length > 0,
    },
    {
      id: 'reports',
      label: 'گزارشات',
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
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)]">
          <button
            type="button"
            onClick={() => setFilterYear(null)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              filterYear === null
                ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
            }`}
          >
            همه سال‌ها
          </button>
          {recentThreeYears.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setFilterYear(yr)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold font-mono-num transition-colors whitespace-nowrap ${
                filterYear === yr
                  ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                  : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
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

      {/* Full-Width Horizontal Sub-Navigation & Business Context Bar (Replaces Vertical Sidebar) */}
      <nav
        id="portal-subnav"
        aria-label="منوی افقی پرتال مشتریان"
        dir="rtl"
        className="no-print sticky top-14 z-30 w-full bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] border-b border-[var(--p-sidebar-border)]"
      >
        <div className="w-full px-3 sm:px-4 h-11 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            {/* Business Switcher Pill */}
            <div className="flex items-center gap-2 rounded-lg bg-[var(--p-sidebar-surface)] px-2.5 py-1 shrink-0">
              {business.entityType === 'حقوقی' ? (
                <Building2
                  className="w-4 h-4 text-[var(--p-sidebar-text)] shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <UserCheck
                  className="w-4 h-4 text-[var(--p-sidebar-text)] shrink-0"
                  aria-hidden="true"
                />
              )}
              {allBusinesses.length > 1 ? (
                <select
                  aria-label="تغییر سریع کسب‌وکار"
                  value={business.id}
                  onChange={(e) => {
                    setFilterTaxType('all');
                    setFilterYear(null);
                    onSwitchBusiness(e.target.value);
                  }}
                  className="bg-transparent text-[var(--p-sidebar-text)] text-xs font-semibold focus:outline-none cursor-pointer max-w-[160px]"
                >
                  {allBusinesses.map((b) => (
                    <option
                      key={b.id}
                      value={b.id}
                      className="text-slate-900 bg-white"
                    >
                      {b.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-semibold text-[var(--p-sidebar-text)] whitespace-nowrap">
                  {business.name}
                </span>
              )}
              <span className="text-[var(--p-sidebar-muted)] text-[11px] hidden sm:inline whitespace-nowrap">
                · {business.entityType} {business.city || 'تهران'}
              </span>
              <button
                type="button"
                onClick={onOpenBusinessList}
                title="بازگشت به لیست کسب‌وکارها"
                aria-label="بازگشت به لیست کسب‌وکارها"
                className="inline-flex items-center gap-1 mr-1 px-1.5 py-0.5 rounded-md bg-[var(--p-sidebar-bg)]/70 text-[var(--p-sidebar-muted)] hover:text-[var(--p-sidebar-text)] text-[11px] font-semibold transition-colors whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>تغییر</span>
              </button>
            </div>

            <span
              className="h-5 w-px bg-[var(--p-sidebar-surface)] shrink-0"
              aria-hidden="true"
            />

            {/* Horizontal Navigation Tabs */}
            <div className="flex items-center gap-1 shrink-0">
              {sidebarItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] font-bold'
                        : 'text-[var(--p-sidebar-muted)] hover:bg-[var(--p-sidebar-surface)] hover:text-[var(--p-sidebar-text)] font-semibold'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.meta && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums leading-none ${
                          isActive
                            ? 'bg-white/20 text-[var(--p-on-primary)]'
                            : item.metaUrgent
                              ? 'bg-[var(--p-error)]/20 text-rose-200'
                              : 'bg-[var(--p-sidebar-surface)] text-[var(--p-sidebar-text)]'
                        }`}
                      >
                        {item.meta}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Primary Action on Left */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenNewCase()}
              title="ثبت پرونده مالیاتی جدید"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3 h-7 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>ثبت جدید</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main RTL Full-Width Workspace (No Vertical Sidebar) */}
      <div
        dir="rtl"
        className="w-full flex flex-col gap-3 px-3 sm:px-4 py-3"
      >
        {/* Main Content Viewport */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-3">
          {(activeTab === 'calendar' || activeTab === 'reports') && (
            <section className="no-print flex items-center justify-end">
              {activeTab === 'calendar' && (
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-3.5 py-2 shrink-0">
                  <BellRing
                    className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold text-[var(--p-text)] tabular-nums whitespace-nowrap">
                    {alertSettings.leadDays === 0
                      ? 'هشدار خودکار: روز سررسید'
                      : `هشدار خودکار: ${toPersianDigits(alertSettings.leadDays)} روز قبل از سررسید`}
                  </span>
                </div>
              )}
              {activeTab === 'reports' && (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)] px-3.5 py-2 text-xs font-semibold text-[var(--p-text)] shrink-0 whitespace-nowrap">
                  <ShieldCheck
                    className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>همگام با آخرین مرحله هر زنجیره</span>
                </span>
              )}
            </section>
          )}

          {/* VIEW 1: Executive Dashboard Overview (Separated from Data Table) */}
          {activeTab === 'dashboard' && (
            <OverviewTab
              kpis={kpis}
              upcomingAlerts={upcomingAlerts}
              setWorkflowCaseId={setWorkflowCaseId}
              setTimelineChainId={setTimelineChainId}
              onChangeTab={onChangeTab}
              alertSettings={alertSettings}
              getNextCaseActionLabel={getNextCaseActionLabel}
              expandedBreakdowns={expandedBreakdowns}
              toggleBreakdown={toggleBreakdown}
              setReferralCaseId={setReferralCaseId}
              onSendDeadlineSms={onSendDeadlineSms}
              cases={cases}
              business={business}
              handleOpenNewCase={handleOpenNewCase}
              renderYearFilterControls={renderYearFilterControls}
              taxTypeSummaries={taxTypeSummaries}
              handleDrillDownTaxType={handleDrillDownTaxType}
              getTaxTypeIcon={getTaxTypeIcon}
              statutoryDeadlines={statutoryDeadlines}
            />
          )}

          {/* VIEW 2: Pure Data List Workspace (Separated from Dashboard Cards) */}
          {activeTab === 'cases' && (
            <CasesTab
              cases={cases}
              handleOpenNewCase={handleOpenNewCase}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              filterYear={filterYear}
              setFilterYear={setFilterYear}
              populatedYears={populatedYears}
              filterTaxType={filterTaxType}
              setFilterTaxType={setFilterTaxType}
              filterDocType={filterDocType}
              setFilterDocType={setFilterDocType}
              setCaseBucket={setCaseBucket}
              caseBucket={caseBucket}
              bucketCounts={bucketCounts}
              resetFilters={resetFilters}
              quickFilter={quickFilter}
              quickFilterCounts={quickFilterCounts}
              setQuickFilter={setQuickFilter}
              visibleChains={visibleChains}
              renderChainsTable={renderChainsTable}
            />
          )}

          {/* TAB 3: Calendar & SMS Alerts */}
          {activeTab === 'calendar' && (
            <CalendarTab
              cases={cases}
              alertSettings={alertSettings}
              handleOpenEditCase={handleOpenEditCase}
              statutoryDeadlines={statutoryDeadlines}
              business={business}
              onUpdateAlertSettings={onUpdateAlertSettings}
              statutoryPreference={statutoryPreference}
              onUpdateStatutoryPreference={onUpdateStatutoryPreference}
              upcomingCalendarAlerts={upcomingCalendarAlerts}
              onSendDeadlineSms={onSendDeadlineSms}
            />
      )}

      {/* TAB 3: Analytics & Official Reports */}
      {activeTab === 'reports' && (
        <ReportsTab
          filteredCases={filteredCases}
          business={business}
          exportingReportPdf={exportingReportPdf}
          setExportingReportPdf={setExportingReportPdf}
          filterYear={filterYear}
          setFilterYear={setFilterYear}
          filterTaxType={filterTaxType}
          setFilterTaxType={setFilterTaxType}
          filterDocType={filterDocType}
          setFilterDocType={setFilterDocType}
        />
      )}

      {/* TAB: Financial Status Report */}
      {activeTab === 'financial-status' && (
        <FinancialStatusReportPage
          key={financialSeed ? `${financialSeed.key}` : 'default'}
          business={business}
          cases={cases}
          initialFiscalYear={financialSeed?.fiscalYear ?? null}
          initialTaxType={financialSeed?.taxType ?? null}
          initialSeason={financialSeed?.season ?? 'all'}
          onUpdateCase={onUpdateCase}
          onOpenPaymentsModal={(tc) => setPaymentsCaseId(tc.id)}
          onBack={() => onChangeTab(lastNonFinancialTabRef.current)}
        />
      )}

      {/* Close Two-Column Sidebar + Main Workspace */}
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="ناوبری داشبورد موبایل"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--p-sidebar-bg)] border-t border-[var(--p-sidebar-border)] grid grid-cols-5 h-14"
      >
        <button
          type="button"
          onClick={() => onChangeTab('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'dashboard'
              ? 'text-white font-bold'
              : 'text-[var(--p-sidebar-muted)]'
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
              ? 'text-white font-bold'
              : 'text-[var(--p-sidebar-muted)]'
          }`}
        >
          <List className="w-4 h-4" />
          <span>پرونده‌ها</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('financial-status')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'financial-status'
              ? 'text-white font-bold'
              : 'text-[var(--p-sidebar-muted)]'
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>وضعیت مالی</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('calendar')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'calendar'
              ? 'text-white font-bold'
              : 'text-[var(--p-sidebar-muted)]'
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
              ? 'text-white font-bold'
              : 'text-[var(--p-sidebar-muted)]'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>گزارش‌ها</span>
        </button>
      </nav>

      {/* Modals */}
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
          entityType={business.entityType}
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
            if (!target || (target.specialistReferrals?.length ?? 0) > 0) return;
            onUpdateCase({
              ...target,
              specialistReferrals: [referral],
            });
          }}
          onUpdateReferral={(taxCaseId: string, referral: SpecialistReferralRecord) => {
            const target = cases.find((c) => c.id === taxCaseId);
            if (!target) return;
            onUpdateCase({
              ...target,
              specialistReferrals: (target.specialistReferrals ?? []).map((r) =>
                r.id === referral.id ? referral : r,
              ),
            });
          }}
          onDeleteReferral={(
            taxCaseId: string,
            referralId: string,
            reason,
          ) => {
            const target = cases.find((c) => c.id === taxCaseId);
            if (!target) return;
            const deletedItem = (target.specialistReferrals ?? []).find(
              (r) => r.id === referralId,
            );
            onUpdateCase({
              ...target,
              specialistReferrals: (target.specialistReferrals ?? []).filter(
                (r) => r.id !== referralId,
              ),
              specialistReferralDeletionLog: deletedItem
                ? [
                    ...(target.specialistReferralDeletionLog ?? []),
                    {
                      referralId: deletedItem.id,
                      requestType: deletedItem.requestType,
                      reason,
                      deletedAt: new Date().toISOString(),
                    },
                  ]
                : target.specialistReferralDeletionLog,
            });
          }}
        />
      )}

      {/* Case History Modal */}
      {historyCase && (
        <CaseHistoryModal
          taxCase={historyCase}
          businessName={business.name}
          entityType={business.entityType}
          onClose={() => setHistoryCaseId(null)}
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
