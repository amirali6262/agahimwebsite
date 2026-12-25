import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  Banknote,
  BarChart3,
  BellRing,
  Building2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Edit3,
  FilePenLine,
  FileSpreadsheet,
  FileText,
  FileWarning,
  FilterX,
  FolderPlus,
  Gavel,
  History,
  IdCard,
  LayoutDashboard,
  List,
  ListOrdered,
  ListTodo,
  Loader2,
  MessageSquare,
  MoreVertical,
  Percent,
  Plus,
  ReceiptText,
  Scale,
  Search,
  ShieldCheck,
  Store,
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
  GlobalStatutoryDeadline,
  UserStatutoryPreference,
} from '../../types/statutory';
import {
  buildTaxCaseChains,
  canOpenWorkflow,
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
import {
  daysUntilJalaliDate,
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/jalali';
import {
  deleteAttachmentBlob,
  exportCasesToExcelCsv,
  getTaxCaseDeletionGuard,
} from '../../utils/storage';
import {exportCasesSummaryPdf} from '../../utils/caseExports';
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
import {TodayUrgentInbox} from './dashboard/TodayUrgentInbox';
import {
  QuickCaseFilterCounts,
  QuickCaseFilterId,
  QuickCaseFilters,
} from './QuickCaseFilters';
import {
  SpecialistReferralButton,
  SpecialistReferralModal,
} from './SpecialistReferralModal';
import {CaseHistoryModal} from './CaseHistoryModal';
import {TaxAnalyticsCharts} from './TaxAnalyticsCharts';
import {FinancialStatusReportPage} from './FinancialStatusReportPage';
import {TaxCaseFormModal} from './TaxCaseFormModal';
import {TaxCaseTimelineModal} from './TaxCaseTimelineModal';

type DashboardTab =
  | 'dashboard'
  | 'cases'
  | 'financial-status'
  | 'calendar'
  | 'reports';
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
  const [financialSeed, setFinancialSeed] = useState<{
    fiscalYear: number;
    taxType: TaxType;
    season?: TaxCase['season'];
    key: number;
  } | null>(null);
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
    <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-visible">
      <div className="overflow-x-auto lg:overflow-visible">
        <table className="w-full min-w-[780px] lg:min-w-0 table-auto text-right border-collapse">
          <thead>
            <tr className="bg-[var(--p-surface-low)] border-b border-[var(--p-border)]">
              <th className="px-3 py-2.5 text-xs font-semibold text-[var(--p-text-muted)] whitespace-nowrap rounded-tr-2xl">
                پرونده و دوره
              </th>
              <th className="px-3 py-2.5 text-xs font-semibold text-[var(--p-text-muted)] whitespace-nowrap">
                وضعیت و مستند
              </th>
              <th className="px-3 py-2.5 text-xs font-semibold text-[var(--p-text-muted)] whitespace-nowrap">
                مهلت اقدام
              </th>
              <th className="px-3 py-2.5 text-xs font-semibold text-[var(--p-text-muted)] whitespace-nowrap">
                وضعیت بدهی
              </th>
              <th className="no-print relative px-2.5 py-2.5 text-xs font-semibold text-[var(--p-text-muted)] text-center whitespace-nowrap rounded-tl-2xl">
                <div className="relative flex items-center justify-center min-h-[28px] px-16">
                  <span>اقدامات</span>
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        if (exportingListPdf || items.length === 0) return;
                        setExportingListPdf(true);
                        try {
                          await exportCasesSummaryPdf({
                            business,
                            cases: items.map((ch) => ch.latestCase),
                            entityType: business.entityType,
                          });
                        } finally {
                          setExportingListPdf(false);
                        }
                      }}
                      disabled={exportingListPdf || items.length === 0}
                      title="دانلود PDF لیست پرونده‌ها"
                      aria-label="دانلود PDF لیست پرونده‌ها"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-error-bg)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--p-error-text)] transition-colors shrink-0"
                    >
                      {exportingListPdf ? (
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (exportingListExcel || items.length === 0) return;
                        setExportingListExcel(true);
                        try {
                          exportCasesToExcelCsv(
                            business,
                            items.map((ch) => ch.latestCase),
                          );
                        } finally {
                          window.setTimeout(
                            () => setExportingListExcel(false),
                            400,
                          );
                        }
                      }}
                      disabled={exportingListExcel || items.length === 0}
                      title="دانلود اکسل لیست پرونده‌ها (.xlsx)"
                      aria-label="دانلود اکسل لیست پرونده‌ها"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-tertiary-bg)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--p-tertiary-text)] transition-colors shrink-0"
                    >
                      {exportingListExcel ? (
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileSpreadsheet
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </div>
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--p-border)]">
            {items.map((chain) => {
              const latest = chain.latestCase;
              const isEvents = resolveCaseEngine(latest) === 'events';
              const derived = isEvents
                ? (chain.derivedState ?? deriveTaxCaseState(latest))
                : null;
              const effectiveDueDate = isEvents
                ? (derived!.nextDeadline.date ??
                    derived!.informationalDeadline?.date ??
                    '')
                : latest.dueDate;
              const statusInfo = getWorkflowBadgeInfo(latest);
              const finalIssued = isEvents
                ? (derived?.isFinalized ?? false)
                : latest.documentType === 'برگ قطعی' ||
                  latest.documentType === 'برگ اجرایی' ||
                  (latest.workflowStatus ?? '').includes('برگ قطعی');
              const effectiveDueDateForStatus = isEvents
                ? (derived?.nextDeadline.date ||
                    derived?.informationalDeadline?.date ||
                    '')
                : latest.dueDate || '';
              const daysLeftForStatus = effectiveDueDateForStatus
                ? daysUntilJalaliDate(effectiveDueDateForStatus)
                : null;
              const isOverdueForStatus =
                daysLeftForStatus !== null && daysLeftForStatus <= 0;
              const statusLabel = !finalIssued
                ? isEvents &&
                  derived?.stageId === 'awaiting_amended_assessment'
                  ? derived.statusLabel
                  : isOverdueForStatus
                    ? 'ناقص'
                    : 'پرونده جاری'
                : statusInfo.label;
              const statusBadgeClass = !finalIssued
                ? isOverdueForStatus
                  ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)] border-[var(--p-error)]/35'
                  : 'bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] border-[var(--p-tertiary)]/35'
                : statusInfo.badgeClass;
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
              const paymentSummary = getCasePaymentSummary(
                latest,
                chain.currentDebtRials,
              );
              const isClosedOrSettled =
                paymentSummary.isFullyPaid ||
                (isEvents && derived?.stageId === 'closed');
              const referralCount = latest.specialistReferrals?.length ?? 0;
              const isMenuOpen = openRowMenuId === chain.id;

              const isEligibleForExecMenu = Boolean(
                isEvents &&
                  derived &&
                  ((derived.stageId === 'final_sheet_issued' &&
                    !derived.hasFinalSheetAfterArt251Adjust) ||
                    derived.stageId === 'executive_order_active' ||
                    derived.stageId === 'executive_216_pending'),
              );
              const canShowIssueExecutiveOrder = Boolean(
                isEvents &&
                  derived?.stageId === 'final_sheet_issued' &&
                  !derived.hasFinalSheetAfterArt251Adjust,
              );
              const canShowForgiveness191 = Boolean(
                isEvents &&
                  derived &&
                  ((derived.stageId === 'final_sheet_issued' &&
                    !derived.hasFinalSheetAfterArt251Adjust) ||
                    derived.stageId === 'executive_order_active'),
              );

              const openExecutiveShortcut = (eventType: CaseEventType) => {
                setOpenRowMenuId(null);
                setPreselectedEventType(eventType);
                setWorkflowStepCursor(undefined);
                setWorkflowInsertBeforeEventId(undefined);
                setWorkflowCaseId(latest.id);
              };

              const secondaryMetaText = (() => {
                if (isEvents && derived) {
                  const lastWithHearing = [...derived.activeEvents]
                    .reverse()
                    .find((e) => e.type === 'board_invite' && e.hearingDate);
                  if (
                    derived.stageId.endsWith('_invited') &&
                    lastWithHearing?.hearingDate
                  ) {
                    return `رسیدگی: ${toPersianDigits(lastWithHearing.hearingDate)}${
                      lastWithHearing.hearingTime
                        ? ` · ${toPersianDigits(lastWithHearing.hearingTime)}`
                        : ''
                    }${
                      lastWithHearing.hearingLocation
                        ? ` · ${lastWithHearing.hearingLocation}`
                        : ''
                    }`;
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
                    return `کارشناس: ${
                      lastExpert.expertName ||
                      toPersianDigits(lastExpert.documentNumber || '')
                    }`;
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
                    return `رأی: ${toPersianDigits(lastVerdict.documentNumber)}${
                      lastVerdict.eventDate
                        ? ` (${toPersianDigits(lastVerdict.eventDate)})`
                        : ''
                    }`;
                  }
                  const lastObj = [...derived.activeEvents]
                    .reverse()
                    .find((e) => e.type === 'objection_238');
                  if (lastObj) {
                    return `اعتراض ۲۳۸: ${toPersianDigits(lastObj.eventDate)}`;
                  }
                  return chain.nodes.length > 1
                    ? `زنجیره ${toPersianDigits(chain.nodes.length)} برگی`
                    : 'پرونده جاری';
                }

                const stage = getEffectiveWorkflowStage(latest);
                if (
                  (stage.endsWith('_invited') ||
                    stage.endsWith('_expert_reinvited')) &&
                  latest.boardHearingDate
                ) {
                  return `رسیدگی: ${toPersianDigits(latest.boardHearingDate)}${
                    latest.boardHearingTime
                      ? ` · ${toPersianDigits(latest.boardHearingTime)}`
                      : ''
                  }${
                    latest.boardHearingLocation
                      ? ` · ${latest.boardHearingLocation}`
                      : ''
                  }`;
                }
                if (
                  (stage.endsWith('_expert_order') ||
                    stage === 'divan_direct_expert_order') &&
                  latest.expertName
                ) {
                  return `کارشناس: ${latest.expertName}`;
                }
                if (latest.boardVerdictNumber) {
                  return `رأی: ${toPersianDigits(latest.boardVerdictNumber)}${
                    latest.boardVerdictDate
                      ? ` (${toPersianDigits(latest.boardVerdictDate)})`
                      : ''
                  }`;
                }
                if (
                  latest.article238ObjectionDate ||
                  latest.boardObjectionDate
                ) {
                  return latest.boardObjectionDate
                    ? `ثبت هیأت: ${toPersianDigits(latest.boardObjectionDate)}`
                    : `اعتراض ۲۳۸: ${toPersianDigits(latest.article238ObjectionDate!)}`;
                }
                return chain.nodes.length > 1
                  ? `زنجیره ${toPersianDigits(chain.nodes.length)} برگی`
                  : 'پرونده جاری';
              })();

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
                  className="hover:bg-[var(--p-surface-low)]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-primary)] transition-colors cursor-pointer"
                >
                  {/* Col 1: پرونده و دوره */}
                  <td className="px-3 py-2.5 align-middle">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-bold text-[var(--p-text)] whitespace-nowrap">
                        {latest.taxType}
                        {latest.season ? ` · ${latest.season}` : ''}
                        {' · '}
                        {toPersianDigits(latest.fiscalYear)}
                      </span>
                      <span className="text-xs font-mono-num text-[var(--p-text-muted)] tabular-nums whitespace-nowrap">
                        {latest.documentType}
                        {latest.documentNumber
                          ? ` · شماره ${toPersianDigits(latest.documentNumber)}`
                          : ''}
                        {totalAttachments > 0
                          ? ` · ${toPersianDigits(totalAttachments)} سند`
                          : ''}
                      </span>
                    </div>
                  </td>

                  {/* Col 2: وضعیت و مستند */}
                  <td className="px-3 py-2.5 align-middle">
                    <div className="flex flex-col items-start gap-1">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-semibold leading-none ${statusBadgeClass}`}
                      >
                        {statusLabel}
                      </span>
                      <span className="text-xs text-[var(--p-text-muted)] font-mono-num">
                        {secondaryMetaText}
                      </span>
                    </div>
                  </td>

                  {/* Col 3: مهلت اقدام */}
                  <td className="px-3 py-2.5 align-middle">
                    <div className="flex flex-col items-start gap-1">
                      <span className="text-xs font-mono-num text-[var(--p-text)] tabular-nums">
                        {effectiveDueDate ? toPersianDigits(effectiveDueDate) : '—'}
                      </span>
                      {isClosedOrSettled ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--p-tertiary-bg)] text-[var(--p-tertiary-text)] text-[11px] font-semibold leading-none">
                          {paymentSummary.isFullyPaid ? 'تسویه‌شده' : 'مختومه'}
                        </span>
                      ) : daysLeftForStatus !== null ? (
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums leading-none ${
                            daysLeftForStatus < 0
                              ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                              : daysLeftForStatus === 0
                                ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                                : daysLeftForStatus <= alertSettings.leadDays ||
                                    daysLeftForStatus <= 7
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                                  : 'bg-[var(--p-surface-low)] text-[var(--p-text-muted)]'
                          }`}
                        >
                          {daysLeftForStatus < 0
                            ? `${toPersianDigits(Math.abs(daysLeftForStatus))} روز تأخیر`
                            : daysLeftForStatus === 0
                              ? 'امروز مهلت'
                              : `${toPersianDigits(daysLeftForStatus)} روز مانده`}
                        </span>
                      ) : null}
                    </div>
                  </td>

                  {/* Col 4: وضعیت بدهی */}
                  <td className="px-3 py-2.5 align-middle">
                    <div className="flex flex-col whitespace-nowrap">
                      <span
                        className={`text-[13px] font-bold tabular-nums ${
                          paymentSummary.isFullyPaid
                            ? 'text-[var(--p-tertiary-text)]'
                            : 'text-[var(--p-text)]'
                        }`}
                      >
                        {formatRials(chain.currentDebtRials)}
                      </span>
                      <span
                        className={`text-xs tabular-nums ${
                          paymentSummary.isFullyPaid
                            ? 'text-[var(--p-tertiary-text)]'
                            : paymentSummary.remainingDebtRials > 0
                              ? daysLeftForStatus !== null &&
                                daysLeftForStatus <= 7
                                ? 'text-[var(--p-error-text)]'
                                : 'text-[var(--p-text-muted)]'
                              : 'text-[var(--p-text-muted)]'
                        }`}
                      >
                        {paymentSummary.isFullyPaid
                          ? 'تسویه کامل'
                          : chain.currentDebtRials > 0
                            ? `مانده: ${toPersianDigits(paymentSummary.remainingDebtRials.toLocaleString('en-US'))}`
                            : 'بدون بدهی'}
                      </span>
                    </div>
                  </td>

                  {/* Col 5: اقدامات */}
                  <td
                    data-row-menu-cell
                    className="no-print px-2.5 py-2.5 align-middle text-left"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="relative inline-flex items-center justify-end gap-1.5">
                      {nextActionLabel && canOpenWorkflow(latest) ? (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenRowMenuId(null);
                            setPreselectedEventType(undefined);
                            setWorkflowStepCursor(undefined);
                            setWorkflowInsertBeforeEventId(undefined);
                            setWorkflowCaseId(latest.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-2.5 h-8 text-xs font-bold whitespace-nowrap transition-colors"
                        >
                          <span>{nextActionLabel}</span>
                          <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setTimelineChainId(chain.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] px-2.5 h-8 text-xs font-semibold hover:bg-[var(--p-surface-low)] whitespace-nowrap transition-colors"
                        >
                          <span>جزئیات</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setOpenRowMenuId(null);
                          setReferralCaseId(latest.id);
                        }}
                        title={
                          referralCount > 0
                            ? 'اصلاح یا حذف ارجاع'
                            : 'ارجاع این پرونده به متخصص مالیاتی'
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 h-8 text-xs font-semibold whitespace-nowrap transition-colors ${
                          referralCount > 0
                            ? 'border-[#2bc720]/60 bg-[#49f23d]/15 text-[var(--p-text)] hover:bg-[#49f23d]/25'
                            : 'border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] hover:bg-[var(--p-surface-low)]'
                        }`}
                      >
                        {referralCount > 0 ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-[#2bc720] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <UserCheck
                            className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {referralCount > 0 ? 'ارجاع شده' : 'ارجاع به متخصص'}
                        </span>
                        {referralCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[#49f23d] text-[#0B1C30] text-[10px] font-bold tabular-nums leading-none">
                            {toPersianDigits(referralCount)}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenRowMenuId(null);
                          setTimelineChainId(chain.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 h-8 text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] whitespace-nowrap transition-colors"
                      >
                        <History
                          className="w-3.5 h-3.5 text-[var(--p-text-muted)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>روند پرونده</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setOpenRowMenuId((prev) =>
                            prev === chain.id ? null : chain.id,
                          )
                        }
                        aria-label="سایر ابزارها"
                        aria-expanded={isMenuOpen}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors relative"
                      >
                        <MoreVertical className="w-4 h-4" aria-hidden="true" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute left-0 top-9 z-30 w-56 rounded-xl bg-[var(--p-surface-card)] border border-[var(--p-border)] shadow-lg py-1 text-right">

                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setPaymentsCaseId(latest.id);
                            }}
                            className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                          >
                            <Wallet
                              className="w-4 h-4 text-[var(--p-tertiary-text)] shrink-0"
                              aria-hidden="true"
                            />
                            <span>پرداخت‌ها و اقساط</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setFinancialSeed({
                                fiscalYear: latest.fiscalYear,
                                taxType: latest.taxType,
                                season: latest.season,
                                key: Date.now(),
                              });
                              onChangeTab('financial-status');
                            }}
                            className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                          >
                            <Scale
                              className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                              aria-hidden="true"
                            />
                            <span>وضعیت مالی پرونده</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setHistoryCaseId(latest.id);
                            }}
                            className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                          >
                            <ListOrdered
                              className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                              aria-hidden="true"
                            />
                            <span>تاریخچه پرونده</span>
                          </button>

                          {isEligibleForExecMenu && (
                            <>
                              <div className="my-1 border-t border-[var(--p-border)]" />
                              {canShowIssueExecutiveOrder && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openExecutiveShortcut(
                                      'executive_order_issued',
                                    )
                                  }
                                  className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                                >
                                  <FileWarning
                                    className="w-4 h-4 text-amber-600 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>صدور برگ اجرایی</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  openExecutiveShortcut('installment_agreement')
                                }
                                className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                              >
                                <CalendarClock
                                  className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                                  aria-hidden="true"
                                />
                                <span>تقسیط رسمی (ماده ۱۶۷)</span>
                              </button>
                              {canShowForgiveness191 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openExecutiveShortcut(
                                      'penalty_forgiveness_191',
                                    )
                                  }
                                  className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                                >
                                  <Percent
                                    className="w-4 h-4 text-[var(--p-tertiary-text)] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>بخشودگی جرائم (ماده ۱۹۱)</span>
                                </button>
                              )}
                            </>
                          )}

                          <div className="my-1 border-t border-[var(--p-border)]" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              handleOpenEditCase(latest, true);
                            }}
                            className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-text)] hover:bg-[var(--p-surface-low)] transition-colors"
                          >
                            <Edit3
                              className="w-4 h-4 text-[var(--p-text-muted)] shrink-0"
                              aria-hidden="true"
                            />
                            <span>ویرایش</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setDeleteConfirmChain(chain);
                            }}
                            className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] transition-colors"
                          >
                            <Trash2
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>حذف</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="px-3.5 py-2 bg-[var(--p-surface-low)]/50 border-t border-[var(--p-border)] rounded-b-2xl text-xs text-[var(--p-text-muted)]">
        برای مشاهده خط زمانی و جزئیات کامل هر پرونده، روی ردیف کلیک کنید یا از منوی ⋮ استفاده نمایید.
      </div>
    </section>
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
            <div className="flex flex-col gap-4">
              {/* 4 Executive KPI Cards */}
              <section
                aria-label="شاخص‌های کلیدی مالیاتی"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
              >
                {/* KPI 1 */}
                <article className="h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs text-[var(--p-text-muted)]">
                      پرونده‌های جاری
                    </h3>
                    <ListTodo
                      className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-[30px] leading-10 font-extrabold text-[var(--p-text)] tabular-nums">
                    {toPersianDigits(kpis.activeCount)}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
                      از مجموع {toPersianDigits(kpis.totalChainsCount)} پرونده
                    </span>
                    {kpis.urgentCount > 0 && (
                      <span className="rounded-lg bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] px-2 py-0.5 text-xs font-semibold tabular-nums whitespace-nowrap">
                        {toPersianDigits(kpis.urgentCount)} مورد فوری
                      </span>
                    )}
                  </div>
                </article>

                {/* KPI 2 */}
                <article className="h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs text-[var(--p-text-muted)]">
                      کل بدهی مالیاتی جاری
                    </h3>
                    <Wallet
                      className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-lg font-extrabold leading-7 text-[var(--p-text)] tabular-nums truncate">
                    {formatRials(kpis.totalLiabilityDebt)}
                  </p>
                  <p className="text-xs font-semibold text-[var(--p-text-muted)]">
                    بر اساس آخرین مرحله هر پرونده
                  </p>
                </article>

                {/* KPI 3 */}
                <article className="h-full rounded-2xl bg-[var(--p-surface-low)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs text-[var(--p-text-muted)]">
                      در حال اعتراض (۲۳۸ / هیأت)
                    </h3>
                    <Gavel
                      className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-lg font-extrabold leading-7 text-[var(--p-primary-text)] tabular-nums truncate">
                    {formatRials(kpis.disputeDebt)}
                  </p>
                  <p className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
                    {toPersianDigits(kpis.disputeCount)} پرونده در جریان رسیدگی
                  </p>
                </article>

                {/* KPI 4 */}
                <article
                  className={`h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border p-4 flex flex-col justify-between gap-2 ${
                    kpis.nearest
                      ? 'border-[var(--p-warning)]'
                      : 'border-[var(--p-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs text-[var(--p-text-muted)]">
                      نزدیک‌ترین سررسید اقدام
                    </h3>
                    <Clock
                      className={`w-[18px] h-[18px] shrink-0 ${
                        kpis.nearest
                          ? 'text-[var(--p-warning)]'
                          : 'text-[var(--p-primary-text)]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  {kpis.nearest ? (
                    <>
                      <p className="text-lg font-extrabold leading-7 text-[var(--p-error)] tabular-nums truncate">
                        {kpis.nearest.daysLeft < 0
                          ? `${toPersianDigits(Math.abs(kpis.nearest.daysLeft))} روز تاخیر`
                          : kpis.nearest.daysLeft === 0
                            ? 'امروز آخرین مهلت'
                            : `${toPersianDigits(kpis.nearest.daysLeft)} روز مانده`}
                      </p>
                      <p className="text-xs font-semibold text-[var(--p-text-muted)] truncate">
                        {formatDocumentTitle(kpis.nearest.taxCase)} ·{' '}
                        {kpis.nearest.taxCase.taxType}
                        {kpis.nearest.taxCase.season
                          ? ` (${kpis.nearest.taxCase.season})`
                          : ''}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-lg font-extrabold leading-7 text-[var(--p-primary-text)]">
                        بدون سررسید فوری
                      </p>
                      <p className="text-xs font-semibold text-[var(--p-text-muted)]">
                        همه مهلت‌ها در وضعیت عادی هستند
                      </p>
                    </>
                  )}
                </article>
              </section>

              {/* Today Urgent Inbox - NEW */}
              <TodayUrgentInbox
                items={upcomingAlerts.map(({chain, taxCase, daysLeft}) => ({
                  chain,
                  taxCase,
                  daysLeft,
                }))}
                onOpenWorkflow={(caseId) => setWorkflowCaseId(caseId)}
                onOpenTimeline={(chainId) => setTimelineChainId(chainId)}
                onShowAll={() => onChangeTab('cases')}
              />

              {/* Action-First Urgent Queue (Clean 2-Line Scannable Rows) */}
              {upcomingAlerts.length > 0 && (
                <section
                  aria-label="کارتابل اقدام فوری"
                  className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BellRing
                        className="w-5 h-5 text-[var(--p-warning)] shrink-0"
                        aria-hidden="true"
                      />
                      <h2 className="text-[15px] font-bold text-[var(--p-text)]">
                        کارتابل اقدام فوری (
                        {toPersianDigits(upcomingAlerts.length)} پرونده)
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => onChangeTab('calendar')}
                      className="text-xs font-semibold text-[var(--p-primary-text)] hover:underline whitespace-nowrap"
                    >
                      مشاهده تقویم و همه هشدارها ←
                    </button>
                  </div>

                  <div className="divide-y divide-[var(--p-border)] border border-[var(--p-border)] rounded-xl overflow-hidden">
                    {upcomingAlerts
                      .slice(0, 4)
                      .map(({chain, taxCase, daysLeft}) => {
                        const isEvents = resolveCaseEngine(taxCase) === 'events';
                        const alertEval = isEvents
                          ? getCaseAlertEvaluation(taxCase, alertSettings.leadDays)
                          : null;
                        const displayDue = isEvents
                          ? alertEval!.dueDate || taxCase.dueDate
                          : taxCase.dueDate;
                        const stageLabel =
                          getNextCaseActionLabel(
                            taxCase,
                            chain.derivedState ?? null,
                          ) ?? 'تعیین وضعیت';
                        const isExpanded = Boolean(expandedBreakdowns[taxCase.id]);
                        const netPrincipalDebt = Math.max(
                          0,
                          (taxCase.assessedTaxRials ?? 0) -
                            (taxCase.article105IncentiveRials ?? 0) -
                            (taxCase.paidTaxRials ?? 0),
                        );
                        const penaltiesTotal = taxCase.taxPenaltiesRials ?? 0;
                        const hasBreakdown =
                          (taxCase.assessedTaxRials ?? 0) > 0 ||
                          penaltiesTotal > 0 ||
                          Boolean(isEvents && alertEval?.deadlineNote);

                        return (
                          <div
                            key={taxCase.id}
                            className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--p-surface-card)]"
                          >
                            <div className="flex flex-col gap-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[13px] font-bold text-[var(--p-text)]">
                                  {formatDocumentTitle(taxCase)} ·{' '}
                                  {taxCase.taxType}
                                  {taxCase.season ? ` (${taxCase.season})` : ''} ·
                                  سال{' '}
                                  <span className="font-mono-num">
                                    {toPersianDigits(taxCase.fiscalYear)}
                                  </span>
                                </span>
                                <span
                                  role="status"
                                  className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums ${
                                    daysLeft <= 0
                                      ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                                      : 'bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]'
                                  }`}
                                >
                                  {daysLeft < 0
                                    ? `${toPersianDigits(Math.abs(daysLeft))} روز تاخیر`
                                    : daysLeft === 0
                                      ? 'امروز آخرین مهلت'
                                      : `${toPersianDigits(daysLeft)} روز مانده`}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--p-text-muted)] tabular-nums">
                                <span>
                                  سررسید:{' '}
                                  {displayDue ? toPersianDigits(displayDue) : '—'}
                                </span>
                                <span>
                                  بدهی قابل پرداخت:{' '}
                                  <strong className="text-[var(--p-text)] font-bold">
                                    {formatRials(chain.currentDebtRials)}
                                  </strong>
                                </span>
                                {hasBreakdown && (
                                  <button
                                    type="button"
                                    aria-expanded={isExpanded}
                                    onClick={() => toggleBreakdown(taxCase.id)}
                                    className="text-[var(--p-primary-text)] font-semibold hover:underline"
                                  >
                                    {isExpanded
                                      ? 'بستن جزئیات'
                                      : 'جزئیات اصل و جرایم'}
                                  </button>
                                )}
                              </div>

                              {isExpanded && (
                                <div className="pt-1 text-xs text-[var(--p-text-muted)] tabular-nums space-y-0.5">
                                  <p>
                                    اصل مالیات:{' '}
                                    {formatRials(taxCase.assessedTaxRials ?? 0)} ·
                                    اصل بدهی مالیاتی:{' '}
                                    {formatRials(netPrincipalDebt)} · جمع کل
                                    جرایم: {formatRials(penaltiesTotal)} · جمع کل
                                    بدهی اصل و جرایم:{' '}
                                    {formatRials(netPrincipalDebt + penaltiesTotal)}
                                  </p>
                                  {isEvents && alertEval?.deadlineNote && (
                                    <p className="text-[var(--p-warning)] font-medium">
                                      {alertEval.deadlineNote}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {canOpenWorkflow(taxCase) && (
                                <button
                                  type="button"
                                  onClick={() => setWorkflowCaseId(taxCase.id)}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3.5 py-2 min-h-[36px] text-xs font-semibold transition-colors whitespace-nowrap"
                                >
                                  <FilePenLine
                                    className="w-4 h-4 shrink-0"
                                    aria-hidden="true"
                                  />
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
                                aria-label="مشاهده خط زمانی"
                                title="مشاهده خط زمانی"
                                onClick={() => setTimelineChainId(chain.id)}
                                className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] w-9 h-9 hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors"
                              >
                                <History className="w-[18px] h-[18px]" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label="ارسال پیامک یادآور"
                                title="ارسال پیامک یادآور"
                                onClick={() =>
                                  onSendDeadlineSms(taxCase, daysLeft)
                                }
                                className="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] w-9 h-9 hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors"
                              >
                                <MessageSquare
                                  className="w-[18px] h-[18px]"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </section>
              )}

              {/* Tax Types Summary Section OR Empty State */}
              {cases.length === 0 ? (
                <div className="rounded-2xl bg-[var(--p-surface-card)] border border-dashed border-[var(--p-border)] py-14 px-6 text-center">
                  <FolderPlus className="w-12 h-12 mx-auto text-[var(--p-text-muted)] opacity-60" />
                  <h2 className="mt-4 text-lg font-bold text-[var(--p-text)]">
                    داشبورد مالیاتی این کسب‌وکار خالی است
                  </h2>
                  <p className="mt-2 text-sm text-[var(--p-text-muted)] max-w-md mx-auto leading-relaxed">
                    اولین پرونده یا برگ مالیاتی ({business.name}) را ثبت کنید تا
                    وضعیت بدهی، مهلت‌ها و کارپوشه‌های مالیاتی به‌صورت خودکار
                    نمایش داده شوند.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenNewCase()}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-5 py-3 text-sm font-bold min-h-[44px] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>ثبت اولین پرونده مالیاتی</span>
                  </button>
                </div>
              ) : (
                <section
                  aria-label="خلاصه وضعیت به تفکیک نوع مالیات"
                  className="flex flex-col gap-4"
                >
                  <div className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-[15px] font-bold text-[var(--p-text)]">
                        خلاصه وضعیت به تفکیک نوع مالیات
                      </h2>
                      <p className="text-xs text-[var(--p-text-muted)] mt-0.5">
                        برای مشاهده لیست ردیف‌های هر بخش، روی کارت مربوطه کلیک کنید
                      </p>
                    </div>
                    {renderYearFilterControls()}
                  </div>

                  {/* 6 Tax Type Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                    {taxTypeSummaries.map((item) => {
                      const hasItems = item.totalCount > 0;
                      const displayedAmount =
                        item.totalDebt > 0
                          ? formatRials(item.totalDebt)
                          : item.refundTotal > 0
                            ? formatRials(item.refundTotal)
                            : '۰ ریال';

                      return (
                        <article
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
                          className="h-full rounded-2xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] p-4 flex flex-col justify-between gap-4 hover:border-[var(--p-primary)] transition-colors cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl bg-[var(--p-surface-low)] flex items-center justify-center shrink-0 ${
                                  hasItems
                                    ? 'text-[var(--p-primary-text)]'
                                    : 'text-[var(--p-text-muted)]'
                                }`}
                              >
                                {getTaxTypeIcon(item.taxType)}
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-[15px] font-bold leading-6 text-[var(--p-text)] truncate">
                                  {item.taxType}
                                </h3>
                                <p className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
                                  {hasItems ? (
                                    <>
                                      {toPersianDigits(item.activeCount)} جاری ·{' '}
                                      {toPersianDigits(item.archivedCount)}{' '}
                                      قطعی/بایگانی
                                      {item.urgentCount > 0 && (
                                        <>
                                          {' · '}
                                          <span className="text-[var(--p-warning)] font-bold">
                                            {toPersianDigits(item.urgentCount)}{' '}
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
                              className="rounded-lg border border-[var(--p-border)] px-2.5 py-1 text-xs font-semibold text-[var(--p-primary-text)] hover:bg-[var(--p-surface-low)] transition-colors shrink-0 whitespace-nowrap"
                            >
                              + ثبت
                            </button>
                          </div>

                          <div className="pt-3 border-t border-[var(--p-border)] flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="block text-xs font-semibold text-[var(--p-text-muted)]">
                                {item.taxType === 'مالیات بر ارزش افزوده' &&
                                item.refundTotal > 0 &&
                                item.totalDebt === 0
                                  ? 'جمع مطالبات استرداد'
                                  : 'جمع بدهی فعلی'}
                              </span>
                              <span
                                className={`text-[13px] font-bold tabular-nums truncate block ${
                                  hasItems
                                    ? 'text-[var(--p-text)]'
                                    : 'text-[var(--p-text-muted)]'
                                }`}
                              >
                                {displayedAmount}
                              </span>
                            </div>
                            <span className="text-xs font-semibold text-[var(--p-primary-text)] whitespace-nowrap shrink-0">
                              {hasItems ? 'مشاهده داده‌ها ←' : 'شروع ثبت ←'}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* VIEW 2: Pure Data List Workspace (Separated from Dashboard Cards) */}
          {activeTab === 'cases' && (
            <div className="space-y-4">
              {cases.length === 0 ? (
                <div className="rounded-2xl bg-[var(--p-surface-card)] border border-dashed border-[var(--p-border)] py-16 px-6 text-center">
                  <FolderPlus className="w-12 h-12 mx-auto text-[var(--p-text-muted)] opacity-60" />
                  <h2 className="mt-4 text-lg font-bold text-[var(--p-text)]">
                    هنوز پرونده یا برگه مالیاتی ثبت نشده است
                  </h2>
                  <p className="mt-2 text-sm text-[var(--p-text-muted)] max-w-md mx-auto leading-relaxed">
                    برای مشاهده فهرست داده‌ها و پیگیری مراحل قانونی، اولین پرونده
                    مالیاتی خود را ثبت کنید.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenNewCase()}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-5 py-3 text-sm font-bold min-h-[44px] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>ثبت اولین پرونده مالیاتی</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Compact Two-Row Data Filter Toolbar */}
                  <div className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] px-3.5 py-3 space-y-2.5">
                    {/* Row 1: Search + Selects + Bucket Segmented Control + Clear */}
                    <div className="flex flex-wrap xl:flex-nowrap items-center gap-2">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="w-4 h-4 text-[var(--p-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="جستجو در شماره برگ، کارشناس یا توضیحات..."
                          className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] pr-9 pl-3 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                        />
                      </div>

                      <select
                        value={filterYear === null ? 'all' : String(filterYear)}
                        onChange={(e) =>
                          setFilterYear(
                            e.target.value === 'all'
                              ? null
                              : Number(e.target.value),
                          )
                        }
                        aria-label="فیلتر سال مالی"
                        className="shrink-0 h-9 min-w-[116px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                      >
                        <option value="all">همه سال‌ها</option>
                        {populatedYears.map((yr) => (
                          <option key={yr} value={String(yr)}>
                            {toPersianDigits(yr)}
                          </option>
                        ))}
                      </select>

                      <select
                        value={filterTaxType}
                        onChange={(e) =>
                          setFilterTaxType(e.target.value as TaxType | 'all')
                        }
                        aria-label="فیلتر نوع مالیات"
                        className="shrink-0 h-9 min-w-[138px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                      >
                        <option value="all">همه انواع مالیات</option>
                        {TAX_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>

                      <select
                        value={filterDocType}
                        onChange={(e) =>
                          setFilterDocType(
                            e.target.value as TaxDocumentType | 'all',
                          )
                        }
                        aria-label="فیلتر نوع اوراق"
                        className="shrink-0 h-9 min-w-[118px] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                      >
                        <option value="all">همه اوراق</option>
                        {TAX_DOCUMENT_TYPES.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>

                      {/* Bucket Segmented Control: همه / جاری / بایگانی */}
                      <div className="shrink-0 inline-flex items-center gap-0.5 p-0.5 h-9 rounded-xl bg-[var(--p-surface-low)] border border-[var(--p-border)]">
                        <button
                          type="button"
                          onClick={() => setCaseBucket('all')}
                          className={`px-2.5 h-full rounded-lg text-xs transition-all whitespace-nowrap tabular-nums ${
                            caseBucket === 'all'
                              ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] font-bold shadow-sm'
                              : 'text-[var(--p-text-muted)] font-semibold hover:text-[var(--p-text)]'
                          }`}
                        >
                          همه ({toPersianDigits(bucketCounts.all)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCaseBucket('active')}
                          className={`px-2.5 h-full rounded-lg text-xs transition-all whitespace-nowrap tabular-nums ${
                            caseBucket === 'active'
                              ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] font-bold shadow-sm'
                              : 'text-[var(--p-text-muted)] font-semibold hover:text-[var(--p-text)]'
                          }`}
                        >
                          جاری ({toPersianDigits(bucketCounts.active)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCaseBucket('archived')}
                          className={`px-2.5 h-full rounded-lg text-xs transition-all whitespace-nowrap tabular-nums ${
                            caseBucket === 'archived'
                              ? 'bg-[var(--p-surface-card)] text-[var(--p-primary-text)] font-bold shadow-sm'
                              : 'text-[var(--p-text-muted)] font-semibold hover:text-[var(--p-text)]'
                          }`}
                        >
                          بایگانی ({toPersianDigits(bucketCounts.archived)})
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={resetFilters}
                        disabled={
                          !searchQuery &&
                          filterYear === null &&
                          filterDocType === 'all' &&
                          filterTaxType === 'all' &&
                          quickFilter === 'all' &&
                          caseBucket === 'all'
                        }
                        className="shrink-0 inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-xs font-semibold text-[var(--p-text)] hover:bg-[var(--p-surface-low)] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
                      >
                        <FilterX
                          className="w-3.5 h-3.5 text-[var(--p-text-muted)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>پاک کردن</span>
                      </button>
                    </div>

                    {/* Row 2: Compact Quick Filters + Inline Count Summary */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--p-border)]/70">
                      <QuickCaseFilters
                        compact
                        activeFilter={quickFilter}
                        counts={quickFilterCounts}
                        onChange={(next) => {
                          setQuickFilter(next);
                          if (next !== 'all') {
                            setCaseBucket('all');
                          }
                        }}
                      />
                      <p className="text-xs font-medium text-[var(--p-text-muted)] tabular-nums whitespace-nowrap">
                        نمایش {toPersianDigits(visibleChains.length)} پرونده از
                        مجموع {toPersianDigits(cases.length)} برگ
                      </p>
                    </div>
                  </div>

                  {/* Chains Table or Empty State */}
                  {visibleChains.length === 0 ? (
                    <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] py-12 px-6 text-center space-y-3">
                      <p className="text-sm font-bold text-[var(--p-text)]">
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
                              className="rounded-xl border border-[var(--p-primary)]/40 bg-[var(--p-surface-container)] px-4 py-2 text-xs font-semibold text-[var(--p-primary-text)] hover:opacity-90 transition-opacity"
                            >
                              مشاهده قطعی و بایگانی (
                              {toPersianDigits(bucketCounts.archived)})
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-xs font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:underline px-3 py-2"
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
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              <div className="xl:col-span-8 min-w-0">
                <JalaliDeadlineCalendar
                  cases={cases}
                  leadDays={alertSettings.leadDays}
                  onSelectCase={handleOpenEditCase}
                  statutoryDeadlines={statutoryDeadlines}
                  businessEntityType={business.entityType}
                />
              </div>

              <div className="xl:col-span-4 min-w-0 space-y-4">
            {/* Alert Settings Card */}
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-bold text-[var(--p-text)]">
                  تنظیمات هشدار پیامکی
                </h3>
                <BellRing className="w-5 h-5 text-[var(--p-primary-text)]" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1.5">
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
                  className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3.5 py-2.5 text-sm text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                >
                  <option value={14}>۱۴ روز قبل از سررسید</option>
                  <option value={7}>۷ روز قبل از سررسید</option>
                  <option value={3}>۳ روز قبل از سررسید</option>
                  <option value={0}>روز آخر (روز سررسید)</option>
                </select>
              </div>
            </div>

            {statutoryPreference && onUpdateStatutoryPreference && (
              <div className="rounded-2xl bg-[var(--p-surface-card)] border border-dashed border-[var(--p-primary)]/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[14px] font-bold text-[var(--p-text)]">
                      هشدارهای سررسیدهای عمومی قانونی
                    </h3>
                    <p className="text-[11px] text-[var(--p-text-muted)] mt-0.5">
                      مستقل از تنظیمات هشدار پرونده‌های اختصاصی شما
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2.5 cursor-pointer">
                    <span className="text-xs font-semibold text-[var(--p-text)]">
                      پیامک سررسیدهای عمومی
                    </span>
                    <input
                      type="checkbox"
                      checked={statutoryPreference.allowStatutorySms}
                      onChange={(e) =>
                        onUpdateStatutoryPreference({
                          allowStatutorySms: e.target.checked,
                        })
                      }
                      className="w-4 h-4 rounded accent-[var(--p-primary)]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2.5 cursor-pointer">
                    <span className="text-xs font-semibold text-[var(--p-text)]">
                      اعلان سررسیدهای عمومی
                    </span>
                    <input
                      type="checkbox"
                      checked={statutoryPreference.allowStatutoryPush}
                      onChange={(e) =>
                        onUpdateStatutoryPreference({
                          allowStatutoryPush: e.target.checked,
                        })
                      }
                      className="w-4 h-4 rounded accent-[var(--p-primary)]"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Approaching Deadlines List */}
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--p-border)]">
                <h3 className="text-[15px] font-bold text-[var(--p-text)]">
                  هشدارهای پیش‌رو
                </h3>
                <span className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
                  {toPersianDigits(upcomingCalendarAlerts.length)} مورد
                </span>
              </div>
              <p className="text-xs text-[var(--p-text-muted)] mt-2">
                {alertSettings.leadDays === 0
                  ? 'پرونده‌های دارای سررسید امروز (روز آخر) یا معوق'
                  : `پرونده‌های ثبت‌شده در بازه ${toPersianDigits(alertSettings.leadDays)} روز آینده`}
              </p>

              {upcomingCalendarAlerts.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--p-text-muted)]">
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
                    const isUrgentAlert = daysLeft <= 7;
                    return (
                      <div
                        key={taxCase.id}
                        className={`rounded-xl border p-3.5 space-y-2.5 ${
                          daysLeft <= 0
                            ? 'border-[var(--p-error)]/60 bg-[var(--p-error-bg)]/35'
                            : isUrgentAlert
                              ? 'border-[var(--p-warning)] bg-[var(--p-warning-bg)]/40'
                              : 'border-[var(--p-border)] bg-[var(--p-surface-low)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-[var(--p-text)] truncate">
                              {formatDocumentTitle(taxCase)} · {taxCase.taxType}
                              {taxCase.season ? ` (فصل ${taxCase.season})` : ''}
                            </p>
                            <p className="text-xs text-[var(--p-text-muted)] font-mono-num tabular-nums mt-0.5">
                              سال {toPersianDigits(taxCase.fiscalYear)} · سررسید{' '}
                              {toPersianDigits(displayDue)}
                            </p>
                            {isEvents && evalInfo.deadlineNote && (
                              <p className="text-[11px] text-[var(--p-warning)] mt-0.5">
                                {evalInfo.deadlineNote}
                              </p>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums shrink-0 whitespace-nowrap ${
                              daysLeft <= 0
                                ? 'bg-[var(--p-error-bg)] text-[var(--p-error-text)]'
                                : 'bg-[var(--p-warning-bg)] text-[var(--p-warning-text)]'
                            }`}
                          >
                            {daysLeft < 0
                              ? `${toPersianDigits(Math.abs(daysLeft))} روز تاخیر`
                              : daysLeft === 0
                                ? 'امروز'
                                : `${toPersianDigits(daysLeft)} روز مانده`}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--p-border)]/70">
                          <span className="text-xs font-semibold text-[var(--p-text)] tabular-nums">
                            {formatRials(displayAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSendDeadlineSms(taxCase, daysLeft)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-3 py-1.5 text-xs font-bold transition-colors"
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
        <div className="space-y-4">
          {/* Report Toolbar */}
          <div className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[var(--p-text)]">
                گزارش‌ساز و خروجی‌های رسمی
              </h2>
              <p className="text-xs text-[var(--p-text-muted)] mt-0.5 tabular-nums">
                فیلترهای زیر روی جدول گزارش، فایل اکسل و نسخه چاپی اعمال می‌شوند ({toPersianDigits(filteredCases.length)} رکورد).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={filteredCases.length === 0}
                onClick={() => exportCasesToExcelCsv(business, filteredCases)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] disabled:opacity-50 px-4 py-2.5 text-xs font-bold transition-colors min-h-[40px]"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>خروجی اکسل (.xlsx)</span>
              </button>
              <button
                type="button"
                disabled={filteredCases.length === 0 || exportingReportPdf}
                onClick={async () => {
                  if (exportingReportPdf) return;
                  setExportingReportPdf(true);
                  try {
                    await exportCasesSummaryPdf({
                      business,
                      cases: filteredCases,
                      entityType: business.entityType,
                    });
                  } finally {
                    setExportingReportPdf(false);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] hover:bg-[var(--p-surface-low)] disabled:opacity-50 text-[var(--p-text)] px-4 py-2.5 text-xs font-semibold transition-colors min-h-[40px]"
              >
                {exportingReportPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                <span>دانلود PDF گزارش</span>
              </button>
            </div>
          </div>

          {/* Filters inside Reports */}
          <div className="no-print rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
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
              <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
                نوع مالیات
              </label>
              <select
                value={filterTaxType}
                onChange={(e) =>
                  setFilterTaxType(e.target.value as TaxType | 'all')
                }
                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[44px]"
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
              <label className="block text-[11px] font-semibold text-[var(--p-text-muted)] mb-1">
                نوع اوراق
              </label>
              <select
                value={filterDocType}
                onChange={(e) =>
                  setFilterDocType(e.target.value as TaxDocumentType | 'all')
                }
                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)] min-h-[44px]"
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
            <div className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] overflow-hidden print-break-inside-avoid">
              <div className="px-5 py-4 border-b border-[var(--p-border)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[var(--p-primary-text)]" />
                  <h3 className="text-sm font-bold text-[var(--p-text)]">
                    جدول تفصیلی گزارش مالیاتی
                  </h3>
                </div>
                <span className="text-xs font-bold text-[var(--p-text-muted)] tabular-nums">
                  جمع کل:{' '}
                  <strong className="text-[var(--p-text)]">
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
                  </strong>
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--p-border)] bg-[var(--p-surface-low)] text-[11px] font-semibold text-[var(--p-text-muted)]">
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
                  <tbody className="divide-y divide-[var(--p-border)] text-[var(--p-text)]">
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
                        <tr key={item.id} className="hover:bg-[var(--p-surface-low)]/60 transition-colors">
                          <td className="py-3 px-4 font-mono-num font-bold tabular-nums">
                            {toPersianDigits(item.fiscalYear)}
                          </td>
                          <td className="py-3 px-4">
                            {item.taxType}
                            {item.season ? ` (فصل ${item.season})` : ''}
                          </td>
                          <td className="py-3 px-4 font-medium">
                            {formatDocumentTitle(item)}
                          </td>
                          <td className="py-3 px-4 font-mono-num tabular-nums">
                            {toPersianDigits(item.issueDate)}
                          </td>
                          <td className="py-3 px-4 font-mono-num tabular-nums">
                            {toPersianDigits(
                              item.notificationDate || item.issueDate,
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono-num tabular-nums">
                            {displayDue
                              ? toPersianDigits(displayDue)
                              : derived?.nextDeadline.label || '—'}
                            {isEvents && derived?.nextDeadline.note && (
                              <p className="text-[10px] text-[var(--p-warning)] font-sans mt-0.5">
                                {derived.nextDeadline.note}
                              </p>
                            )}
                            {isEvents && derived?.nextDeadline.holidayWarning && (
                              <p className="text-[10px] text-[var(--p-warning-text)] font-sans mt-0.5">
                                {derived.nextDeadline.holidayWarning}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 font-bold tabular-nums">
                            {formatRials(primaryDebt)}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[var(--p-text)]">
                              {statusInfo.label}
                            </p>
                            {isEvents ? (
                              <>
                                {evObj238 && (
                                  <p className="text-[10px] text-[var(--p-text-muted)] font-mono-num tabular-nums mt-0.5">
                                    اعتراض ۲۳۸: {toPersianDigits(evObj238.eventDate)}
                                  </p>
                                )}
                                {evBoardInvite?.hearingDate && (
                                  <p className="text-[10px] text-[var(--p-warning)] font-mono-num tabular-nums mt-0.5">
                                    رسیدگی هیأت: {toPersianDigits(evBoardInvite.hearingDate)}
                                    {evBoardInvite.hearingTime
                                      ? ` (${toPersianDigits(evBoardInvite.hearingTime)})`
                                      : ''}
                                  </p>
                                )}
                                {evExpert?.expertName && (
                                  <p className="text-[10px] text-[var(--p-warning)] mt-0.5">
                                    کارشناس: {evExpert.expertName}
                                  </p>
                                )}
                                {evVerdict?.documentNumber && (
                                  <p className="text-[10px] text-[var(--p-primary-text)] font-mono-num tabular-nums mt-0.5">
                                    رای: {toPersianDigits(evVerdict.documentNumber)}
                                  </p>
                                )}
                              </>
                            ) : (
                              <>
                                {item.article238ObjectionDate && (
                                  <p className="text-[10px] text-[var(--p-text-muted)] font-mono-num tabular-nums mt-0.5">
                                    اعتراض ۲۳۸:{' '}
                                    {toPersianDigits(item.article238ObjectionDate)}
                                  </p>
                                )}
                                {item.boardObjectionDate && (
                                  <p className="text-[10px] text-[var(--p-error)] font-mono-num tabular-nums mt-0.5">
                                    ثبت هیأت:{' '}
                                    {toPersianDigits(item.boardObjectionDate)}
                                  </p>
                                )}
                                {item.boardHearingDate && (
                                  <p className="text-[10px] text-[var(--p-warning)] font-mono-num tabular-nums mt-0.5">
                                    رسیدگی هیأت:{' '}
                                    {toPersianDigits(item.boardHearingDate)}
                                    {item.boardHearingTime
                                      ? ` (${toPersianDigits(item.boardHearingTime)})`
                                      : ''}
                                  </p>
                                )}
                                {item.expertName && (
                                  <p className="text-[10px] text-[var(--p-warning)] mt-0.5">
                                    کارشناس: {item.expertName}
                                  </p>
                                )}
                                {item.boardVerdictNumber && (
                                  <p className="text-[10px] text-[var(--p-primary-text)] font-mono-num tabular-nums mt-0.5">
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
